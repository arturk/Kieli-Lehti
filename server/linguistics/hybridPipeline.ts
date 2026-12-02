import crypto from "node:crypto";
import type {
  AlignedSentence,
  AnalysisProvenance,
  AnalyzedArticle,
  AnalyzedToken,
  GrammarAnnotation,
  SentenceLinguisticAnalysis,
  VerificationStatus,
  VocabEntry,
} from "../../src/types/linguistics.ts";
import {
  isValidTokenSpan,
  reconstructFinnishSentenceText,
  validateArticleAnalysis,
} from "../../src/utils/articleSchema.ts";
import type { HybridAnalysisMode } from "../config/env.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import { splitArticleParagraphs } from "../utils/finnishSentences.ts";
import type {
  BatchSentenceMorphResult,
  FinnishMorphAnalyzer,
  SentenceMorphInput,
} from "./analyzers/types.ts";
import {
  evaluateSentenceRules,
  RULE_SET_VERSION,
  verifyAnalyzedArticle,
} from "./grammar/index.ts";
import { buildArticleGroundingPromptBlock } from "./groundingPrompt.ts";
import type {
  ArticleVerificationReport,
  GrammarAnnotationVerification,
  RuleEvaluationResult,
  RuleEvaluationState,
} from "./grammar/types.ts";
import {
  renderContradictionRepairExplanations,
  renderRuleTemplateExplanations,
} from "./templates/index.ts";

export interface HybridPipelineOptions {
  enableRuleTemplates?: boolean;
  repairContradictions?: boolean;
}

export interface AnnotationAuditItem {
  articleId: string;
  sentenceId: string;
  spanId: string;
  finnishFeature: string;
  verificationStatus: VerificationStatus;
  ruleState: RuleEvaluationState | "no_matching_rule";
  matchedRuleId?: string;
  provenance: AnalysisProvenance;
  repairedFields: string[];
  templateApplied: boolean;
}

export interface VocabAuditItem {
  articleId: string;
  vocabId: string;
  formInArticle: string;
  verificationStatus: VerificationStatus;
  provenance: AnalysisProvenance;
  repairedFields: string[];
}

export interface HybridPipelineResult {
  article: AnalyzedArticle;
  applied: boolean;
  fallbackReason?: string;
  verificationReport?: ArticleVerificationReport;
  annotationAudits: AnnotationAuditItem[];
  vocabAudits: VocabAuditItem[];
  outcomeCounts: {
    grammar: Record<VerificationStatus, number>;
    vocab: Record<VerificationStatus, number>;
    rules: Record<RuleEvaluationState, number>;
    templatesRendered: number;
  };
  schemaValidation: {
    valid: boolean;
    errors: string[];
  };
}

function emptyStatusCounts(): Record<VerificationStatus, number> {
  return {
    verified: 0,
    ambiguous: 0,
    "contradiction-repaired": 0,
    unverified: 0,
  };
}

function emptyRuleStateCounts(): Record<RuleEvaluationState, number> {
  return {
    matched: 0,
    ambiguous: 0,
    not_applicable: 0,
    unsupported: 0,
  };
}

function findSpanTokenIds(
  sentence: AlignedSentence,
  sentenceAnalysis: SentenceLinguisticAnalysis,
  spanId: string
): Set<string> {
  let cursor = 0;
  const intervals: Array<{ start: number; end: number }> = [];
  for (const seg of sentence.fiSegments) {
    const start = cursor;
    const end = cursor + seg.text.length;
    cursor = end;
    if (seg.spanId === spanId) {
      intervals.push({ start, end });
    }
  }
  const ids = new Set<string>();
  for (const tok of sentenceAnalysis.tokens) {
    if (intervals.some((iv) => tok.span.start < iv.end && tok.span.end > iv.start)) {
      ids.add(tok.id);
    }
  }
  return ids;
}

