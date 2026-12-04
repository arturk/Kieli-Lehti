import "dotenv/config";
import { AiProviderPool } from "../ai/providerPool.ts";
import { serverConfig } from "../config/env.ts";
import { editionUpdater } from "../services/editionUpdater.ts";

async function main() {
  console.log(`Updating news archive (target=${serverConfig.archiveTarget})`);
  try {
    const { summary } = await editionUpdater.updateEdition({
      perSourceLimit: serverConfig.articlesPerSource,
      onProgress: (msg) => console.log(msg),
    });

    console.log(
      `Done. Existing retained: ${summary.existingCount}, newly parsed: ${summary.newlyAddedCount}, pruned: ${summary.prunedCount}, total available: ${summary.totalCount}.`
    );
  } finally {
    AiProviderPool.getInstance().logRunSummary((msg) => console.log(msg));
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Failed to update parsed news edition:", message);
  process.exit(1);
});
