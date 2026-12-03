import { useCallback, useEffect, useRef, useState } from "react";
import type { TranslationMessages } from "../i18n/types";
import type {
  EditionPageResponse,
  EditionSourceFilter,
  InitialHydrationPayload,
} from "../types/archiveApi";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
} from "../types/linguistics";
import { filterEditionItems } from "../utils/articleFiltering";
import { sanitizeArticleDocument } from "../utils/articleSchema";
import { paginateItems } from "../utils/pagination";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;
const SAFE_ARTICLE_FILE_REGEX = /^[a-z0-9_-]{4,80}\.json$/;
const DEFAULT_PAGE_LIMIT = 10;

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

function readInitialHydration(): InitialHydrationPayload | null {
  if (typeof document === "undefined") return null;
  const scriptEl = document.getElementById("__INITIAL_DATA__");
  if (!scriptEl || !scriptEl.textContent) return null;
  try {
    return JSON.parse(scriptEl.textContent) as InitialHydrationPayload;
  } catch {
    return null;
  }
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

export interface UseArticleArchiveParams {
  selectedArticleId: string;
  page: number;
  sourceFilter: EditionSourceFilter;
  query: string;
}

export function useArticleArchive({
  selectedArticleId,
  page,
  sourceFilter,
  query,
}: UseArticleArchiveParams) {
  const [initialPayload] = useState<InitialHydrationPayload | null>(() =>
    readInitialHydration()
  );

  const [edition, setEdition] = useState<EditionPageResponse | null>(
    () => initialPayload?.edition ?? null
  );
  const [articlesById, setArticlesById] = useState<
    Record<string, AnalyzedArticle>
  >(() => {
    if (initialPayload?.article) {
      const sanitized = Array.isArray(initialPayload.article.sentences)
        ? sanitizeArticleDocument(initialPayload.article).article
        : initialPayload.article;
      return { [sanitized.id]: sanitized };
    }
    return {};
  });
  const [isLoadingIndex, setIsLoadingIndex] = useState(
    () => !initialPayload?.edition
  );
  const [isFetchingEdition, setIsFetchingEdition] = useState(false);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [articleNotFound, setArticleNotFound] = useState(false);
  const [error, setError] = useState<ArchiveErrorDescriptor | null>(null);

  const hydratedQueryRef = useRef<{
    used: boolean;
    page: number;
    sourceFilter: EditionSourceFilter;
    query: string;
  }>({
    used: !initialPayload?.edition,
    page,
    sourceFilter,
    query,
  });

  const staticFallbackIndexRef = useRef<EditionIndex | null>(null);

  const fetchEdition = useCallback(
    async (
      targetPage: number,
      targetSource: EditionSourceFilter,
      targetQuery: string,
      signal?: AbortSignal
    ) => {
      setIsFetchingEdition(true);
      if (!edition) {
        setIsLoadingIndex(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          page: String(Math.max(1, targetPage)),
          limit: String(DEFAULT_PAGE_LIMIT),
          source: targetSource,
        });
        const trimmedQ = targetQuery.trim();
        if (trimmedQ) {
          params.set("q", trimmedQ);
        }

        const response = await fetch(`/api/edition?${params.toString()}`, {
          signal,
        });

        if (response.ok) {
          const data = (await response.json()) as EditionPageResponse;
          setEdition(data);
          return;
        }

        if (response.status !== 404) {
          throw {
            key: "loadIndexHttp",
            vars: { status: response.status },
          } satisfies ArchiveErrorDescriptor;
        }

        // Fallback for pure static preview without Worker/Express API
        let fallbackIndex = staticFallbackIndexRef.current;
        if (!fallbackIndex) {
          const staticRes = await fetch(`${getDataBaseUrl()}data/index.json`, {
            cache: "no-cache",
            signal,
          });
          if (!staticRes.ok) {
            throw {
              key: "loadIndexHttp",
              vars: { status: staticRes.status },
            } satisfies ArchiveErrorDescriptor;
          }
          const rawIndex = (await staticRes.json()) as EditionIndex;
          const retentionDays =
            typeof rawIndex.retentionDays === "number"
              ? rawIndex.retentionDays
              : 0;
          fallbackIndex = {
            ...rawIndex,
            retentionDays,
            items: filterActiveSummaries(rawIndex.items ?? [], retentionDays),
          };
          staticFallbackIndexRef.current = fallbackIndex;
        }

        let yle = 0;
        let is = 0;
        for (const item of fallbackIndex.items) {
          if (item.source === "Yle Uutiset") yle += 1;
          else if (item.source === "Ilta-Sanomat") is += 1;
        }
        const filtered = filterEditionItems(
          fallbackIndex.items,
          targetSource,
          trimmedQ,
          null
        );
        const paged = paginateItems(filtered, targetPage, DEFAULT_PAGE_LIMIT);

        setEdition({
          updatedAt: fallbackIndex.updatedAt,
          retentionDays: fallbackIndex.retentionDays,
          languageSignature: fallbackIndex.languageSignature,
          page: paged.currentPage,
          limit: DEFAULT_PAGE_LIMIT,
          totalItems: paged.totalItems,
          totalPages: paged.totalPages,
          sourceCounts: {
            all: yle + is,
            "Yle Uutiset": yle,
            "Ilta-Sanomat": is,
          },
          items: paged.items,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(toArchiveError(err, "loadIndexFallback"));
      } finally {
        if (!signal?.aborted) {
          setIsLoadingIndex(false);
          setIsFetchingEdition(false);
        }
      }
    },
    [edition]
  );

  useEffect(() => {
    const hydrated = hydratedQueryRef.current;
    if (
      !hydrated.used &&
      hydrated.page === page &&
      hydrated.sourceFilter === sourceFilter &&
      hydrated.query === query
    ) {
      hydrated.used = true;
      return;
    }
    hydrated.used = true;

    const controller = new AbortController();
    void fetchEdition(page, sourceFilter, query, controller.signal);
    return () => controller.abort();
  }, [page, sourceFilter, query, fetchEdition]);

  const fetchArticleById = useCallback(
    async (articleId: string, versionHint?: string): Promise<AnalyzedArticle> => {
      if (!SAFE_ARTICLE_ID_REGEX.test(articleId)) {
        throw {
          key: "unsafeArticleFile",
          vars: { file: articleId },
        } satisfies ArchiveErrorDescriptor;
      }

      const versionSuffix = versionHint
        ? `?v=${encodeURIComponent(versionHint)}`
        : "";
      const apiRes = await fetch(
        `/api/articles/${encodeURIComponent(articleId)}${versionSuffix}`
      );

      if (apiRes.ok) {
        const rawArticle = (await apiRes.json()) as AnalyzedArticle;
        return rawArticle && Array.isArray(rawArticle.sentences)
          ? sanitizeArticleDocument(rawArticle).article
          : rawArticle;
      }

      if (apiRes.status === 404) {
        // Check static fallback only when static index was loaded
        if (staticFallbackIndexRef.current) {
          const staticRes = await fetch(
            `${getDataBaseUrl()}data/articles/${articleId}.json`,
            { cache: "no-cache" }
          );
          if (staticRes.ok) {
            const rawArticle = (await staticRes.json()) as AnalyzedArticle;
            return rawArticle && Array.isArray(rawArticle.sentences)
              ? sanitizeArticleDocument(rawArticle).article
              : rawArticle;
          }
        }
        setArticleNotFound(true);
      }

      throw {
        key: "loadArticleHttp",
        vars: { status: apiRes.status },
      } satisfies ArchiveErrorDescriptor;
    },
    []
  );

  useEffect(() => {
    if (!selectedArticleId) {
      setArticleNotFound(false);
      return;
    }
    if (articlesById[selectedArticleId]) {
      setArticleNotFound(false);
      return;
    }

    const summary = edition?.items.find((item) => item.id === selectedArticleId);
    const versionHint = summary?.revision ?? summary?.contentHash;

    let cancelled = false;
    setIsLoadingArticle(true);
    setArticleNotFound(false);

    fetchArticleById(selectedArticleId, versionHint)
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
  }, [selectedArticleId, edition, articlesById, fetchArticleById]);

  const activeArticle = selectedArticleId
    ? articlesById[selectedArticleId] ?? null
    : null;

  const reloadIndex = useCallback(async () => {
    await fetchEdition(page, sourceFilter, query);
  }, [fetchEdition, page, sourceFilter, query]);

  return {
    edition,
    activeArticle,
    isLoadingIndex,
    isFetchingEdition,
    isLoadingArticle,
    articleNotFound,
    error,
    reloadIndex,
  };
}
