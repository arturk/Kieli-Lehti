import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import {
  LinguisticAnalyzer,
  packArticleBatches,
} from "../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../config/env.ts";
import { cloudflarePublisher } from "../repositories/cloudflarePublisher.ts";
import {
  buildEditionIndex,
  EditionRepository,
} from "../repositories/editionRepository.ts";
import { NewsSourceFactory } from "../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import { splitArticleParagraphs } from "../utils/finnishSentences.ts";

export interface SparseCandidate {
  fileName: string;
  article: AnalyzedArticle;
  spanCoverage: number;
  annotationCount: number;
}

export interface SparseReanalyzeSummary {
  articlesScanned: number;
  candidatesFound: number;
  articlesUpdated: number;
  dryRun: boolean;
  candidates: Array<{
    id: string;
    titleFi: string;
    publishedAt: string;
    beforeCoverage: number;
    afterCoverage?: number;
    beforeAnnotations: number;
    afterAnnotations?: number;
  }>;
}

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

export function computeArticleSpanCoverage(article: AnalyzedArticle): number {
  let totalNonSpaceChars = 0;
  let taggedNonSpaceChars = 0;

  for (const sent of article.sentences) {
    for (const seg of sent.fiSegments) {
      const compactLen = seg.text.replace(/\s+/g, "").length;
      totalNonSpaceChars += compactLen;
      if (seg.spanId) {
        taggedNonSpaceChars += compactLen;
      }
    }
  }

  if (totalNonSpaceChars === 0) return 1;
  return taggedNonSpaceChars / totalNonSpaceChars;
}

export function reconstructRawArticle(article: AnalyzedArticle): RawNewsArticle {
  const byParagraph = new Map<number, string[]>();
  for (const sent of article.sentences) {
    const text = sent.fiSegments.map((s) => s.text).join("").trim();
    if (!text) continue;
    const list = byParagraph.get(sent.paragraphIndex) ?? [];
    list.push(text);
    byParagraph.set(sent.paragraphIndex, list);
  }

  const paragraphs = Array.from(byParagraph.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, parts]) => parts.join(" "));

  return {
    guid: article.guid,
    contentHash: article.contentHash,
    sourceId: article.source === "Yle Uutiset" ? "yle" : "iltasanomat",
    source: article.source,
    section: article.section,
    titleFi: article.titleFi,
    url: article.url,
    publishedAt: article.publishedAt,
    leadFi: article.leadFi,
    paragraphs,
  };
}

export class SparseReanalyzer {
  private readonly repository: EditionRepository;

  public constructor(repository = new EditionRepository()) {
    this.repository = repository;
  }

