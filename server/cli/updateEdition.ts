import "dotenv/config";
import { serverConfig } from "../config/env.ts";
import { editionUpdater } from "../services/editionUpdater.ts";

async function main() {
  console.log(`Updating news archive (target=${serverConfig.archiveTarget})`);
  const { summary } = await editionUpdater.updateEdition({
    perSourceLimit: serverConfig.articlesPerSource,
    onProgress: (msg) => console.log(msg),
  });

  console.log(
    `Done. Existing retained: ${summary.existingCount}, newly parsed: ${summary.newlyAddedCount}, pruned: ${summary.prunedCount}, total available: ${summary.totalCount}.`
  );
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Failed to update parsed news edition:", message);
  process.exit(1);
});
