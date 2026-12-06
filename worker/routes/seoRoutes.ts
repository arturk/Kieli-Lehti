import type { InitialHydrationPayload } from "../../src/types/archiveApi.ts";
import {
  getArticleJsonByMeta,
  getArticleMetaById,
  getEditionUpdatedAt,
  getTotalArticlesCount,
  parseSafeArticleId,
  queryEditionPage,
  querySitemapArticles,
} from "../d1Archive.ts";
import { EDITION_CACHE_CONTROL } from "../editionCache.ts";
import { hydrateHtmlDocument } from "../htmlHydrator.ts";
import { parsePositiveInt, parseSourceFilter } from "../http.ts";
import {
  SITEMAP_PAGE_SIZE,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSitemapUrlsetXml,
} from "../seo.ts";
import { getDb, type WorkerEnv } from "../types.ts";

const ROBOTS_CACHE_CONTROL = "public, max-age=3600, s-maxage=86400";
const SITEMAP_CACHE_CONTROL =
  "public, max-age=300, s-maxage=86400, stale-while-revalidate=60";

function buildCanonicalUrl(url: URL, loadedArticleId?: string): string {
  if (loadedArticleId) {
    const view = url.searchParams.get("view") === "lexicon" ? "lexicon" : "reader";
    return `${url.origin}/?article=${encodeURIComponent(loadedArticleId)}&view=${view}`;
  }
  return `${url.origin}/`;
}

export function handleRobotsTxt(request: Request): Response {
  const url = new URL(request.url);
  return new Response(buildRobotsTxt(url.origin), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": ROBOTS_CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleSitemapXml(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const url = new URL(request.url);
  const db = getDb(env);
  const [totalArticles, updatedAt] = await Promise.all([
    getTotalArticlesCount(env),
    getEditionUpdatedAt(db),
  ]);

  const xml =
    totalArticles > SITEMAP_PAGE_SIZE
      ? buildSitemapIndexXml(url.origin, totalArticles, updatedAt)
      : buildSitemapUrlsetXml(
          url.origin,
          await querySitemapArticles(env, SITEMAP_PAGE_SIZE, 0),
          { includeHome: true, homeLastMod: updatedAt }
        );

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": SITEMAP_CACHE_CONTROL,
      "Cache-Tag": "edition-feed",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleSitemapPageXml(
  request: Request,
  env: WorkerEnv,
  page: number
): Promise<Response> {
  const url = new URL(request.url);
  const db = getDb(env);
  const offset = (page - 1) * SITEMAP_PAGE_SIZE;
  const [entries, updatedAt] = await Promise.all([
    querySitemapArticles(env, SITEMAP_PAGE_SIZE, offset),
    getEditionUpdatedAt(db),
  ]);

  if (entries.length === 0 && page > 1) {
    return new Response("Sitemap page not found.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  const xml = buildSitemapUrlsetXml(url.origin, entries, {
    includeHome: page === 1,
    homeLastMod: updatedAt,
  });

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": SITEMAP_CACHE_CONTROL,
      "Cache-Tag": "edition-feed",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleDocumentRequest(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const url = new URL(request.url);
  const indexAssetUrl = new URL("/index.html", url.origin);
  const assetResponse = await env.ASSETS.fetch(
    new Request(indexAssetUrl.toString(), { method: "GET" })
  );

  if (!assetResponse.ok) {
    return assetResponse;
  }

  const page = parsePositiveInt(url.searchParams.get("page"), 1);
  const source = parseSourceFilter(url.searchParams.get("source"));
  const q = (url.searchParams.get("q") ?? "").slice(0, 120);
  const requestedArticleId = parseSafeArticleId(url.searchParams.get("article"));

  const editionPromise = queryEditionPage(env, {
    page,
    limit: 10,
    source,
    q,
  });

  const articlePromise = requestedArticleId
    ? getArticleMetaById(env, requestedArticleId).then((row) =>
        row ? getArticleJsonByMeta(env, row) : null
      )
    : Promise.resolve(null);

  const [edition, loadedArticle] = await Promise.all([
    editionPromise,
    articlePromise,
  ]);

  const payload: InitialHydrationPayload = {
    edition,
    article: loadedArticle?.article,
    requestedArticleId: requestedArticleId ?? undefined,
  };

  const canonicalUrl = buildCanonicalUrl(url, loadedArticle?.article?.id);
  const hydrated = hydrateHtmlDocument(assetResponse, payload, canonicalUrl);
  const headers = new Headers(hydrated.headers);
  const tags = ["edition-feed"];
  if (loadedArticle?.article) {
    tags.push(`article-${loadedArticle.article.id}`);
  }
  headers.set("Cache-Control", EDITION_CACHE_CONTROL);
  headers.set("Cache-Tag", tags.join(", "));
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(hydrated.body, {
    status: hydrated.status,
    headers,
  });
}
