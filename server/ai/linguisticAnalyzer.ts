import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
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
import { serverConfig, type GeminiModelOption } from "../config/env.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import {
  buildBatchLinguisticResponseSchema,
  buildLinguisticResponseSchema,
  buildSimplifyExplanationsSchema,
  getTargetLanguageStrategies,
} from "./languageStrategy.ts";

export interface ExplanationRewriteInput {
  idx: number;
  finnishFeature: string;
  label: string;
  lemma: string;
  sentenceFi: string;
  mappings: Record<TargetLanguage, string>;
  currentExplanations: Record<TargetLanguage, string>;
}

interface SimplifyBurstPayload {
  items: Array<{
    idx: number;
    en: string;
    ru: string;
  }>;
}

const VALID_CATEGORIES = new Set<GrammarCategory>([
  "case",
  "rection",
  "clause",
  "subject",
  "connector",
]);

interface GeminiAnalysisPayload {
  articleIndex?: number;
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

interface GeminiBatchPayload {
  articles: GeminiAnalysisPayload[];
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isDailyQuotaExhausted(msg: string): boolean {
  return (
    msg.includes("PerDay") ||
    msg.includes("Daily") ||
    msg.includes("GenerateRequestsPerDay")
  );
}

function isNonRetryableAuthError(msg: string): boolean {
  return (
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("not configured")
  );
}

function isModelFallbackEligible(msg: string): boolean {
  if (isNonRetryableAuthError(msg)) {
    return false;
  }
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("504") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("404")
  );
}

function isSplittableBatchError(err: unknown, msg: string): boolean {
  if (
    isNonRetryableAuthError(msg) ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("504") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("ECONNRESET")
  ) {
    return false;
  }

  return (
    err instanceof SyntaxError ||
    msg.includes("Empty response") ||
    msg.includes("missing articles array") ||
    msg.includes("missing items array") ||
    msg.includes("MAX_TOKENS") ||
    msg.includes("token") ||
    msg.includes("too large") ||
    msg.includes("JSON")
  );
}

export class LinguisticAnalyzer {
  private static instance: LinguisticAnalyzer | null = null;
  private client: GoogleGenAI | null = null;
  private cachedApiKey = "";
  private lastRequestCompletedAt = 0;
  private readonly exhaustedModels = new Set<string>();
  private readonly inflightJobs = new Map<string, Promise<AnalyzedArticle>>();
  private readonly singleSchema = buildLinguisticResponseSchema();
  private readonly batchSchema = buildBatchLinguisticResponseSchema();
  private readonly simplifySchema = buildSimplifyExplanationsSchema();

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

  private async paceForRateLimit(): Promise<void> {
    if (this.lastRequestCompletedAt === 0) return;
    const elapsed = Date.now() - this.lastRequestCompletedAt;
    const waitMs = serverConfig.minRequestIntervalMs - elapsed;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
  }

  public analyzeArticle(
    raw: RawNewsArticle,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const jobKey = `${raw.guid}::${raw.contentHash}::${LANGUAGE_SIGNATURE}`;
    const existing = this.inflightJobs.get(jobKey);
    if (existing) {
      return existing;
    }

    const promise = this.runSingleAnalysis(raw, onLog).finally(() => {
      this.inflightJobs.delete(jobKey);
    });

    this.inflightJobs.set(jobKey, promise);
    return promise;
  }

  public async analyzeArticleBatch(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle[]> {
    if (rawArticles.length === 0) return [];
    if (rawArticles.length === 1) {
      return [await this.runSingleAnalysis(rawArticles[0], onLog)];
    }

    try {
      const payloadsByIndex = await this.runBatchCall(rawArticles, onLog);
      const results: AnalyzedArticle[] = [];
      const missing: RawNewsArticle[] = [];

      for (let i = 0; i < rawArticles.length; i += 1) {
        const payload = payloadsByIndex.get(i);
        if (payload) {
          results.push(this.materializeArticle(rawArticles[i], payload));
        } else {
          missing.push(rawArticles[i]);
        }
      }

      if (missing.length > 0) {
        onLog?.(
          `Batch omitted ${missing.length} article(s); analyzing missing subset separately.`
        );
        const recovered = await this.analyzeArticleBatch(missing, onLog);
        results.push(...recovered);
      }

      return results;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isSplittableBatchError(err, msg) || rawArticles.length <= 1) {
        throw err;
      }

      const mid = Math.ceil(rawArticles.length / 2);
      onLog?.(
        `Batch of ${rawArticles.length} hit parse/output limit (${msg}); splitting into ${mid} + ${rawArticles.length - mid}.`
      );
      const left = await this.analyzeArticleBatch(rawArticles.slice(0, mid), onLog);
      const right = await this.analyzeArticleBatch(rawArticles.slice(mid), onLog);
      return [...left, ...right];
    }
  }

