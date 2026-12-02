import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  VerificationStatus,
} from "../../../src/types/linguistics.ts";
import { reconstructFinnishSentenceText } from "../../../src/utils/articleSchema.ts";
import { DecisionQaValidator } from "../../ai/decisionQaValidator.ts";
import { LinguisticAnalyzer } from "../../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../../config/env.ts";
import type { RawNewsArticle } from "../../sources/types.ts";
import {
  createFinnishMorphAnalyzer,
  DisabledMorphAnalyzer,
  type FinnishMorphAnalyzer,
} from "../analyzers/index.ts";
import {
  evaluateSentenceRules,
  FINNISH_GRAMMAR_RULES,
  RULE_SET_VERSION,
} from "../grammar/index.ts";
import { buildArticleGroundingPromptBlock } from "../groundingPrompt.ts";
import {
  applyHybridPostProcessing,
  type AnnotationAuditItem,
  type VocabAuditItem,
} from "../hybridPipeline.ts";
import { validateTwoSentenceTemplate } from "../templates/index.ts";
import { createCorpusMockAnalyzer } from "./corpusMockAnalyzer.ts";
import {
  aggregateCorpusScores,
  evaluateCorpusEntry,
} from "./corpusScorer.ts";
import type {
  CorpusArticleEntry,
  EvaluationCorpusV1,
  ExpectedGrammarTarget,
  LinguisticFinding,
  StructuralFinding,
} from "./corpusTypes.ts";

const SHADOW_REPORT_VERSION = "1.0.0";
const MIN_MATCHED_RULE_PRECISION = 0.95;

interface MatchedRulePrecisionItem {
  articleId: string;
  sentenceId: string;
  spanId: string;
  ruleId: string;
  ruleLabel: string;
  passed: boolean;
  reason?: string;
}

export interface GateCheckResult {
  id: string;
  description: string;
  threshold: string;
  actual: string;
  passed: boolean;
}

export interface LiveComparisonProbe {
  articlesTested: number;
  maxAllowedArticles: number;
  morphProvider: string;
  results: Array<{
    articleId: string;
    baselineLatencyMs: number;
    groundedHybridLatencyMs: number;
    baselineStructuralValid: boolean;
    groundedHybridStructuralValid: boolean;
    baselineQaPassed?: boolean;
    baselineQaScore?: number;
    groundedHybridQaPassed?: boolean;
    groundedHybridQaScore?: number;
    hybridContradictionsRepaired: {
      grammar: number;
      vocab: number;
    };
    hybridTemplatesRendered: number;
  }>;
  tokenUsageNote: string;
}

export interface ShadowEvaluationReport {
  reportVersion: string;
  corpusVersion: string;
  analyzer: {
    id: string;
    version: string;
    source: "configured-analyzer" | "offline-corpus-mock";
  };
  ruleSetVersion: string;
  mode: "offline" | "offline+live-probe";
  generatedAt: string;
  baseline: {
    totals: ReturnType<typeof aggregateCorpusScores>["totals"];
    structuralFindings: StructuralFinding[];
    linguisticFindings: LinguisticFinding[];
  };
  hybrid: {
    totals: ReturnType<typeof aggregateCorpusScores>["totals"];
    structuralFindings: StructuralFinding[];
    linguisticFindings: LinguisticFinding[];
    templatesRendered: number;
    templateTwoSentencePassRate: number;
    schemaV2ValidArticles: number;
  };
  deltas: {
    structuralFindingsDelta: number;
    grammarExactPassRateDelta: number;
    grammarContradictionsDelta: number;
    vocabExactPassRateDelta: number;
    vocabContradictionsDelta: number;
    explanationTwoSentencePassRateDelta: number;
  };
  outcomeBreakdown: {
    grammar: {
      matched: number;
      ambiguous: number;
      unsupported: number;
      "contradiction-repaired": number;
    };
    vocab: {
      matched: number;
      ambiguous: number;
      unsupported: number;
      "contradiction-repaired": number;
    };
    sentenceRules: {
      matched: number;
      ambiguous: number;
      not_applicable: number;
      unsupported: number;
    };
    matchedRulePrecision: {
      checked: number;
      correct: number;
      precision: number;
      failures: MatchedRulePrecisionItem[];
    };
    repairedSamples: {
      grammar: AnnotationAuditItem[];
      vocab: VocabAuditItem[];
    };
  };
  gracefulFallbackCheck: {
    passed: boolean;
    reason: string;
  };
  rolloutGate: {
    decision: "GO" | "NO-GO";
    checks: GateCheckResult[];
    rollbackPlan: string[];
  };
  liveProbe?: LiveComparisonProbe;
}

