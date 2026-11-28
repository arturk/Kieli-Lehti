import crypto from "node:crypto";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  LANGUAGE_SIGNATURE,
  TARGET_LANGUAGES,
  type AlignedSentence,
  type AnalyzedArticle,
  type GrammarAnnotation,
  type GrammarCategory,
  type TargetLanguage,
  type TextSegment,
  type VocabEntry,
} from "../../src/types/linguistics.ts";
import { serverConfig } from "../config/env.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import {
  buildLinguisticResponseSchema,
  getTargetLanguageStrategies,
} from "./languageStrategy.ts";

const VALID_CATEGORIES = new Set<GrammarCategory>([
  "case",
  "rection",
  "clause",
  "subject",
  "connector",
]);

interface GeminiAnalysisPayload {
  titleTranslations: Record<TargetLanguage, string>;
  leadTranslations: Record<TargetLanguage, string>;
  sentences: Array<{
    paragraphIndex: number;
    fiSegments: TextSegment[];
    translations: Record<TargetLanguage, TextSegment[]>;
    grammarAnnotations: GrammarAnnotation[];
  }>;
  vocabulary: Array<Omit<VocabEntry, "id">>;
}

function sanitizeSegments(
  segments: TextSegment[],
  validSpanIds: Set<string>
): TextSegment[] {
  return segments
    .filter((seg) => typeof seg.text === "string" && seg.text.length > 0)
    .map((seg) => {
      if (seg.spanId && validSpanIds.has(seg.spanId)) {
        return { text: seg.text, spanId: seg.spanId };
      }
      return { text: seg.text };
    });
}

export class LinguisticAnalyzer {
  private static instance: LinguisticAnalyzer | null = null;
  private client: GoogleGenAI | null = null;
  private cachedApiKey = "";
  private readonly inflightJobs = new Map<string, Promise<AnalyzedArticle>>();
  private readonly schema = buildLinguisticResponseSchema();

  private constructor() {}

  public static getInstance(): LinguisticAnalyzer {
    if (!LinguisticAnalyzer.instance) {
      LinguisticAnalyzer.instance = new LinguisticAnalyzer();
    }
    return LinguisticAnalyzer.instance;
  }

  private getClient(): GoogleGenAI {
    const apiKey = serverConfig.geminiApiKey;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error(
        "GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets."
      );
    }

    if (!this.client || this.cachedApiKey !== apiKey) {
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
      this.cachedApiKey = apiKey;
    }

