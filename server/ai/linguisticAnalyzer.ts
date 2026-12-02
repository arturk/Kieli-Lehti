import crypto from "node:crypto";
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
import { serverConfig, type HybridAnalysisMode } from "../config/env.ts";
import {
  createFinnishMorphAnalyzer,
  type BatchSentenceMorphResult,
  type FinnishMorphAnalyzer,
} from "../linguistics/analyzers/index.ts";
import {
  applyHybridModeToArticles,
  prepareBatchMorphGrounding,
} from "../linguistics/hybridPipeline.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import {
  normalizeWhitespace,
  splitArticleParagraphs,
  type SplitFinnishSentence,
} from "../utils/finnishSentences.ts";
import {
  buildBatchLinguisticResponseSchema,
  buildLinguisticResponseSchema,
  buildSimplifyExplanationsSchema,
  getTargetLanguageStrategies,
} from "./languageStrategy.ts";
import { DecisionQaValidator } from "./decisionQaValidator.ts";
import { AiProviderPool, ProviderExecutionError } from "./providerPool.ts";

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

export interface ArticleAnalysisOptions {
  /** Optional pre-LLM morphological grounding block (keyed by article guid for batches). */
  groundingBlock?: string;
  groundingBlocksByGuid?: ReadonlyMap<string, string>;
  /** Override HYBRID_ANALYSIS_MODE ("off" | "shadow" | "selective") per call. */
  hybridMode?: HybridAnalysisMode;
  /** Override FinnishMorphAnalyzer instance per call (e.g., offline evaluation/tests). */
  morphAnalyzer?: FinnishMorphAnalyzer;
}

export class ArticleValidationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ArticleValidationError";
  }
}

const VALID_CATEGORIES = new Set<GrammarCategory>([
  "case",
  "rection",
  "clause",
  "subject",
  "connector",
]);

interface RawGrammarAnnotationPayload {
  spanId: string;
  category: GrammarCategory;
  label: string;
  lemma: string;
  explanations: Record<TargetLanguage, string>;
}

interface RawSentencePayload {
  sentenceIndex: number;
  fiSegments: TextSegment[];
  translations: Record<TargetLanguage, TextSegment[]>;
  grammarAnnotations: RawGrammarAnnotationPayload[];
}

interface RawVocabPayload {
  sentenceIndex: number;
  lemma: string;
  formInArticle: string;
  partOfSpeech: string;
  morphologyNote: string;
  glosses: Record<TargetLanguage, string>;
}

interface GeminiAnalysisPayload {
  articleIndex?: number;
  titleTranslations: Record<TargetLanguage, string>;
  leadTranslations: Record<TargetLanguage, string>;
  sentences: RawSentencePayload[];
  vocabulary: RawVocabPayload[];
}

interface GeminiBatchPayload {
  articles: GeminiAnalysisPayload[];
}

const STATIC_CACHEABLE_EXAMPLE = `{
  "titleTranslations": { "en": "Finland adds new winter trains", "ru": "Финляндия запускает новые зимние поезда" },
  "leadTranslations": { "en": "Rail connections to Lapland are increasing in December.", "ru": "Железнодорожное сообщение с Лапландией расширяется в декабре." },
  "sentences": [
    {
      "sentenceIndex": 0,
      "fiSegments": [
        { "text": "Monet matkustajat ", "spanId": "s1" },
        { "text": "odottavat ", "spanId": "s2" },
        { "text": "uusia vuoroja", "spanId": "s2" },
        { "text": "." }
      ],
      "translations": {
        "en": [
          { "text": "Many passengers ", "spanId": "s1" },
          { "text": "are waiting for ", "spanId": "s2" },
          { "text": "new departures", "spanId": "s2" },
          { "text": "." }
        ],
        "ru": [
          { "text": "Многие пассажиры ", "spanId": "s1" },
          { "text": "ждут ", "spanId": "s2" },
          { "text": "новых рейсов", "spanId": "s2" },
          { "text": "." }
        ]
      },
      "grammarAnnotations": [
        {
          "spanId": "s1",
          "category": "subject",
          "label": "Monikon nominatiivi",
          "lemma": "moni matkustaja",
          "explanations": {
            "en": "Both words carry the -t plural ending (monikon nominatiivi) to mark a plural subject. Unlike English, Finnish adds the plural marker to both the quantifier and the noun.",
            "ru": "Оба слова стоят во множественном числе с окончанием -t (monikon nominatiivi), обозначая подлежащее. В отличие от русского, здесь и слово «многие», и существительное согласуются в именительном множественном."
          }
        },
        {
          "spanId": "s2",
          "category": "rection",
          "label": "Partitiivirektio",
          "lemma": "odottaa + partitiivi",
          "explanations": {
            "en": "The verb odottaa pairs with the -a/-ja partitive ending (partitiivirektio) on the thing you wait for. English uses the preposition 'for', whereas Finnish marks that relationship directly on the object.",
            "ru": "Глагол odottaa требует от объекта окончания партитива -a/-ja (partitiivirektio). В русском «ждать» управляет родительным падежом, а в финском эту роль выполняет партитив."
          }
        }
      ]
    }
  ],
  "vocabulary": [
    {
      "sentenceIndex": 0,
      "lemma": "vuoro",
      "formInArticle": "vuoroja",
      "partOfSpeech": "substantiivi",
      "morphologyNote": "gen. vuoron, mon. part. vuoroja (partitiivi)",
      "glosses": { "en": "scheduled departure, service", "ru": "рейс, отправление" }
    }
  ]
}`;

