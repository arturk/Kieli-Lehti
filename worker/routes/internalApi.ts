import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import { verifyBearerSecret } from "../auth.ts";
import { publishArticlesToEdgeStore } from "../d1Archive.ts";
import { jsonResponse, parsePositiveInt } from "../http.ts";
import { createPayloadStore } from "../payloadStore.ts";
import { getDb, type PublishRequestBody, type WorkerEnv } from "../types.ts";

function unauthorizedResponse(): Response {
  return jsonResponse(
    { error: "Unauthorized." },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}

export async function handleInternalCheckGuids(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return unauthorizedResponse();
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

export async function handleInternalLatestGuids(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return unauthorizedResponse();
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

export async function handleInternalLatest(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return unauthorizedResponse();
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

export async function handleInternalPublish(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext
): Promise<Response> {
  if (!(await verifyBearerSecret(request, env.PUBLISH_SECRET))) {
    return unauthorizedResponse();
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