  private async loadArchivePool(
    remoteLimit = 30
  ): Promise<Map<string, AnalyzedArticle>> {
    const target = serverConfig.archiveTarget;
    const useFs = target === "fs" || target === "both";
    const allArticlesByFile = new Map<string, AnalyzedArticle>();

    if (useFs) {
      await this.repository.ensureDirs();
      const files = (await this.repository.listArticleFiles()).sort();
      for (const fileName of files) {
        const article = await this.repository.readArticleFile(fileName);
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

  public async findLatestSparseArticles(options?: {
    limit?: number;
    minCoverage?: number;
  }): Promise<{ totalScanned: number; allArticlesByFile: Map<string, AnalyzedArticle>; candidates: SparseCandidate[] }> {
    const limit = Math.max(1, options?.limit ?? 6);
    const minCoverage = options?.minCoverage ?? 0.7;

    const allArticlesByFile = await this.loadArchivePool(Math.max(24, limit * 4));
    const sparse: SparseCandidate[] = [];

    for (const [fileName, article] of allArticlesByFile.entries()) {

      const spanCoverage = computeArticleSpanCoverage(article);
      if (spanCoverage < minCoverage) {
        const annotationCount = article.sentences.reduce(
          (sum, s) => sum + s.grammarAnnotations.length,
          0
        );
        sparse.push({
          fileName,
          article,
          spanCoverage,
          annotationCount,
        });
      }
    }

    sparse.sort((a, b) => {
      const tA = Date.parse(a.article.publishedAt || a.article.analyzedAt || "") || 0;
      const tB = Date.parse(b.article.publishedAt || b.article.analyzedAt || "") || 0;
      return tB - tA;
    });

    return {
      totalScanned: allArticlesByFile.size,
      allArticlesByFile,
      candidates: sparse.slice(0, limit),
    };
  }

  public async reanalyzeLatestSparse(options?: {
    limit?: number;
    minCoverage?: number;
    dryRun?: boolean;
    onProgress?: (msg: string) => void;
  }): Promise<SparseReanalyzeSummary> {
    const dryRun = Boolean(options?.dryRun);
    const log = options?.onProgress ?? (() => {});

    const { totalScanned, allArticlesByFile, candidates } =
      await this.findLatestSparseArticles({
        limit: options?.limit,
        minCoverage: options?.minCoverage,
      });

    const summaryItems: SparseReanalyzeSummary["candidates"] = candidates.map(
      (c) => ({
        id: c.article.id,
        titleFi: c.article.titleFi,
        publishedAt: c.article.publishedAt,
        beforeCoverage: Number((c.spanCoverage * 100).toFixed(1)),
        beforeAnnotations: c.annotationCount,
      })
    );

    if (dryRun || candidates.length === 0) {
      return {
        articlesScanned: totalScanned,
        candidatesFound: candidates.length,
        articlesUpdated: 0,
        dryRun,
        candidates: summaryItems,
      };
    }

    const analyzer = LinguisticAnalyzer.getInstance();
    const batchSize = Math.max(1, serverConfig.maxArticlesPerBatch);
    let articlesUpdated = 0;

    const target = serverConfig.archiveTarget;
    const useFs = target === "fs" || target === "both";
    const useCloudflare = target === "cloudflare" || target === "both";
    const updatedArticles: AnalyzedArticle[] = [];

    for (let start = 0; start < candidates.length; start += batchSize) {
      const chunk = candidates.slice(start, start + batchSize);
      const batchNum = Math.floor(start / batchSize) + 1;
      const totalBatches = Math.ceil(candidates.length / batchSize);

      log(
        `[Sparse Re-analyze ${batchNum}/${totalBatches}] Re-analyzing ${chunk.length} article(s): ${chunk
          .map((c) => `${c.article.id} (${Math.round(c.spanCoverage * 100)}%)`)
          .join(", ")}`
      );

      const rawBatch = chunk.map((c) => reconstructRawArticle(c.article));
      const reanalyzedList = await analyzer.analyzeArticleBatch(rawBatch, log);
      const byGuid = new Map(reanalyzedList.map((a) => [a.guid, a]));

      for (const candidate of chunk) {
        const next = byGuid.get(candidate.article.guid);
        if (!next) continue;

        const nextCoverage = computeArticleSpanCoverage(next);
        const nextAnns = next.sentences.reduce(
          (sum, s) => sum + s.grammarAnnotations.length,
          0
        );

        const summaryRow = summaryItems.find((r) => r.id === candidate.article.id);
        if (summaryRow) {
          summaryRow.afterCoverage = Number((nextCoverage * 100).toFixed(1));
          summaryRow.afterAnnotations = nextAnns;
        }

        if (nextCoverage <= candidate.spanCoverage) {
          log(
            `Skipped ${candidate.article.id}: new span coverage (${Math.round(nextCoverage * 100)}%) did not improve over existing (${Math.round(candidate.spanCoverage * 100)}%).`
          );
          continue;
        }

        // Preserve canonical identifiers from the archived article
        const sentenceIdRemap = new Map<string, string>();
        const stabilizedSentences = next.sentences.map((s, idx) => {
          const targetId = candidate.article.sentences[idx]?.id ?? s.id;
          sentenceIdRemap.set(s.id, targetId);
          return {
            ...s,
            id: targetId,
          };
        });

        const stabilized: AnalyzedArticle = {
          ...next,
          id: candidate.article.id,
          guid: candidate.article.guid,
          contentHash: candidate.article.contentHash,
          source: candidate.article.source,
          section: candidate.article.section,
          titleFi: candidate.article.titleFi,
          url: candidate.article.url,
          publishedAt: candidate.article.publishedAt,
          leadFi: candidate.article.leadFi,
          sentences: stabilizedSentences,
          ...(next.analysis
            ? {
                analysis: {
                  ...next.analysis,
                  sentences: next.analysis.sentences.map((sa) => ({
                    ...sa,
                    sentenceId: sentenceIdRemap.get(sa.sentenceId) ?? sa.sentenceId,
                  })),
                },
              }
            : {}),
        };

        if (useFs) {
          await this.repository.writeArticle(stabilized);
        }
        allArticlesByFile.set(candidate.fileName, stabilized);
        updatedArticles.push(stabilized);
        articlesUpdated += 1;
      }
    }

    if (articlesUpdated > 0) {
      if (useFs) {
        const nextIndex = buildEditionIndex(
          Array.from(allArticlesByFile.entries(), ([file, article]) => ({
            file,
            article,
          })),
          serverConfig.retentionDays
        );
        await this.repository.writeIndex(nextIndex);
      }
      if (useCloudflare) {
        await cloudflarePublisher.publishArticles(updatedArticles);
      }
    }

    return {
      articlesScanned: totalScanned,
      candidatesFound: candidates.length,
      articlesUpdated,
      dryRun: false,
      candidates: summaryItems,
    };
  }

  public async refreshIncompleteFromSources(options?: {
    limit?: number;
    dryRun?: boolean;
    onProgress?: (msg: string) => void;
  }): Promise<IncompleteRefreshSummary> {
    const limit = Math.max(1, options?.limit ?? 6);
    const dryRun = Boolean(options?.dryRun);
    const log = options?.onProgress ?? (() => {});

    const allArticlesByFile = await this.loadArchivePool(Math.max(limit, 12));

    const newestFirst = Array.from(allArticlesByFile.entries())
      .sort((a, b) => {
        const tA = Date.parse(a[1].publishedAt || a[1].analyzedAt || "") || 0;
        const tB = Date.parse(b[1].publishedAt || b[1].analyzedAt || "") || 0;
        return tB - tA;
      })
      .slice(0, limit);

    const pending: Array<{
      fileName: string;
      archived: AnalyzedArticle;
      refetched: RawNewsArticle;
      originalSentences: number;
    }> = [];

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
    let articlesUpdated = 0;

    const target = serverConfig.archiveTarget;
    const useFs = target === "fs" || target === "both";
    const useCloudflare = target === "cloudflare" || target === "both";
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
        articlesUpdated += 1;
        const row = summaryItems.find((r) => r.id === entry.archived.id);
        if (row) row.updated = true;
      }
    }

    if (articlesUpdated > 0) {
      if (useFs) {
        const nextIndex = buildEditionIndex(
          Array.from(allArticlesByFile.entries(), ([file, article]) => ({
            file,
            article,
          })),
          serverConfig.retentionDays
        );
        await this.repository.writeIndex(nextIndex);
      }
      if (useCloudflare) {
        await cloudflarePublisher.publishArticles(updatedArticles);
      }
    }

    return {
      articlesChecked: newestFirst.length,
      incompleteFound: pending.length,
      articlesUpdated,
      dryRun: false,
      items: summaryItems,
    };
  }
}

export const sparseReanalyzer = new SparseReanalyzer();
