import type {
  AnalyzedArticle,
  ArticleSummary,
  NewsSource,
} from "../src/types/linguistics.ts";

export interface WorkerEnv {
  ASSETS: Fetcher;
  kieli_lehti_db?: D1Database;
  DB?: D1Database;
  ARTICLES_BUCKET?: R2Bucket;
  PUBLISH_SECRET?: string;
  RETENTION_DAYS?: string;
}

export function getDb(env: WorkerEnv): D1Database {
  const db = env.kieli_lehti_db ?? env.DB;
  if (!db) {
    throw new Error("D1 binding (kieli_lehti_db) is not configured.");
  }
  return db;
}

export interface ArticleRow {
  id: string;
  guid: string;
  content_hash: string;
  language_signature: string;
  source: NewsSource;
  section: string;
  title_fi: string;
  title_en: string;
  title_ru: string;
  lead_fi: string;
  url: string;
  published_at: string;
  analyzed_at: string;
  reading_minutes: number;
  sentence_count: number;
  annotation_count: number;
  vocabulary_count: number;
  r2_key: string;
  updated_at: string;
}

export function extractRevisionFromR2Key(r2Key: string): string | undefined {
  const match = /-([a-zA-Z0-9_-]{6,32})\.json(?:\.gz)?$/.exec(r2Key);
  return match?.[1];
}

export function rowToArticleSummary(row: ArticleRow): ArticleSummary {
  return {
    id: row.id,
    guid: row.guid,
    file: `${row.id}.json`,
    contentHash: row.content_hash,
    revision: extractRevisionFromR2Key(row.r2_key) ?? row.content_hash,
    languageSignature: row.language_signature,
    source: row.source,
    section: row.section,
    titleFi: row.title_fi,
    titleTranslations: {
      en: row.title_en,
      ru: row.title_ru,
    },
    url: row.url,
    publishedAt: row.published_at,
    analyzedAt: row.analyzed_at,
    leadFi: row.lead_fi,
    readingMinutes: row.reading_minutes,
    sentenceCount: row.sentence_count,
    annotationCount: row.annotation_count,
    vocabularyCount: row.vocabulary_count,
  };
}

export interface PublishRequestBody {
  articles: AnalyzedArticle[];
}
