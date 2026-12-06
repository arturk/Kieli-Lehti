import "dotenv/config";
import { AiProviderPool } from "../ai/providerPool.ts";
import { serverConfig } from "../config/env.ts";
import { incompleteArticleRefresher } from "../services/incompleteRefresher.ts";

function parseLimitArg(argv: string[]): number {
  const arg = argv.find((a) => a.startsWith("--limit="));
  if (!arg) return 6;
  const parsed = Number(arg.slice("--limit=".length));
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 20) : 6;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const limit = parseLimitArg(process.argv.slice(2));

  console.log(
    `${dryRun ? "[Dry Run] Checking" : "Refreshing"} up to ${limit} latest archived article(s) against live Yle/IS sources...`
  );

  try {
    const summary = await incompleteArticleRefresher.refreshIncompleteFromSources({
      limit,
      dryRun,
      onProgress: (msg) => console.log(msg),
    });

    for (const item of summary.items) {
      console.log(
        `- ${item.id} (${item.source}): ${item.archivedSentences} -> ${item.originalSentences} sentences${
          item.updated ? " [UPDATED]" : ""
        } | ${item.titleFi}`
      );
    }

    if (dryRun) {
      console.log(
        `Dry run complete. Found ${summary.incompleteFound}/${summary.articlesChecked} incomplete article(s) (target=${serverConfig.archiveTarget}).`
      );
      return;
    }

    console.log(
      `Done. Refreshed ${summary.articlesUpdated}/${summary.incompleteFound} incomplete article(s).`
    );
  } finally {
    AiProviderPool.getInstance().logRunSummary((msg) => console.log(msg));
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Failed to refresh incomplete articles:", message);
  process.exit(1);
});
