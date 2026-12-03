import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type NewsSource,
} from "../src/types/linguistics.ts";
import type {
  EditionPageResponse,
  EditionSourceCounts,
  EditionSourceFilter,
} from "../src/types/archiveApi.ts";
import {
  sanitizeArticleDocument,
  validateArticleAnalysis,
} from "../src/utils/articleSchema.ts";
import { createPayloadStore, gzipStringToBytes } from "./payloadStore.ts";
import type { SitemapArticleEntry } from "./seo.ts";
import {
  getDb,
  rowToArticleSummary,
  type ArticleRow,
  type WorkerEnv,
} from "./types.ts";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;

export function parseSafeArticleId(rawId: string | null | undefined): string | null {
  if (!rawId) return null;
  const normalized = rawId.trim().toLowerCase();
  return SAFE_ARTICLE_ID_REGEX.test(normalized) ? normalized : null;
}

export function buildFtsMatchQuery(rawQuery: string): string | null {
  const tokens = rawQuery
    .trim()
    .slice(0, 120)
    .match(/[\p{L}\p{N}]+/gu);

  if (!tokens || tokens.length === 0) return null;

  return tokens
    .slice(0, 8)
    .map((token) => `"${token.replace(/"/g, "")}"*`)
    .join(" ");
}

export async function computePayloadRevision(serializedJson: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(serializedJson)
  );
  return Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function toStorageArticleKey(id: string, revision: string): string {
  const safeRev = revision.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "v1";
  return `articles/${id}-${safeRev}.json.gz`;
}

export async function getEditionUpdatedAt(db: D1Database): Promise<string> {
  const row = await db
    .prepare("SELECT value FROM edition_meta WHERE key = 'updated_at'")
    .first<{ value: string }>();
  return row?.value || new Date().toISOString();
}

export async function getSourceCounts(db: D1Database): Promise<EditionSourceCounts> {
  const result = await db
    .prepare("SELECT source, COUNT(*) AS cnt FROM articles GROUP BY source")
    .all<{ source: NewsSource; cnt: number }>();

  let yle = 0;
  let is = 0;
  for (const row of result.results ?? []) {
    if (row.source === "Yle Uutiset") yle = Number(row.cnt) || 0;
    else if (row.source === "Ilta-Sanomat") is = Number(row.cnt) || 0;
  }
  return {
    all: yle + is,
    "Yle Uutiset": yle,
    "Ilta-Sanomat": is,
  };
}

export async function queryEditionPage(
  env: WorkerEnv,
  params: {
    page: number;
    limit: number;
    source: EditionSourceFilter;
    q: string;
  }
): Promise<EditionPageResponse> {
  const db = getDb(env);
  const safeLimit = Math.min(Math.max(1, params.limit), 50);
  const ftsQuery = buildFtsMatchQuery(params.q);
  const hasSourceFilter =
    params.source === "Yle Uutiset" || params.source === "Ilta-Sanomat";

  const whereClauses: string[] = ["a.language_signature = ?"];
  const bindings: Array<string | number> = [LANGUAGE_SIGNATURE];

  let fromClause = "FROM articles a";
  if (ftsQuery) {
    fromClause =
      "FROM articles a INNER JOIN articles_fts fts ON fts.id = a.id";
    whereClauses.push("articles_fts MATCH ?");
    bindings.push(ftsQuery);
  }
  if (hasSourceFilter) {
    whereClauses.push("a.source = ?");
    bindings.push(params.source);
  }

  const whereSql = `WHERE ${whereClauses.join(" AND ")}`;

  const [updatedAt, sourceCounts, countRow] = await Promise.all([
    getEditionUpdatedAt(db),
    getSourceCounts(db),
    db
      .prepare(`SELECT COUNT(*) AS total ${fromClause} ${whereSql}`)
      .bind(...bindings)
      .first<{ total: number }>(),
  ]);

  const totalItems = Number(countRow?.total) || 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeLimit));
  const currentPage = Math.min(Math.max(1, params.page), totalPages);
  const offset = (currentPage - 1) * safeLimit;

  const rowsResult = await db
    .prepare(
      `SELECT a.* ${fromClause} ${whereSql} ORDER BY a.published_at DESC, a.analyzed_at DESC LIMIT ? OFFSET ?`
    )
    .bind(...bindings, safeLimit, offset)
    .all<ArticleRow>();

  const items: ArticleSummary[] = (rowsResult.results ?? []).map(rowToArticleSummary);
  const retentionDays = Number(env.RETENTION_DAYS ?? "0") || 0;

  return {
    updatedAt,
    retentionDays,
    languageSignature: LANGUAGE_SIGNATURE,
    page: currentPage,
    limit: safeLimit,
    totalItems,
    totalPages,
    sourceCounts,
    items,
  };
}

export async function getArticleMetaById(
  env: WorkerEnv,
  articleId: string
): Promise<ArticleRow | null> {
  const safeId = parseSafeArticleId(articleId);
  if (!safeId) return null;
  const db = getDb(env);
  const row = await db
    .prepare("SELECT * FROM articles WHERE id = ?")
    .bind(safeId)
    .first<ArticleRow>();
  return row ?? null;
}

