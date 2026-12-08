import crypto from "node:crypto";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type GrammarUsageExample,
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
  hasCompleteUsageExamples,
  inspectSliceRecoverability,
  materializeArticle,
  sanitizeUsageExamplesPayload,
  validateMaterializedArticle,
  type GeminiAnalysisPayload,
  type GeminiBatchPayload,
  type RawUsageExamplePayload,
} from "./articleMaterializer.ts";
import {
  buildBatchLinguisticResponseSchema,
  buildLinguisticResponseSchema,
  buildRepairUsageExamplesSchema,
  buildSimplifyExplanationsSchema,
} from "./languageStrategy.ts";
import {
  BATCH_ARTICLES_JSON_CONTRACT,
  buildBatchArticlesPrompt,
  buildRepairUsageExamplesPrompt,
  buildSimplifyExplanationsPrompt,
  buildSingleArticlePrompt,
  formatArticleForPrompt,
  REPAIR_USAGE_EXAMPLES_JSON_CONTRACT,
  SIMPLIFY_JSON_CONTRACT,
  SINGLE_ARTICLE_JSON_CONTRACT,
  STATIC_ANALYSIS_SYSTEM_INSTRUCTION,
  STATIC_REPAIR_USAGE_EXAMPLES_SYSTEM_INSTRUCTION,
  STATIC_SIMPLIFY_SYSTEM_INSTRUCTION,
  type ArticleChunkContext,
  type ExplanationRewriteInput,
  type UsageExampleRepairInput,
} from "./promptTemplates.ts";
import {
  AiProviderPool,
  classifyFailureKind,
  ProviderExecutionError,
} from "./providerPool.ts";
import {
  applyStaticGrammarChecks,
  collectSimpleExplanationRepairTargets,
  sanitizeSimpleExplanationText,
} from "./staticGrammarValidator.ts";

export {
  ArticleValidationError,
  type ExplanationRewriteInput,
  type UsageExampleRepairInput,
};

export const MAX_SENTENCES_PER_BATCH = 6;
export const MAX_SENTENCES_PER_SINGLE_CALL = 6;
const LONG_ARTICLE_CHUNK_SIZE = 5;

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

