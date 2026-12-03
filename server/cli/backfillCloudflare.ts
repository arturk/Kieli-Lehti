import "dotenv/config";
import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import { validateArticleAnalysis } from "../../src/utils/articleSchema.ts";
import { cloudflarePublisher } from "../repositories/cloudflarePublisher.ts";
import { EditionRepository } from "../repositories/editionRepository.ts";

async function main() {
  if (!cloudflarePublisher.isConfigured()) {
    throw new Error(
      "Set CLOUDFLARE_PUBLISH_URL and CLOUDFLARE_PUBLISH_SECRET before running backfill."
    );
  }

  const repo = new EditionRepository();
  const files = (await repo.listArticleFiles()).sort();
  if (files.length === 0) {
    console.log("No local article JSON files found to backfill.");
    return;
  }

  const validArticles: AnalyzedArticle[] = [];
  for (const fileName of files) {
    const article = await repo.readArticleFile(fileName);
    if (!article) {
      console.warn(`Skipped unreadable file: ${fileName}`);
      continue;
    }
    const check = validateArticleAnalysis(article);
    if (!check.valid) {
      console.warn(
        `Skipped invalid article ${fileName}: ${check.errors.slice(0, 2).join("; ")}`
      );
      continue;
    }
    validArticles.push(article);
  }

  console.log(
    `Publishing ${validArticles.length} validated article(s) to Cloudflare R2 + D1...`
  );
  const result = await cloudflarePublisher.publishArticles(validArticles, 10);
  const edition = await cloudflarePublisher.fetchPublicEditionSummary();

  console.log(
    `Backfill complete: published ${result.publishedCount} article(s), cachePurged=${result.cachePurged}. Live D1 totalItems=${edition.totalItems} (Yle=${edition.sourceCounts["Yle Uutiset"]}, IS=${edition.sourceCounts["Ilta-Sanomat"]}).`
  );
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Cloudflare backfill failed:", message);
  process.exit(1);
});
