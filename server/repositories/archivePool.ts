import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import { serverConfig } from "../config/env.ts";
import { cloudflarePublisher } from "./cloudflarePublisher.ts";
import { buildEditionIndex, EditionRepository } from "./editionRepository.ts";

export interface ArchiveTargetFlags {
  useFs: boolean;
  useCloudflare: boolean;
}

export function getArchiveTargetFlags(): ArchiveTargetFlags {
  const target = serverConfig.archiveTarget;
  return {
    useFs: target === "fs" || target === "both",
    useCloudflare: target === "cloudflare" || target === "both",
  };
}

export async function loadArchivePool(
  repository: EditionRepository,
  remoteLimit = 30
): Promise<Map<string, AnalyzedArticle>> {
  const { useFs } = getArchiveTargetFlags();
  const allArticlesByFile = new Map<string, AnalyzedArticle>();

  if (useFs) {
    await repository.ensureDirs();
    const files = (await repository.listArticleFiles()).sort();
    for (const fileName of files) {
      const article = await repository.readArticleFile(fileName);
      if (article) {
        allArticlesByFile.set(fileName, article);
      }
    }
    return allArticlesByFile;
  }

  const remoteArticles = await cloudflarePublisher.fetchLatestArticles(remoteLimit);
  for (const article of remoteArticles) {
    allArticlesByFile.set(`${article.id}.json`, article);
  }
  return allArticlesByFile;
}

export async function persistUpdatedArchiveArticles(
  repository: EditionRepository,
  allArticlesByFile: Map<string, AnalyzedArticle>,
  updatedArticles: AnalyzedArticle[]
): Promise<void> {
  if (updatedArticles.length === 0) return;
  const { useFs, useCloudflare } = getArchiveTargetFlags();

  if (useFs) {
    const nextIndex = buildEditionIndex(
      Array.from(allArticlesByFile.entries(), ([file, article]) => ({
        file,
        article,
      })),
      serverConfig.retentionDays
    );
    await repository.writeIndex(nextIndex);
  }

  if (useCloudflare) {
    await cloudflarePublisher.publishArticles(updatedArticles);
  }
}
