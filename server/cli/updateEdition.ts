import "dotenv/config";
import { serverConfig } from "../config/env.ts";
import { editionUpdater } from "../services/editionUpdater.ts";

async function main() {
  console.log(`Updating article folder -> ${serverConfig.articlesDir}`);
  const { summary } = await editionUpdater.updateEdition({
    perSourceLimit: serverConfig.articlesPerSource,
    onProgress: (msg) => console.log(msg),
  });

  console.log(
    `Done. Existing retained: ${summary.existingCount}, newly parsed: ${summary.newlyAddedCount}, pruned (>30d): ${summary.prunedCount}, total available: ${summary.totalCount}.`
  );
}

main().catch((err) => {
  console.error("Failed to update parsed news edition:", err);
  process.exit(1);
});
