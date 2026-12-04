import "dotenv/config";
import { AiProviderPool } from "../ai/providerPool.ts";
import { serverConfig } from "../config/env.ts";
import { explanationSimplifier } from "../services/explanationSimplifier.ts";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  console.log(
    `${dryRun ? "[Dry Run] Inspecting" : "Simplifying"} archived articles (target=${serverConfig.archiveTarget})`
  );

  try {
    const summary = await explanationSimplifier.simplifyExistingArchive({
      dryRun,
      onProgress: (msg) => console.log(msg),
    });

    if (summary.dryRun) {
      console.log(
        `Dry run complete. Articles: ${summary.articlesScanned}, annotations ready for 1-burst rewrite: ${summary.annotationsTotal}.`
      );
      return;
    }

    console.log(
      `Done. Articles updated: ${summary.articlesUpdated}/${summary.articlesScanned}, annotations simplified: ${summary.annotationsUpdated}/${summary.annotationsTotal}.`
    );
  } finally {
    AiProviderPool.getInstance().logRunSummary((msg) => console.log(msg));
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Failed to simplify existing explanations:", message);
  process.exit(1);
});