function buildStaticAnalysisSystemInstruction(): string {
  const strategies = getTargetLanguageStrategies(TARGET_LANGUAGES);
  const languageBrief = strategies
    .map((s) => `- ${s.code} (${s.name}): ${s.promptGuidance}`)
    .join("\n");

  return `You are a friendly Finnish language tutor helping everyday learners with no linguistics background understand real Finnish news in English and Russian. Return strictly valid JSON matching the response schema.

Target translation languages (in order):
${languageBrief}

CRITICAL INSTRUCTIONS FOR TRILINGUAL ALIGNMENT (apply to every article):
1. Sentences are already split and numbered [S0], [S1], ... in reading order. Return one entry in \`sentences\` for EVERY input \`[S{N}]\` with matching \`sentenceIndex: N\`. Do NOT omit, merge, or skip any sentence.
2. For each sentence:
   - Concatenating \`fiSegments.map(s => s.text).join("")\` MUST reconstruct the exact original Finnish sentence \`[S{N}]\` character-for-character (including spaces and punctuation). Keep leading/trailing spaces as plain un-tagged segments (\`{ "text": " " }\`) when possible, and do NOT tag terminal sentence punctuation (\`.\`, \`!\`, \`?\`) with a phrase's \`spanId\`.
   - Concatenating \`translations.en.map(s => s.text).join("")\` and \`translations.ru.map(s => s.text).join("")\` MUST produce natural, accurate English and Russian translations.
   - Partition almost the entire sentence into 2 to 4 meaningful, non-overlapping grammatical phrases (subject noun phrase, verb + governed noun/infinitive/complement, local case or postposition phrase, subordinate clause), leaving only bare punctuation or ungrouped glue spaces untagged. Never tag a lone verb (e.g. "kurkistaa" or "joutuvat") without the governed case noun or infinitive it pairs with.
   - Tag each selected grammatical phrase with a short \`spanId\` (e.g. "s1", "s2", "s3", "s4").
   - Every \`spanId\` used in \`fiSegments\` MUST also tag the corresponding phrase in BOTH \`translations.en\` AND \`translations.ru\`, AND have a matching entry in \`grammarAnnotations\`.
   - When Finnish word order packs words together in one block while English/Russian splits them around another clause (for example, a pre-nominal Finnish participle \`[Jokereista lähtöpassit saanut](s1) [Maxime Fortier on palaamassa](s2)\` vs. English \`[Maxime Fortier](s2), [who got his marching orders from Jokerit](s1), [is returning](s2)\`), or vice versa (such as Finnish split negation \`[ei](s1) ollut ... [kuullut](s1)\`), reuse the SAME \`spanId\` on each separated piece instead of swallowing unrelated words into another span.
   - Do NOT output \`finnishFeature\` or \`mappings\`; the caller computes those directly from your \`spanId\` segments (joining split pieces with \`...\`).
3. For \`category\`, strictly use one of: "case", "rection", "clause", "subject", "connector".
4. In \`grammarAnnotations\`, write \`explanations.en\` and \`explanations.ru\` for regular readers with NO linguistics education:
   - Write exactly two short, plain sentences in everyday language while keeping the rule accurate.
   - Sentence 1 (What happens): Describe in simple words what ending, form, or word pattern Finnish uses here, and put the official Finnish term in brackets for reference—for example \`(partitiivi)\`, \`(elatiivi)\`, \`(passiivi)\`, \`(verbirektio)\`.
   - Sentence 2 (Why & comparison): Explain in simple everyday words why Finnish chooses that form in this meaning and how English/Russian expresses the same idea, avoiding heavy academic jargon.
5. Extract 7–9 useful Finnish vocabulary items in \`vocabulary\` with \`sentenceIndex\` pointing to the \`[S{N}]\` sentence where \`formInArticle\` appears, plus \`glosses.en\` and \`glosses.ru\`. Do NOT repeat context sentences; the caller copies them from \`sentences[sentenceIndex]\`.

Reference example of the exact output structure:
${STATIC_CACHEABLE_EXAMPLE}`;
}

const STATIC_ANALYSIS_SYSTEM_INSTRUCTION = buildStaticAnalysisSystemInstruction();

const STATIC_SIMPLIFY_SYSTEM_INSTRUCTION = `You are a friendly Finnish language tutor translating academic grammar notes into clear, accurate everyday English and Russian for learners without linguistic training. Return strictly valid JSON matching the requested schema.

Example JSON output:
{
  "items": [
    {
      "idx": 0,
      "en": "The noun takes the -a ending (partitiivi) after the negative verb. Unlike English, Finnish switches objects to this partial form whenever a sentence says something did not happen.",
      "ru": "Существительное получает окончание -а (partitiivi) после отрицательного глагола. Как и родительный падеж при отрицании в русском, партитив показывает, что действие не состоялось."
    }
  ]
}`;

const SINGLE_ARTICLE_JSON_CONTRACT = `Top-level JSON object keys:
{
  "titleTranslations": { "en": string, "ru": string },
  "leadTranslations": { "en": string, "ru": string },
  "sentences": [{ "sentenceIndex": integer, "fiSegments": [{ "text": string, "spanId"?: string }], "translations": { "en": [{ "text": string, "spanId"?: string }], "ru": [{ "text": string, "spanId"?: string }] }, "grammarAnnotations": [{ "spanId": string, "category": "case"|"rection"|"clause"|"subject"|"connector", "label": string, "lemma": string, "explanations": { "en": string, "ru": string } }] }],
  "vocabulary": [{ "sentenceIndex": integer, "lemma": string, "formInArticle": string, "partOfSpeech": string, "morphologyNote": string, "glosses": { "en": string, "ru": string } }]
}`;