const RULE_ID_LABEL_FAMILIES: Record<string, string[]> = {
  "fi.case.elatiivi.v1": ["elatiivi", "monikon elatiivi"],
  "fi.case.illatiivi.v1": ["illatiivi", "monikon illatiivi"],
  "fi.case.inessiivi.v1": ["inessiivi", "monikon inessiivi"],
  "fi.case.allatiivi.v1": ["allatiivi", "monikon allatiivi"],
  "fi.case.adessiivi.v1": ["adessiivi", "monikon adessiivi"],
  "fi.case.ablatiivi.v1": ["ablatiivi", "monikon ablatiivi"],
  "fi.rection.postpositio-genetiivi.v1": ["postpositio + genetiivi", "postpositiorakenne"],
  "fi.case.partitiivi.v1": ["partitiivi", "monikon partitiivi"],
  "fi.clause.kieltolause-aktiivi.v1": ["kieltolause", "kieltoverbi"],
  "fi.clause.passiivi.v1": ["passiivi"],
  "fi.clause.perfekti.v1": ["perfekti"],
  "fi.clause.ehtolause.v1": ["ehtolause", "konjunktio"],
};

function checkMatchedRuleAgainstGroundTruth(
  articleId: string,
  sentenceId: string,
  ann: GrammarAnnotation,
  audit: AnnotationAuditItem,
  gtTarget: ExpectedGrammarTarget
): MatchedRulePrecisionItem | null {
  if (!audit.matchedRuleId || audit.ruleState !== "matched") {
    return null;
  }

  const ruleDef = FINNISH_GRAMMAR_RULES.find((r) => r.id === audit.matchedRuleId);
  const ruleLabel = ruleDef?.label ?? ann.label;
  const acceptableLower = gtTarget.acceptableLabels.map((l) => l.trim().toLowerCase());
  const forbiddenLower = (gtTarget.forbiddenLabels ?? []).map((l) => l.trim().toLowerCase());
  const familyLabels = RULE_ID_LABEL_FAMILIES[audit.matchedRuleId] ?? [
    ruleLabel.trim().toLowerCase(),
  ];

  const violatesForbidden = familyLabels.some((fl) => forbiddenLower.includes(fl));
  const matchesAcceptable = familyLabels.some((fl) =>
    acceptableLower.some((ok) => ok === fl || ok.includes(fl) || fl.includes(ok))
  );
  const lemmaOk = gtTarget.expectedLemmas.some(
    (l) => l.trim().toLowerCase() === ann.lemma.trim().toLowerCase()
  );

  const passed = !violatesForbidden && matchesAcceptable && lemmaOk;
  return {
    articleId,
    sentenceId,
    spanId: ann.spanId,
    ruleId: audit.matchedRuleId,
    ruleLabel,
    passed,
    ...(passed
      ? {}
      : {
          reason: violatesForbidden
            ? `Matched rule label "${ruleLabel}" is forbidden by ground truth.`
            : !matchesAcceptable
              ? `Matched rule "${ruleLabel}" not in acceptableLabels [${gtTarget.acceptableLabels.join(" | ")}].`
              : `Annotation lemma "${ann.lemma}" not in expectedLemmas [${gtTarget.expectedLemmas.join(" | ")}].`,
        }),
  };
}

function toRawNewsArticle(src: AnalyzedArticle): RawNewsArticle {
  const paragraphsByIdx = new Map<number, string[]>();
  for (const sent of src.sentences) {
    const text = sent.fiSegments.map((s) => s.text).join("").trim();
    const list = paragraphsByIdx.get(sent.paragraphIndex) ?? [];
    list.push(text);
    paragraphsByIdx.set(sent.paragraphIndex, list);
  }
  const paragraphs = Array.from(paragraphsByIdx.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, parts]) => parts.join(" "));

  return {
    guid: src.guid,
    contentHash: src.contentHash,
    sourceId: src.source === "Yle Uutiset" ? "yle" : "iltasanomat",
    source: src.source,
    section: src.section,
    titleFi: src.titleFi,
    leadFi: src.leadFi,
    url: src.url,
    publishedAt: src.publishedAt,
    paragraphs,
  };
}

