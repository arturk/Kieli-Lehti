export interface TtlCacheEntry<T> {
  payload: T;
  etag?: string;
}

export class TtlCache<T = unknown> {
  private readonly store = new Map<string, TtlCacheEntry<T> & { expiresAt: number }>();
  private readonly maxEntries: number;

  public constructor(maxEntries = 80) {
    this.maxEntries = maxEntries;
  }

  public get(key: string): TtlCacheEntry<T> | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return { payload: entry.payload, etag: entry.etag };
  }

  public set(key: string, payload: T, ttlMs: number, etag?: string): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, { expiresAt: Date.now() + ttlMs, payload, etag });
  }
}
