import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { serverConfig } from "../config/env.ts";
import {
  createFinnishMorphAnalyzer,
  type PrecomputedMorphBundle,
} from "../linguistics/analyzers/index.ts";
import { buildSentenceInputsForRawArticles } from "../linguistics/hybridPipeline.ts";
import {
  EditionRepository,
  isArticleExpired,
} from "../repositories/editionRepository.ts";
import {
  reconstructRawArticle,
  SparseReanalyzer,
} from "../services/sparseReanalyzer.ts";
import { NewsSourceFactory } from "../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../sources/types.ts";

interface PrefetchedRawArticlesBundle {
  version: 1;
  generatedAt: string;
  articles: RawNewsArticle[];
}

function parseOutDirArg(argv: string[]): string {
  const arg = argv.find((a) => a.startsWith("--out-dir="));
  const raw = arg ? arg.slice("--out-dir=".length).trim() : ".cache/ci";
  return path.resolve(process.cwd(), raw || ".cache/ci");
}

function parseReanalyzeSparseArg(argv: string[]): number {
  const arg = argv.find((a) => a.startsWith("--reanalyze-sparse="));
  const raw = arg
    ? arg.slice("--reanalyze-sparse=".length).trim()
    : (process.env.REANALYZE_SPARSE_COUNT ?? "").trim();
  if (!raw || raw === "0") return 0;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 12) : 0;
}

async function main() {
  const args = process.argv.slice(2);
  const outDir = parseOutDirArg(args);
  const reanalyzeSparseLimit = parseReanalyzeSparseArg(args);

  await fs.mkdir(outDir, { recursive: true });

  const repository = new EditionRepository();
  await repository.ensureDirs();
  const existingFiles = await repository.listArticleFiles();

  const knownGuids = new Set<string>();
  for (const fileName of existingFiles) {
    const article = await repository.readArticleFile(fileName);
    if (!article) continue;
    if (isArticleExpired(article.publishedAt, article.analyzedAt)) continue;
    knownGuids.add(article.guid);
  }

  console.log(
    `[PrecomputeMorph] Loaded ${knownGuids.size} active article GUID(s) from ${serverConfig.articlesDir}.`
  );

  const unseenRaw = await NewsSourceFactory.fetchNewFromAllSources(
    serverConfig.articlesPerSource,
    knownGuids
  );

  const rawBundle: PrefetchedRawArticlesBundle = {
    version: 1,
    generatedAt: new Date().toISOString(),
    articles: unseenRaw,
  };
  const rawArticlesPath = path.join(outDir, "raw-articles.json");
  await fs.writeFile(
    rawArticlesPath,
    JSON.stringify(rawBundle, null, 2),
    "utf8"
  );
  console.log(
    `[PrecomputeMorph] Wrote ${unseenRaw.length} unseen RSS article(s) -> ${path.relative(process.cwd(), rawArticlesPath)}`
  );

  const targetRawArticles: RawNewsArticle[] = [...unseenRaw];
  const seenTargetGuids = new Set(unseenRaw.map((a) => a.guid));

  if (reanalyzeSparseLimit > 0) {
    const sparse = new SparseReanalyzer(repository);
    const { candidates } = await sparse.findLatestSparseArticles({
      limit: reanalyzeSparseLimit,
    });
    for (const candidate of candidates) {
      if (!seenTargetGuids.has(candidate.article.guid)) {
        targetRawArticles.push(reconstructRawArticle(candidate.article));
        seenTargetGuids.add(candidate.article.guid);
      }
    }
    console.log(
      `[PrecomputeMorph] Added ${candidates.length} sparse re-analysis candidate(s) (limit=${reanalyzeSparseLimit}).`
    );
  }

  const { sentenceInputs } = buildSentenceInputsForRawArticles(targetRawArticles);
  if (sentenceInputs.length === 0) {
    console.log(
      "[PrecomputeMorph] No Finnish sentences require pre-analysis; skipping morph-bundle.json."
    );
    return;
  }

  const analyzer = createFinnishMorphAnalyzer();
  const morphBatch = await analyzer.analyzeSentences(sentenceInputs);

  if (morphBatch.status === "unavailable") {
    console.warn(
      `[PrecomputeMorph] Morphological analyzer (${morphBatch.analyzerId}) unavailable (${morphBatch.reason}); downstream LLM job will degrade cleanly to LLM-only analysis.`
    );
    return;
  }

  const morphBundle: PrecomputedMorphBundle = {
    analyzer: morphBatch.analyzer,
    sentences: Object.fromEntries(morphBatch.analysesBySentenceId.entries()),
  };
  const morphBundlePath = path.join(outDir, "morph-bundle.json");
  await fs.writeFile(
    morphBundlePath,
    JSON.stringify(morphBundle, null, 2),
    "utf8"
  );

  console.log(
    `[PrecomputeMorph] Wrote ${morphBatch.analysesBySentenceId.size} sentence analyses (${morphBatch.analyzer.id}@${morphBatch.analyzer.version}) for ${targetRawArticles.length} article(s) -> ${path.relative(process.cwd(), morphBundlePath)}`
  );
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("[PrecomputeMorph] Unexpected failure:", message);
  process.exit(1);
});