const BATCH_ARTICLES_JSON_CONTRACT = `Top-level JSON object key:
{
  "articles": [
    {
      "articleIndex": integer,
      "titleTranslations": { "en": string, "ru": string },
      "leadTranslations": { "en": string, "ru": string },
      "sentences": [...],
      "vocabulary": [...]
    }
  ]
}`;

const SIMPLIFY_JSON_CONTRACT = `Top-level JSON object key:
{
  "items": [{ "idx": integer, "en": string, "ru": string }]
}`;

function canonicalizeFinnishForComparison(text: string): string {
  return normalizeWhitespace(
    text
      .replace(/[”″„«»]/g, '"')
      .replace(/[’‘‚]/g, "'")
      .replace(/[–—]/g, "-")
  );
}

function splitBoundarySpacesOutsideSpans(
  segments: TextSegment[]
): TextSegment[] {
  const result: TextSegment[] = [];

  for (const seg of segments) {
    if (!seg.text) continue;
    if (!seg.spanId) {
      const prev = result[result.length - 1];
      if (prev && !prev.spanId) {
        prev.text += seg.text;
      } else {
        result.push({ text: seg.text });
      }
      continue;
    }

    const leadingMatch = seg.text.match(/^\s+/);
    const trailingMatch = seg.text.match(/\s+$/);
    const leading = leadingMatch ? leadingMatch[0] : "";
    const trailing =
      trailingMatch && trailingMatch[0].length < seg.text.length
        ? trailingMatch[0]
        : "";
    const core = seg.text.slice(leading.length, seg.text.length - trailing.length);

    if (!core) {
      const prev = result[result.length - 1];
      if (prev && !prev.spanId) {
        prev.text += seg.text;
      } else {
        result.push({ text: seg.text });
      }
      continue;
    }

    if (leading) {
      const prev = result[result.length - 1];
      if (prev && !prev.spanId) {
        prev.text += leading;
      } else {
        result.push({ text: leading });
      }
    }

    result.push({ text: core, spanId: seg.spanId });

    if (trailing) {
      result.push({ text: trailing });
    }
  }

  return result;
}

function repairSegmentJoinSpacing(
  segments: TextSegment[],
  expectedFi: string
): TextSegment[] {
  const nonEmpty = segments.filter((seg) => seg.text.length > 0);
  const expectedNorm = normalizeWhitespace(expectedFi);
  const expectedCanon = canonicalizeFinnishForComparison(expectedNorm);
  const joinedCanon = canonicalizeFinnishForComparison(
    normalizeWhitespace(nonEmpty.map((s) => s.text).join(""))
  );

  if (joinedCanon === expectedCanon) {
    return splitBoundarySpacesOutsideSpans(nonEmpty);
  }
  if (joinedCanon.replace(/\s+/g, "") !== expectedCanon.replace(/\s+/g, "")) {
    return splitBoundarySpacesOutsideSpans(nonEmpty);
  }

  const repaired: TextSegment[] = [];
  let expPos = 0;

  for (let i = 0; i < nonEmpty.length; i += 1) {
    const seg = nonEmpty[i];
    const segNonSpaceLen = canonicalizeFinnishForComparison(seg.text).replace(
      /\s+/g,
      ""
    ).length;

    let sawWhitespaceBeforeSeg = false;
    while (expPos < expectedNorm.length && /\s/.test(expectedNorm[expPos])) {
      sawWhitespaceBeforeSeg = true;
      expPos += 1;
    }

    if (i > 0 && sawWhitespaceBeforeSeg) {
      const prev = repaired[repaired.length - 1];
      if (prev && !/\s$/.test(prev.text) && !/^\s/.test(seg.text)) {
        repaired.push({ text: " " });
      }
    }

    const sliceStart = expPos;
    let matched = 0;
    while (expPos < expectedNorm.length && matched < segNonSpaceLen) {
      if (!/\s/.test(expectedNorm[expPos])) {
        matched += 1;
      }
      expPos += 1;
    }
    const expectedSlice = expectedNorm.slice(sliceStart, expPos);
    const segTextNorm = normalizeWhitespace(seg.text);
    const needsInternalSpaceFix =
      expectedSlice.length > 0 &&
      canonicalizeFinnishForComparison(segTextNorm) !==
        canonicalizeFinnishForComparison(expectedSlice);

    repaired.push(
      seg.spanId
        ? {
            text: needsInternalSpaceFix ? expectedSlice : seg.text,
            spanId: seg.spanId,
          }
        : { text: needsInternalSpaceFix ? expectedSlice : seg.text }
    );
  }

  return splitBoundarySpacesOutsideSpans(repaired);
}