function scopeRuleResultToAnnotation(
  ruleResult: RuleEvaluationResult,
  sentence: AlignedSentence,
  sentenceAnalysis: SentenceLinguisticAnalysis,
  annotation: GrammarAnnotation,
  targetTokens: ReadonlyArray<AnalyzedToken>
): RuleEvaluationResult | null {
  if (ruleResult.state !== "matched" || ruleResult.bindings.length === 0) {
    return null;
  }

  const spanTokenIds = findSpanTokenIds(sentence, sentenceAnalysis, annotation.spanId);
  const targetTokenIds = new Set(targetTokens.map((t) => t.id));

  const inSpanBindings = ruleResult.bindings.filter((b) => spanTokenIds.has(b.tokenId));
  if (inSpanBindings.length === 0) {
    return null;
  }

  // Require at least one binding to coincide with the annotation's target head token(s)
  const overlapsTarget = inSpanBindings.some((b) => targetTokenIds.has(b.tokenId));
  if (!overlapsTarget) {
    return null;
  }

  // For single-word case rules, bind strictly to target head token(s) inside the span
  // so multi-case spans always explain the exact target word.
  if (ruleResult.category === "case") {
    const headBindings = inSpanBindings.filter((b) => targetTokenIds.has(b.tokenId));
    if (headBindings.length === 0) return null;
    return {
      ...ruleResult,
      bindings: headBindings,
    };
  }

  return {
    ...ruleResult,
    bindings: inSpanBindings,
  };
}

function findMatchedRuleForAnnotation(
  ruleResults: ReadonlyArray<RuleEvaluationResult>,
  verification: GrammarAnnotationVerification
): RuleEvaluationResult | undefined {
  if (verification.matchedRuleId) {
    return ruleResults.find((r) => r.ruleId === verification.matchedRuleId);
  }
  const repairedLabel = verification.suggestedRepair?.label?.trim().toLowerCase();
  if (repairedLabel) {
    return ruleResults.find(
      (r) =>
        r.label.trim().toLowerCase() === repairedLabel &&
        r.state === "matched"
    );
  }
  return undefined;
}

