import { getDb, type WorkerEnv } from "./types.ts";

export interface StoredPayloadMeta {
  id: string;
  storageKey: string;
  contentHash: string;
  revision: string;
  updatedAt: string;
}

export interface ArticlePayloadStore {
  prepareWriteStatement(
    meta: StoredPayloadMeta,
    gzippedBytes: Uint8Array
  ): Promise<D1PreparedStatement | null>;
  getPayloadJsonText(id: string, storageKey: string): Promise<string | null>;
}

export async function gzipStringToBytes(text: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(text);
  const stream = new Blob([encoded])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

export async function gunzipBytesToString(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function toUint8Array(raw: unknown): Uint8Array | null {
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (Array.isArray(raw)) return new Uint8Array(raw);
  return null;
}

export class HybridPayloadStore implements ArticlePayloadStore {
  private readonly db: D1Database;
  private readonly r2?: R2Bucket;

  public constructor(env: WorkerEnv) {
    this.db = getDb(env);
    this.r2 = env.ARTICLES_BUCKET;
  }

  public async prepareWriteStatement(
    meta: StoredPayloadMeta,
    gzippedBytes: Uint8Array
  ): Promise<D1PreparedStatement | null> {
    if (this.r2) {
      await this.r2.put(meta.storageKey, gzippedBytes, {
        httpMetadata: {
          contentType: "application/json; charset=utf-8",
        },
        customMetadata: {
          encoding: "gzip",
          articleId: meta.id,
          contentHash: meta.contentHash,
          revision: meta.revision,
        },
      });
      return null;
    }

    return this.db
      .prepare(
        `INSERT INTO article_payloads (id, storage_key, encoding, payload_blob, updated_at)
         VALUES (?, ?, 'gzip', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           storage_key = excluded.storage_key,
           encoding = excluded.encoding,
           payload_blob = excluded.payload_blob,
           updated_at = excluded.updated_at`
      )
      .bind(meta.id, meta.storageKey, gzippedBytes, meta.updatedAt);
  }

  public async getPayloadJsonText(
    id: string,
    storageKey: string
  ): Promise<string | null> {
    if (this.r2) {
      const obj = await this.r2.get(storageKey);
      if (obj) {
        const isGzip =
          obj.customMetadata?.encoding === "gzip" || obj.key.endsWith(".gz");
        if (!isGzip) {
          return obj.text();
        }
        const decompressed = obj.body.pipeThrough(
          new DecompressionStream("gzip")
        );
        return new Response(decompressed).text();
      }
    }

    const row = await this.db
      .prepare(
        "SELECT payload_blob, encoding FROM article_payloads WHERE id = ?"
      )
      .bind(id)
      .first<{ payload_blob: unknown; encoding: string }>();

    if (!row) return null;
    const bytes = toUint8Array(row.payload_blob);
    if (!bytes) return null;

    if (row.encoding === "gzip") {
      return gunzipBytesToString(bytes);
    }
    return new TextDecoder().decode(bytes);
  }
}

export function createPayloadStore(env: WorkerEnv): ArticlePayloadStore {
  return new HybridPayloadStore(env);
}
