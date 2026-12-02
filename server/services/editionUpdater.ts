import fs from "node:fs/promises";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
} from "../../src/types/linguistics.ts";
import {
  ArticleValidationError,
  LinguisticAnalyzer,
} from "../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../config/env.ts";
import {
  EditionRepository,
  isArticleExpired,
  toArticleFileName,
  toArticleSummary,
} from "../repositories/editionRepository.ts";
import { NewsSourceFactory } from "../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../sources/types.ts";

export interface UpdateSummary {
  existingCount: number;
  newlyAddedCount: number;
  prunedCount: number;
  totalCount: number;
}

function isValidRawNewsArticle(value: unknown): value is RawNewsArticle {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    typeof v.guid === "string" &&
    v.guid.length > 0 &&
    typeof v.contentHash === "string" &&
    (v.sourceId === "yle" || v.sourceId === "iltasanomat") &&
    typeof v.source === "string" &&
    typeof v.section === "string" &&
    typeof v.titleFi === "string" &&
    typeof v.url === "string" &&
    typeof v.publishedAt === "string" &&
    typeof v.leadFi === "string" &&
    Array.isArray(v.paragraphs) &&
    v.paragraphs.every((p) => typeof p === "string")
  );
}

async function tryLoadPrefetchedRawArticles(
  filePath: string,
  knownGuids: Set<string>,
  onLog: (msg: string) => void
): Promise<RawNewsArticle[] | null> {
  if (!filePath.trim()) return null;
  try {
    const rawJson = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(rawJson) as { articles?: unknown };
    if (!parsed || !Array.isArray(parsed.articles)) {
      onLog(
        `[EditionUpdater] Ignoring malformed prefetched raw articles bundle at ${filePath}; falling back to live RSS.`
      );
      return null;
    }
    const valid = parsed.articles
      .filter(isValidRawNewsArticle)
      .filter((a) => !knownGuids.has(a.guid));
    onLog(
      `Loaded ${valid.length} unseen pre-fetched raw article(s) from ${filePath}.`
    );
    return valid;
  } catch {
    onLog(
      `[EditionUpdater] Prefetched raw articles file unavailable at ${filePath}; fetching live RSS feeds.`
    );
    return null;
  }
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

    if (serverConfig.hybridAnalysisMode !== "off") {
      log(
        `Hybrid analysis pipeline active: HYBRID_ANALYSIS_MODE=${serverConfig.hybridAnalysisMode}, FINNISH_ANALYZER_MODE=${serverConfig.finnishAnalyzerMode}.`
      );
    }

    await this.repository.ensureDirs();
    const existingFiles = await this.repository.listArticleFiles();

    const retainedByGuid = new Map<string, { article: AnalyzedArticle; file: string }>();
    let prunedCount = 0;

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
    }

    const knownGuids = new Set(retainedByGuid.keys());
    log(
      serverConfig.retentionDays > 0
        ? `Loaded ${retainedByGuid.size} active article file(s) from folder (removed ${prunedCount} older than ${serverConfig.retentionDays} days).`
        : `Loaded ${retainedByGuid.size} article file(s) from folder (accumulating archive; pruning disabled).`
    );

    const prefetched = await tryLoadPrefetchedRawArticles(
      serverConfig.prefetchedRawArticlesFile,
      knownGuids,
      log
    );
    const unseenRaw: RawNewsArticle[] =
      prefetched ??
      (await NewsSourceFactory.fetchNewFromAllSources(limit, knownGuids));

    log(`Found ${unseenRaw.length} new article(s) to analyze across Yle and Ilta-Sanomat.`);

    const analyzer = LinguisticAnalyzer.getInstance();
    let newlyAddedCount = 0;
    const batchSize = Math.max(1, serverConfig.maxArticlesPerBatch);

    const persistIndex = async (): Promise<EditionIndex> => {
      const summaries: ArticleSummary[] = Array.from(retainedByGuid.values())
        .map(({ article, file }) =>
          toArticleSummary(article, file || toArticleFileName(article.id))
        )
        .sort((a, b) => {
          const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
          const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
          return tB - tA;
        });

      const nextIndex: EditionIndex = {
        updatedAt: new Date().toISOString(),
        retentionDays: serverConfig.retentionDays,
        languageSignature: LANGUAGE_SIGNATURE,
        items: summaries,
      };
      await this.repository.writeIndex(nextIndex);
      return nextIndex;
    };

    for (let start = 0; start < unseenRaw.length; start += batchSize) {
      const chunk = unseenRaw.slice(start, start + batchSize);
      const batchNum = Math.floor(start / batchSize) + 1;
      const totalBatches = Math.ceil(unseenRaw.length / batchSize);
      log(
        `[Batch ${batchNum}/${totalBatches}] Analyzing ${chunk.length} article(s) in 1 Gemini request: ${chunk
          .map((a) => a.titleFi)
          .join(" | ")}`
      );

      try {
        const analyzedList = await analyzer.analyzeArticleBatch(chunk, log);
        for (const analyzed of analyzedList) {
          const savedFile = await this.repository.writeArticle(analyzed);
          retainedByGuid.set(analyzed.guid, { article: analyzed, file: savedFile });
          newlyAddedCount += 1;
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

    return {
      index,
      summary: {
        existingCount: retainedByGuid.size - newlyAddedCount,
        newlyAddedCount,
        prunedCount,
        totalCount: index.items.length,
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
