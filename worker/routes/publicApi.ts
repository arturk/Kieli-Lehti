import {
  getArticleJsonByMeta,
  getArticleMetaById,
  parseSafeArticleId,
  queryEditionPage,
} from "../d1Archive.ts";
import {
  EDITION_CACHE_CONTROL,
  computeEditionEtag,
  matchesIfNoneMatch,
} from "../editionCache.ts";
import { jsonResponse, parsePositiveInt, parseSourceFilter } from "../http.ts";
import { extractRevisionFromR2Key, type WorkerEnv } from "../types.ts";

const ARTICLE_IMMUTABLE_CACHE_CONTROL =
  "public, max-age=31536000, immutable";
const ARTICLE_MUTABLE_CACHE_CONTROL =
  "public, max-age=300, s-maxage=86400, stale-while-revalidate=60";

export function handleApiHealth(env: WorkerEnv): Response {
  return jsonResponse(
    {
      ok: true,
      runtime: "cloudflare-worker",
      payloadBackend: env.ARTICLES_BUCKET ? "r2" : "d1",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function handleApiEdition(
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

export async function handleApiArticleById(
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
