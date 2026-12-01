import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import type {
  AnalyzedArticle,
  TextSegment,
} from "../../../src/types/linguistics.ts";
import { normalizeWhitespace } from "../../utils/finnishSentences.ts";
import { LinguisticAnalyzer } from "../../ai/linguisticAnalyzer.ts";
import type { RawNewsArticle } from "../../sources/types.ts";
import type {
  BaselineArticleScore,
  BaselineReport,
  CorpusArticleEntry,
  EvaluationCorpusV1,
  LinguisticFinding,
  StructuralFinding,
} from "./corpusTypes.ts";

const REPORT_VERSION = "1.0.0";

const JARGON_BLOCKLIST = [
  "genitive-accusative",
  "morphological realization",
  "syntactic valence",
  "clitic particle",
  "participial modifier",
  "генитив-аккузатив",
  "тотальный объект",
  "препозиционное управление",
];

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

function countSentencesPlain(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  // Split on terminal punctuation followed by whitespace or end, ignoring abbreviations and ellipses (...)
  const parts = cleaned
    .replace(/\.{2,}|…/g, "⋯")
    .replace(/\b(?:e\.g|i\.e|etc|mon|yks|gen|part|illat|elat|iness|adess|allat|instr|inf)\./gi, (m) =>
      m.replace(".", "·")
    )
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.length;
}