interface RepairUsageExamplesBurstPayload {
  items: Array<{
    idx: number;
    usageExamples: RawUsageExamplePayload[];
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
  private readonly repairUsageExamplesSchema = buildRepairUsageExamplesSchema();

  private constructor() {}

  public static getInstance(): LinguisticAnalyzer {
    if (!LinguisticAnalyzer.instance) {
      LinguisticAnalyzer.instance = new LinguisticAnalyzer();
    }
    return LinguisticAnalyzer.instance;
  }

  private async applyPostAnalysisHygieneAndMicroRepair(
    article: AnalyzedArticle,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    let checked = applyStaticGrammarChecks(article);
    const repairTargets = collectSimpleExplanationRepairTargets(checked.article);

    if (repairTargets.length > 0) {
      onLog?.(
        `[Micro-Repair] ${checked.article.id}: ${repairTargets.length} simpleExplanations note(s) failed 2-sentence/jargon check; running single scoped rewrite.`
      );
      try {
        const rewritten = await this.simplifyExplanationsBurst(
          repairTargets.map((t) => t.input),
          onLog,
          { allowSplitRetry: false }
        );

        if (rewritten.size > 0) {
          const nextSentences = checked.article.sentences.map((sent, sIdx) => ({
            ...sent,
            grammarAnnotations: sent.grammarAnnotations.map((ann, aIdx) => {
              const target = repairTargets.find(
                (t) => t.sentenceIdx === sIdx && t.annotationIdx === aIdx
              );
              if (!target) return ann;
              const fix = rewritten.get(target.input.idx);
              if (!fix) return ann;
              const en = sanitizeSimpleExplanationText(fix.en);
              const ru = sanitizeSimpleExplanationText(fix.ru);
              if (!en || !ru) return ann;
              return {
                ...ann,
                simpleExplanations: { en, ru },
                explanations: { en, ru },
              };
            }),
          }));
          checked = applyStaticGrammarChecks({
            ...checked.article,
            sentences: nextSentences,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (classifyFailureKind(err, msg) === "daily_quota") {
          throw err;
        }
        onLog?.(
          `[Micro-Repair Warning] ${checked.article.id}: skipped rewrite (${msg}); keeping deterministic grammar checks.`
        );
      }
    }

    onLog?.(
      `[Static Check] ${checked.article.id}: attached ruleIds on ${checked.summary.ruleIdsAttached}/${checked.summary.annotationsChecked} note(s)${
        checked.summary.guardsAdjusted > 0
          ? `, adjusted ${checked.summary.guardsAdjusted} trap(s)`
          : ""
      }.`
    );
    return checked.article;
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
      return this.applyPostAnalysisHygieneAndMicroRepair(article, onLog);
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
    const finalized: AnalyzedArticle[] = [];
    for (const article of analyzed) {
      finalized.push(
        await this.applyPostAnalysisHygieneAndMicroRepair(article, onLog)
      );
    }
    return finalized;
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
          let analyzed = materializeArticle(raw, payload, expectedSentences);
          const report = inspectSliceRecoverability(
            raw,
            analyzed,
            expectedSentences
          );
          if (report.fatalErrors.length > 0) {
            throw new ArticleValidationError(report.fatalErrors[0]);
          }
          if (report.repairableSentenceIndices.length > 0) {
            throw new ArticleValidationError(
              report.repairableSentenceReasons[0] ??
                "Batch article needs sentence-level retry."
            );
          }
          if (report.missingUsageExampleTargets.length > 0) {
            analyzed = await this.repairMissingUsageExamplesOnArticle(
              analyzed,
              `batch-${i}`,
              onLog
            );
          }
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
    onLog?: (msg: string) => void,
    options: { allowSplitRetry?: boolean } = {}
  ): Promise<Map<number, Record<TargetLanguage, string>>> {
    if (items.length === 0) return new Map();
    const allowSplitRetry = options.allowSplitRetry !== false;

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

      if (allowSplitRetry) {
        const missing = items.filter((item) => !result.has(item.idx));
        if (missing.length > 0) {
          onLog?.(
            `Single burst omitted ${missing.length} annotation(s); retrying missing subset.`
          );
          const recovered = await this.simplifyExplanationsBurst(
            missing,
            onLog,
            options
          );
          for (const [k, v] of recovered.entries()) {
            result.set(k, v);
          }
        }
      }

      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!allowSplitRetry || !isSplittableBatchError(err, msg) || items.length <= 1) {
        throw err;
      }

      const mid = Math.ceil(items.length / 2);
      onLog?.(
        `Burst of ${items.length} annotations hit parse/output limit (${msg}); splitting into ${mid} + ${items.length - mid}.`
      );
      const left = await this.simplifyExplanationsBurst(
        items.slice(0, mid),
        onLog,
        options
      );
      const right = await this.simplifyExplanationsBurst(
        items.slice(mid),
        onLog,
        options
      );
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

  public async repairUsageExamplesBurst(
    items: UsageExampleRepairInput[],
    onLog?: (msg: string) => void,
    options: { allowSplitRetry?: boolean } = {}
  ): Promise<Map<number, GrammarUsageExample[]>> {
    if (items.length === 0) return new Map();
    const allowSplitRetry = options.allowSplitRetry !== false;

    try {
      const payload = await this.runRepairUsageExamplesCall(items, onLog);
      const result = new Map<number, GrammarUsageExample[]>();
      const validIds = new Set(items.map((item) => item.idx));

      for (const entry of payload.items) {
        if (typeof entry.idx !== "number" || !validIds.has(entry.idx)) continue;
        const cleaned = sanitizeUsageExamplesPayload(entry.usageExamples);
        const isComplete =
          cleaned.length > 0 &&
          cleaned.every(
            (ex) =>
              Boolean(ex.wordSteps && ex.wordSteps.length >= 2) &&
              Boolean(ex.trick?.en) &&
              Boolean(ex.trick?.ru)
          );
        if (isComplete) {
          result.set(entry.idx, cleaned);
        }
      }

      if (allowSplitRetry) {
        const missing = items.filter((item) => !result.has(item.idx));
        if (missing.length > 0 && missing.length < items.length) {
          onLog?.(
            `Usage-example repair omitted ${missing.length} annotation(s); retrying missing subset.`
          );
          const recovered = await this.repairUsageExamplesBurst(
            missing,
            onLog,
            { allowSplitRetry: false }
          );
          for (const [k, v] of recovered.entries()) {
            result.set(k, v);
          }
        }
      }

      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!allowSplitRetry || !isSplittableBatchError(err, msg) || items.length <= 1) {
        throw err;
      }

      const mid = Math.ceil(items.length / 2);
      onLog?.(
        `Usage-example repair burst of ${items.length} hit parse/output limit (${msg}); splitting into ${mid} + ${items.length - mid}.`
      );
      const left = await this.repairUsageExamplesBurst(
        items.slice(0, mid),
        onLog,
        options
      );
      const right = await this.repairUsageExamplesBurst(
        items.slice(mid),
        onLog,
        options
      );
      return new Map([...left.entries(), ...right.entries()]);
    }
  }

  private async runRepairUsageExamplesCall(
    items: UsageExampleRepairInput[],
    onLog?: (msg: string) => void
  ): Promise<RepairUsageExamplesBurstPayload> {
    const prompt = buildRepairUsageExamplesPrompt(items);
    const { result } = await this.pool.executeJson(
      {
        task: "repair-usage-examples",
        label: `repair-ex-${items.length}`,
        systemInstruction: STATIC_REPAIR_USAGE_EXAMPLES_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        responseSchema: this.repairUsageExamplesSchema,
        jsonContractHint: REPAIR_USAGE_EXAMPLES_JSON_CONTRACT,
      },
      (jsonText) => {
        const parsed = JSON.parse(jsonText) as RepairUsageExamplesBurstPayload;
        if (!parsed || !Array.isArray(parsed.items)) {
          throw new Error("Usage-example repair response missing items array.");
        }
        return parsed;
      },
      onLog
    );

    return result;
  }

  private async repairMissingUsageExamplesOnArticle(
    article: AnalyzedArticle,
    logScope: string,
    onLog?: (msg: string) => void
  ): Promise<AnalyzedArticle> {
    const targets: Array<{
      sentenceIdx: number;
      annotationIdx: number;
      input: UsageExampleRepairInput;
    }> = [];

    article.sentences.forEach((sent, sentenceIdx) => {
      const sentenceFi = sent.fiSegments.map((seg) => seg.text).join("");
      sent.grammarAnnotations.forEach((ann, annotationIdx) => {
        if (hasCompleteUsageExamples(ann)) return;
        targets.push({
          sentenceIdx,
          annotationIdx,
          input: {
            idx: targets.length,
            finnishFeature: ann.finnishFeature,
            label: ann.label,
            lemma: ann.lemma,
            sentenceFi,
            mappings: ann.mappings,
            explanationEn:
              ann.simpleExplanations?.en ?? ann.explanations.en ?? "",
            explanationRu:
              ann.simpleExplanations?.ru ?? ann.explanations.ru ?? "",
          },
        });
      });
    });

    if (targets.length === 0) return article;

    onLog?.(
      `[Micro-Repair] ${logScope}: ${targets.length} annotation(s) missing complete usageExamples/wordSteps/trick; running scoped repair.`
    );

    const repairedMap = await this.repairUsageExamplesBurst(
      targets.map((t) => t.input),
      onLog
    );

    if (repairedMap.size === 0) return article;

    return {
      ...article,
      sentences: article.sentences.map((sent, sIdx) => ({
        ...sent,
        grammarAnnotations: sent.grammarAnnotations.map((ann, aIdx) => {
          const match = targets.find(
            (t) => t.sentenceIdx === sIdx && t.annotationIdx === aIdx
          );
          if (!match) return ann;
          const fixed = repairedMap.get(match.input.idx);
          if (!fixed || fixed.length === 0) return ann;
          return {
            ...ann,
            usageExamples: fixed,
          };
        }),
      })),
    };
  }

  private async runSentenceSliceAnalysis(
    raw: RawNewsArticle,
    sliceSentences: SplitFinnishSentence[],
    shortId: string,
    minVocabOverride: number | undefined,
    onLog?: (msg: string) => void,
    chunkContext?: ArticleChunkContext,
    allowPartialRecovery = true
  ): Promise<AnalyzedArticle> {
    const prompt = buildSingleArticlePrompt(raw, sliceSentences, chunkContext);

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
        if (!allowPartialRecovery) {
          validateMaterializedArticle(raw, analyzed, sliceSentences, {
            minVocabOverride,
          });
          return { analyzed, repairableSentenceIndices: [] as number[] };
        }
        const report = inspectSliceRecoverability(
          raw,
          analyzed,
          sliceSentences,
          { minVocabOverride }
        );
        if (report.fatalErrors.length > 0) {
          throw new ArticleValidationError(report.fatalErrors[0]);
        }
        return {
          analyzed,
          repairableSentenceIndices: report.repairableSentenceIndices,
        };
      },
      onLog
    );

    let current = result.analyzed;

    if (allowPartialRecovery && result.repairableSentenceIndices.length > 0) {
      onLog?.(
        `[Slice-Repair] single-${shortId}: recovering ${result.repairableSentenceIndices.length} incomplete sentence(s) individually without discarding valid sentences.`
      );
      const nextSentences = [...current.sentences];
      for (const sIdx of result.repairableSentenceIndices) {
        const targetSentence = sliceSentences[sIdx];
        if (!targetSentence) continue;
        const repairedPart = await this.runSentenceSliceAnalysis(
          raw,
          [targetSentence],
          `${shortId}-r${targetSentence.sentenceIndex}`,
          0,
          onLog,
          chunkContext,
          false
        );
        if (repairedPart.sentences[0]) {
          nextSentences[sIdx] = repairedPart.sentences[0];
        }
      }
      current = {
        ...current,
        sentences: nextSentences,
      };
    }

    if (allowPartialRecovery) {
      current = await this.repairMissingUsageExamplesOnArticle(
        current,
        `single-${shortId}`,
        onLog
      );
    }

    validateMaterializedArticle(raw, current, sliceSentences, {
      minVocabOverride,
    });
    return current;
  }

  private extractRussianEntityTerms(
    article: AnalyzedArticle,
    maxTerms = 12
  ): string[] {
    const found: string[] = [];
    const seen = new Set<string>();
    const ruTexts = [
      article.titleTranslations.ru,
      article.leadTranslations.ru,
      ...article.sentences.map((s) =>
        s.translations.ru.map((seg) => seg.text).join("")
      ),
    ];

    for (const line of ruTexts) {
      if (!line) continue;
      // Pick uppercase acronyms (e.g. НХЛ, ЕС, США) anywhere and capitalized Cyrillic proper names mid-sentence
      const acronymMatches = line.match(/\b[А-ЯЁA-Z]{2,6}\b/g) ?? [];
      for (const tok of acronymMatches) {
        if (!seen.has(tok)) {
          seen.add(tok);
          found.push(tok);
        }
      }
      const midSentenceMatches =
        line.match(/(?<=[^.!?«“"\s]\s+)[А-ЯЁ][а-яё]{2,}(?:-[А-ЯЁ]?[а-яё]+)?/g) ??
        [];
      for (const tok of midSentenceMatches) {
        if (!seen.has(tok)) {
          seen.add(tok);
          found.push(tok);
        }
      }
      if (found.length >= maxTerms) break;
    }

    return found.slice(0, maxTerms);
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

    const totalChunks = Math.ceil(
      expectedSentences.length / LONG_ARTICLE_CHUNK_SIZE
    );
    onLog?.(
      `Long article "${raw.titleFi}" (${expectedSentences.length} sentences) split into ${totalChunks} chunks of up to ${LONG_ARTICLE_CHUNK_SIZE} sentences for complete fidelity.`
    );

    const chunkResults: AnalyzedArticle[] = [];
    const establishedEntities = new Set<string>();
    const collectedVocabLemmas = new Set<string>();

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
      const chunkContext: ArticleChunkContext | undefined =
        chunkIdx > 1
          ? {
              chunkIndex: chunkIdx,
              totalChunks,
              titleTranslations: chunkResults[0]?.titleTranslations,
              leadTranslations: chunkResults[0]?.leadTranslations,
              entityTerms: Array.from(establishedEntities).slice(0, 12),
              skipVocabulary: collectedVocabLemmas.size >= 12,
            }
          : undefined;

      const part = await this.runSentenceSliceAnalysis(
        raw,
        slice,
        `${shortId}-p${chunkIdx}`,
        start === 0 ? undefined : 0,
        onLog,
        chunkContext
      );
      chunkResults.push(part);
      for (const term of this.extractRussianEntityTerms(part)) {
        establishedEntities.add(term);
      }
      for (const item of part.vocabulary) {
        const key = item.lemma.trim().toLowerCase();
        if (key) collectedVocabLemmas.add(key);
      }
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
