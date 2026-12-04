import crypto from "node:crypto";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type TargetLanguage,
  type VocabEntry,
} from "../../src/types/linguistics.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import {
  splitArticleParagraphs,
  type SplitFinnishSentence,
} from "../utils/finnishSentences.ts";
import {
  ArticleValidationError,
  materializeArticle,
  validateMaterializedArticle,
  type GeminiAnalysisPayload,
  type GeminiBatchPayload,
} from "./articleMaterializer.ts";
import {
  buildBatchLinguisticResponseSchema,
  buildLinguisticResponseSchema,
  buildSimplifyExplanationsSchema,
} from "./languageStrategy.ts";
import {
  BATCH_ARTICLES_JSON_CONTRACT,
  buildBatchArticlesPrompt,
  buildSimplifyExplanationsPrompt,
  buildSingleArticlePrompt,
  formatArticleForPrompt,
  SIMPLIFY_JSON_CONTRACT,
  SINGLE_ARTICLE_JSON_CONTRACT,
  STATIC_ANALYSIS_SYSTEM_INSTRUCTION,
  STATIC_SIMPLIFY_SYSTEM_INSTRUCTION,
  type ExplanationRewriteInput,
} from "./promptTemplates.ts";
import { AiProviderPool, ProviderExecutionError } from "./providerPool.ts";
import { applyStaticGrammarChecks } from "./staticGrammarValidator.ts";

export { ArticleValidationError, type ExplanationRewriteInput };

export const MAX_SENTENCES_PER_BATCH = 14;
export const MAX_SENTENCES_PER_SINGLE_CALL = 20;
const LONG_ARTICLE_CHUNK_SIZE = 16;

