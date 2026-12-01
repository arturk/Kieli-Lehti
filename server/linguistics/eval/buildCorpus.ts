import fs from "node:fs/promises";
import path from "node:path";
import type { AnalyzedArticle } from "../../../src/types/linguistics.ts";
import type {
  CorpusArticleEntry,
  EvaluationCorpusV1,
  ExpectedGrammarTarget,
  ExpectedVocabTarget,
} from "./corpusTypes.ts";

interface RawGroundTruthFile {
  corpusVersion: string;
  description: string;
  articles: Record<
    string,
    {
      sentences: Array<{
        sentenceIndex: number;
        phenomenaTags: string[];
        expectedAnnotations: ExpectedGrammarTarget[];
      }>;
      vocab: ExpectedVocabTarget[];
    }
  >;
}

async function main() {
  const evalDir = path.resolve(process.cwd(), "server/linguistics/eval");
  const articlesDir = path.resolve(process.cwd(), "public/data/articles");
  const gtPath = path.join(evalDir, "groundTruth.v1.json");
  const outPath = path.join(evalDir, "corpus.v1.json");

  const gtRaw = await fs.readFile(gtPath, "utf8");
  const gt = JSON.parse(gtRaw) as RawGroundTruthFile;

  const entries: CorpusArticleEntry[] = [];

  for (const [articleId, spec] of Object.entries(gt.articles)) {
    const articlePath = path.join(articlesDir, `${articleId}.json`);
    const articleRaw = await fs.readFile(articlePath, "utf8");
    const sourceArticle = JSON.parse(articleRaw) as AnalyzedArticle;

    const sentenceGroundTruth = spec.sentences.map((s) => {
      const sent = sourceArticle.sentences[s.sentenceIndex];
      if (!sent) {
        throw new Error(
          `Missing sentenceIndex ${s.sentenceIndex} in article ${articleId}`
        );
      }
      return {
        sentenceId: sent.id,
        sentenceIndex: s.sentenceIndex,
        textFi: sent.fiSegments.map((seg) => seg.text).join(""),
        phenomenaTags: s.phenomenaTags,
        expectedAnnotations: s.expectedAnnotations,
      };
    });

    entries.push({
      articleId,
      sourceArticle,
      sentenceGroundTruth,
      vocabGroundTruth: spec.vocab,
    });
  }

  const corpus: EvaluationCorpusV1 = {
    corpusVersion: gt.corpusVersion,
    createdAt: new Date().toISOString(),
    description: gt.description,
    articles: entries,
  };

  await fs.writeFile(outPath, JSON.stringify(corpus, null, 2), "utf8");
  console.log(
    `Built frozen corpus ${outPath} with ${entries.length} articles, ${entries.reduce((n, a) => n + a.sentenceGroundTruth.length, 0)} sentences.`
  );
}

main().catch((err) => {
  console.error("Failed to build corpus.v1.json:", err);
  process.exit(1);
});
