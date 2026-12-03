CREATE TABLE IF NOT EXISTS article_payloads (
  id TEXT PRIMARY KEY,
  storage_key TEXT NOT NULL,
  encoding TEXT NOT NULL DEFAULT 'gzip',
  payload_blob BLOB NOT NULL,
  updated_at TEXT NOT NULL
);