export function applyHybridPostProcessing(
  article: AnalyzedArticle,
  morphBatch: BatchSentenceMorphResult,
  options: HybridPipelineOptions = {}
): HybridPipelineResult {
  const enableRuleTemplates = options.enableRuleTemplates ?? true;
  const repairContradictions = options.repairContradictions ?? true;

  if (morphBatch.status === "unavailable") {
    const grammarCounts = emptyStatusCounts();
    const vocabCounts = emptyStatusCounts();
    let totalAnns = 0;
    for (const s of article.sentences) {
      totalAnns += s.grammarAnnotations.length;
    }
    grammarCounts.unverified = totalAnns;
    vocabCounts.unverified = article.vocabulary.length;

    return {
      article,
      applied: false,
      fallbackReason: morphBatch.reason,
      annotationAudits: [],
      vocabAudits: [],
      outcomeCounts: {
        grammar: grammarCounts,
        vocab: vocabCounts,
        rules: emptyRuleStateCounts(),
        templatesRendered: 0,
      },
      schemaValidation: validateArticleAnalysis(article),
    };
  }

  const verificationReport = verifyAnalyzedArticle(
    article,
    morphBatch.analysesBySentenceId
  );

  const grammarVerificationByKey = new Map<string, GrammarAnnotationVerification>();
  for (const item of verificationReport.grammarVerifications) {
    grammarVerificationByKey.set(
      `${item.sentenceId}::${item.verification.spanId}`,
      item.verification
    );
  }

  const vocabVerificationById = new Map(
    verificationReport.vocabVerifications.map((v) => [v.vocabId, v])
  );

  const grammarCounts = emptyStatusCounts();
  const vocabCounts = emptyStatusCounts();
  const ruleCounts = emptyRuleStateCounts();
  const annotationAudits: AnnotationAuditItem[] = [];
  const vocabAudits: VocabAuditItem[] = [];
  let templatesRendered = 0;

  for (const sentence of article.sentences) {
    const results = verificationReport.ruleMatchesBySentence[sentence.id] ?? [];
    for (const r of results) {
      ruleCounts[r.state] += 1;
    }
  }

  const nextSentences: AlignedSentence[] = article.sentences.map((sentence) => {
    const sentenceAnalysis = morphBatch.analysesBySentenceId.get(sentence.id) ?? {
      sentenceId: sentence.id,
      tokens: [],
    };
    const sentenceText = reconstructFinnishSentenceText(sentence);
    const ruleResults = verificationReport.ruleMatchesBySentence[sentence.id] ?? [];

    const nextAnnotations: GrammarAnnotation[] = sentence.grammarAnnotations.map(
      (ann) => {
        const verification = grammarVerificationByKey.get(
          `${sentence.id}::${ann.spanId}`
        );
        if (!verification) {
          grammarCounts.unverified += 1;
          return ann;
        }

        grammarCounts[verification.status] += 1;
        const repairedFields: string[] = [];
        let nextLabel = ann.label;
        let nextLemma = ann.lemma;
        let nextExplanations = ann.explanations;
        let provenance: AnalysisProvenance =
          verification.status === "verified" ? "hybrid-verified" : "llm";
        let ruleId = verification.matchedRuleId;
        let ruleVersion = verification.matchedRuleVersion;
        let templateApplied = false;

        if (
          repairContradictions &&
          verification.status === "contradiction-repaired" &&
          verification.suggestedRepair
        ) {
          provenance = "hybrid-verified";
          if (
            verification.suggestedRepair.label &&
            verification.suggestedRepair.label !== nextLabel
          ) {
            nextLabel = verification.suggestedRepair.label;
            repairedFields.push("label");
          }
          if (
            verification.suggestedRepair.lemma &&
            verification.suggestedRepair.lemma !== nextLemma
          ) {
            nextLemma = verification.suggestedRepair.lemma;
            repairedFields.push("lemma");
          }
        }

        const matchedRule = findMatchedRuleForAnnotation(
          ruleResults,
          verification
        );
        const scopedRule = matchedRule
          ? scopeRuleResultToAnnotation(
              matchedRule,
              sentence,
              sentenceAnalysis,
              ann,
              verification.targetTokens
            )
          : null;

        if (
          enableRuleTemplates &&
          scopedRule &&
          (verification.status === "verified" ||
            verification.status === "contradiction-repaired")
        ) {
          const rendered = renderRuleTemplateExplanations({
            ruleResult: scopedRule,
            sentenceText,
            fallbackExplanations: nextExplanations,
          });
          if (rendered.rendered) {
            nextExplanations = rendered.explanations;
            provenance = "rule-template";
            ruleId = rendered.usedRuleId;
            ruleVersion = rendered.usedRuleVersion;
            templateApplied = true;
            templatesRendered += 1;
            if (verification.status === "contradiction-repaired") {
              repairedFields.push("explanations");
            }
          }
        }

        // If a contradiction was repaired onto a non-template label (e.g. Omistusliite,
        // Monikon nominatiivi, or Partitiivi/3Inf repair), replace false explanations too.
        if (
          repairContradictions &&
          !templateApplied &&
          verification.status === "contradiction-repaired"
        ) {
          const firstTarget = verification.targetTokens[0];
          const firstCand = firstTarget?.candidates[0];
          const repairRendered = renderContradictionRepairExplanations({
            repairedLabel: nextLabel,
            surface: firstTarget?.text ?? ann.finnishFeature,
            lemma: firstCand?.lemma ?? nextLemma,
            isPlural: firstCand?.features.Number === "Plur",
          });
          if (repairRendered?.rendered) {
            nextExplanations = repairRendered.explanations;
            provenance = "rule-template";
            ruleId = repairRendered.usedRuleId;
            ruleVersion = repairRendered.usedRuleVersion;
            templateApplied = true;
            templatesRendered += 1;
            repairedFields.push("explanations");
          }
        }

        const effectiveRuleState =
          scopedRule?.state ??
          (matchedRule && matchedRule.state !== "matched"
            ? matchedRule.state
            : "no_matching_rule");

        annotationAudits.push({
          articleId: article.id,
          sentenceId: sentence.id,
          spanId: ann.spanId,
          finnishFeature: ann.finnishFeature,
          verificationStatus: verification.status,
          ruleState: effectiveRuleState,
          ...(scopedRule ? { matchedRuleId: scopedRule.ruleId } : {}),
          provenance,
          repairedFields,
          templateApplied,
        });

        return {
          ...ann,
          label: nextLabel,
          lemma: nextLemma,
          explanations: nextExplanations,
          provenance,
          verificationStatus: verification.status,
          ...(ruleId ? { ruleId } : {}),
          ...(ruleVersion ? { ruleVersion } : {}),
        };
      }
    );

    return {
      ...sentence,
      grammarAnnotations: nextAnnotations,
    };
  });

  const nextVocabulary: VocabEntry[] = article.vocabulary.map((entry) => {
    const verification = vocabVerificationById.get(entry.id);
    if (!verification) {
      vocabCounts.unverified += 1;
      return entry;
    }

    vocabCounts[verification.status] += 1;
    const repairedFields: string[] = [];
    let nextLemma = entry.lemma;
    let nextPos = entry.partOfSpeech;
    let nextMorphNote = entry.morphologyNote;
    let provenance: AnalysisProvenance =
      verification.status === "verified" ? "hybrid-verified" : "llm";

    if (
      repairContradictions &&
      verification.status === "contradiction-repaired" &&
      verification.suggestedRepair
    ) {
      provenance = "hybrid-verified";
      if (
        verification.suggestedRepair.lemma &&
        verification.suggestedRepair.lemma !== nextLemma
      ) {
        nextLemma = verification.suggestedRepair.lemma;
        repairedFields.push("lemma");
      }
      if (
        verification.suggestedRepair.partOfSpeech &&
        verification.suggestedRepair.partOfSpeech !== nextPos
      ) {
        nextPos = verification.suggestedRepair.partOfSpeech;
        repairedFields.push("partOfSpeech");
      }
      if (
        verification.suggestedRepair.morphologyNote &&
        verification.suggestedRepair.morphologyNote !== nextMorphNote
      ) {
        nextMorphNote = verification.suggestedRepair.morphologyNote;
        repairedFields.push("morphologyNote");
      }
    }

    vocabAudits.push({
      articleId: article.id,
      vocabId: entry.id,
      formInArticle: entry.formInArticle,
      verificationStatus: verification.status,
      provenance,
      repairedFields,
    });

    return {
      ...entry,
      lemma: nextLemma,
      partOfSpeech: nextPos,
      morphologyNote: nextMorphNote,
      provenance,
      verificationStatus: verification.status,
    };
  });

  const orderedAnalyses = article.sentences.map(
    (s) =>
      morphBatch.analysesBySentenceId.get(s.id) ?? {
        sentenceId: s.id,
        tokens: [],
      }
  );

  const nextArticle: AnalyzedArticle = {
    ...article,
    schemaVersion: 2,
    sentences: nextSentences,
    vocabulary: nextVocabulary,
    analysis: {
      analyzer: morphBatch.analyzer,
      ruleSetVersion: RULE_SET_VERSION,
      sentences: orderedAnalyses,
    },
  };

  return {
    article: nextArticle,
    applied: true,
    verificationReport,
    annotationAudits,
    vocabAudits,
    outcomeCounts: {
      grammar: grammarCounts,
      vocab: vocabCounts,
      rules: ruleCounts,
      templatesRendered,
    },
    schemaValidation: validateArticleAnalysis(nextArticle),
  };
}