async function resolveOfflineAnalyzer(): Promise<{
  analyzer: FinnishMorphAnalyzer;
  source: "configured-analyzer" | "offline-corpus-mock";
}> {
  if (serverConfig.finnishAnalyzerMode !== "off") {
    const configured = createFinnishMorphAnalyzer();
    const avail = await configured.checkAvailability();
    if (avail.status === "available") {
      return { analyzer: configured, source: "configured-analyzer" };
    }
  }
  return {
    analyzer: createCorpusMockAnalyzer(),
    source: "offline-corpus-mock",
  };
}

async function runOptionalLiveProbe(
  entries: ReadonlyArray<CorpusArticleEntry>,
  morphAnalyzer: FinnishMorphAnalyzer,
  maxAllowedArticles: number
): Promise<LiveComparisonProbe> {
  const cappedCount = Math.max(1, Math.min(2, maxAllowedArticles));
  const selected = entries.slice(0, cappedCount);
  const llm = LinguisticAnalyzer.getInstance();
  const qa = DecisionQaValidator.getInstance();
  const results: LiveComparisonProbe["results"] = [];

  for (const entry of selected) {
    const raw = toRawNewsArticle(entry.sourceArticle);
    const morphBatch = await morphAnalyzer.analyzeSentences(
      entry.sourceArticle.sentences.map((s) => ({
        sentenceId: s.id,
        text: reconstructFinnishSentenceText(s),
      }))
    );

    let groundingBlock = "";
    if (morphBatch.status === "available") {
      const groundingInputs = entry.sourceArticle.sentences.map((s, idx) => {
        const text = reconstructFinnishSentenceText(s);
        const analysis = morphBatch.analysesBySentenceId.get(s.id) ?? {
          sentenceId: s.id,
          tokens: [],
        };
        return {
          sentenceIndex: idx,
          sentenceText: text,
          analysis,
          ruleResults: evaluateSentenceRules(analysis, text),
        };
      });
      groundingBlock = buildArticleGroundingPromptBlock(groundingInputs);
    }

    const baseStart = Date.now();
    const baseArticle = await llm.analyzeArticle(raw, undefined, {
      hybridMode: "off",
    });
    const baselineLatencyMs = Date.now() - baseStart;

    const groundedStart = Date.now();
    const groundedRawArticle = await llm.analyzeArticle(raw, undefined, {
      hybridMode: "off",
      ...(groundingBlock ? { groundingBlock } : {}),
    });
    const hybridResult = applyHybridPostProcessing(groundedRawArticle, morphBatch);
    const groundedHybridLatencyMs = Date.now() - groundedStart;

    const qaResults = await qa.evaluateArticles([baseArticle, hybridResult.article]);
    const baseQa = qaResults.get(baseArticle.id);
    const hybridQa = qaResults.get(hybridResult.article.id);

    results.push({
      articleId: entry.articleId,
      baselineLatencyMs,
      groundedHybridLatencyMs,
      baselineStructuralValid:
        baseArticle.sentences.length === entry.sourceArticle.sentences.length,
      groundedHybridStructuralValid:
        hybridResult.article.sentences.length === entry.sourceArticle.sentences.length &&
        hybridResult.schemaValidation.valid,
      ...(baseQa
        ? { baselineQaPassed: baseQa.passed, baselineQaScore: baseQa.averageScore }
        : {}),
      ...(hybridQa
        ? {
            groundedHybridQaPassed: hybridQa.passed,
            groundedHybridQaScore: hybridQa.averageScore,
          }
        : {}),
      hybridContradictionsRepaired: {
        grammar: hybridResult.outcomeCounts.grammar["contradiction-repaired"],
        vocab: hybridResult.outcomeCounts.vocab["contradiction-repaired"],
      },
      hybridTemplatesRendered: hybridResult.outcomeCounts.templatesRendered,
    });
  }

  return {
    articlesTested: results.length,
    maxAllowedArticles: 2,
    morphProvider: morphAnalyzer.id,
    results,
    tokenUsageNote:
      "AiProviderPool currently returns JSON text without exposing usageMetadata (promptTokenCount/candidatesTokenCount); live probe captures wall-clock latency, DecisionQaValidator score, and contradiction-repair counts.",
  };
}

