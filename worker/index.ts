import type { AnalyzedArticle } from "../src/types/linguistics.ts";
import type {
  EditionSourceFilter,
  InitialHydrationPayload,
} from "../src/types/archiveApi.ts";
import {
  getArticleJsonByMeta,
  getArticleMetaById,
  getEditionUpdatedAt,
  getTotalArticlesCount,
  parseSafeArticleId,
  publishArticlesToEdgeStore,
  queryEditionPage,
  querySitemapArticles,
} from "./d1Archive.ts";
import {
  EDITION_CACHE_CONTROL,
  computeEditionEtag,
  matchesIfNoneMatch,
} from "./editionCache.ts";
import { hydrateHtmlDocument } from "./htmlHydrator.ts";
import { createPayloadStore } from "./payloadStore.ts";
import {
  SITEMAP_PAGE_SIZE,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSitemapUrlsetXml,
} from "./seo.ts";
import {
  extractRevisionFromR2Key,
  getDb,
  type PublishRequestBody,
  type WorkerEnv,
} from "./types.ts";

const ARTICLE_IMMUTABLE_CACHE_CONTROL =
  "public, max-age=31536000, immutable";
const ARTICLE_MUTABLE_CACHE_CONTROL =
  "public, max-age=300, s-maxage=86400, stale-while-revalidate=60";
const ROBOTS_CACHE_CONTROL = "public, max-age=3600, s-maxage=86400";
const SITEMAP_CACHE_CONTROL =
  "public, max-age=300, s-maxage=86400, stale-while-revalidate=60";

function jsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> }
): Response {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...init?.headers,
    },
  });
}

function parseSourceFilter(raw: string | null): EditionSourceFilter {
  if (raw === "Yle Uutiset" || raw === "Ilta-Sanomat") return raw;
  return "all";
}

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function verifyBearerSecret(
  request: Request,
  expectedSecret: string | undefined
): Promise<boolean> {
  const normalizedExpected = expectedSecret?.trim();
  if (!normalizedExpected || normalizedExpected.length < 16) {
    return false;
  }
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }
  const provided = authHeader.slice("Bearer ".length).trim();
  if (!provided) return false;

  const encoder = new TextEncoder();
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(normalizedExpected)),
  ]);
  return crypto.subtle.timingSafeEqual(aDigest, bDigest);
}

async function handleApiEdition(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const url = new URL(request.url);
  const page = parsePositiveInt(url.searchParams.get("page"), 1);
  const limit = parsePositiveInt(url.searchParams.get("limit"), 10);
  const source = parseSourceFilter(url.searchParams.get("source"));
  const q = (url.searchParams.get("q") ?? "").slice(0, 120);

  const result = await queryEditionPage(env, { page, limit, source, q });
  const etag = await computeEditionEtag(result, { page, limit, source, q });
  const headers: Record<string, string> = {
    "Cache-Control": EDITION_CACHE_CONTROL,
    "Cache-Tag": "edition-feed",
    ETag: etag,
  };

  if (matchesIfNoneMatch(request.headers.get("If-None-Match"), etag)) {
    return new Response(null, { status: 304, headers });
  }

  return jsonResponse(result, { headers });
}