export async function getArticleJsonByMeta(
  env: WorkerEnv,
  row: ArticleRow
): Promise<{ jsonText: string; article: AnalyzedArticle } | null> {
  const payloadStore = createPayloadStore(env);
  const jsonText = await payloadStore.getPayloadJsonText(row.id, row.r2_key);
  if (!jsonText) return null;
  const parsed = JSON.parse(jsonText) as AnalyzedArticle;
  return { jsonText, article: parsed };
}

export async function getTotalArticlesCount(env: WorkerEnv): Promise<number> {
  const db = getDb(env);
  const row = await db
    .prepare("SELECT COUNT(*) AS total FROM articles WHERE language_signature = ?")
    .bind(LANGUAGE_SIGNATURE)
    .first<{ total: number }>();
  return Number(row?.total) || 0;
}

export async function querySitemapArticles(
  env: WorkerEnv,
  limit: number,
  offset: number
): Promise<SitemapArticleEntry[]> {
  const db = getDb(env);
  const rowsResult = await db
    .prepare(
      `SELECT id, published_at, analyzed_at
       FROM articles
       WHERE language_signature = ?
       ORDER BY published_at DESC, analyzed_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(LANGUAGE_SIGNATURE, limit, offset)
    .all<{ id: string; published_at: string; analyzed_at: string }>();

  return (rowsResult.results ?? []).map((row) => ({
    id: row.id,
    publishedAt: row.published_at,
    analyzedAt: row.analyzed_at,
  }));
}

export async function publishArticlesToEdgeStore(
  env: WorkerEnv,
  articles: AnalyzedArticle[]
): Promise<{
  publishedCount: number;
  publishedIds: string[];
}> {
  if (articles.length === 0) {
    return { publishedCount: 0, publishedIds: [] };
  }

  const db = getDb(env);
  const payloadStore = createPayloadStore(env);
  const nowIso = new Date().toISOString();
  const statements: D1PreparedStatement[] = [];
  const publishedIds: string[] = [];

  for (const raw of articles) {
    const { article } = sanitizeArticleDocument(raw);
    const validation = validateArticleAnalysis(article);
    if (!validation.valid) {
      throw new Error(
        `Invalid article ${article.id}: ${validation.errors.slice(0, 3).join("; ")}`
      );
    }

    const serialized = JSON.stringify(article);
    const revision = await computePayloadRevision(serialized);
    const storageKey = toStorageArticleKey(article.id, revision);
    const compressed = await gzipStringToBytes(serialized);

    const payloadStmt = await payloadStore.prepareWriteStatement(
      {
        id: article.id,
        storageKey,
        contentHash: article.contentHash,
        revision,
        updatedAt: nowIso,
      },
      compressed
    );
    if (payloadStmt) {
      statements.push(payloadStmt);
    }

    const annotationCount = article.sentences.reduce(
      (sum, s) => sum + s.grammarAnnotations.length,
      0
    );

    statements.push(
      db
        .prepare(
          `INSERT INTO articles (
            id, guid, content_hash, language_signature, source, section,
            title_fi, title_en, title_ru, lead_fi, url, published_at, analyzed_at,
            reading_minutes, sentence_count, annotation_count, vocabulary_count,
            r2_key, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            guid = excluded.guid,
            content_hash = excluded.content_hash,
            language_signature = excluded.language_signature,
            source = excluded.source,
            section = excluded.section,
            title_fi = excluded.title_fi,
            title_en = excluded.title_en,
            title_ru = excluded.title_ru,
            lead_fi = excluded.lead_fi,
            url = excluded.url,
            published_at = excluded.published_at,
            analyzed_at = excluded.analyzed_at,
            reading_minutes = excluded.reading_minutes,
            sentence_count = excluded.sentence_count,
            annotation_count = excluded.annotation_count,
            vocabulary_count = excluded.vocabulary_count,
            r2_key = excluded.r2_key,
            updated_at = excluded.updated_at`
        )
        .bind(
          article.id,
          article.guid,
          article.contentHash,
          article.languageSignature,
          article.source,
          article.section,
          article.titleFi,
          article.titleTranslations.en,
          article.titleTranslations.ru,
          article.leadFi,
          article.url,
          article.publishedAt,
          article.analyzedAt || nowIso,
          article.readingMinutes,
          article.sentences.length,
          annotationCount,
          article.vocabulary.length,
          storageKey,
          nowIso
        )
    );

    statements.push(
      db.prepare("DELETE FROM articles_fts WHERE id = ?").bind(article.id)
    );
    statements.push(
      db
        .prepare(
          `INSERT INTO articles_fts (id, title_fi, title_en, title_ru, lead_fi, section)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(
          article.id,
          article.titleFi,
          article.titleTranslations.en,
          article.titleTranslations.ru,
          article.leadFi,
          article.section
        )
    );

    publishedIds.push(article.id);
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO edition_meta (key, value) VALUES ('updated_at', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
      .bind(nowIso)
  );

  await db.batch(statements);

  return {
    publishedCount: publishedIds.length,
    publishedIds,
  };
}
