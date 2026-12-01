import { useCallback, useEffect, useState } from "react";
import type { TranslationMessages } from "../i18n/types";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
} from "../types/linguistics";
import { sanitizeArticleDocument } from "../utils/articleSchema";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAFE_ARTICLE_FILE_REGEX = /^[a-z0-9_-]{4,80}\.json$/;

export type ArchiveErrorDescriptor =
  | {
      key: keyof TranslationMessages["errors"];
      vars?: Record<string, string | number>;
    }
  | { raw: string };

function getDataBaseUrl(): string {
  const base = import.meta.env.BASE_URL || "./";
  return base.endsWith("/") ? base : `${base}/`;
}

function filterActiveSummaries(
  items: ArticleSummary[],
  retentionDays: number
): ArticleSummary[] {
  const cutoffMs =
    retentionDays > 0 ? Date.now() - retentionDays * MS_PER_DAY : null;
  return items
    .filter((item) => {
      if (item.languageSignature !== LANGUAGE_SIGNATURE) return false;
      if (!SAFE_ARTICLE_FILE_REGEX.test(item.file)) return false;
      if (cutoffMs === null) return true;
      const parsed = Date.parse(item.publishedAt || item.analyzedAt || "");
      if (Number.isNaN(parsed)) return true;
      return parsed >= cutoffMs;
    })
    .sort((a, b) => {
      const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
      const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
      return tB - tA;
    });
}

function toArchiveError(
  err: unknown,
  fallbackKey: keyof TranslationMessages["errors"]
): ArchiveErrorDescriptor {
  if (err && typeof err === "object" && "key" in err) {
    return err as ArchiveErrorDescriptor;
  }
  return err instanceof Error ? { raw: err.message } : { key: fallbackKey };
}

export function useArticleArchive(selectedArticleId: string) {
  const [index, setIndex] = useState<EditionIndex | null>(null);
  const [articlesById, setArticlesById] = useState<
    Record<string, AnalyzedArticle>
  >({});
  const [isLoadingIndex, setIsLoadingIndex] = useState(true);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [error, setError] = useState<ArchiveErrorDescriptor | null>(null);

  const fetchArticleFile = useCallback(
    async (summary: ArticleSummary): Promise<AnalyzedArticle> => {
      if (!SAFE_ARTICLE_FILE_REGEX.test(summary.file)) {
        throw {
          key: "unsafeArticleFile",
          vars: { file: summary.file },
        } satisfies ArchiveErrorDescriptor;
      }
      const res = await fetch(
        `${getDataBaseUrl()}data/articles/${summary.file}`,
        { cache: "no-cache" }
      );
      if (!res.ok) {
        throw {
          key: "loadArticleHttp",
          vars: { status: res.status },
        } satisfies ArchiveErrorDescriptor;
      }
      const rawArticle = (await res.json()) as AnalyzedArticle;
      if (rawArticle && Array.isArray(rawArticle.sentences)) {
        return sanitizeArticleDocument(rawArticle).article;
      }
      return rawArticle;
    },
    []
  );

  const loadIndex = useCallback(async () => {
    setIsLoadingIndex(true);
    setError(null);

    try {
      const response = await fetch(`${getDataBaseUrl()}data/index.json`, {
        cache: "no-cache",
      });
      if (!response.ok) {
        throw {
          key: "loadIndexHttp",
          vars: { status: response.status },
        } satisfies ArchiveErrorDescriptor;
      }

      const rawIndex = (await response.json()) as EditionIndex;
      const retentionDays =
        typeof rawIndex.retentionDays === "number" ? rawIndex.retentionDays : 0;
      const activeItems = filterActiveSummaries(
        rawIndex.items ?? [],
        retentionDays
      );

      setIndex({
        ...rawIndex,
        retentionDays,
        items: activeItems,
      });
    } catch (err) {
      setError(toArchiveError(err, "loadIndexFallback"));
    } finally {
      setIsLoadingIndex(false);
    }
  }, []);

  useEffect(() => {
    void loadIndex();
  }, [loadIndex]);

  useEffect(() => {
    if (!index || !selectedArticleId) return;
    if (articlesById[selectedArticleId]) return;

    const summary = index.items.find((item) => item.id === selectedArticleId);
    if (!summary) return;

    let cancelled = false;
    setIsLoadingArticle(true);

    fetchArticleFile(summary)
      .then((loaded) => {
        if (!cancelled) {
          setArticlesById((prev) => ({ ...prev, [loaded.id]: loaded }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(toArchiveError(err, "loadArticleFallback"));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingArticle(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [index, selectedArticleId, articlesById, fetchArticleFile]);

  const activeArticle = selectedArticleId
    ? articlesById[selectedArticleId] ?? null
    : null;

  return {
    index,
    activeArticle,
    isLoadingIndex,
    isLoadingArticle,
    error,
    reloadIndex: loadIndex,
  };
}
