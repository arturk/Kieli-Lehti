CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  guid TEXT NOT NULL UNIQUE,
  content_hash TEXT NOT NULL,
  language_signature TEXT NOT NULL DEFAULT 'en,ru',
  source TEXT NOT NULL,
  section TEXT NOT NULL,
  title_fi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  lead_fi TEXT NOT NULL,
  url TEXT NOT NULL,
  published_at TEXT NOT NULL,
  analyzed_at TEXT NOT NULL,
  reading_minutes INTEGER NOT NULL,
  sentence_count INTEGER NOT NULL,
  annotation_count INTEGER NOT NULL,
  vocabulary_count INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_articles_pub
  ON articles(published_at DESC, analyzed_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_source_pub
  ON articles(source, published_at DESC, analyzed_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_section_pub
  ON articles(section, published_at DESC, analyzed_at DESC);

CREATE TABLE IF NOT EXISTS edition_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS articles_fts USING fts5(
  id UNINDEXED,
  title_fi,
  title_en,
  title_ru,
  lead_fi,
  section,
  tokenize = 'unicode61 remove_diacritics 2'
);
