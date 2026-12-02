import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { LinguisticAnalyzer } from "../../ai/linguisticAnalyzer.ts";
import type { RawNewsArticle } from "../../sources/types.ts";
import {
  aggregateCorpusScores,
  evaluateCorpusEntry,
} from "./corpusScorer.ts";
import type {
  BaselineArticleScore,
  BaselineReport,
  CorpusArticleEntry,
  EvaluationCorpusV1,
  LinguisticFinding,
  StructuralFinding,
} from "./corpusTypes.ts";

const REPORT_VERSION = "1.0.0";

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
    const res = evaluateCorpusEntry(entry);
    perArticle.push(res.score);
    allStructural.push(...res.structuralFindings);
    allLinguistic.push(...res.linguisticFindings);
  }

  const aggregated = aggregateCorpusScores(perArticle, allStructural.length);
  const {
    grammarPassCount: totalGrammarPass,
    vocabPassCount: totalVocabPass,
  } = aggregated.counts;
  const {
    grammarChecked: totalGrammarChecked,
    vocabChecked: totalVocabChecked,
  } = aggregated.totals;

  let liveProbe: BaselineReport["liveProbe"];
  if (runLive && corpus.articles.length > 0) {
    liveProbe = await runOptionalLiveProbe(corpus.articles[0]);
  }

  const report: BaselineReport = {
    reportVersion: REPORT_VERSION,
    corpusVersion: corpus.corpusVersion,
    mode: runLive ? "live-probe" : "offline",
    generatedAt: new Date().toISOString(),
    totals: aggregated.totals,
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