async function handleApiArticleById(
  request: Request,
  env: WorkerEnv,
  rawId: string
): Promise<Response> {
  const safeId = parseSafeArticleId(rawId);
  if (!safeId) {
    return jsonResponse(
      { error: "Invalid article identifier." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const row = await getArticleMetaById(env, safeId);
  if (!row) {
    return jsonResponse(
      { error: "Article not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const loaded = await getArticleJsonByMeta(env, row);
  if (!loaded) {
    return jsonResponse(
      { error: "Article payload missing in storage." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const reqUrl = new URL(request.url);
  const requestedVersion = reqUrl.searchParams.get("v");
  const currentRevision =
    extractRevisionFromR2Key(row.r2_key) ?? row.content_hash;
  const isImmutableMatch =
    Boolean(requestedVersion) &&
    (requestedVersion === currentRevision ||
      requestedVersion === row.content_hash);

  return new Response(loaded.jsonText, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": isImmutableMatch
        ? ARTICLE_IMMUTABLE_CACHE_CONTROL
        : ARTICLE_MUTABLE_CACHE_CONTROL,
      "Cache-Tag": `article-${safeId}`,
      ETag: `"${currentRevision}"`,
    },
  });
}

async function handleInternalCheckGuids(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return jsonResponse(
      { error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    guids?: unknown;
  } | null;
  if (!body || !Array.isArray(body.guids)) {
    return jsonResponse(
      { error: "Expected { guids: string[] }." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const candidateGuids = body.guids
    .filter((g): g is string => typeof g === "string" && g.length > 0 && g.length <= 300)
    .slice(0, 100);

  if (candidateGuids.length === 0) {
    return jsonResponse(
      { existingGuids: [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const db = getDb(env);
  const placeholders = candidateGuids.map(() => "?").join(", ");
  const result = await db
    .prepare(`SELECT guid FROM articles WHERE guid IN (${placeholders})`)
    .bind(...candidateGuids)
    .all<{ guid: string }>();

  return jsonResponse(
    {
      existingGuids: (result.results ?? []).map((r) => r.guid),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

async function handleInternalLatestGuids(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return jsonResponse(
      { error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const db = getDb(env);
  const url = new URL(request.url);
  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), 200), 1000);
  const rows = await db
    .prepare("SELECT guid FROM articles ORDER BY published_at DESC, analyzed_at DESC LIMIT ?")
    .bind(limit)
    .all<{ guid: string }>();

  return jsonResponse(
    { guids: (rows.results ?? []).map((r) => r.guid) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

async function handleInternalLatest(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return jsonResponse(
      { error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const db = getDb(env);
  const payloadStore = createPayloadStore(env);
  const url = new URL(request.url);
  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), 12), 50);
  const rows = await db
    .prepare("SELECT id, r2_key FROM articles ORDER BY published_at DESC, analyzed_at DESC LIMIT ?")
    .bind(limit)
    .all<{ id: string; r2_key: string }>();

  const articles: AnalyzedArticle[] = [];
  for (const row of rows.results ?? []) {
    const jsonText = await payloadStore.getPayloadJsonText(row.id, row.r2_key);
    if (!jsonText) continue;
    articles.push(JSON.parse(jsonText) as AnalyzedArticle);
  }

  return jsonResponse(
    { articles },
    { headers: { "Cache-Control": "no-store" } }
  );
}

async function handleInternalPublish(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return jsonResponse(
      { error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const body = (await request.json().catch(() => null)) as PublishRequestBody | null;
  if (!body || !Array.isArray(body.articles) || body.articles.length === 0) {
    return jsonResponse(
      { error: "Expected non-empty { articles: AnalyzedArticle[] }." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (body.articles.length > 25) {
    return jsonResponse(
      { error: "Batch exceeds 25 articles per publish request." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await publishArticlesToEdgeStore(env, body.articles);
  const tagsToPurge = [
    "edition-feed",
    ...result.publishedIds.map((id) => `article-${id}`),
  ];

  let cachePurged = false;
  if (ctx.cache && typeof ctx.cache.purge === "function") {
    try {
      await ctx.cache.purge({ tags: tagsToPurge });
      cachePurged = true;
    } catch {
      cachePurged = false;
    }
  }

  return jsonResponse(
    {
      ok: true,
      publishedCount: result.publishedCount,
      publishedIds: result.publishedIds,
      payloadBackend: env.ARTICLES_BUCKET ? "r2" : "d1",
      cachePurged,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

function buildCanonicalUrl(url: URL, loadedArticleId?: string): string {
  if (loadedArticleId) {
    const view = url.searchParams.get("view") === "lexicon" ? "lexicon" : "reader";
    return `${url.origin}/?article=${encodeURIComponent(loadedArticleId)}&view=${view}`;
  }
  return `${url.origin}/`;
}

async function handleRobotsTxt(request: Request): Promise<Response> {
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

async function handleSitemapXml(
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

async function handleSitemapPageXml(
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

async function handleDocumentRequest(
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

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === "GET" && pathname === "/robots.txt") {
      return handleRobotsTxt(request);
    }

    if (request.method === "GET" && pathname === "/sitemap.xml") {
      return handleSitemapXml(request, env);
    }

    if (request.method === "GET") {
      const sitemapPageMatch = /^\/sitemap-([1-9][0-9]*)\.xml$/.exec(pathname);
      if (sitemapPageMatch) {
        const page = Number.parseInt(sitemapPageMatch[1], 10);
        return handleSitemapPageXml(request, env, page);
      }
    }

    if (request.method === "GET" && pathname === "/api/health") {
      return jsonResponse(
        {
          ok: true,
          runtime: "cloudflare-worker",
          payloadBackend: env.ARTICLES_BUCKET ? "r2" : "d1",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (request.method === "GET" && pathname === "/api/edition") {
      return handleApiEdition(request, env);
    }

    if (request.method === "GET" && pathname.startsWith("/api/articles/")) {
      const rawId = decodeURIComponent(pathname.slice("/api/articles/".length));
      return handleApiArticleById(request, env, rawId);
    }

    if (request.method === "POST" && pathname === "/internal/check-guids") {
      return handleInternalCheckGuids(request, env);
    }

    if (request.method === "GET" && pathname === "/internal/latest-guids") {
      return handleInternalLatestGuids(request, env);
    }

    if (request.method === "GET" && pathname === "/internal/latest") {
      return handleInternalLatest(request, env);
    }

    if (request.method === "POST" && pathname === "/internal/publish") {
      return handleInternalPublish(request, env, ctx);
    }

    if (
      request.method === "GET" &&
      (pathname === "/" || pathname === "/index.html")
    ) {
      return handleDocumentRequest(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
