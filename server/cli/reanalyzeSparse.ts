import "dotenv/config";
import { AiProviderPool } from "../ai/providerPool.ts";
import { serverConfig } from "../config/env.ts";
import { sparseReanalyzer } from "../services/sparseReanalyzer.ts";

function parseLimitArg(argv: string[]): number {
  const arg = argv.find((a) => a.startsWith("--limit="));
  if (!arg) return 6;
  const parsed = Number(arg.slice("--limit=".length));
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 12) : 6;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const limit = parseLimitArg(process.argv.slice(2));

  console.log(
    `${dryRun ? "[Dry Run] Scanning" : "Re-analyzing"} up to ${limit} latest sparse article(s) (target=${serverConfig.archiveTarget})`
  );

  try {
    const summary = await sparseReanalyzer.reanalyzeLatestSparse({
      limit,
      dryRun,
      onProgress: (msg) => console.log(msg),
    });

    for (const item of summary.candidates) {
      const afterText =
        item.afterCoverage !== undefined
          ? ` -> ${item.afterCoverage}% (${item.afterAnnotations} anns)`
          : "";
      console.log(
        `- ${item.id} (${item.publishedAt}): ${item.beforeCoverage}% (${item.beforeAnnotations} anns)${afterText} | ${item.titleFi}`
      );
    }

    if (dryRun) {
      console.log(
        `Dry run complete. Found ${summary.candidatesFound}/${summary.articlesScanned} sparse article(s).`
      );
      return;
    }

    console.log(
      `Done. Re-analyzed and updated ${summary.articlesUpdated}/${summary.candidatesFound} sparse article(s).`
    );
  } finally {
    AiProviderPool.getInstance().logRunSummary((msg) => console.log(msg));
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Failed to re-analyze sparse articles:", message);
  process.exit(1);
});