export function packArticleBatches(
  rawArticles: ReadonlyArray<RawNewsArticle>,
  maxArticlesPerBatch: number,
  maxSentencesPerBatch = MAX_SENTENCES_PER_BATCH
): RawNewsArticle[][] {
  const safeMaxArticles = Math.max(1, maxArticlesPerBatch);
  const batches: RawNewsArticle[][] = [];
  let currentBatch: RawNewsArticle[] = [];
  let currentSentences = 0;

  for (const raw of rawArticles) {
    const sentCount = splitArticleParagraphs(raw.paragraphs, raw.leadFi).length;
    const exceedsArticleLimit = currentBatch.length >= safeMaxArticles;
    const exceedsSentenceBudget =
      currentBatch.length > 0 && currentSentences + sentCount > maxSentencesPerBatch;

    if (exceedsArticleLimit || exceedsSentenceBudget) {
      batches.push(currentBatch);
      currentBatch = [];
      currentSentences = 0;
    }

    currentBatch.push(raw);
    currentSentences += sentCount;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

interface SimplifyBurstPayload {
  items: Array<{
    idx: number;
    en: string;
    ru: string;
  }>;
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
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const jobKey = `${raw.guid}::${raw.contentHash}::${LANGUAGE_SIGNATURE}`;
    const existing = this.inflightJobs.get(jobKey);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      const article = await this.runSingleAnalysis(raw, onLog);
      const checked = applyStaticGrammarChecks(article);
      if (checked.summary.guardsAdjusted > 0) {
        onLog?.(
          `[Static Check] ${checked.article.id}: attached ruleIds on ${checked.summary.ruleIdsAttached}/${checked.summary.annotationsChecked} note(s), repaired ${checked.summary.guardsAdjusted} morphology trap(s).`
        );
      }
      return checked.article;
    })().finally(() => {
      this.inflightJobs.delete(jobKey);
    });

    this.inflightJobs.set(jobKey, promise);
    return promise;
  }

  public async analyzeArticleBatch(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle[]> {
    const analyzed = await this.analyzeArticleBatchInternal(rawArticles, onLog);
    return analyzed.map((article) => {
      const checked = applyStaticGrammarChecks(article);
      onLog?.(
        `[Static Check] ${checked.article.id}: attached ruleIds on ${checked.summary.ruleIdsAttached}/${checked.summary.annotationsChecked} note(s)${
          checked.summary.guardsAdjusted > 0
            ? `, adjusted ${checked.summary.guardsAdjusted} trap(s)`
            : ""
        }.`
      );
      return checked.article;
    });
  }

  private async analyzeArticleBatchInternal(
    rawArticles: RawNewsArticle[],
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle[]> {
    if (rawArticles.length === 0) return [];
    if (rawArticles.length === 1) {
      return [await this.runSingleAnalysis(rawArticles[0], onLog)];
    }

    const effectiveBatchSize = this.pool.getEffectiveBatchSize(rawArticles.length);
    if (effectiveBatchSize <= 1) {
      return this.runArticlesIndividually(rawArticles, onLog, false);
    }

    const inputSentencesByArticle = rawArticles.map((raw) =>
      splitArticleParagraphs(raw.paragraphs, raw.leadFi)
    );
    const totalSentences = inputSentencesByArticle.reduce(
      (sum, s) => sum + s.length,
      0
    );

    if (totalSentences > MAX_SENTENCES_PER_BATCH) {
      onLog?.(
        `Batch of ${rawArticles.length} articles has ${totalSentences} sentences (> ${MAX_SENTENCES_PER_BATCH}); packing by sentence budget.`
      );
      const packed = packArticleBatches(
        rawArticles,
        effectiveBatchSize,
        MAX_SENTENCES_PER_BATCH
      );
      if (packed.length > 1) {
        const merged: AnalyzedArticle[] = [];
        for (const subBatch of packed) {
          const part = await this.analyzeArticleBatchInternal(subBatch, onLog);
          merged.push(...part);
        }
        return merged;
      }
      return this.runArticlesIndividually(rawArticles, onLog, false);
    }

    try {
      const payloadsByIndex = await this.runBatchCall(
        rawArticles,
        inputSentencesByArticle,
        onLog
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
          const analyzed = materializeArticle(raw, payload, expectedSentences);
          validateMaterializedArticle(raw, analyzed, expectedSentences);
          results.push(analyzed);
        } catch (validationErr) {
          const reason =
            validationErr instanceof Error
              ? validationErr.message
              : String(validationErr);
          onLog?.(
            `Article "${raw.titleFi}" failed quality gate (${reason}); retrying separately.`
          );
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
          results.length > 0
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
        return this.runArticlesIndividually(rawArticles, onLog, false);
      }

      const mid = Math.ceil(rawArticles.length / 2);
      onLog?.(
        `Batch of ${rawArticles.length} hit parse/output limit (${msg}); splitting into ${mid} + ${rawArticles.length - mid}.`
      );
      return this.runSplitSubbatchesSafely(
        rawArticles.slice(0, mid),
        rawArticles.slice(mid),
        onLog
      );
    }
  }

  private async runSplitSubbatchesSafely(
    leftArticles: RawNewsArticle[],
    rightArticles: RawNewsArticle[],
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle[]> {
    const collected: AnalyzedArticle[] = [];
    let lastValidationError: ArticleValidationError | null = null;

    for (const subset of [leftArticles, rightArticles]) {
      try {
        const subsetResults = await this.analyzeArticleBatchInternal(subset, onLog);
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
    hasPriorResults = false
  ): Promise<AnalyzedArticle[]> {
    const results: AnalyzedArticle[] = [];
    let lastValidationError: ArticleValidationError | null = null;

    for (const raw of rawArticles) {
      try {
        const analyzed = await this.runSingleAnalysis(raw, onLog);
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
    const prompt = buildSimplifyExplanationsPrompt(items);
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
    articleIndex?: number
  ): string {
    return formatArticleForPrompt(raw, sentences, articleIndex);
  }

  private async runBatchCall(
    rawArticles: RawNewsArticle[],
    inputSentencesByArticle: SplitFinnishSentence[][],
    onLog?: (msg: string) => void
  ): Promise<Map<number, GeminiAnalysisPayload>> {
    const prompt = buildBatchArticlesPrompt(rawArticles, inputSentencesByArticle);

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

  private async runSentenceSliceAnalysis(
    raw: RawNewsArticle,
    sliceSentences: SplitFinnishSentence[],
    shortId: string,
    minVocabOverride: number | undefined,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const prompt = buildSingleArticlePrompt(raw, sliceSentences);

    const { result } = await this.pool.executeJson(
      {
        task: "single-article",
        label: `single-${shortId}`,
        systemInstruction: STATIC_ANALYSIS_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        responseSchema: this.singleSchema,
        jsonContractHint: SINGLE_ARTICLE_JSON_CONTRACT,
      },
      (jsonText) => {
        const payload = JSON.parse(jsonText) as GeminiAnalysisPayload;
        const analyzed = materializeArticle(raw, payload, sliceSentences);
        validateMaterializedArticle(raw, analyzed, sliceSentences, {
          minVocabOverride,
        });
        return analyzed;
      },
      onLog
    );

    return result;
  }

  private async runSingleAnalysis(
    raw: RawNewsArticle,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const expectedSentences = splitArticleParagraphs(raw.paragraphs, raw.leadFi);
    const shortId = crypto
      .createHash("md5")
      .update(raw.guid)
      .digest("hex")
      .slice(0, 8);

    if (expectedSentences.length <= MAX_SENTENCES_PER_SINGLE_CALL) {
      return this.runSentenceSliceAnalysis(
        raw,
        expectedSentences,
        shortId,
        undefined,
        onLog
      );
    }

    onLog?.(
      `Long article "${raw.titleFi}" (${expectedSentences.length} sentences) split into ${LONG_ARTICLE_CHUNK_SIZE}-sentence chunks for complete fidelity.`
    );

    const chunkResults: AnalyzedArticle[] = [];
    for (
      let start = 0;
      start < expectedSentences.length;
      start += LONG_ARTICLE_CHUNK_SIZE
    ) {
      const slice = expectedSentences.slice(
        start,
        start + LONG_ARTICLE_CHUNK_SIZE
      );
      const chunkIdx = Math.floor(start / LONG_ARTICLE_CHUNK_SIZE) + 1;
      const part = await this.runSentenceSliceAnalysis(
        raw,
        slice,
        `${shortId}-p${chunkIdx}`,
        start === 0 ? undefined : 0,
        onLog
      );
      chunkResults.push(part);
    }

    const first = chunkResults[0];
    const seenLemmas = new Set<string>();
    const mergedVocab: VocabEntry[] = [];
    for (const part of chunkResults) {
      for (const item of part.vocabulary) {
        const key = item.lemma.toLowerCase();
        if (!key || seenLemmas.has(key)) continue;
        seenLemmas.add(key);
        mergedVocab.push({
          ...item,
          id: `${first.id}-vocab-${mergedVocab.length}`,
        });
        if (mergedVocab.length >= 12) break;
      }
      if (mergedVocab.length >= 12) break;
    }

    return {
      ...first,
      sentences: chunkResults.flatMap((part) => part.sentences),
      vocabulary: mergedVocab,
    };
  }
}