function repairTranslationJoinSpacing(segments: TextSegment[]): TextSegment[] {
  const nonEmpty = segments.filter((seg) => seg.text.length > 0);
  const repaired: TextSegment[] = [];

  for (let i = 0; i < nonEmpty.length; i += 1) {
    const seg = nonEmpty[i];
    if (i > 0) {
      const prev = repaired[repaired.length - 1];
      if (
        prev &&
        !/\s$/.test(prev.text) &&
        !/^\s/.test(seg.text) &&
        !/^[,.;:!?%)\]"'’”»\-–—/]/.test(seg.text) &&
        !/[(\["'‘“«\-–—/]$/.test(prev.text)
      ) {
        repaired.push({ text: " " });
      }
    }
    repaired.push(seg);
  }

  return splitBoundarySpacesOutsideSpans(repaired);
}

function sanitizeSegments(
  segments: TextSegment[],
  validSpanIds: Set<string>
): TextSegment[] {
  const mapped = segments
    .filter((seg) => typeof seg.text === "string" && seg.text.length > 0)
    .map((seg) => {
      if (seg.spanId && validSpanIds.has(seg.spanId)) {
        return { text: seg.text, spanId: seg.spanId };
      }
      return { text: seg.text };
    });

  const nonPunctSpanIds = new Set<string>();
  for (const seg of mapped) {
    if (seg.spanId && !/^[.!?]+$/.test(seg.text.trim())) {
      nonPunctSpanIds.add(seg.spanId);
    }
  }

  return mapped.map((seg, idx) => {
    if (
      idx === mapped.length - 1 &&
      seg.spanId &&
      /^[.!?]+$/.test(seg.text.trim()) &&
      nonPunctSpanIds.has(seg.spanId)
    ) {
      return { text: seg.text };
    }
    return seg;
  });
}

function extractSpanPhrase(segments: TextSegment[], spanId: string): string {
  const runs: string[] = [];
  let currentRun = "";

  for (const seg of segments) {
    if (seg.spanId === spanId) {
      currentRun += seg.text;
    } else if (currentRun.trim().length > 0) {
      runs.push(currentRun.trim());
      currentRun = "";
    } else {
      currentRun = "";
    }
  }

  if (currentRun.trim().length > 0) {
    runs.push(currentRun.trim());
  }

  return normalizeWhitespace(runs.join(" ... "));
}

function resolveSentenceForVocab(
  vocabItem: RawVocabPayload,
  sentences: AlignedSentence[],
  sentenceTextCache: string[]
): AlignedSentence | undefined {
  if (
    Number.isInteger(vocabItem.sentenceIndex) &&
    vocabItem.sentenceIndex >= 0 &&
    vocabItem.sentenceIndex < sentences.length
  ) {
    return sentences[vocabItem.sentenceIndex];
  }

  const formNeedle = (vocabItem.formInArticle ?? "").trim().toLowerCase();
  if (formNeedle) {
    const matchedIdx = sentenceTextCache.findIndex((text) =>
      text.toLowerCase().includes(formNeedle)
    );
    if (matchedIdx >= 0) {
      return sentences[matchedIdx];
    }
  }

  const lemmaNeedle = (vocabItem.lemma ?? "").trim().toLowerCase();
  if (lemmaNeedle.length >= 4) {
    const stem = lemmaNeedle.slice(0, Math.min(lemmaNeedle.length, 5));
    const matchedIdx = sentenceTextCache.findIndex((text) =>
      text.toLowerCase().includes(stem)
    );
    if (matchedIdx >= 0) {
      return sentences[matchedIdx];
    }
  }

  return sentences[0];
}

function isSplittableBatchError(err: unknown, msg: string): boolean {
  if (
    err instanceof ProviderExecutionError ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("not configured") ||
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
    err instanceof ArticleValidationError ||
    err instanceof SyntaxError ||
    msg.includes("Empty response") ||
    msg.includes("Empty JSON content") ||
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
  private readonly pool = AiProviderPool.getInstance();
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

  public analyzeArticle(
    raw: RawNewsArticle,
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle> {
    const hybridMode = options?.hybridMode ?? serverConfig.hybridAnalysisMode;
    const explicitGroundingBlock =
      options?.groundingBlock ?? options?.groundingBlocksByGuid?.get(raw.guid);
    const hasCustomMorph = Boolean(options?.morphAnalyzer);
    const jobKey = `${raw.guid}::${raw.contentHash}::${LANGUAGE_SIGNATURE}::${hybridMode}::${explicitGroundingBlock ? "grounded" : "auto"}::${hasCustomMorph ? "custom" : "cfg"}`;
    const existing = this.inflightJobs.get(jobKey);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      const morphAnalyzer =
        options?.morphAnalyzer ?? createFinnishMorphAnalyzer();
      let groundingBlock = explicitGroundingBlock;
      let preloadedMorph: BatchSentenceMorphResult | undefined;

      if (hybridMode === "selective") {
        const prepared = await prepareBatchMorphGrounding(
          [raw],
          morphAnalyzer,
          onLog
        );
        preloadedMorph = prepared.morphBatch;
        if (!groundingBlock) {
          groundingBlock = prepared.groundingBlocksByGuid.get(raw.guid);
        }
      }

      const effectiveOptions: ArticleAnalysisOptions | undefined = groundingBlock
        ? { ...options, groundingBlock }
        : options;

      const article = await this.runSingleAnalysis(
        raw,
        undefined,
        onLog,
        groundingBlock
      );
      const [checked] = await this.runDecisionsQaAndTargetedRepair(
        [article],
        [raw],
        onLog,
        effectiveOptions
      );

      if (hybridMode === "off") {
        return checked;
      }

      const [finalized] = await applyHybridModeToArticles(
        [checked],
        hybridMode,
        morphAnalyzer,
        preloadedMorph,
        onLog
      );
      return finalized;
    })().finally(() => {
      this.inflightJobs.delete(jobKey);
    });

    this.inflightJobs.set(jobKey, promise);
    return promise;
  }

  public async analyzeArticleBatch(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle[]> {
    const hybridMode = options?.hybridMode ?? serverConfig.hybridAnalysisMode;
    const morphAnalyzer =
      options?.morphAnalyzer ?? createFinnishMorphAnalyzer();

    let effectiveOptions = options;
    let preloadedMorph: BatchSentenceMorphResult | undefined;

    if (hybridMode === "selective" && rawArticles.length > 0) {
      const prepared = await prepareBatchMorphGrounding(
        rawArticles,
        morphAnalyzer,
        onLog
      );
      preloadedMorph = prepared.morphBatch;

      const mergedGrounding = new Map(prepared.groundingBlocksByGuid);
      if (options?.groundingBlocksByGuid) {
        for (const [guid, block] of options.groundingBlocksByGuid.entries()) {
          mergedGrounding.set(guid, block);
        }
      }
      effectiveOptions = {
        ...options,
        groundingBlocksByGuid: mergedGrounding,
      };
    }

    const analyzed = await this.analyzeArticleBatchInternal(
      rawArticles,
      onLog,
      effectiveOptions
    );
    const qaChecked = await this.runDecisionsQaAndTargetedRepair(
      analyzed,
      rawArticles,
      onLog,
      effectiveOptions
    );

    if (hybridMode === "off") {
      return qaChecked;
    }

    return applyHybridModeToArticles(
      qaChecked,
      hybridMode,
      morphAnalyzer,
      preloadedMorph,
      onLog
    );
  }

  private async analyzeArticleBatchInternal(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle[]> {
    if (rawArticles.length === 0) return [];
    if (rawArticles.length === 1) {
      const only = rawArticles[0];
      const groundingBlock =
        options?.groundingBlock ?? options?.groundingBlocksByGuid?.get(only.guid);
      return [await this.runSingleAnalysis(only, undefined, onLog, groundingBlock)];
    }

    const effectiveBatchSize = this.pool.getEffectiveBatchSize(rawArticles.length);
    if (effectiveBatchSize <= 1) {
      return this.runArticlesIndividually(rawArticles, onLog, false, options);
    }

    const inputSentencesByArticle = rawArticles.map((raw) =>
      splitArticleParagraphs(raw.paragraphs, raw.leadFi)
    );

    try {
      const payloadsByIndex = await this.runBatchCall(
        rawArticles,
        inputSentencesByArticle,
        onLog,
        options
      );
      const results: AnalyzedArticle[] = [];
      const needsRetry: RawNewsArticle[] = [];

      for (let i = 0; i < rawArticles.length; i += 1) {
        const raw = rawArticles[i];
        const expectedSentences = inputSentencesByArticle[i];
        const payload = payloadsByIndex.get(i);

        if (!payload) {
          needsRetry.push(raw);
          continue;
        }

        try {
          const analyzed = this.materializeArticle(raw, payload, expectedSentences);
          this.validateMaterializedArticle(raw, analyzed, expectedSentences);
          results.push(analyzed);
        } catch (validationErr) {
          const reason =
            validationErr instanceof Error
              ? validationErr.message
              : String(validationErr);
          onLog?.(`Article "${raw.titleFi}" failed quality gate (${reason}); retrying separately.`);
          needsRetry.push(raw);
        }
      }

      if (needsRetry.length > 0) {
        onLog?.(
          `Retrying ${needsRetry.length} article(s) individually after batch omission/validation check.`
        );
        const recovered = await this.runArticlesIndividually(
          needsRetry,
          onLog,
          results.length > 0,
          options
        );
        results.push(...recovered);
      }

      return results;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isSplittableBatchError(err, msg) || rawArticles.length <= 1) {
        throw err;
      }

      const nextEffectiveSize = this.pool.getEffectiveBatchSize(rawArticles.length);
      if (nextEffectiveSize <= 1) {
        onLog?.(
          `Batch of ${rawArticles.length} hit output/parse limit (${msg}); switching remaining articles to 1-by-1 mode.`
        );
        return this.runArticlesIndividually(rawArticles, onLog, false, options);
      }

      const mid = Math.ceil(rawArticles.length / 2);
      onLog?.(
        `Batch of ${rawArticles.length} hit parse/output limit (${msg}); splitting into ${mid} + ${rawArticles.length - mid}.`
      );
      return this.runSplitSubbatchesSafely(
        rawArticles.slice(0, mid),
        rawArticles.slice(mid),
        onLog,
        options
      );
    }
  }

  private async runSplitSubbatchesSafely(
    leftArticles: RawNewsArticle[],
    rightArticles: RawNewsArticle[],
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle[]> {
    const collected: AnalyzedArticle[] = [];
    let lastValidationError: ArticleValidationError | null = null;

    for (const subset of [leftArticles, rightArticles]) {
      try {
        const subsetResults = await this.analyzeArticleBatchInternal(subset, onLog, options);
        collected.push(...subsetResults);
      } catch (err) {
        if (err instanceof ArticleValidationError) {
          lastValidationError = err;
          onLog?.(`Skipped invalid subset article(s) (${err.message}).`);
          continue;
        }
        throw err;
      }
    }

    if (collected.length === 0 && lastValidationError) {
      throw lastValidationError;
    }
    return collected;
  }

  private async runArticlesIndividually(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void,
    hasPriorResults = false,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle[]> {
    const results: AnalyzedArticle[] = [];
    let lastValidationError: ArticleValidationError | null = null;

    for (const raw of rawArticles) {
      try {
        const groundingBlock =
          options?.groundingBlock ?? options?.groundingBlocksByGuid?.get(raw.guid);
        const analyzed = await this.runSingleAnalysis(raw, undefined, onLog, groundingBlock);
        results.push(analyzed);
      } catch (err) {
        if (err instanceof ArticleValidationError) {
          lastValidationError = err;
          onLog?.(
            `Skipped "${raw.titleFi}" after validation failure (${err.message}).`
          );
          continue;
        }
        throw err;
      }
    }

    if (results.length === 0 && !hasPriorResults && lastValidationError) {
      throw lastValidationError;
    }
    return results;
  }

  private async runDecisionsQaAndTargetedRepair(
    articles: AnalyzedArticle[],
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<AnalyzedArticle[]> {
    if (articles.length === 0) return articles;

    const qa = DecisionQaValidator.getInstance();
    if (qa.isDisabled()) {
      return articles;
    }

    const qaResults = await qa.evaluateArticles(articles, onLog);
    if (qaResults.size === 0) {
      return articles;
    }

    const rawByGuid = new Map(rawArticles.map((raw) => [raw.guid, raw]));
    const updatedArticles: AnalyzedArticle[] = [];

    for (const article of articles) {
      const check = qaResults.get(article.id);
      if (!check || check.passed) {
        updatedArticles.push(article);
        continue;
      }

      const raw = rawByGuid.get(article.guid);
      if (!raw) {
        updatedArticles.push(article);
        continue;
      }

      onLog?.(
        `[Decisions QA] Flagged "${article.titleFi}": ${check.issues.join(", ")}. Running 1 targeted repair.`
      );

      try {
        const qaHint = `Focus carefully on sentence(s) ${check.flaggedSentenceIndices
          .map((idx) => `[S${idx}]`)
          .join(", ")}: verify accurate case/direction translation in English and Russian and ensure every spanId phrase matches grammatically across all three languages.`;
        const groundingBlock =
          options?.groundingBlock ?? options?.groundingBlocksByGuid?.get(raw.guid);
        const repaired = await this.runSingleAnalysis(raw, qaHint, onLog, groundingBlock);

        if (!qa.isDisabled()) {
          const recheckMap = await qa.evaluateArticles([repaired], onLog);
          const recheck = recheckMap.get(repaired.id);
          if (recheck && !recheck.passed && recheck.averageScore < check.averageScore) {
            onLog?.(
              `[Decisions QA] Kept original "${article.titleFi}" (score ${check.averageScore.toFixed(2)} >= repair ${recheck.averageScore.toFixed(2)}).`
            );
            updatedArticles.push(article);
            continue;
          }
        }

        onLog?.(`[Decisions QA] Applied repaired analysis for "${article.titleFi}".`);
        updatedArticles.push(repaired);
      } catch (repairErr) {
        const msg =
          repairErr instanceof Error ? repairErr.message : String(repairErr);
        onLog?.(
          `[Decisions QA] Repair skipped (${msg}); keeping structurally validated article "${article.titleFi}".`
        );
        updatedArticles.push(article);
      }
    }

    return updatedArticles;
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
5. Return a JSON object with \`items\` containing one entry for every input \`idx\`.

Input annotations JSON:
${JSON.stringify(compactItems)}`;

    const { result } = await this.pool.executeJson(
      {
        task: "simplify-explanations",
        label: `simplify-${items.length}`,
        systemInstruction: STATIC_SIMPLIFY_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        responseSchema: this.simplifySchema,
        jsonContractHint: SIMPLIFY_JSON_CONTRACT,
      },
      (jsonText) => {
        const parsed = JSON.parse(jsonText) as SimplifyBurstPayload;
        if (!parsed || !Array.isArray(parsed.items)) {
          throw new Error("Simplify burst response missing items array.");
        }
        return parsed;
      },
      onLog
    );

    return result;
  }

  public formatArticleForPrompt(
    raw: RawNewsArticle,
    sentences: SplitFinnishSentence[],
    articleIndex?: number,
    groundingBlock?: string
  ): string {
    const header =
      typeof articleIndex === "number"
        ? `=== [Article ${articleIndex}] ===`
        : "=== [Article] ===";
    const numberedSentences = sentences
      .map((s) => `[S${s.sentenceIndex}]: ${s.text}`)
      .join("\n");
    const trimmedGrounding = groundingBlock?.trim();

    return `${header}
Source: ${raw.source} (${raw.section})
Headline (FI): ${raw.titleFi}
Lead (FI): ${raw.leadFi}
Sentences (return exact sentenceIndex S0..S${Math.max(0, sentences.length - 1)}):
${numberedSentences}${trimmedGrounding ? `\n\n${trimmedGrounding}` : ""}`;
  }

  private async runBatchCall(
    rawArticles: RawNewsArticle[],
    inputSentencesByArticle: SplitFinnishSentence[][],
    onLog?: (msg: string) => void,
    options?: ArticleAnalysisOptions
  ): Promise<Map<number, GeminiAnalysisPayload>> {
    const articlesPrompt = rawArticles
      .map((raw, idx) =>
        this.formatArticleForPrompt(
          raw,
          inputSentencesByArticle[idx],
          idx,
          options?.groundingBlocksByGuid?.get(raw.guid)
        )
      )
      .join("\n\n");

    const prompt = `Analyze ALL ${rawArticles.length} Finnish news articles below. Return a JSON object with an \`articles\` array containing one complete entry for every \`[Article N]\` (setting \`articleIndex\` to \`N\` from 0 to ${rawArticles.length - 1}) and every pre-split \`[S{N}]\` sentence included in full.

Articles to analyze:
${articlesPrompt}`;

    const { result: batchPayload } = await this.pool.executeJson(
      {
        task: "batch-articles",
        label: `batch-${rawArticles.length}`,
        systemInstruction: STATIC_ANALYSIS_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        responseSchema: this.batchSchema,
        jsonContractHint: BATCH_ARTICLES_JSON_CONTRACT,
      },
      (jsonText) => {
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
    qaHint?: string,
    onLog?: (msg: string) => void,
    groundingBlock?: string
  ): Promise<AnalyzedArticle> {
    const expectedSentences = splitArticleParagraphs(raw.paragraphs, raw.leadFi);
    const articleBlock = this.formatArticleForPrompt(
      raw,
      expectedSentences,
      undefined,
      groundingBlock
    );
    const hintBlock = qaHint ? `\nQuality review note: ${qaHint}\n` : "";
    const shortId = crypto
      .createHash("md5")
      .update(raw.guid)
      .digest("hex")
      .slice(0, 8);

    const prompt = `Analyze the single Finnish news article below and return one complete JSON object containing every pre-split \`[S{N}]\` sentence in full.
${hintBlock}
Article to analyze:
${articleBlock}`;

    const { result } = await this.pool.executeJson(
      {
        task: "single-article",
        label: qaHint ? `qa-repair-${shortId}` : `single-${shortId}`,
        systemInstruction: STATIC_ANALYSIS_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        responseSchema: this.singleSchema,
        jsonContractHint: SINGLE_ARTICLE_JSON_CONTRACT,
        maxAttempts: qaHint ? 1 : undefined,
      },
      (jsonText) => {
        const payload = JSON.parse(jsonText) as GeminiAnalysisPayload;
        const analyzed = this.materializeArticle(raw, payload, expectedSentences);
        this.validateMaterializedArticle(raw, analyzed, expectedSentences);
        return analyzed;
      },
      onLog
    );

    return result;
  }

  private materializeArticle(
    raw: RawNewsArticle,
    payload: GeminiAnalysisPayload,
    expectedSentences: SplitFinnishSentence[]
  ): AnalyzedArticle {
    const articleId = crypto.createHash("md5").update(raw.guid).digest("hex").slice(0, 12);

    const rawSentencesByIndex = new Map<number, RawSentencePayload>();
    (payload.sentences ?? []).forEach((sent, fallbackIdx) => {
      const idx =
        typeof sent.sentenceIndex === "number" && Number.isInteger(sent.sentenceIndex)
          ? sent.sentenceIndex
          : fallbackIdx;
      if (!rawSentencesByIndex.has(idx)) {
        rawSentencesByIndex.set(idx, sent);
      }
    });

    const orderedPayloads: Array<{
      expected: SplitFinnishSentence;
      sent: RawSentencePayload;
    }> = [];

    for (const expected of expectedSentences) {
      const matched = rawSentencesByIndex.get(expected.sentenceIndex);
      if (matched) {
        orderedPayloads.push({ expected, sent: matched });
      }
    }

    const sentences: AlignedSentence[] = orderedPayloads.map(({ expected, sent }) => {
      const fiSegmentsRaw = sent.fiSegments ?? [];
      const enSegmentsRaw = sent.translations?.en ?? [];
      const ruSegmentsRaw = sent.translations?.ru ?? [];

      const fiSpanIds = new Set(
        fiSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
      );
      const enSpanIds = new Set(
        enSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
      );
      const ruSpanIds = new Set(
        ruSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
      );

      const candidateSpanIds = new Set<string>();
      for (const ann of sent.grammarAnnotations ?? []) {
        if (
          ann.spanId &&
          fiSpanIds.has(ann.spanId) &&
          enSpanIds.has(ann.spanId) &&
          ruSpanIds.has(ann.spanId)
        ) {
          candidateSpanIds.add(ann.spanId);
        }
      }

      const sanitizedFi = sanitizeSegments(fiSegmentsRaw, candidateSpanIds);
      const sanitizedEn = sanitizeSegments(enSegmentsRaw, candidateSpanIds);
      const sanitizedRu = sanitizeSegments(ruSegmentsRaw, candidateSpanIds);

      const annotationsMap = new Map<string, GrammarAnnotation>();
      for (const ann of sent.grammarAnnotations ?? []) {
        if (!candidateSpanIds.has(ann.spanId)) continue;

        const finnishFeature = extractSpanPhrase(sanitizedFi, ann.spanId);
        const enMapping = extractSpanPhrase(sanitizedEn, ann.spanId);
        const ruMapping = extractSpanPhrase(sanitizedRu, ann.spanId);
        if (!finnishFeature || !enMapping || !ruMapping) continue;

        const category: GrammarCategory = VALID_CATEGORIES.has(ann.category)
          ? ann.category
          : "case";

        annotationsMap.set(ann.spanId, {
          spanId: ann.spanId,
          category,
          label: (ann.label ?? "").trim(),
          lemma: (ann.lemma ?? "").trim(),
          finnishFeature,
          mappings: {
            en: enMapping,
            ru: ruMapping,
          },
          explanations: {
            en: (ann.explanations?.en ?? "").trim(),
            ru: (ann.explanations?.ru ?? "").trim(),
          },
        });
      }

      const validSpanIds = new Set(annotationsMap.keys());
      const finalFiSegments = repairSegmentJoinSpacing(
        sanitizeSegments(sanitizedFi, validSpanIds),
        expected.text
      );
      const finalEnSegments = repairTranslationJoinSpacing(
        sanitizeSegments(sanitizedEn, validSpanIds)
      );
      const finalRuSegments = repairTranslationJoinSpacing(
        sanitizeSegments(sanitizedRu, validSpanIds)
      );
      return {
        id: `${articleId}-sent-${expected.sentenceIndex}`,
        paragraphIndex: expected.paragraphIndex,
        fiSegments: finalFiSegments,
        translations: {
          en: finalEnSegments,
          ru: finalRuSegments,
        },
        grammarAnnotations: Array.from(annotationsMap.values()),
      };
    });

    const sentenceFiTexts = sentences.map((s) =>
      s.fiSegments.map((seg) => seg.text).join("")
    );

    const vocabulary: VocabEntry[] = (payload.vocabulary ?? []).map((item, idx) => {
      const contextSent = resolveSentenceForVocab(item, sentences, sentenceFiTexts);
      const contextFi = contextSent
        ? contextSent.fiSegments.map((seg) => seg.text).join("").trim()
        : "";
      const contextEn = contextSent
        ? contextSent.translations.en.map((seg) => seg.text).join("").trim()
        : "";
      const contextRu = contextSent
        ? contextSent.translations.ru.map((seg) => seg.text).join("").trim()
        : "";

      return {
        id: `${articleId}-vocab-${idx}`,
        lemma: (item.lemma ?? "").trim(),
        formInArticle: (item.formInArticle ?? "").trim(),
        partOfSpeech: (item.partOfSpeech ?? "").trim(),
        morphologyNote: (item.morphologyNote ?? "").trim(),
        glosses: {
          en: (item.glosses?.en ?? "").trim(),
          ru: (item.glosses?.ru ?? "").trim(),
        },
        contextFi,
        contextTranslations: {
          en: contextEn,
          ru: contextRu,
        },
      };
    });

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
        en: (payload.titleTranslations?.en ?? "").trim(),
        ru: (payload.titleTranslations?.ru ?? "").trim(),
      },
      url: raw.url,
      publishedAt: raw.publishedAt,
      analyzedAt: new Date().toISOString(),
      leadFi: raw.leadFi,
      leadTranslations: {
        en: (payload.leadTranslations?.en ?? "").trim(),
        ru: (payload.leadTranslations?.ru ?? "").trim(),
      },
      readingMinutes,
      sentences,
      vocabulary,
    };
  }

  private validateMaterializedArticle(
    raw: RawNewsArticle,
    article: AnalyzedArticle,
    expectedSentences: SplitFinnishSentence[]
  ): void {
    if (!article.titleTranslations.en || !article.titleTranslations.ru) {
      throw new ArticleValidationError("Missing headline translation(s).");
    }

    if (
      raw.leadFi.trim().length > 0 &&
      (!article.leadTranslations.en || !article.leadTranslations.ru)
    ) {
      throw new ArticleValidationError("Missing lead translation(s).");
    }

    if (expectedSentences.length === 0) {
      throw new ArticleValidationError("Article has no split input sentences.");
    }

    if (article.sentences.length !== expectedSentences.length) {
      throw new ArticleValidationError(
        `Sentence count mismatch: expected ${expectedSentences.length}, got ${article.sentences.length}.`
      );
    }

    let annotatedSentenceCount = 0;

    for (let i = 0; i < article.sentences.length; i += 1) {
      const sent = article.sentences[i];
      const expected = expectedSentences[i];

      const reconstructedCanon = canonicalizeFinnishForComparison(
        sent.fiSegments.map((s) => s.text).join("")
      );
      const expectedCanon = canonicalizeFinnishForComparison(expected.text);

      if (
        reconstructedCanon !== expectedCanon &&
        reconstructedCanon.replace(/\s+/g, "") !== expectedCanon.replace(/\s+/g, "")
      ) {
        throw new ArticleValidationError(
          `Sentence S${expected.sentenceIndex} Finnish text mismatch.`
        );
      }

      const enText = normalizeWhitespace(
        sent.translations.en.map((s) => s.text).join("")
      );
      const ruText = normalizeWhitespace(
        sent.translations.ru.map((s) => s.text).join("")
      );
      if (!enText || !ruText) {
        throw new ArticleValidationError(
          `Sentence S${expected.sentenceIndex} missing English or Russian translation.`
        );
      }

      for (const ann of sent.grammarAnnotations) {
        if (
          !ann.label ||
          !ann.lemma ||
          !ann.finnishFeature ||
          !ann.mappings.en ||
          !ann.mappings.ru ||
          !ann.explanations.en ||
          !ann.explanations.ru
        ) {
          throw new ArticleValidationError(
            `Sentence S${expected.sentenceIndex} has incomplete grammar annotation (${ann.spanId}).`
          );
        }
      }

      if (sent.grammarAnnotations.length > 0) {
        annotatedSentenceCount += 1;
      }
    }

    const minAnnotatedSentences = Math.max(
      1,
      Math.floor(article.sentences.length * 0.6)
    );
    if (annotatedSentenceCount < minAnnotatedSentences) {
      throw new ArticleValidationError(
        `Insufficient aligned grammar annotations: ${annotatedSentenceCount}/${article.sentences.length} sentences annotated.`
      );
    }

    const minVocab = Math.min(5, Math.max(3, article.sentences.length));
    if (article.vocabulary.length < minVocab) {
      throw new ArticleValidationError(
        `Too few vocabulary items: ${article.vocabulary.length} < ${minVocab}.`
      );
    }

    for (const vocab of article.vocabulary) {
      if (
        !vocab.lemma ||
        !vocab.formInArticle ||
        !vocab.glosses.en ||
        !vocab.glosses.ru ||
        !vocab.contextFi ||
        !vocab.contextTranslations.en ||
        !vocab.contextTranslations.ru
      ) {
        throw new ArticleValidationError(
          `Incomplete vocabulary entry (${vocab.lemma || "unknown"}).`
        );
      }
    }
  }
}
