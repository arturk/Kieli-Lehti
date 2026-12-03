import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import type { EditionPageResponse } from "../../src/types/archiveApi.ts";
import { serverConfig } from "../config/env.ts";

export interface PublishResult {
  publishedCount: number;
  publishedIds: string[];
  cachePurged: boolean;
}

export class CloudflarePublisher {
  private readonly baseUrl: string;
  private readonly secret: string;

  public constructor(
    baseUrl = serverConfig.cloudflarePublishUrl,
    secret = serverConfig.cloudflarePublishSecret
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.secret = secret;
  }

  public isConfigured(): boolean {
    return this.baseUrl.length > 0 && this.secret.length >= 16;
  }

  private assertConfigured(): void {
    if (!this.baseUrl) {
      throw new Error(
        "Missing CLOUDFLARE_PUBLISH_URL (e.g. https://kieli-lehti.<subdomain>.workers.dev)."
      );
    }
    if (this.secret.length < 16) {
      throw new Error(
        "Missing or too-short CLOUDFLARE_PUBLISH_SECRET (minimum 16 characters)."
      );
    }
  }

  private async requestJson<T>(
    path: string,
    init?: RequestInit
  ): Promise<T> {
    this.assertConfigured();
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.secret}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(
        `Cloudflare publish API ${path} failed (${res.status}): ${bodyText.slice(0, 300)}`
      );
    }
    return (await res.json()) as T;
  }

  public async fetchLatestGuids(limit = 200): Promise<string[]> {
    const data = await this.requestJson<{ guids: string[] }>(
      `/internal/latest-guids?limit=${encodeURIComponent(String(limit))}`,
      { method: "GET" }
    );
    return data.guids ?? [];
  }

  public async checkExistingGuids(guids: string[]): Promise<Set<string>> {
    if (guids.length === 0) return new Set();
    const data = await this.requestJson<{ existingGuids: string[] }>(
      "/internal/check-guids",
      {
        method: "POST",
        body: JSON.stringify({ guids }),
      }
    );
    return new Set(data.existingGuids ?? []);
  }

  public async fetchLatestArticles(limit = 12): Promise<AnalyzedArticle[]> {
    const data = await this.requestJson<{ articles: AnalyzedArticle[] }>(
      `/internal/latest?limit=${encodeURIComponent(String(limit))}`,
      { method: "GET" }
    );
    return data.articles ?? [];
  }

  public async publishArticles(
    articles: AnalyzedArticle[],
    batchSize = 10
  ): Promise<PublishResult> {
    if (articles.length === 0) {
      return { publishedCount: 0, publishedIds: [], cachePurged: false };
    }

    const publishedIds: string[] = [];
    let cachePurged = false;

    for (let i = 0; i < articles.length; i += batchSize) {
      const slice = articles.slice(i, i + batchSize);
      const result = await this.requestJson<{
        ok: boolean;
        publishedCount: number;
        publishedIds: string[];
        cachePurged: boolean;
      }>("/internal/publish", {
        method: "POST",
        body: JSON.stringify({ articles: slice }),
      });
      publishedIds.push(...(result.publishedIds ?? []));
      cachePurged = cachePurged || Boolean(result.cachePurged);
    }

    return {
      publishedCount: publishedIds.length,
      publishedIds,
      cachePurged,
    };
  }

  public async fetchPublicEditionSummary(): Promise<EditionPageResponse> {
    this.assertConfigured();
    const res = await fetch(`${this.baseUrl}/api/edition?page=1&limit=1`);
    if (!res.ok) {
      throw new Error(
        `Failed to verify /api/edition (${res.status}).`
      );
    }
    return (await res.json()) as EditionPageResponse;
  }
}

export const cloudflarePublisher = new CloudflarePublisher();
