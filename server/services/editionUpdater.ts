import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type EditionIndex,
} from "../../src/types/linguistics.ts";
import {
  ArticleValidationError,
  LinguisticAnalyzer,
  packArticleBatches,
} from "../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../config/env.ts";
import { cloudflarePublisher } from "../repositories/cloudflarePublisher.ts";
import {
  buildEditionIndex,
  EditionRepository,
  isArticleExpired,
} from "../repositories/editionRepository.ts";
import { NewsSourceFactory } from "../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../sources/types.ts";

export interface UpdateSummary {
  existingCount: number;
  newlyAddedCount: number;
  prunedCount: number;
  totalCount: number;
}

export class EditionUpdater {
  private readonly repository: EditionRepository;

  public constructor(repository = new EditionRepository()) {
    this.repository = repository;
  }

  public async updateEdition(options?: {
    perSourceLimit?: number;
    onProgress?: (msg: string) => void;
  }): Promise<{ index: EditionIndex; summary: UpdateSummary }> {
    const limit = options?.perSourceLimit ?? serverConfig.articlesPerSource;
    const log = options?.onProgress ?? (() => {});
    const target = serverConfig.archiveTarget;
    const useFs = target === "fs" || target === "both";
    const useCloudflare = target === "cloudflare" || target === "both";

    const retainedByGuid = new Map<string, { article: AnalyzedArticle; file: string }>();
    const knownGuids = new Set<string>();
    let prunedCount = 0;

    if (useFs) {
      await this.repository.ensureDirs();
      const existingFiles = await this.repository.listArticleFiles();

      for (const fileName of existingFiles) {
        const article = await this.repository.readArticleFile(fileName);
        if (!article) {
          continue;
        }
        if (isArticleExpired(article.publishedAt, article.analyzedAt)) {
          await this.repository.deleteArticleFile(fileName);
          prunedCount += 1;
          continue;
        }
        retainedByGuid.set(article.guid, { article, file: fileName });
        knownGuids.add(article.guid);
      }

      log(
        serverConfig.retentionDays > 0
          ? `Loaded ${retainedByGuid.size} active article file(s) from folder (removed ${prunedCount} older than ${serverConfig.retentionDays} days).`
          : `Loaded ${retainedByGuid.size} article file(s) from folder (accumulating archive; pruning disabled).`
      );
    }

    if (useCloudflare) {
      const cfGuids = await cloudflarePublisher.fetchLatestGuids(200);
      for (const guid of cfGuids) {
        knownGuids.add(guid);
      }
      log(
        `Loaded ${cfGuids.length} recent article GUID(s) from Cloudflare D1.`
      );
    }

    let unseenRaw: RawNewsArticle[] =
      await NewsSourceFactory.fetchNewFromAllSources(limit, knownGuids);

    if (useCloudflare && unseenRaw.length > 0) {
      const existingInD1 = await cloudflarePublisher.checkExistingGuids(
        unseenRaw.map((item) => item.guid)
      );
      if (existingInD1.size > 0) {
        unseenRaw = unseenRaw.filter((item) => !existingInD1.has(item.guid));
      }
    }

    log(`Found ${unseenRaw.length} new article(s) to analyze across Yle and Ilta-Sanomat.`);

    const analyzer = LinguisticAnalyzer.getInstance();
    let newlyAddedCount = 0;
    const batchSize = Math.max(1, serverConfig.maxArticlesPerBatch);
    const batches = packArticleBatches(unseenRaw, batchSize);

    const persistIndex = async (): Promise<EditionIndex> => {
      if (!useFs) {
        return {
          updatedAt: new Date().toISOString(),
          retentionDays: serverConfig.retentionDays,
          languageSignature: LANGUAGE_SIGNATURE,
          items: [],
        };
      }
      const nextIndex = buildEditionIndex(
        retainedByGuid.values(),
        serverConfig.retentionDays
      );
      await this.repository.writeIndex(nextIndex);
      return nextIndex;
    };

    for (let batchIdx = 0; batchIdx < batches.length; batchIdx += 1) {
      const chunk = batches[batchIdx];
      const batchNum = batchIdx + 1;
      const totalBatches = batches.length;
      log(
        `[Batch ${batchNum}/${totalBatches}] Analyzing ${chunk.length} article(s): ${chunk
          .map((a) => a.titleFi)
          .join(" | ")}`
      );

      try {
        const analyzedList = await analyzer.analyzeArticleBatch(chunk, log);
        for (const analyzed of analyzedList) {
          const savedFile = useFs
            ? await this.repository.writeArticle(analyzed)
            : `${analyzed.id}.json`;
          retainedByGuid.set(analyzed.guid, { article: analyzed, file: savedFile });
          newlyAddedCount += 1;
        }
        if (useCloudflare && analyzedList.length > 0) {
          const pubResult = await cloudflarePublisher.publishArticles(analyzedList);
          log(
            `Published ${pubResult.publishedCount} article(s) to Cloudflare R2 + D1 (cachePurged=${pubResult.cachePurged}).`
          );
        }
        await persistIndex();
      } catch (err) {
        if (err instanceof ArticleValidationError) {
          log(
            `Skipped batch ${batchNum} after quality validation failed (${err.message}); no incomplete articles were saved.`
          );
          continue;
        }
        if (newlyAddedCount > 0) {
          const msg = err instanceof Error ? err.message : String(err);
          log(
            `Stopped early after saving ${newlyAddedCount} new article(s) (${msg}). Remaining articles will run on the next update.`
          );
          break;
        }
        throw err;
      }
    }

    const index = await persistIndex();
    let totalCount = index.items.length;
    if (useCloudflare && !useFs) {
      const remoteSummary = await cloudflarePublisher.fetchPublicEditionSummary();
      totalCount = remoteSummary.totalItems;
    }

    return {
      index,
      summary: {
        existingCount: Math.max(0, totalCount - newlyAddedCount),
        newlyAddedCount,
        prunedCount,
        totalCount,
      },
    };
  }

  public async readIndexOnly(): Promise<EditionIndex> {
    const existing = await this.repository.readIndex();
    if (existing) {
      return existing;
    }
    return {
      updatedAt: new Date().toISOString(),
      retentionDays: serverConfig.retentionDays,
      languageSignature: LANGUAGE_SIGNATURE,
      items: [],
    };
  }

  public async readArticleById(articleId: string): Promise<AnalyzedArticle | null> {
    return this.repository.readArticleById(articleId);
  }
}

export const editionUpdater = new EditionUpdater();