  private buildInstructionBlock(): string {
    const strategies = getTargetLanguageStrategies(TARGET_LANGUAGES);
    const languageBrief = strategies
      .map((s) => `- ${s.code} (${s.name}): ${s.promptGuidance}`)
      .join("\n");

    return `Target translation languages (in order):
${languageBrief}

CRITICAL INSTRUCTIONS FOR TRILINGUAL ALIGNMENT (apply to every article):
1. Split each paragraph into individual Finnish sentences in exact reading order.
2. For each sentence, produce \`fiSegments\` and \`translations.en\` + \`translations.ru\`:
   - Concatenating \`fiSegments.map(s => s.text).join("")\` MUST reconstruct the exact original Finnish sentence including spaces and punctuation.
   - Concatenating \`translations.en.map(s => s.text).join("")\` and \`translations.ru.map(s => s.text).join("")\` MUST produce natural, accurate English and Russian translations.
   - Select 2 to 3 useful grammatical structures per sentence (word endings like partitiivi/illatiivi/elatiivi/translatiivi/essiivi, verb patterns, participles, shortened clauses, passive forms, and linking words).
   - Tag each selected pair with a short \`spanId\` (e.g. "s1", "s2", "s3").
   - Every \`spanId\` used in \`fiSegments\` MUST also tag the corresponding phrase in BOTH \`translations.en\` AND \`translations.ru\`, AND have an entry in \`grammarAnnotations\`.
3. For \`category\`, strictly use one of: "case", "rection", "clause", "subject", "connector".
4. In \`grammarAnnotations\`, write \`explanations.en\` and \`explanations.ru\` for regular readers with NO linguistics education:
   - Write exactly two short, plain sentences in everyday language while keeping the rule accurate.
   - Sentence 1 (What happens): Describe in simple words what ending, form, or word pattern Finnish uses here, and put the official Finnish term in brackets for reference—for example \`(partitiivi)\`, \`(elatiivi)\`, \`(passiivi)\`, \`(verbirektio)\`.
   - Sentence 2 (Why & comparison): Explain in simple everyday words why Finnish chooses that form in this meaning and how English/Russian expresses the same idea, avoiding heavy jargon (avoid words like "genitive-accusative", "morphological realization", "syntactic valence", "clitic particle", "генитив-аккузатив", "тотальный объект" without plain everyday phrasing).
5. Extract 7–9 useful Finnish vocabulary items in \`vocabulary\` with both \`glosses.en\` and \`glosses.ru\`, plus \`contextTranslations.en\` and \`contextTranslations.ru\`.`;
  }

  public async simplifyExplanationsBurst(
    items: ExplanationRewriteInput[],
    onLog?: (msg: string) => void
  ): Promise<Map<number, Record<TargetLanguage, string>>> {
    if (items.length === 0) return new Map();

    try {
      const payload = await this.runSimplifyBurstCall(items, onLog);
      const result = new Map<number, Record<TargetLanguage, string>>();
      const validIds = new Set(items.map((item) => item.idx));

      for (const entry of payload.items) {
        if (
          typeof entry.idx === "number" &&
          validIds.has(entry.idx) &&
          typeof entry.en === "string" &&
          entry.en.trim().length > 0 &&
          typeof entry.ru === "string" &&
          entry.ru.trim().length > 0
        ) {
          result.set(entry.idx, {
            en: entry.en.trim(),
            ru: entry.ru.trim(),
          });
        }
      }

      const missing = items.filter((item) => !result.has(item.idx));
      if (missing.length > 0) {
        onLog?.(
          `Single burst omitted ${missing.length} annotation(s); retrying missing subset.`
        );
        const recovered = await this.simplifyExplanationsBurst(missing, onLog);
        for (const [k, v] of recovered.entries()) {
          result.set(k, v);
        }
      }

      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isSplittableBatchError(err, msg) || items.length <= 1) {
        throw err;
      }

      const mid = Math.ceil(items.length / 2);
      onLog?.(
        `Burst of ${items.length} annotations hit parse/output limit (${msg}); splitting into ${mid} + ${items.length - mid}.`
      );
      const left = await this.simplifyExplanationsBurst(items.slice(0, mid), onLog);
      const right = await this.simplifyExplanationsBurst(items.slice(mid), onLog);
      return new Map([...left.entries(), ...right.entries()]);
    }
  }