function checkTwoSentencePlainFormat(text: string): {
  isTwoSentences: boolean;
  hasBracketTerm: boolean;
  jargonHit: string | null;
} {
  const sentenceCount = countSentencesPlain(text);
  const hasBracketTerm = /\([a-zäöåA-ZÄÖÅ0-9.\-+\s]{3,40}\)/.test(text);
  const lower = text.toLowerCase();
  const jargonHit = JARGON_BLOCKLIST.find((term) => lower.includes(term)) ?? null;
  return {
    isTwoSentences: sentenceCount === 2,
    hasBracketTerm,
    jargonHit,
  };
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function evaluateEntry(entry: CorpusArticleEntry): {
  score: BaselineArticleScore;
  structuralFindings: StructuralFinding[];
  linguisticFindings: LinguisticFinding[];
} {
  const article = entry.sourceArticle;
  const structuralFindings: StructuralFinding[] = [];
  const linguisticFindings: LinguisticFinding[] = [];

  if (article.sentences.length !== entry.sentenceGroundTruth.length) {
    structuralFindings.push({
      articleId: article.id,
      code: "sentence_count_mismatch",
      detail: `Expected ${entry.sentenceGroundTruth.length} sentences, found ${article.sentences.length}.`,
    });
  }

  if (!article.titleTranslations.en || !article.titleTranslations.ru) {
    structuralFindings.push({
      articleId: article.id,
      code: "missing_translation",
      detail: "Missing title EN/RU translation.",
    });
  }

  let annotatedSentenceCount = 0;
  let totalAnnotations = 0;
  let twoSentencePasses = 0;
  let grammarCheckedCount = 0;
  let grammarExactPassCount = 0;
  let grammarContradictionCount = 0;

  for (let i = 0; i < entry.sentenceGroundTruth.length; i += 1) {
    const gtSent = entry.sentenceGroundTruth[i];
    const actualSent = article.sentences[i];
    if (!actualSent) continue;

    const reconstructedFi = actualSent.fiSegments.map((s) => s.text).join("");
    if (normalizeWhitespace(reconstructedFi) !== normalizeWhitespace(gtSent.textFi)) {
      structuralFindings.push({
        articleId: article.id,
        sentenceId: actualSent.id,
        code: "text_reconstruction_mismatch",
        detail: `Reconstructed text differs from expected "${gtSent.textFi}".`,
      });
    }

    const enText = normalizeWhitespace(
      actualSent.translations.en.map((s) => s.text).join("")
    );
    const ruText = normalizeWhitespace(
      actualSent.translations.ru.map((s) => s.text).join("")
    );
    if (!enText || !ruText) {
      structuralFindings.push({
        articleId: article.id,
        sentenceId: actualSent.id,
        code: "missing_translation",
        detail: "Missing EN or RU sentence translation.",
      });
    }

    const fiIds = new Set(
      actualSent.fiSegments.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );
    const enIds = new Set(
      actualSent.translations.en.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );
    const ruIds = new Set(
      actualSent.translations.ru.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );

    if (actualSent.grammarAnnotations.length > 0) {
      annotatedSentenceCount += 1;
    }

    for (const ann of actualSent.grammarAnnotations) {
      totalAnnotations += 1;

      if (!fiIds.has(ann.spanId) || !enIds.has(ann.spanId) || !ruIds.has(ann.spanId)) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "span_alignment_mismatch",
          detail: `spanId "${ann.spanId}" missing in one or more language segment lists.`,
        });
      }

      const derivedFi = extractSpanPhrase(actualSent.fiSegments, ann.spanId);
      if (derivedFi && normalizeWhitespace(ann.finnishFeature) !== derivedFi) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "finnish_feature_mismatch",
          detail: `Annotation ${ann.spanId} finnishFeature "${ann.finnishFeature}" != derived segment phrase "${derivedFi}".`,
        });
      }

      const enFormat = checkTwoSentencePlainFormat(ann.explanations.en);
      const ruFormat = checkTwoSentencePlainFormat(ann.explanations.ru);
      if (enFormat.isTwoSentences && ruFormat.isTwoSentences) {
        twoSentencePasses += 1;
      } else {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "explanation_format_violation",
          detail: `Annotation ${ann.spanId} explanation sentence count EN=${countSentencesPlain(ann.explanations.en)}, RU=${countSentencesPlain(ann.explanations.ru)} (expected 2).`,
        });
      }

      if (enFormat.jargonHit || ruFormat.jargonHit) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "explanation_jargon_violation",
          detail: `Annotation ${ann.spanId} contains jargon "${enFormat.jargonHit || ruFormat.jargonHit}".`,
        });
      }

      const gtTarget = gtSent.expectedAnnotations.find((g) => g.spanId === ann.spanId);
      if (!gtTarget) continue;

      grammarCheckedCount += 1;
      let itemPassed = true;
      let hadContradiction = false;

      const labelLower = normalizeToken(ann.label);
      const forbiddenLabel = (gtTarget.forbiddenLabels ?? []).find(
        (fl) => normalizeToken(fl) === labelLower
      );
      if (forbiddenLabel) {
        itemPassed = false;
        hadContradiction = true;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "grammar",
          targetId: `${actualSent.id}:${ann.spanId}`,
          surface: ann.finnishFeature,
          kind: "grammar_contradiction_label",
          actual: ann.label,
          expected: `NOT ${forbiddenLabel} (acceptable: ${gtTarget.acceptableLabels.join(" | ")})`,
        });
      } else {
        const acceptable = gtTarget.acceptableLabels.some(
          (ok) =>
            normalizeToken(ok) === labelLower ||
            labelLower.includes(normalizeToken(ok))
        );
        if (!acceptable) {
          itemPassed = false;
          linguisticFindings.push({
            articleId: article.id,
            targetType: "grammar",
            targetId: `${actualSent.id}:${ann.spanId}`,
            surface: ann.finnishFeature,
            kind: "grammar_label_mismatch",
            actual: ann.label,
            expected: gtTarget.acceptableLabels.join(" | "),
          });
        }
      }

      const combinedExpl = `${ann.explanations.en}\n${ann.explanations.ru}`.toLowerCase();
      for (const badTerm of gtTarget.forbiddenExplanationTerms ?? []) {
        if (combinedExpl.includes(badTerm.toLowerCase())) {
          itemPassed = false;
          hadContradiction = true;
          linguisticFindings.push({
            articleId: article.id,
            targetType: "grammar",
            targetId: `${actualSent.id}:${ann.spanId}`,
            surface: ann.finnishFeature,
            kind: "grammar_contradiction_explanation",
            actual: badTerm,
            expected: "Accurate morphological explanation without false case/voice claim",
          });
        }
      }

      const lemmaLower = normalizeToken(ann.lemma);
      const lemmaOk = gtTarget.expectedLemmas.some(
        (l) => normalizeToken(l) === lemmaLower
      );
      if (!lemmaOk) {
        itemPassed = false;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "grammar",
          targetId: `${actualSent.id}:${ann.spanId}`,
          surface: ann.finnishFeature,
          kind: "grammar_lemma_mismatch",
          actual: ann.lemma,
          expected: gtTarget.expectedLemmas.join(" | "),
        });
      }

      if (hadContradiction) {
        grammarContradictionCount += 1;
      }
      if (itemPassed) {
        grammarExactPassCount += 1;
      }
    }
  }

  const coverageRatio =
    article.sentences.length > 0
      ? annotatedSentenceCount / article.sentences.length
      : 0;
  if (coverageRatio < 0.6) {
    structuralFindings.push({
      articleId: article.id,
      code: "low_annotation_coverage",
      detail: `Only ${annotatedSentenceCount}/${article.sentences.length} (${(coverageRatio * 100).toFixed(0)}%) sentences annotated (< 60%).`,
    });
  }

  let vocabCheckedCount = 0;
  let vocabExactPassCount = 0;
  let vocabContradictionCount = 0;

  for (const gtVocab of entry.vocabGroundTruth) {
    const actualVocab = article.vocabulary.find((v) => v.id === gtVocab.vocabId);
    if (!actualVocab) continue;

    vocabCheckedCount += 1;
    let vocabPassed = true;
    let hadVocabContradiction = false;

    const lemmaOk = gtVocab.expectedLemmas.some(
      (l) => normalizeToken(l) === normalizeToken(actualVocab.lemma)
    );
    if (!lemmaOk) {
      vocabPassed = false;
      linguisticFindings.push({
        articleId: article.id,
        targetType: "vocab",
        targetId: actualVocab.id,
        surface: actualVocab.formInArticle,
        kind: "vocab_lemma_mismatch",
        actual: actualVocab.lemma,
        expected: gtVocab.expectedLemmas.join(" | "),
      });
    }

    const posOk = gtVocab.expectedPos.some(
      (p) => normalizeToken(p) === normalizeToken(actualVocab.partOfSpeech)
    );
    if (!posOk) {
      vocabPassed = false;
      linguisticFindings.push({
        articleId: article.id,
        targetType: "vocab",
        targetId: actualVocab.id,
        surface: actualVocab.formInArticle,
        kind: "vocab_pos_mismatch",
        actual: actualVocab.partOfSpeech,
        expected: gtVocab.expectedPos.join(" | "),
      });
    }

    const noteLower = actualVocab.morphologyNote.toLowerCase();
    for (const forbidden of gtVocab.forbiddenNoteTokens ?? []) {
      if (noteLower.includes(forbidden.toLowerCase())) {
        vocabPassed = false;
        hadVocabContradiction = true;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "vocab",
          targetId: actualVocab.id,
          surface: actualVocab.formInArticle,
          kind: "vocab_note_contradiction",
          actual: actualVocab.morphologyNote,
          expected: `Must not contain "${forbidden}"`,
        });
      }
    }

    if (hadVocabContradiction) {
      vocabContradictionCount += 1;
    }
    if (vocabPassed) {
      vocabExactPassCount += 1;
    }
  }

  return {
    score: {
      articleId: article.id,
      source: article.source,
      titleFi: article.titleFi,
      sentenceCount: article.sentences.length,
      annotatedSentenceCount,
      annotationCount: totalAnnotations,
      vocabCount: article.vocabulary.length,
      structuralValid: structuralFindings.length === 0,
      structuralFindingCount: structuralFindings.length,
      explanationTwoSentencePassRate:
        totalAnnotations > 0 ? twoSentencePasses / totalAnnotations : 1,
      grammarCheckedCount,
      grammarExactPassCount,
      grammarContradictionCount,
      vocabCheckedCount,
      vocabExactPassCount,
      vocabContradictionCount,
    },
    structuralFindings,
    linguisticFindings,
  };
}

