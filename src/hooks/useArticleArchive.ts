import { useCallback, useEffect, useRef, useState } from "react";
import type { TranslationMessages } from "../i18n/types";
import type {
  EditionPageResponse,
  EditionSourceFilter,
  InitialHydrationPayload,
} from "../types/archiveApi";
import type { AnalyzedArticle } from "../types/linguistics";
import { sanitizeArticleDocument } from "../utils/articleSchema";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;
const DEFAULT_PAGE_LIMIT = 10;

export type ArchiveErrorDescriptor =
  | {
      key: keyof TranslationMessages["errors"];
      vars?: Record<string, string | number>;
    }
  | { raw: string };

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

        if (!response.ok) {
          throw {
            key: "loadIndexHttp",
            vars: { status: response.status },
          } satisfies ArchiveErrorDescriptor;
        }

        const data = (await response.json()) as EditionPageResponse;
        setEdition(data);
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
