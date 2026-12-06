import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import { LinguisticAnalyzer } from "../ai/linguisticAnalyzer.ts";
import { serverConfig } from "../config/env.ts";
import {
  getArchiveTargetFlags,
  loadArchivePool,
  persistUpdatedArchiveArticles,
} from "../repositories/archivePool.ts";
import { EditionRepository } from "../repositories/editionRepository.ts";
import type { RawNewsArticle } from "../sources/types.ts";

export interface SparseCandidate {
  fileName: string;
  article: AnalyzedArticle;
  spanCoverage: number;
  annotationCount: number;
  zeroNoteSubstantiveCount: number;
  hasContradictionNotes: boolean;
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

export function countUnannotatedSubstantiveSentences(
  article: AnalyzedArticle,
  minWords = 7
): number {
  let count = 0;
  for (const sent of article.sentences) {
    if (sent.grammarAnnotations.length > 0) continue;
    const text = sent.fiSegments.map((s) => s.text).join("").trim();
    const wordCount = text
      .split(/\s+/)
      .filter((tok) => /[a-zäöåA-ZÄÖÅ]{2,}/.test(tok)).length;
    if (wordCount >= minWords) {
      count += 1;
    }
  }
  return count;
}

function hasContradictionOrUnmappedNotes(article: AnalyzedArticle): boolean {
  return article.sentences.some((s) =>
    s.grammarAnnotations.some(
      (a) =>
        a.verificationStatus === "contradiction-repaired" ||
        !Array.isArray(a.ruleIds) ||
        a.ruleIds.length === 0
    )
  );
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

function preserveCanonicalIdentifiers(
  existing: AnalyzedArticle,
  reanalyzed: AnalyzedArticle
): AnalyzedArticle {
  const sentenceIdRemap = new Map<string, string>();
  const stabilizedSentences = reanalyzed.sentences.map((s, idx) => {
    const targetId = existing.sentences[idx]?.id ?? s.id;
    sentenceIdRemap.set(s.id, targetId);
    return { ...s, id: targetId };
  });

  return {
    ...reanalyzed,
    id: existing.id,
    guid: existing.guid,
    contentHash: existing.contentHash,
    source: existing.source,
    section: existing.section,
    titleFi: existing.titleFi,
    url: existing.url,
    publishedAt: existing.publishedAt,
    leadFi: existing.leadFi,
    sentences: stabilizedSentences,
    ...(reanalyzed.analysis
      ? {
          analysis: {
            ...reanalyzed.analysis,
            sentences: reanalyzed.analysis.sentences.map((sa) => ({
              ...sa,
              sentenceId: sentenceIdRemap.get(sa.sentenceId) ?? sa.sentenceId,
            })),
          },
        }
      : {}),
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
  }): Promise<{
    totalScanned: number;
    allArticlesByFile: Map<string, AnalyzedArticle>;
    candidates: SparseCandidate[];
  }> {
    const limit = Math.max(1, options?.limit ?? 6);
    const minCoverage = options?.minCoverage ?? 0.7;

    const allArticlesByFile = await loadArchivePool(
      this.repository,
      Math.max(24, limit * 4)
    );
    const sparse: SparseCandidate[] = [];

    for (const [fileName, article] of allArticlesByFile.entries()) {
      const spanCoverage = computeArticleSpanCoverage(article);
      const zeroNoteSubstantiveCount = countUnannotatedSubstantiveSentences(article);
      const hasContradictionNotes = hasContradictionOrUnmappedNotes(article);

      if (
        spanCoverage < minCoverage ||
        zeroNoteSubstantiveCount > 0 ||
        hasContradictionNotes
      ) {
        const annotationCount = article.sentences.reduce(
          (sum, s) => sum + s.grammarAnnotations.length,
          0
        );
        sparse.push({
          fileName,
          article,
          spanCoverage,
          annotationCount,
          zeroNoteSubstantiveCount,
          hasContradictionNotes,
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
    const { useFs } = getArchiveTargetFlags();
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
        const nextZeroNoteSubstantive = countUnannotatedSubstantiveSentences(next);
        const nextHasContradictions = hasContradictionOrUnmappedNotes(next);
        const nextAnns = next.sentences.reduce(
          (sum, s) => sum + s.grammarAnnotations.length,
          0
        );

        const summaryRow = summaryItems.find((r) => r.id === candidate.article.id);
        if (summaryRow) {
          summaryRow.afterCoverage = Number((nextCoverage * 100).toFixed(1));
          summaryRow.afterAnnotations = nextAnns;
        }

        const reducedZeroNote =
          nextZeroNoteSubstantive < candidate.zeroNoteSubstantiveCount;
        const resolvedContradictions =
          candidate.hasContradictionNotes &&
          !nextHasContradictions &&
          nextZeroNoteSubstantive <= candidate.zeroNoteSubstantiveCount;
        const improvedCoverage =
          nextCoverage > candidate.spanCoverage &&
          nextZeroNoteSubstantive <= candidate.zeroNoteSubstantiveCount;

        if (!reducedZeroNote && !resolvedContradictions && !improvedCoverage) {
          log(
            `Skipped ${candidate.article.id}: re-analysis did not improve coverage (${Math.round(nextCoverage * 100)}% vs ${Math.round(candidate.spanCoverage * 100)}%) or zero-note sentences (${nextZeroNoteSubstantive} vs ${candidate.zeroNoteSubstantiveCount}).`
          );
          continue;
        }

        const stabilized = preserveCanonicalIdentifiers(candidate.article, next);
        if (useFs) {
          await this.repository.writeArticle(stabilized);
        }
        allArticlesByFile.set(candidate.fileName, stabilized);
        updatedArticles.push(stabilized);
      }
    }

    await persistUpdatedArchiveArticles(
      this.repository,
      allArticlesByFile,
      updatedArticles
    );

    return {
      articlesScanned: totalScanned,
      candidatesFound: candidates.length,
      articlesUpdated: updatedArticles.length,
      dryRun: false,
      candidates: summaryItems,
    };
  }
}

export const sparseReanalyzer = new SparseReanalyzer();
