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
  toArticleFileName,
  toArticleSummary,
} from "../repositories/editionRepository.ts";
import type { RawNewsArticle } from "../sources/types.ts";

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

  public async findLatestSparseArticles(options?: {
    limit?: number;
    minCoverage?: number;
  }): Promise<{ totalScanned: number; allArticlesByFile: Map<string, AnalyzedArticle>; candidates: SparseCandidate[] }> {
    const limit = Math.max(1, options?.limit ?? 6);
    const minCoverage = options?.minCoverage ?? 0.7;

    await this.repository.ensureDirs();
    const files = (await this.repository.listArticleFiles()).sort();
    const allArticlesByFile = new Map<string, AnalyzedArticle>();
    const sparse: SparseCandidate[] = [];

    for (const fileName of files) {
      const article = await this.repository.readArticleFile(fileName);
      if (!article) continue;
      allArticlesByFile.set(fileName, article);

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

        await this.repository.writeArticle(stabilized);
        allArticlesByFile.set(candidate.fileName, stabilized);
        articlesUpdated += 1;
      }
    }

    if (articlesUpdated > 0) {
      const summaries: ArticleSummary[] = Array.from(allArticlesByFile.entries())
        .map(([fileName, article]) =>
          toArticleSummary(article, fileName || toArticleFileName(article.id))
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
    }

    return {
      articlesScanned: totalScanned,
      candidatesFound: candidates.length,
      articlesUpdated,
      dryRun: false,
      candidates: summaryItems,
    };
  }
}

export const sparseReanalyzer = new SparseReanalyzer();
