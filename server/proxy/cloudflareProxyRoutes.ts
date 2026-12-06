import type express from "express";
import type {
  EditionPageResponse,
  EditionSourceFilter,
} from "../../src/types/archiveApi.ts";
import { LANGUAGE_SIGNATURE } from "../../src/types/linguistics.ts";
import {
  EDITION_CACHE_CONTROL,
  computeEditionEtag,
  matchesIfNoneMatch,
} from "../../worker/editionCache.ts";
import { buildRobotsTxt, buildSitemapUrlsetXml } from "../../worker/seo.ts";
import { serverConfig } from "../config/env.ts";
import { TtlCache } from "./ttlCache.ts";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;
const UPSTREAM_FETCH_TIMEOUT_MS = 8_000;

function buildEmptyEditionPage(page: number, limit: number): EditionPageResponse {
  return {
    updatedAt: new Date().toISOString(),
    retentionDays: serverConfig.retentionDays,
    languageSignature: LANGUAGE_SIGNATURE,
    page,
    limit,
    totalItems: 0,
    totalPages: 1,
    sourceCounts: {
      all: 0,
      "Yle Uutiset": 0,
      "Ilta-Sanomat": 0,
    },
    items: [],
  };
}

function getRequestOrigin(req: express.Request): string {
  const host = req.get("host") || `localhost:${serverConfig.port}`;
  return `${req.protocol}://${host}`;
}