function mapStatusToGroup(
  status: VerificationStatus
): "matched" | "ambiguous" | "unsupported" | "contradiction-repaired" {
  if (status === "verified") return "matched";
  if (status === "unverified") return "unsupported";
  return status;
}

async function main() {
  const args = process.argv.slice(2);
  const argSet = new Set(args);
  const jsonOnly = argSet.has("--json");
  const runLive = argSet.has("--live");
  const limitArg = args.find((a) => a.startsWith("--live-limit="));
  const requestedLiveLimit = limitArg ? Number(limitArg.split("=")[1]) : 1;
  const liveLimit = Number.isFinite(requestedLiveLimit)
    ? Math.max(1, Math.min(2, Math.floor(requestedLiveLimit)))
    : 1;

  const corpusPath = path.resolve(
    process.cwd(),
    "server/linguistics/eval/corpus.v1.json"
  );
  const corpus = JSON.parse(
    await fs.readFile(corpusPath, "utf8")
  ) as EvaluationCorpusV1;

  const { analyzer, source: analyzerSource } = await resolveOfflineAnalyzer();
  const avail = await analyzer.checkAvailability();
  assert.equal(
    avail.status,
    "available",
    "Offline shadow evaluation requires an available analyzer or corpus mock."
  );

  const baselineScores = [];
  const baselineStructural: StructuralFinding[] = [];
  const baselineLinguistic: LinguisticFinding[] = [];

  const hybridScores = [];
  const hybridStructural: StructuralFinding[] = [];
  const hybridLinguistic: LinguisticFinding[] = [];

  const grammarOutcomeGroups = {
    matched: 0,
    ambiguous: 0,
    unsupported: 0,
    "contradiction-repaired": 0,
  };
  const vocabOutcomeGroups = {
    matched: 0,
    ambiguous: 0,
    unsupported: 0,
    "contradiction-repaired": 0,
  };
  const sentenceRuleTotals = {
    matched: 0,
    ambiguous: 0,
    not_applicable: 0,
    unsupported: 0,
  };

  let templatesRendered = 0;
  let templateTwoSentencePassCount = 0;
  let schemaV2ValidArticles = 0;
  const repairedGrammarAudits: AnnotationAuditItem[] = [];
  const repairedVocabAudits: VocabAuditItem[] = [];
  const matchedRuleChecks: MatchedRulePrecisionItem[] = [];

  for (const entry of corpus.articles) {
    // 1. Baseline evaluation
    const baseEval = evaluateCorpusEntry(entry);
    baselineScores.push(baseEval.score);
    baselineStructural.push(...baseEval.structuralFindings);
    baselineLinguistic.push(...baseEval.linguisticFindings);

    // 2. Hybrid shadow run (0 LLM calls)
    const morphBatch = await analyzer.analyzeSentences(
      entry.sourceArticle.sentences.map((s) => ({
        sentenceId: s.id,
        text: reconstructFinnishSentenceText(s),
      }))
    );
    const hybridResult = applyHybridPostProcessing(entry.sourceArticle, morphBatch);
    assert.equal(hybridResult.applied, true);
    if (hybridResult.schemaValidation.valid) {
      schemaV2ValidArticles += 1;
    }

    const hybridEntry: CorpusArticleEntry = {
      ...entry,
      sourceArticle: hybridResult.article,
    };
    const hybridEval = evaluateCorpusEntry(hybridEntry);
    hybridScores.push(hybridEval.score);
    hybridStructural.push(...hybridEval.structuralFindings);
    hybridLinguistic.push(...hybridEval.linguisticFindings);

    // 3. Collect discrepancy groups & template validation
    grammarOutcomeGroups.matched += hybridResult.outcomeCounts.grammar.verified;
    grammarOutcomeGroups.ambiguous += hybridResult.outcomeCounts.grammar.ambiguous;
    grammarOutcomeGroups.unsupported += hybridResult.outcomeCounts.grammar.unverified;
    grammarOutcomeGroups["contradiction-repaired"] +=
      hybridResult.outcomeCounts.grammar["contradiction-repaired"];

    vocabOutcomeGroups.matched += hybridResult.outcomeCounts.vocab.verified;
    vocabOutcomeGroups.ambiguous += hybridResult.outcomeCounts.vocab.ambiguous;
    vocabOutcomeGroups.unsupported += hybridResult.outcomeCounts.vocab.unverified;
    vocabOutcomeGroups["contradiction-repaired"] +=
      hybridResult.outcomeCounts.vocab["contradiction-repaired"];

    sentenceRuleTotals.matched += hybridResult.outcomeCounts.rules.matched;
    sentenceRuleTotals.ambiguous += hybridResult.outcomeCounts.rules.ambiguous;
    sentenceRuleTotals.not_applicable +=
      hybridResult.outcomeCounts.rules.not_applicable;
    sentenceRuleTotals.unsupported += hybridResult.outcomeCounts.rules.unsupported;

    templatesRendered += hybridResult.outcomeCounts.templatesRendered;

    for (const audit of hybridResult.annotationAudits) {
      if (audit.repairedFields.length > 0 || audit.verificationStatus === "contradiction-repaired") {
        repairedGrammarAudits.push(audit);
      }

      const sent = hybridResult.article.sentences.find(
        (s) => s.id === audit.sentenceId
      );
      const ann = sent?.grammarAnnotations.find((a) => a.spanId === audit.spanId);
      if (ann && audit.templateApplied) {
        const check = validateTwoSentenceTemplate(
          ann.explanations.en,
          ann.explanations.ru
        );
        if (check.valid) {
          templateTwoSentencePassCount += 1;
        }
      }

      const gtSent = entry.sentenceGroundTruth.find(
        (g) => g.sentenceId === audit.sentenceId
      );
      const gtTarget = gtSent?.expectedAnnotations.find(
        (g) => g.spanId === audit.spanId
      );
      if (ann && gtTarget) {
        const ruleCheck = checkMatchedRuleAgainstGroundTruth(
          entry.articleId,
          audit.sentenceId,
          ann,
          audit,
          gtTarget
        );
        if (ruleCheck) {
          matchedRuleChecks.push(ruleCheck);
        }
      }
    }

    for (const vAudit of hybridResult.vocabAudits) {
      if (vAudit.repairedFields.length > 0 || vAudit.verificationStatus === "contradiction-repaired") {
        repairedVocabAudits.push(vAudit);
      }
    }
  }

  // 4. Verify graceful fallback when analyzer is unavailable
  const disabledAnalyzer = new DisabledMorphAnalyzer();
  const disabledBatch = await disabledAnalyzer.analyzeSentences([
    {
      sentenceId: corpus.articles[0].sourceArticle.sentences[0].id,
      text: reconstructFinnishSentenceText(
        corpus.articles[0].sourceArticle.sentences[0]
      ),
    },
  ]);
  const fallbackResult = applyHybridPostProcessing(
    corpus.articles[0].sourceArticle,
    disabledBatch
  );
  const gracefulFallbackPassed =
    fallbackResult.applied === false &&
    fallbackResult.article === corpus.articles[0].sourceArticle &&
    typeof fallbackResult.fallbackReason === "string" &&
    fallbackResult.fallbackReason.length > 0;

  const baseAgg = aggregateCorpusScores(baselineScores, baselineStructural.length);
  const hybridAgg = aggregateCorpusScores(hybridScores, hybridStructural.length);

  const matchedRuleCorrect = matchedRuleChecks.filter((c) => c.passed).length;
  const matchedRulePrecision =
    matchedRuleChecks.length > 0
      ? matchedRuleCorrect / matchedRuleChecks.length
      : 1;
  const matchedRuleFailures = matchedRuleChecks.filter((c) => !c.passed);

  const templateTwoSentencePassRate =
    templatesRendered > 0 ? templateTwoSentencePassCount / templatesRendered : 1;

  const newStructuralRegressions = hybridStructural.filter(
    (hf) =>
      hf.code === "sentence_count_mismatch" ||
      hf.code === "text_reconstruction_mismatch" ||
      hf.code === "missing_translation" ||
      hf.code === "span_alignment_mismatch"
  );

  const gateChecks: GateCheckResult[] = [
    {
      id: "no_structural_regression",
      description:
        "Zero new structural, translation, or spanId regressions and 100% valid v2 schemas",
      threshold: `hybridStructural <= ${baseAgg.totals.structuralFindings}, 0 critical regressions, ${corpus.articles.length}/${corpus.articles.length} valid v2`,
      actual: `hybridStructural=${hybridAgg.totals.structuralFindings}, criticalRegressions=${newStructuralRegressions.length}, validV2=${schemaV2ValidArticles}/${corpus.articles.length}`,
      passed:
        hybridAgg.totals.structuralFindings <= baseAgg.totals.structuralFindings &&
        newStructuralRegressions.length === 0 &&
        schemaV2ValidArticles === corpus.articles.length,
    },
    {
      id: "grammar_error_reduction",
      description:
        "Grammar contradictions eliminated and exact pass rate strictly improved vs baseline",
      threshold: `contradictions=0 and exactPassRate > ${(baseAgg.totals.grammarExactPassRate * 100).toFixed(1)}%`,
      actual: `contradictions=${hybridAgg.totals.grammarContradictionCount}, exactPassRate=${(hybridAgg.totals.grammarExactPassRate * 100).toFixed(1)}%`,
      passed:
        hybridAgg.totals.grammarContradictionCount === 0 &&
        hybridAgg.totals.grammarExactPassRate > baseAgg.totals.grammarExactPassRate,
    },
    {
      id: "vocab_error_reduction",
      description:
        "Vocabulary morphology contradictions eliminated and exact pass rate strictly improved vs baseline",
      threshold: `contradictions=0 and exactPassRate > ${(baseAgg.totals.vocabExactPassRate * 100).toFixed(1)}%`,
      actual: `contradictions=${hybridAgg.totals.vocabContradictionCount}, exactPassRate=${(hybridAgg.totals.vocabExactPassRate * 100).toFixed(1)}%`,
      passed:
        hybridAgg.totals.vocabContradictionCount === 0 &&
        hybridAgg.totals.vocabExactPassRate > baseAgg.totals.vocabExactPassRate,
    },
    {
      id: "matched_rule_precision",
      description:
        "Precision of enabled matched rules against US-001 ground truth >= 95%",
      threshold: `>= ${(MIN_MATCHED_RULE_PRECISION * 100).toFixed(0)}%`,
      actual: `${matchedRuleCorrect}/${matchedRuleChecks.length} (${(matchedRulePrecision * 100).toFixed(1)}%)`,
      passed: matchedRulePrecision >= MIN_MATCHED_RULE_PRECISION,
    },
    {
      id: "two_sentence_compliance",
      description:
        "100% 2-sentence plain-language compliance across all annotations and rendered templates",
      threshold: "100.0% corpus + 100.0% templates",
      actual: `corpus=${(hybridAgg.totals.explanationTwoSentencePassRate * 100).toFixed(1)}%, templates=${(templateTwoSentencePassRate * 100).toFixed(1)}% (${templateTwoSentencePassCount}/${templatesRendered})`,
      passed:
        hybridAgg.totals.explanationTwoSentencePassRate === 1 &&
        templateTwoSentencePassRate === 1,
    },
    {
      id: "graceful_fallback",
      description:
        "Missing or disabled morphological analyzer cleanly falls back to unmodified LLM output",
      threshold: "applied=false and original article preserved",
      actual: gracefulFallbackPassed
        ? `passed (${fallbackResult.fallbackReason})`
        : "FAILED fallback check",
      passed: gracefulFallbackPassed,
    },
  ];

  const decision: "GO" | "NO-GO" = gateChecks.every((c) => c.passed)
    ? "GO"
    : "NO-GO";

  let liveProbe: LiveComparisonProbe | undefined;
  if (runLive) {
    liveProbe = await runOptionalLiveProbe(corpus.articles, analyzer, liveLimit);
  }

  const report: ShadowEvaluationReport = {
    reportVersion: SHADOW_REPORT_VERSION,
    corpusVersion: corpus.corpusVersion,
    analyzer: {
      id: avail.analyzer.id,
      version: avail.analyzer.version,
      source: analyzerSource,
    },
    ruleSetVersion: RULE_SET_VERSION,
    mode: runLive ? "offline+live-probe" : "offline",
    generatedAt: new Date().toISOString(),
    baseline: {
      totals: baseAgg.totals,
      structuralFindings: baselineStructural,
      linguisticFindings: baselineLinguistic,
    },
    hybrid: {
      totals: hybridAgg.totals,
      structuralFindings: hybridStructural,
      linguisticFindings: hybridLinguistic,
      templatesRendered,
      templateTwoSentencePassRate,
      schemaV2ValidArticles,
    },
    deltas: {
      structuralFindingsDelta:
        hybridAgg.totals.structuralFindings - baseAgg.totals.structuralFindings,
      grammarExactPassRateDelta:
        hybridAgg.totals.grammarExactPassRate - baseAgg.totals.grammarExactPassRate,
      grammarContradictionsDelta:
        hybridAgg.totals.grammarContradictionCount -
        baseAgg.totals.grammarContradictionCount,
      vocabExactPassRateDelta:
        hybridAgg.totals.vocabExactPassRate - baseAgg.totals.vocabExactPassRate,
      vocabContradictionsDelta:
        hybridAgg.totals.vocabContradictionCount -
        baseAgg.totals.vocabContradictionCount,
      explanationTwoSentencePassRateDelta:
        hybridAgg.totals.explanationTwoSentencePassRate -
        baseAgg.totals.explanationTwoSentencePassRate,
    },
    outcomeBreakdown: {
      grammar: grammarOutcomeGroups,
      vocab: vocabOutcomeGroups,
      sentenceRules: sentenceRuleTotals,
      matchedRulePrecision: {
        checked: matchedRuleChecks.length,
        correct: matchedRuleCorrect,
        precision: matchedRulePrecision,
        failures: matchedRuleFailures,
      },
      repairedSamples: {
        grammar: repairedGrammarAudits,
        vocab: repairedVocabAudits,
      },
    },
    gracefulFallbackCheck: {
      passed: gracefulFallbackPassed,
      reason: fallbackResult.fallbackReason ?? "",
    },
    rolloutGate: {
      decision,
      checks: gateChecks,
      rollbackPlan: [
        "Set HYBRID_ANALYSIS_MODE=off (and/or FINNISH_ANALYZER_MODE=off) in workflow/runtime env to immediately revert future ingestion to pure LLM analysis.",
        "If only static template rendering shows issues, disable enableRuleTemplates while keeping postVerifier contradiction-repair active.",
        "No bulk rewrite of public/data/articles/*.json is required: schemaVersion 1 and 2 articles both remain backward-compatible in EditionRepository and ParallelReader.",
      ],
    },
    ...(liveProbe ? { liveProbe } : {}),
  };

  // Sanity check that status mapping helper matches expected taxonomy
  assert.equal(mapStatusToGroup("verified"), "matched");
  assert.equal(mapStatusToGroup("unverified"), "unsupported");

  const outDir = path.resolve(process.cwd(), ".cache/eval");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "shadow-report.v1.json");
  await fs.writeFile(outPath, JSON.stringify(report, null, 2), "utf8");

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
    if (decision === "NO-GO") process.exit(1);
    return;
  }

  console.log(
    `\n=== Kieli & Lehti Shadow Evaluation (corpus v${report.corpusVersion}, rules=${report.ruleSetVersion}, analyzer=${report.analyzer.id}@${report.analyzer.version} [${report.analyzer.source}], mode=${report.mode}) ===`
  );

  console.log("\nBaseline vs. Hybrid Shadow Comparison:");
  console.log(
    `- Structural findings:       ${baseAgg.totals.structuralFindings} -> ${hybridAgg.totals.structuralFindings} (delta ${report.deltas.structuralFindingsDelta >= 0 ? `+${report.deltas.structuralFindingsDelta}` : report.deltas.structuralFindingsDelta})`
  );
  console.log(
    `- 2-sentence explanation:    ${(baseAgg.totals.explanationTwoSentencePassRate * 100).toFixed(1)}% -> ${(hybridAgg.totals.explanationTwoSentencePassRate * 100).toFixed(1)}% (templates rendered=${templatesRendered}, valid=${templateTwoSentencePassCount}/${templatesRendered})`
  );
  console.log(
    `- Grammar exact pass:        ${baseAgg.counts.grammarPassCount}/${baseAgg.totals.grammarChecked} (${(baseAgg.totals.grammarExactPassRate * 100).toFixed(1)}%) -> ${hybridAgg.counts.grammarPassCount}/${hybridAgg.totals.grammarChecked} (${(hybridAgg.totals.grammarExactPassRate * 100).toFixed(1)}%)`
  );
  console.log(
    `- Grammar contradictions:    ${baseAgg.totals.grammarContradictionCount} -> ${hybridAgg.totals.grammarContradictionCount}`
  );
  console.log(
    `- Vocab exact pass:          ${baseAgg.counts.vocabPassCount}/${baseAgg.totals.vocabChecked} (${(baseAgg.totals.vocabExactPassRate * 100).toFixed(1)}%) -> ${hybridAgg.counts.vocabPassCount}/${hybridAgg.totals.vocabChecked} (${(hybridAgg.totals.vocabExactPassRate * 100).toFixed(1)}%)`
  );
  console.log(
    `- Vocab contradictions:      ${baseAgg.totals.vocabContradictionCount} -> ${hybridAgg.totals.vocabContradictionCount}`
  );

  console.log("\nOutcome Grouping:");
  console.log(
    `- Grammar annotations (${baseAgg.totals.annotations}): matched=${grammarOutcomeGroups.matched}, ambiguous=${grammarOutcomeGroups.ambiguous}, unsupported=${grammarOutcomeGroups.unsupported}, contradiction-repaired=${grammarOutcomeGroups["contradiction-repaired"]}`
  );
  console.log(
    `- Vocabulary entries (${baseAgg.totals.vocabEntries}):   matched=${vocabOutcomeGroups.matched}, ambiguous=${vocabOutcomeGroups.ambiguous}, unsupported=${vocabOutcomeGroups.unsupported}, contradiction-repaired=${vocabOutcomeGroups["contradiction-repaired"]}`
  );
  console.log(
    `- Matched rule precision:    ${matchedRuleCorrect}/${matchedRuleChecks.length} (${(matchedRulePrecision * 100).toFixed(1)}%)`
  );

  if (repairedGrammarAudits.length > 0) {
    console.log(`\nRepaired Grammar Contradictions (${repairedGrammarAudits.length}):`);
    for (const r of repairedGrammarAudits) {
      console.log(
        `- ${r.sentenceId}:${r.spanId} ("${r.finnishFeature}") -> repaired [${r.repairedFields.join(", ")}], provenance=${r.provenance}`
      );
    }
  }
  if (repairedVocabAudits.length > 0) {
    console.log(`\nRepaired Vocabulary Contradictions (${repairedVocabAudits.length}):`);
    for (const v of repairedVocabAudits) {
      console.log(
        `- ${v.vocabId} ("${v.formInArticle}") -> repaired [${v.repairedFields.join(", ")}], provenance=${v.provenance}`
      );
    }
  }

  console.log(`\nRollout Gate Checks (decision=${decision}):`);
  for (const check of gateChecks) {
    console.log(
      `- [${check.passed ? "PASS" : "FAIL"}] ${check.id}: ${check.actual} (threshold: ${check.threshold})`
    );
  }

  if (liveProbe) {
    console.log(`\nOptional Live Probe (${liveProbe.articlesTested} article(s)):`);
    for (const item of liveProbe.results) {
      console.log(
        `- ${item.articleId}: baseline=${item.baselineLatencyMs}ms (struct=${item.baselineStructuralValid}, qa=${item.baselineQaPassed ?? "n/a"}), grounded+hybrid=${item.groundedHybridLatencyMs}ms (struct=${item.groundedHybridStructuralValid}, qa=${item.groundedHybridQaPassed ?? "n/a"}, repaired=${item.hybridContradictionsRepaired.grammar}G/${item.hybridContradictionsRepaired.vocab}V, templates=${item.hybridTemplatesRendered})`
      );
    }
    console.log(`  Note: ${liveProbe.tokenUsageNote}`);
  }

  console.log(`\nReport written to ${path.relative(process.cwd(), outPath)}`);

  if (decision === "NO-GO") {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Shadow evaluation failed:", err);
  process.exit(1);
});
