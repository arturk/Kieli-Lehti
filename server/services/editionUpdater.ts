import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
} from "../../src/types/linguistics.ts";
import { LinguisticAnalyzer } from "../ai/linguisticAnalyzer.ts";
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

    const unseenRaw: RawNewsArticle[] = await NewsSourceFactory.fetchNewFromAllSources(
      limit,
      knownGuids
    );

    log(`Found ${unseenRaw.length} new article(s) to analyze across Yle and Ilta-Sanomat.`);

    const analyzer = LinguisticAnalyzer.getInstance();
    let newlyAddedCount = 0;

    for (let idx = 0; idx < unseenRaw.length; idx += 1) {
      const raw = unseenRaw[idx];
      log(`[${idx + 1}/${unseenRaw.length}] Analyzing (${raw.source}): ${raw.titleFi}`);
      const analyzed = await analyzer.analyzeArticle(raw);
      const savedFile = await this.repository.writeArticle(analyzed);
      retainedByGuid.set(analyzed.guid, { article: analyzed, file: savedFile });
      newlyAddedCount += 1;
    }

    const summaries: ArticleSummary[] = Array.from(retainedByGuid.values())
      .map(({ article, file }) =>
        toArticleSummary(article, file || toArticleFileName(article.id))
      )
      .sort((a, b) => {
        const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
        const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
        return tB - tA;
      });

    const index: EditionIndex = {
      updatedAt: new Date().toISOString(),
      retentionDays: serverConfig.retentionDays,
      languageSignature: LANGUAGE_SIGNATURE,
      items: summaries,
    };

    await this.repository.writeIndex(index);

    return {
      index,
      summary: {
        existingCount: retainedByGuid.size - newlyAddedCount,
        newlyAddedCount,
        prunedCount,
        totalCount: summaries.length,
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