export function deriveDeterministicArticleId(guid: string): string {
  return crypto.createHash("md5").update(guid).digest("hex").slice(0, 12);
}

export function buildSentenceInputsForRawArticles(
  rawArticles: ReadonlyArray<RawNewsArticle>
): {
  sentenceInputs: SentenceMorphInput[];
  inputsByGuid: Map<string, Array<{ sentenceIndex: number; sentenceId: string; text: string }>>;
} {
  const sentenceInputs: SentenceMorphInput[] = [];
  const inputsByGuid = new Map<
    string,
    Array<{ sentenceIndex: number; sentenceId: string; text: string }>
  >();

  for (const raw of rawArticles) {
    const articleId = deriveDeterministicArticleId(raw.guid);
    const split = splitArticleParagraphs(raw.paragraphs, raw.leadFi);
    const perArticle: Array<{
      sentenceIndex: number;
      sentenceId: string;
      text: string;
    }> = [];

    for (const sent of split) {
      const sentenceId = `${articleId}-sent-${sent.sentenceIndex}`;
      sentenceInputs.push({ sentenceId, text: sent.text });
      perArticle.push({
        sentenceIndex: sent.sentenceIndex,
        sentenceId,
        text: sent.text,
      });
    }
    inputsByGuid.set(raw.guid, perArticle);
  }

  return { sentenceInputs, inputsByGuid };
}

export async function prepareBatchMorphGrounding(
  rawArticles: ReadonlyArray<RawNewsArticle>,
  analyzer: FinnishMorphAnalyzer,
  onLog?: (msg: string) => void
): Promise<{
  morphBatch: BatchSentenceMorphResult;
  groundingBlocksByGuid: Map<string, string>;
}> {
  const groundingBlocksByGuid = new Map<string, string>();
  const { sentenceInputs, inputsByGuid } =
    buildSentenceInputsForRawArticles(rawArticles);

  if (sentenceInputs.length === 0) {
    return {
      morphBatch: {
        status: "unavailable",
        analyzerId: analyzer.id,
        reason: "No Finnish sentences available to analyze.",
      },
      groundingBlocksByGuid,
    };
  }

  let morphBatch: BatchSentenceMorphResult;
  try {
    morphBatch = await analyzer.analyzeSentences(sentenceInputs);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    onLog?.(
      `[Hybrid] Finnish analyzer (${analyzer.id}) failed during pre-analysis (${reason}); falling back cleanly to LLM-only analysis.`
    );
    return {
      morphBatch: {
        status: "unavailable",
        analyzerId: analyzer.id,
        reason,
      },
      groundingBlocksByGuid,
    };
  }

  if (morphBatch.status === "unavailable") {
    onLog?.(
      `[Hybrid] Finnish analyzer (${morphBatch.analyzerId}) unavailable (${morphBatch.reason}); continuing with LLM-only analysis.`
    );
    return { morphBatch, groundingBlocksByGuid };
  }

  for (const raw of rawArticles) {
    const entries = inputsByGuid.get(raw.guid) ?? [];
    const groundingInputs = entries.map((item) => {
      const analysis = morphBatch.analysesBySentenceId.get(item.sentenceId) ?? {
        sentenceId: item.sentenceId,
        tokens: [],
      };
      return {
        sentenceIndex: item.sentenceIndex,
        sentenceText: item.text,
        analysis,
        ruleResults: evaluateSentenceRules(analysis, item.text),
      };
    });
    const block = buildArticleGroundingPromptBlock(groundingInputs);
    if (block) {
      groundingBlocksByGuid.set(raw.guid, block);
    }
  }

  return { morphBatch, groundingBlocksByGuid };
}