function parsePositiveQueryInt(value: unknown, fallback: number): number {
  if (typeof value !== "string") return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function shouldBypassCache(req: express.Request): boolean {
  const cacheControl = (req.get("cache-control") ?? "").toLowerCase();
  const pragma = (req.get("pragma") ?? "").toLowerCase();
  return (
    cacheControl.includes("no-cache") ||
    cacheControl.includes("no-store") ||
    pragma.includes("no-cache")
  );
}

export function registerCloudflareProxyRoutes(
  app: express.Express,
  limiters: {
    dataRateLimiter: express.RequestHandler;
    staticPageLimiter: express.RequestHandler;
  }
): void {
  const proxyCache = new TtlCache(80);
  const { dataRateLimiter, staticPageLimiter } = limiters;

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      cloudflareProxyConfigured: Boolean(serverConfig.cloudflarePublishUrl),
    });
  });

  app.get("/robots.txt", staticPageLimiter, (req, res) => {
    res.type("text/plain; charset=utf-8").send(buildRobotsTxt(getRequestOrigin(req)));
  });

  app.get("/sitemap.xml", dataRateLimiter, async (req, res) => {
    const origin = getRequestOrigin(req);
    const cfUrl = serverConfig.cloudflarePublishUrl;
    if (cfUrl) {
      try {
        const upstream = await fetch(`${cfUrl}/sitemap.xml`, {
          signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
        });
        if (upstream.ok) {
          const xml = (await upstream.text()).replaceAll(cfUrl, origin);
          res.type("application/xml; charset=utf-8").send(xml);
          return;
        }
      } catch {
        // Fall through to empty local sitemap when offline
      }
    }
    res
      .type("application/xml; charset=utf-8")
      .send(buildSitemapUrlsetXml(origin, [], { includeHome: true }));
  });

  app.get(/^\/sitemap-([1-9][0-9]*)\.xml$/, dataRateLimiter, async (req, res) => {
    const page = Number.parseInt(req.params[0] ?? "1", 10);
    const origin = getRequestOrigin(req);
    const cfUrl = serverConfig.cloudflarePublishUrl;
    if (cfUrl) {
      try {
        const upstream = await fetch(`${cfUrl}/sitemap-${page}.xml`, {
          signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
        });
        if (upstream.status === 404) {
          res.status(404).type("text/plain; charset=utf-8").send("Sitemap page not found.");
          return;
        }
        if (upstream.ok) {
          const xml = (await upstream.text()).replaceAll(cfUrl, origin);
          res.type("application/xml; charset=utf-8").send(xml);
          return;
        }
      } catch {
        // Fall through
      }
    }
    if (page > 1) {
      res.status(404).type("text/plain; charset=utf-8").send("Sitemap page not found.");
      return;
    }
    res
      .type("application/xml; charset=utf-8")
      .send(buildSitemapUrlsetXml(origin, [], { includeHome: true }));
  });

  app.get("/api/edition", dataRateLimiter, async (req, res) => {
    const page = parsePositiveQueryInt(req.query.page, 1);
    const limit = Math.min(parsePositiveQueryInt(req.query.limit, 10), 50);

    const cfUrl = serverConfig.cloudflarePublishUrl;
    if (!cfUrl) {
      res.json(buildEmptyEditionPage(page, limit));
      return;
    }

    try {
      const sourceParam: EditionSourceFilter =
        req.query.source === "Yle Uutiset" || req.query.source === "Ilta-Sanomat"
          ? req.query.source
          : "all";
      const qParam =
        typeof req.query.q === "string" ? req.query.q.slice(0, 120) : "";

      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (typeof req.query.source === "string") {
        params.set("source", req.query.source);
      }
      if (typeof req.query.q === "string") {
        params.set("q", qParam);
      }

      const bypassCache = shouldBypassCache(req);
      const cacheKey = `edition:${params.toString()}`;
      const cached = !bypassCache ? proxyCache.get(cacheKey) : undefined;
      if (cached) {
        if (cached.etag) {
          res.set("ETag", cached.etag);
          res.set("Cache-Control", EDITION_CACHE_CONTROL);
          if (matchesIfNoneMatch(req.get("if-none-match"), cached.etag)) {
            res.status(304).end();
            return;
          }
        }
        res.json(cached.payload);
        return;
      }

      const upstream = await fetch(`${cfUrl}/api/edition?${params.toString()}`, {
        cache: bypassCache ? "no-store" : "default",
        headers: bypassCache ? { "Cache-Control": "no-cache" } : undefined,
        signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Upstream Cloudflare /api/edition failed (${upstream.status}).`,
        });
        return;
      }

      const data = (await upstream.json()) as EditionPageResponse;
      const etag =
        upstream.headers.get("etag") ??
        (await computeEditionEtag(data, {
          page,
          limit,
          source: sourceParam,
          q: qParam,
        }));
      proxyCache.set(cacheKey, data, 30_000, etag);
      res.set("Cache-Control", EDITION_CACHE_CONTROL);
      res.set("ETag", etag);
      if (matchesIfNoneMatch(req.get("if-none-match"), etag)) {
        res.status(304).end();
        return;
      }
      res.json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to query Cloudflare edition.";
      res.status(502).json({ error: message });
    }
  });

  app.get("/api/articles/:id", dataRateLimiter, async (req, res) => {
    const rawId = req.params.id;
    const normalizedId = typeof rawId === "string" ? rawId.trim().toLowerCase() : "";
    if (!SAFE_ARTICLE_ID_REGEX.test(normalizedId)) {
      res.status(400).json({ error: "Invalid article identifier." });
      return;
    }

    const cfUrl = serverConfig.cloudflarePublishUrl;
    if (!cfUrl) {
      res.status(404).json({ error: "Article not found." });
      return;
    }

    try {
      const version =
        typeof req.query.v === "string" && req.query.v.trim()
          ? `?v=${encodeURIComponent(req.query.v.trim())}`
          : "";
      const cacheKey = `article:${normalizedId}${version}`;
      const cached = proxyCache.get(cacheKey);
      if (cached) {
        res.json(cached.payload);
        return;
      }

      const upstream = await fetch(
        `${cfUrl}/api/articles/${encodeURIComponent(normalizedId)}${version}`,
        { signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS) }
      );
      if (upstream.status === 404) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      if (!upstream.ok) {
        res.status(upstream.status).json({
          error: `Upstream Cloudflare /api/articles failed (${upstream.status}).`,
        });
        return;
      }

      const data = await upstream.json();
      proxyCache.set(cacheKey, data, 60_000);
      res.json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load article from Cloudflare.";
      res.status(502).json({ error: message });
    }
  });
}
