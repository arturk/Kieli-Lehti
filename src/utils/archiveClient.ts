import type { TranslationMessages } from "../i18n/types";
import type {
  EditionPageResponse,
  EditionSourceFilter,
  InitialHydrationPayload,
} from "../types/archiveApi";
import type { AnalyzedArticle, ArticleSummary } from "../types/linguistics";
import { sanitizeArticleDocument } from "./articleSchema";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;
const DEFAULT_PAGE_LIMIT = 10;

export type ArchiveErrorDescriptor =
  | {
      key: keyof TranslationMessages["errors"];
      vars?: Record<string, string | number>;
    }
  | { raw: string };

export function readInitialHydration(): InitialHydrationPayload | null {
  if (typeof document === "undefined") return null;
  const scriptEl = document.getElementById("__INITIAL_DATA__");
  if (!scriptEl || !scriptEl.textContent) return null;
  try {
    return JSON.parse(scriptEl.textContent) as InitialHydrationPayload;
  } catch {
    return null;
  }
}

export function sanitizeInitialArticle(
  raw?: AnalyzedArticle | null
): Record<string, AnalyzedArticle> {
  if (!raw) return {};
  const sanitized = Array.isArray(raw.sentences)
    ? sanitizeArticleDocument(raw).article
    : raw;
  return { [sanitized.id]: sanitized };
}

export function toArchiveError(
  err: unknown,
  fallbackKey: keyof TranslationMessages["errors"]
): ArchiveErrorDescriptor {
  if (err && typeof err === "object" && "key" in err) {
    return err as ArchiveErrorDescriptor;
  }
  return err instanceof Error ? { raw: err.message } : { key: fallbackKey };
}

export function buildEditionQueryParams(
  targetPage: number,
  targetSource: EditionSourceFilter,
  targetQuery: string
): URLSearchParams {
  const params = new URLSearchParams({
    page: String(Math.max(1, targetPage)),
    limit: String(DEFAULT_PAGE_LIMIT),
    source: targetSource,
  });
  const trimmedQ = targetQuery.trim();
  if (trimmedQ) {
    params.set("q", trimmedQ);
  }
  return params;
}

export async function fetchEditionPage(
  targetPage: number,
  targetSource: EditionSourceFilter,
  targetQuery: string,
  signal?: AbortSignal
): Promise<EditionPageResponse> {
  const params = buildEditionQueryParams(targetPage, targetSource, targetQuery);
  const response = await fetch(`/api/edition?${params.toString()}`, {
    signal,
    cache: "no-cache",
  });
  if (!response.ok) {
    throw {
      key: "loadIndexHttp",
      vars: { status: response.status },
    } satisfies ArchiveErrorDescriptor;
  }
  return (await response.json()) as EditionPageResponse;
}

export async function fetchSanitizedArticle(
  articleId: string,
  versionHint?: string,
  onNotFound?: () => void
): Promise<AnalyzedArticle> {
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
    onNotFound?.();
  }

  throw {
    key: "loadArticleHttp",
    vars: { status: apiRes.status },
  } satisfies ArchiveErrorDescriptor;
}

export function toSyntheticArticleSummary(
  article: AnalyzedArticle
): ArticleSummary {
  const annotationCount = article.sentences.reduce(
    (sum, s) => sum + s.grammarAnnotations.length,
    0
  );
  return {
    id: article.id,
    guid: article.guid,
    file: `${article.id}.json`,
    contentHash: article.contentHash,
    languageSignature: article.languageSignature,
    source: article.source,
    section: article.section,
    titleFi: article.titleFi,
    titleTranslations: article.titleTranslations,
    url: article.url,
    publishedAt: article.publishedAt,
    analyzedAt: article.analyzedAt,
    leadFi: article.leadFi,
    readingMinutes: article.readingMinutes,
    sentenceCount: article.sentences.length,
    annotationCount,
    vocabularyCount: article.vocabulary.length,
  };
}