function buildArticleMorphSlice(
  article: AnalyzedArticle,
  morphBatch: BatchSentenceMorphResult
): BatchSentenceMorphResult {
  if (morphBatch.status === "unavailable") {
    return morphBatch;
  }

  const scoped = new Map<string, SentenceLinguisticAnalysis>();
  for (const sentence of article.sentences) {
    const existing = morphBatch.analysesBySentenceId.get(sentence.id);
    if (!existing) continue;

    const sentenceText = reconstructFinnishSentenceText(sentence);
    const validTokens = existing.tokens.every((tok) =>
      isValidTokenSpan(tok.span, sentenceText, tok.text)
    );
    if (validTokens) {
      scoped.set(sentence.id, existing);
    } else {
      scoped.set(sentence.id, { sentenceId: sentence.id, tokens: [] });
    }
  }

  return {
    status: "available",
    analyzer: morphBatch.analyzer,
    analysesBySentenceId: scoped,
  };
}

export async function applyHybridModeToArticles(
  articles: AnalyzedArticle[],
  mode: HybridAnalysisMode,
  analyzer: FinnishMorphAnalyzer,
  preloadedMorph?: BatchSentenceMorphResult,
  onLog?: (msg: string) => void
): Promise<AnalyzedArticle[]> {
  if (mode === "off" || articles.length === 0) {
    return articles;
  }

  let morphBatch = preloadedMorph;
  if (!morphBatch) {
    const inputs: SentenceMorphInput[] = articles.flatMap((article) =>
      article.sentences.map((s) => ({
        sentenceId: s.id,
        text: reconstructFinnishSentenceText(s),
      }))
    );

    try {
      morphBatch = await analyzer.analyzeSentences(inputs);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      onLog?.(
        `[Hybrid] Morphological analyzer (${analyzer.id}) failed (${reason}); retaining LLM-only article output.`
      );
      return articles;
    }
  }

  if (morphBatch.status === "unavailable") {
    onLog?.(
      `[Hybrid] Morphological analyzer (${morphBatch.analyzerId}) unavailable (${morphBatch.reason}); retaining LLM-only article output.`
    );
    return articles;
  }

  const results: AnalyzedArticle[] = [];
  for (const article of articles) {
    const articleMorph = buildArticleMorphSlice(article, morphBatch);
    const hybrid = applyHybridPostProcessing(article, articleMorph, {
      enableRuleTemplates: true,
      repairContradictions: true,
    });

    const tag = mode === "shadow" ? "[Hybrid Shadow]" : "[Hybrid Selective]";
    onLog?.(
      `${tag} ${article.id}: grammar(verified=${hybrid.outcomeCounts.grammar.verified}, repaired=${hybrid.outcomeCounts.grammar["contradiction-repaired"]}, ambig=${hybrid.outcomeCounts.grammar.ambiguous}, unverified=${hybrid.outcomeCounts.grammar.unverified}), vocab(verified=${hybrid.outcomeCounts.vocab.verified}, repaired=${hybrid.outcomeCounts.vocab["contradiction-repaired"]}), templates=${hybrid.outcomeCounts.templatesRendered}.`
    );

    if (mode === "shadow") {
      results.push(article);
      continue;
    }

    if (!hybrid.schemaValidation.valid) {
      onLog?.(
        `[Hybrid Selective] Validation failed for ${article.id} (${hybrid.schemaValidation.errors[0] ?? "unknown error"}); falling back safely to LLM-only output.`
      );
      results.push(article);
      continue;
    }

    results.push(hybrid.article);
  }

  return results;
}