async function runOptionalLiveProbe(
  entry: CorpusArticleEntry
): Promise<BaselineReport["liveProbe"]> {
  const src = entry.sourceArticle;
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

  const raw: RawNewsArticle = {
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

  const startedAt = Date.now();
  const analyzer = LinguisticAnalyzer.getInstance();
  const analyzed = await analyzer.analyzeArticle(raw);
  const latencyMs = Date.now() - startedAt;

  return {
    articleId: analyzed.id,
    latencyMs,
    providerMetricsNote:
      "AiProviderPool currently returns JSON text without exposing prompt/output token counts or cost USD; token/cost metrics unavailable in baseline pool.",
    structuralPassed: analyzed.sentences.length === src.sentences.length,
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const jsonOnly = args.has("--json");
  const runLive = args.has("--live");

  const corpusPath = path.resolve(
    process.cwd(),
    "server/linguistics/eval/corpus.v1.json"
  );
  const corpusRaw = await fs.readFile(corpusPath, "utf8");
  const corpus = JSON.parse(corpusRaw) as EvaluationCorpusV1;

  const perArticle: BaselineArticleScore[] = [];
  const allStructural: StructuralFinding[] = [];
  const allLinguistic: LinguisticFinding[] = [];

  for (const entry of corpus.articles) {
    const res = evaluateEntry(entry);
    perArticle.push(res.score);
    allStructural.push(...res.structuralFindings);
    allLinguistic.push(...res.linguisticFindings);
  }

  const totalSentences = perArticle.reduce((s, a) => s + a.sentenceCount, 0);
  const totalAnnotatedSentences = perArticle.reduce(
    (s, a) => s + a.annotatedSentenceCount,
    0
  );
  const totalAnnotations = perArticle.reduce((s, a) => s + a.annotationCount, 0);
  const totalVocab = perArticle.reduce((s, a) => s + a.vocabCount, 0);
  const totalGrammarChecked = perArticle.reduce(
    (s, a) => s + a.grammarCheckedCount,
    0
  );
  const totalGrammarPass = perArticle.reduce(
    (s, a) => s + a.grammarExactPassCount,
    0
  );
  const totalGrammarContradictions = perArticle.reduce(
    (s, a) => s + a.grammarContradictionCount,
    0
  );
  const totalVocabChecked = perArticle.reduce((s, a) => s + a.vocabCheckedCount, 0);
  const totalVocabPass = perArticle.reduce((s, a) => s + a.vocabExactPassCount, 0);
  const totalVocabContradictions = perArticle.reduce(
    (s, a) => s + a.vocabContradictionCount,
    0
  );
  const totalTwoSentencePass = perArticle.reduce(
    (s, a) => s + Math.round(a.explanationTwoSentencePassRate * a.annotationCount),
    0
  );

  let liveProbe: BaselineReport["liveProbe"];
  if (runLive && corpus.articles.length > 0) {
    liveProbe = await runOptionalLiveProbe(corpus.articles[0]);
  }

  const report: BaselineReport = {
    reportVersion: REPORT_VERSION,
    corpusVersion: corpus.corpusVersion,
    mode: runLive ? "live-probe" : "offline",
    generatedAt: new Date().toISOString(),
    totals: {
      articles: perArticle.length,
      sentences: totalSentences,
      annotatedSentences: totalAnnotatedSentences,
      annotations: totalAnnotations,
      vocabEntries: totalVocab,
      structuralFindings: allStructural.length,
      explanationTwoSentencePassRate:
        totalAnnotations > 0 ? totalTwoSentencePass / totalAnnotations : 1,
      grammarChecked: totalGrammarChecked,
      grammarExactPassRate:
        totalGrammarChecked > 0 ? totalGrammarPass / totalGrammarChecked : 1,
      grammarContradictionCount: totalGrammarContradictions,
      vocabChecked: totalVocabChecked,
      vocabExactPassRate:
        totalVocabChecked > 0 ? totalVocabPass / totalVocabChecked : 1,
      vocabContradictionCount: totalVocabContradictions,
    },
    perArticle,
    structuralFindings: allStructural,
    linguisticFindings: allLinguistic,
    liveProbe,
    limitations: [
      "Offline baseline scores the frozen archived LLM outputs; provider latency, token counts, and USD cost are unavailable offline.",
      "AiProviderPool does not yet propagate usageMetadata (promptTokenCount/candidatesTokenCount); optional --live probe records wall-clock latency only.",
      "Ground truth covers selected high-value constructions and vocabulary morphology rather than exhaustive Finnish syntax.",
    ],
  };

  const outDir = path.resolve(process.cwd(), ".cache/eval");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "baseline-report.v1.json");
  await fs.writeFile(outPath, JSON.stringify(report, null, 2), "utf8");

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`\n=== Kieli & Lehti Baseline Evaluation (corpus v${report.corpusVersion}, mode=${report.mode}) ===`);
  console.log(
    `Articles: ${report.totals.articles} | Sentences: ${report.totals.sentences} (${report.totals.annotatedSentences} annotated) | Annotations: ${report.totals.annotations} | Vocab: ${report.totals.vocabEntries}`
  );
  console.log(
    `Structural findings: ${report.totals.structuralFindings} | 2-sentence explanation pass: ${(report.totals.explanationTwoSentencePassRate * 100).toFixed(1)}%`
  );
  console.log(
    `Grammar pass: ${totalGrammarPass}/${totalGrammarChecked} (${(report.totals.grammarExactPassRate * 100).toFixed(1)}%) | Contradictions: ${report.totals.grammarContradictionCount}`
  );
  console.log(
    `Vocab pass:   ${totalVocabPass}/${totalVocabChecked} (${(report.totals.vocabExactPassRate * 100).toFixed(1)}%) | Contradictions: ${report.totals.vocabContradictionCount}`
  );

  console.log("\nPer-article summary:");
  for (const a of perArticle) {
    console.log(
      `- ${a.articleId} (${a.source}): sents=${a.annotatedSentenceCount}/${a.sentenceCount}, structIssues=${a.structuralFindingCount}, grammar=${a.grammarExactPassCount}/${a.grammarCheckedCount} (contradictions=${a.grammarContradictionCount}), vocab=${a.vocabExactPassCount}/${a.vocabCheckedCount} (contradictions=${a.vocabContradictionCount})`
    );
  }

  if (allLinguistic.length > 0) {
    console.log(`\nLinguistic findings (${allLinguistic.length}):`);
    for (const f of allLinguistic) {
      console.log(
        `- [${f.kind}] ${f.articleId} ${f.targetId} ("${f.surface}"): actual="${f.actual}" | expected="${f.expected}"`
      );
    }
  }

  if (allStructural.length > 0) {
    console.log(`\nStructural findings (${allStructural.length}):`);
    for (const f of allStructural) {
      console.log(
        `- [${f.code}] ${f.articleId}${f.sentenceId ? ` ${f.sentenceId}` : ""}: ${f.detail}`
      );
    }
  }

  if (liveProbe) {
    console.log(
      `\nLive probe (${liveProbe.articleId}): latency=${liveProbe.latencyMs}ms, structuralPassed=${liveProbe.structuralPassed}. ${liveProbe.providerMetricsNote}`
    );
  }

  console.log(`\nReport written to ${path.relative(process.cwd(), outPath)}`);
}

main().catch((err) => {
  console.error("Baseline evaluation failed:", err);
  process.exit(1);
});
