import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import {
  LinguisticAnalyzer,
  packArticleBatches,
} from "../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../config/env.ts";
import {
  getArchiveTargetFlags,
  loadArchivePool,
  persistUpdatedArchiveArticles,
} from "../repositories/archivePool.ts";
import { EditionRepository } from "../repositories/editionRepository.ts";
import { NewsSourceFactory } from "../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import { splitArticleParagraphs } from "../utils/finnishSentences.ts";

export interface IncompleteRefreshSummary {
  articlesChecked: number;
  incompleteFound: number;
  articlesUpdated: number;
  dryRun: boolean;
  items: Array<{
    id: string;
    source: string;
    titleFi: string;
    publishedAt: string;
    archivedSentences: number;
    originalSentences: number;
    updated: boolean;
  }>;
}

interface PendingBackfill {
  fileName: string;
  archived: AnalyzedArticle;
  refetched: RawNewsArticle;
  originalSentences: number;
}

export class IncompleteArticleRefresher {
  private readonly repository: EditionRepository;

  public constructor(repository = new EditionRepository()) {
    this.repository = repository;
  }

  public async refreshIncompleteFromSources(options?: {
    limit?: number;
    dryRun?: boolean;
    onProgress?: (msg: string) => void;
  }): Promise<IncompleteRefreshSummary> {
    const limit = Math.max(1, options?.limit ?? 6);
    const dryRun = Boolean(options?.dryRun);
    const log = options?.onProgress ?? (() => {});

    const allArticlesByFile = await loadArchivePool(
      this.repository,
      Math.max(limit, 12)
    );

    const newestFirst = Array.from(allArticlesByFile.entries())
      .sort((a, b) => {
        const tA = Date.parse(a[1].publishedAt || a[1].analyzedAt || "") || 0;
        const tB = Date.parse(b[1].publishedAt || b[1].analyzedAt || "") || 0;
        return tB - tA;
      })
      .slice(0, limit);

    const pending: PendingBackfill[] = [];

    for (const [fileName, archived] of newestFirst) {
      const sourceId = archived.source === "Yle Uutiset" ? "yle" : "iltasanomat";
      try {
        const refetched = await NewsSourceFactory.fetchArticleBySourceUrl(sourceId, {
          guid: archived.guid,
          title: archived.titleFi,
          link: archived.url,
          description: archived.leadFi,
          pubDate: archived.publishedAt,
          timestamp: Date.parse(archived.publishedAt) || 0,
          category: archived.section,
        });
        if (!refetched) continue;

        const originalSentences = splitArticleParagraphs(
          refetched.paragraphs,
          refetched.leadFi
        ).length;
        if (originalSentences > archived.sentences.length) {
          pending.push({
            fileName,
            archived,
            refetched,
            originalSentences,
          });
        }
      } catch (err) {
        log(
          `Skipped URL check for ${archived.id} (${err instanceof Error ? err.message : String(err)}).`
        );
      }
    }

    const summaryItems: IncompleteRefreshSummary["items"] = pending.map((p) => ({
      id: p.archived.id,
      source: p.archived.source,
      titleFi: p.archived.titleFi,
      publishedAt: p.archived.publishedAt,
      archivedSentences: p.archived.sentences.length,
      originalSentences: p.originalSentences,
      updated: false,
    }));

    if (dryRun || pending.length === 0) {
      return {
        articlesChecked: newestFirst.length,
        incompleteFound: pending.length,
        articlesUpdated: 0,
        dryRun,
        items: summaryItems,
      };
    }

    const analyzer = LinguisticAnalyzer.getInstance();
    const batches = packArticleBatches(
      pending.map((p) => p.refetched),
      serverConfig.maxArticlesPerBatch
    );
    const { useFs } = getArchiveTargetFlags();
    const updatedArticles: AnalyzedArticle[] = [];

    for (let idx = 0; idx < batches.length; idx += 1) {
      const chunk = batches[idx];
      log(
        `[Backfill ${idx + 1}/${batches.length}] Re-ingesting ${chunk.length} incomplete article(s)...`
      );
      const analyzedList = await analyzer.analyzeArticleBatch(chunk, log);
      const byGuid = new Map(analyzedList.map((a) => [a.guid, a]));

      for (const entry of pending) {
        const next = byGuid.get(entry.archived.guid);
        if (!next || next.sentences.length <= entry.archived.sentences.length) {
          continue;
        }

        const stabilized: AnalyzedArticle = {
          ...next,
          id: entry.archived.id,
          guid: entry.archived.guid,
          publishedAt: entry.archived.publishedAt,
          url: entry.archived.url,
          sentences: next.sentences.map((s, sIdx) => ({
            ...s,
            id: entry.archived.sentences[sIdx]?.id ?? `${entry.archived.id}-sent-${sIdx}`,
          })),
        };

        if (useFs) {
          await this.repository.writeArticle(stabilized);
        }
        allArticlesByFile.set(entry.fileName, stabilized);
        updatedArticles.push(stabilized);

        const row = summaryItems.find((r) => r.id === entry.archived.id);
        if (row) row.updated = true;
      }
    }

    await persistUpdatedArchiveArticles(
      this.repository,
      allArticlesByFile,
      updatedArticles
    );

    return {
      articlesChecked: newestFirst.length,
      incompleteFound: pending.length,
      articlesUpdated: updatedArticles.length,
      dryRun: false,
      items: summaryItems,
    };
  }
}

export const incompleteArticleRefresher = new IncompleteArticleRefresher();
