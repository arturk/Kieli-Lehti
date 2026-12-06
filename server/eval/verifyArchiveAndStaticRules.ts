import {
  verifyEditionCacheAndFreshness,
  verifyLiveArchiveCoverage,
} from "./suites/archiveAndCacheSuite.ts";
import { verifyCatalogHygiene } from "./suites/catalogHygieneSuite.ts";
import {
  verifyRecallSrsAndFiltering,
  verifyRuleResolutionAndMorphemes,
  verifyTextHighlighter,
} from "./suites/grammarUiLogicSuite.ts";
import { verifySourceExtractionAndPipeline } from "./suites/sourceAndPipelineSuite.ts";
import { verifyStaticChecksAndSanitizer } from "./suites/staticGrammarAndSanitizerSuite.ts";

async function main(): Promise<void> {
  verifyCatalogHygiene();
  verifyRuleResolutionAndMorphemes();
  verifyTextHighlighter();
  verifyRecallSrsAndFiltering();
  verifySourceExtractionAndPipeline();
  verifyStaticChecksAndSanitizer();
  await verifyEditionCacheAndFreshness();
  await verifyLiveArchiveCoverage();
}

main().catch((err) => {
  console.error("Archive & static rule verification failed:", err);
  process.exit(1);
});