  private async runSimplifyBurstCall(
    items: ExplanationRewriteInput[],
    onLog?: (msg: string) => void
  ): Promise<SimplifyBurstPayload> {
    const ai = this.getClient();
    const compactItems = items.map((item) => ({
      idx: item.idx,
      phrase: item.finnishFeature,
      term: item.label,
      base: item.lemma,
      sentence: item.sentenceFi,
      enMatch: item.mappings.en,
      ruMatch: item.mappings.ru,
      oldEn: item.currentExplanations.en,
      oldRu: item.currentExplanations.ru,
    }));

    const prompt = `Rewrite ALL ${items.length} Finnish grammar explanations below so regular readers with NO linguistics education can understand them effortlessly, while still teaching the real Finnish rule accurately.

Rules for EVERY item (both \`en\` and \`ru\`):
1. Write exactly TWO short, plain sentences in everyday language.
2. Sentence 1 (What happens): Explain clearly what ending, word form, or pattern Finnish uses for \`phrase\`, and place the official Finnish grammar term in brackets for reference—for example \`(partitiivi)\`, \`(elatiivi)\`, \`(passiivi)\`, \`(verbirektio)\`.
3. Sentence 2 (Why & comparison): Explain in everyday words WHY Finnish uses that form in this sentence and how English/Russian expresses the same idea.
4. Avoid heavy linguistics jargon (such as "genitive-accusative", "morphological realization", "syntactic valence", "clitic particle", "participial modifier", "генитив-аккузатив", "тотальный объект", "препозиционное управление") unless explained in simple everyday terms.
5. Return one entry in \`items\` for every input \`idx\`.

Input annotations JSON:
${JSON.stringify(compactItems)}`;

    return this.generateWithModelFallback(
      "simplify-explanations",
      async (candidate) => {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: prompt,
          config: {
            systemInstruction:
              "You are a friendly Finnish language tutor translating academic grammar notes into clear, accurate everyday English and Russian for learners without linguistic training. Return strictly valid JSON matching the schema for every idx.",
            thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
            responseMimeType: "application/json",
            responseSchema: this.simplifySchema,
          },
        });

        const jsonText = (response.text ?? "").trim();
        if (!jsonText) {
          throw new Error("Empty response returned from Gemini explanation simplifier.");
        }
        const parsed = JSON.parse(jsonText) as SimplifyBurstPayload;
        if (!parsed || !Array.isArray(parsed.items)) {
          throw new Error("Simplify burst response missing items array.");
        }
        return parsed;
      },
      onLog
    );
  }

  private async runBatchCall(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void
  ): Promise<Map<number, GeminiAnalysisPayload>> {
    const ai = this.getClient();
    const articlesPrompt = rawArticles
      .map((raw, idx) => {
        const numberedParagraphs = raw.paragraphs
          .map((p, pIdx) => `[Paragraph ${pIdx}]: ${p}`)
          .join("\n");
        return `=== [Article ${idx}] ===
Source: ${raw.source} (${raw.section})
Headline (FI): ${raw.titleFi}
Paragraphs:
${numberedParagraphs}`;
      })
      .join("\n\n");

    const prompt = `Analyze ALL ${rawArticles.length} Finnish news articles below for learners reading authentic Finnish news who want clear, accurate grammar notes written in plain everyday language without academic jargon.

Return an \`articles\` array with one entry for every \`[Article N]\` (setting \`articleIndex\` to \`N\` from 0 to ${rawArticles.length - 1}).

${this.buildInstructionBlock()}

Articles to analyze:
${articlesPrompt}`;

    const batchPayload = await this.generateWithModelFallback(
      `batch-${rawArticles.length}`,
      async (candidate) => {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: prompt,
          config: {
            systemInstruction:
              "You are a friendly Finnish language tutor helping everyday learners with no linguistics background understand real Finnish news in English and Russian. Explain grammar accurately in plain everyday words with official Finnish terms in brackets. Return strictly valid JSON matching the schema for every input article.",
            thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
            responseMimeType: "application/json",
            responseSchema: this.batchSchema,
          },
        });

        const jsonText = (response.text ?? "").trim();
        if (!jsonText) {
          throw new Error("Empty response returned from Gemini batch analyzer.");
        }
        const parsed = JSON.parse(jsonText) as GeminiBatchPayload;
        if (!parsed || !Array.isArray(parsed.articles)) {
          throw new Error("Batch response missing articles array.");
        }
        return parsed;
      },
      onLog
    );

    const mapped = new Map<number, GeminiAnalysisPayload>();
    batchPayload.articles.forEach((item, arrayPos) => {
      const idx =
        typeof item.articleIndex === "number" &&
        Number.isInteger(item.articleIndex) &&
        item.articleIndex >= 0 &&
        item.articleIndex < rawArticles.length
          ? item.articleIndex
          : arrayPos;
      if (!mapped.has(idx) && idx < rawArticles.length) {
        mapped.set(idx, item);
      }
    });
    return mapped;
  }

  private async runSingleAnalysis(
    raw: RawNewsArticle,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const ai = this.getClient();
    const numberedParagraphs = raw.paragraphs
      .map((p, idx) => `[Paragraph ${idx}]: ${p}`)
      .join("\n\n");

    const prompt = `Analyze the following Finnish news article for learners reading authentic Finnish news who want clear, accurate grammar notes written in plain everyday language without academic jargon.

${this.buildInstructionBlock()}

Source: ${raw.source} (${raw.section})
Headline (FI): ${raw.titleFi}

Paragraphs:
${numberedParagraphs}`;

    const payload = await this.generateWithModelFallback(
      `single-${raw.guid.slice(0, 8)}`,
      async (candidate) => {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: prompt,
          config: {
            systemInstruction:
              "You are a friendly Finnish language tutor helping everyday learners with no linguistics background understand real Finnish news in English and Russian. Explain grammar accurately in plain everyday words with official Finnish terms in brackets. Return strictly valid JSON matching the schema.",
            thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
            responseMimeType: "application/json",
            responseSchema: this.singleSchema,
          },
        });

        const jsonText = (response.text ?? "").trim();
        if (!jsonText) {
          throw new Error("Empty response returned from Gemini linguistic analyzer.");
        }
        return JSON.parse(jsonText) as GeminiAnalysisPayload;
      },
      onLog
    );

    return this.materializeArticle(raw, payload);
  }

  private materializeArticle(
    raw: RawNewsArticle,
    payload: GeminiAnalysisPayload
  ): AnalyzedArticle {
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

  private async generateWithModelFallback<T>(
    operationLabel: string,
    fn: (candidate: GeminiModelOption) => Promise<T>,
    onLog?: (msg: string) => void
  ): Promise<T> {
    const candidates = serverConfig.geminiModels.filter(
      (opt) => !this.exhaustedModels.has(opt.model)
    );
    if (candidates.length === 0) {
      throw new Error(
        "All configured free-tier Gemini models have exhausted their daily quota for this run."
      );
    }

    let lastError: unknown;
    for (let i = 0; i < candidates.length; i += 1) {
      const candidate = candidates[i];
      const isLastCandidate = i === candidates.length - 1;
      const maxAttempts = isLastCandidate ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        await this.paceForRateLimit();
        try {
          const result = await fn(candidate);
          this.lastRequestCompletedAt = Date.now();
          if (i > 0 || candidate.model !== serverConfig.geminiModels[0]?.model) {
            onLog?.(
              `[${operationLabel}] Completed with fallback model ${candidate.model}.`
            );
          }
          return result;
        } catch (err) {
          lastError = err;
          this.lastRequestCompletedAt = Date.now();
          const msg = err instanceof Error ? err.message : String(err);

          if (isNonRetryableAuthError(msg)) {
            throw err;
          }

          if (isDailyQuotaExhausted(msg)) {
            this.exhaustedModels.add(candidate.model);
            if (!isLastCandidate) {
              const nextCandidate = candidates[i + 1];
              onLog?.(
                `[${operationLabel}] Model ${candidate.model} reached daily quota; switching to ${nextCandidate.model} for remaining requests.`
              );
              break;
            }
            throw err;
          }

          if (!isLastCandidate && isModelFallbackEligible(msg)) {
            const nextCandidate = candidates[i + 1];
            onLog?.(
              `[${operationLabel}] Model ${candidate.model} unavailable or rate-limited; falling back to ${nextCandidate.model}.`
            );
            break;
          }

          if (attempt === maxAttempts) {
            throw err;
          }

          const isRateLimit =
            msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
          const isUnavailable =
            msg.includes("503") || msg.includes("UNAVAILABLE");
          const backoffMs = isRateLimit
            ? 20_000
            : isUnavailable
              ? 15_000
              : 2_000;
          await sleep(backoffMs);
        }
      }
    }

    throw lastError;
  }
}