    return this.client;
  }

  public analyzeArticle(raw: RawNewsArticle): Promise<AnalyzedArticle> {
    const jobKey = `${raw.guid}::${raw.contentHash}::${LANGUAGE_SIGNATURE}`;
    const existing = this.inflightJobs.get(jobKey);
    if (existing) {
      return existing;
    }

    const promise = this.runAnalysis(raw).finally(() => {
      this.inflightJobs.delete(jobKey);
    });

    this.inflightJobs.set(jobKey, promise);
    return promise;
  }

  private async runAnalysis(raw: RawNewsArticle): Promise<AnalyzedArticle> {
    const ai = this.getClient();
    const strategies = getTargetLanguageStrategies(TARGET_LANGUAGES);
    const languageBrief = strategies
      .map((s) => `- ${s.code} (${s.name}): ${s.promptGuidance}`)
      .join("\n");

    const numberedParagraphs = raw.paragraphs
      .map((p, idx) => `[Paragraph ${idx}]: ${p}`)
      .join("\n\n");

    const prompt = `Analyze the following Finnish news article for a learner who passed the intermediate YKI test (B1) and wants to build solid B2/C1 grammatical intuition and vocabulary without simplification.

Target translation languages (in order):
${languageBrief}

Source: ${raw.source} (${raw.section})
Headline (FI): ${raw.titleFi}

Paragraphs:
${numberedParagraphs}

CRITICAL INSTRUCTIONS FOR TRILINGUAL ALIGNMENT:
1. Split each paragraph into individual Finnish sentences in exact reading order.
2. For each sentence, produce \`fiSegments\` and \`translations.en\` + \`translations.ru\`:
   - Concatenating \`fiSegments.map(s => s.text).join("")\` MUST reconstruct the exact original Finnish sentence including spaces and punctuation.
   - Concatenating \`translations.en.map(s => s.text).join("")\` and \`translations.ru.map(s => s.text).join("")\` MUST produce natural, accurate English and Russian translations.
   - Select 2 to 4 pedagogically rich grammatical structures per sentence (Finnish cases like partitiivi/illatiivi/elatiivi/translatiivi/essiivi, verb rections, VA/NUT/TU participles, lauseenvastike, passive forms, and clause connectors).
   - Tag each selected pair with a short \`spanId\` (e.g. "s1", "s2", "s3").
   - Every \`spanId\` used in \`fiSegments\` MUST also tag the corresponding grammatical phrase in BOTH \`translations.en\` AND \`translations.ru\`, AND have an entry in \`grammarAnnotations\`.
3. For \`category\`, strictly use one of: "case", "rection", "clause", "subject", "connector".
4. In \`grammarAnnotations\`, provide both \`explanations.en\` (scholarly English) and \`explanations.ru\` (scholarly Russian) explaining how the Finnish structure works.
5. Extract 8–10 high-value B1–B2 vocabulary items in \`vocabulary\` with both \`glosses.en\` and \`glosses.ru\`, plus \`contextTranslations.en\` and \`contextTranslations.ru\`.`;

    const payload = await this.callWithRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "You are an expert Finnish-English-Russian comparative linguist and university lecturer specializing in Finnish morphology, syntax, and YKI B1-to-B2 progression. Return strictly valid JSON matching the schema.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: "application/json",
          responseSchema: this.schema,
        },
      });

      const jsonText = (response.text ?? "").trim();
      if (!jsonText) {
        throw new Error("Empty response returned from Gemini linguistic analyzer.");
      }
      return JSON.parse(jsonText) as GeminiAnalysisPayload;
    });

    const articleId = crypto.createHash("md5").update(raw.guid).digest("hex").slice(0, 12);

    const sentences: AlignedSentence[] = (payload.sentences ?? []).map((sent, idx) => {
      const fiSpanIds = new Set(
        (sent.fiSegments ?? [])
          .map((s) => s.spanId)
          .filter((id): id is string => Boolean(id))
      );

      const enSegmentsRaw = sent.translations?.en ?? [];
      const ruSegmentsRaw = sent.translations?.ru ?? [];

      const enSpanIds = new Set(
        enSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
      );
      const ruSpanIds = new Set(
        ruSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
      );

      const annotationsMap = new Map<string, GrammarAnnotation>();
      for (const ann of sent.grammarAnnotations ?? []) {
        if (
          fiSpanIds.has(ann.spanId) &&
          enSpanIds.has(ann.spanId) &&
          ruSpanIds.has(ann.spanId)
        ) {
          const category: GrammarCategory = VALID_CATEGORIES.has(ann.category)
            ? ann.category
            : "case";
          annotationsMap.set(ann.spanId, {
            spanId: ann.spanId,
            category,
            label: ann.label,
            lemma: ann.lemma,
            finnishFeature: ann.finnishFeature,
            mappings: {
              en: ann.mappings?.en ?? "",
              ru: ann.mappings?.ru ?? "",
            },
            explanations: {
              en: ann.explanations?.en ?? "",
              ru: ann.explanations?.ru ?? "",
            },
          });
        }
      }

      const validSpanIds = new Set(annotationsMap.keys());
      return {
        id: `${articleId}-sent-${idx}`,
        paragraphIndex: Number.isInteger(sent.paragraphIndex) ? sent.paragraphIndex : 0,
        fiSegments: sanitizeSegments(sent.fiSegments ?? [], validSpanIds),
        translations: {
          en: sanitizeSegments(enSegmentsRaw, validSpanIds),
          ru: sanitizeSegments(ruSegmentsRaw, validSpanIds),
        },
        grammarAnnotations: Array.from(annotationsMap.values()),
      };
    });

    const vocabulary: VocabEntry[] = (payload.vocabulary ?? []).map((item, idx) => ({
      id: `${articleId}-vocab-${idx}`,
      lemma: item.lemma,
      formInArticle: item.formInArticle,
      partOfSpeech: item.partOfSpeech,
      morphologyNote: item.morphologyNote,
      glosses: {
        en: item.glosses?.en ?? "",
        ru: item.glosses?.ru ?? "",
      },
      contextFi: item.contextFi,
      contextTranslations: {
        en: item.contextTranslations?.en ?? "",
        ru: item.contextTranslations?.ru ?? "",
      },
    }));

    const wordCount = raw.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(2, Math.round(wordCount / 95));

    return {
      id: articleId,
      guid: raw.guid,
      contentHash: raw.contentHash,
      languageSignature: LANGUAGE_SIGNATURE,
      source: raw.source,
      section: raw.section,
      titleFi: raw.titleFi,
      titleTranslations: {
        en: payload.titleTranslations?.en ?? raw.titleFi,
        ru: payload.titleTranslations?.ru ?? raw.titleFi,
      },
      url: raw.url,
      publishedAt: raw.publishedAt,
      analyzedAt: new Date().toISOString(),
      leadFi: raw.leadFi,
      leadTranslations: {
        en: payload.leadTranslations?.en ?? "",
        ru: payload.leadTranslations?.ru ?? "",
      },
      readingMinutes,
      sentences,
      vocabulary,
    };
  }

  private async callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isNonRetryable =
          msg.includes("API_KEY_INVALID") ||
          msg.includes("PERMISSION_DENIED") ||
          msg.includes("not configured");
        if (isNonRetryable || attempt === maxAttempts) {
          throw err;
        }
        const backoffMs = 800 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
    throw lastError;
  }
}
