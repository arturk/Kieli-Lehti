import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { serverConfig } from "./server/config/env.ts";
import { EditionRepository } from "./server/repositories/editionRepository.ts";
import { editionUpdater } from "./server/services/editionUpdater.ts";
import type {
  EditionPageResponse,
  EditionSourceFilter,
} from "./src/types/archiveApi.ts";
import { filterEditionItems } from "./src/utils/articleFiltering.ts";
import { paginateItems } from "./src/utils/pagination.ts";
import {
  SITEMAP_PAGE_SIZE,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSitemapUrlsetXml,
} from "./worker/seo.ts";

const SAFE_DATA_FILE_REGEX = /^[a-z0-9_-]{4,80}\.json$/;

async function startServer() {
  const app = express();
  const repo = new EditionRepository();

  app.set("trust proxy", 1);

  const dataRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const staticPageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  function getRequestOrigin(req: express.Request): string {
    const host = req.get("host") || `localhost:${serverConfig.port}`;
    return `${req.protocol}://${host}`;
  }

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/robots.txt", staticPageLimiter, (req, res) => {
    res.type("text/plain; charset=utf-8").send(buildRobotsTxt(getRequestOrigin(req)));
  });

  app.get("/sitemap.xml", dataRateLimiter, async (req, res) => {
    try {
      const index = await editionUpdater.readIndexOnly();
      const origin = getRequestOrigin(req);
      const entries = index.items.map((item) => ({
        id: item.id,
        publishedAt: item.publishedAt,
        analyzedAt: item.analyzedAt ?? item.publishedAt,
      }));
      const xml =
        entries.length > SITEMAP_PAGE_SIZE
          ? buildSitemapIndexXml(origin, entries.length, index.updatedAt)
          : buildSitemapUrlsetXml(origin, entries.slice(0, SITEMAP_PAGE_SIZE), {
              includeHome: true,
              homeLastMod: index.updatedAt,
            });
      res.type("application/xml; charset=utf-8").send(xml);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to generate sitemap.";
      res.status(500).type("text/plain; charset=utf-8").send(message);
    }
  });

  app.get(/^\/sitemap-([1-9][0-9]*)\.xml$/, dataRateLimiter, async (req, res) => {
    try {
      const page = Number.parseInt(req.params[0] ?? "1", 10);
      const index = await editionUpdater.readIndexOnly();
      const origin = getRequestOrigin(req);
      const offset = (page - 1) * SITEMAP_PAGE_SIZE;
      const slice = index.items
        .slice(offset, offset + SITEMAP_PAGE_SIZE)
        .map((item) => ({
          id: item.id,
          publishedAt: item.publishedAt,
          analyzedAt: item.analyzedAt ?? item.publishedAt,
        }));
      if (slice.length === 0 && page > 1) {
        res.status(404).type("text/plain; charset=utf-8").send("Sitemap page not found.");
        return;
      }
      const xml = buildSitemapUrlsetXml(origin, slice, {
        includeHome: page === 1,
        homeLastMod: index.updatedAt,
      });
      res.type("application/xml; charset=utf-8").send(xml);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to generate sitemap.";
      res.status(500).type("text/plain; charset=utf-8").send(message);
    }
  });

  app.get("/api/edition", dataRateLimiter, async (req, res) => {
    try {
      const index = await editionUpdater.readIndexOnly();
      const rawPage =
        typeof req.query.page === "string"
          ? Number.parseInt(req.query.page, 10)
          : 1;
      const rawLimit =
        typeof req.query.limit === "string"
          ? Number.parseInt(req.query.limit, 10)
          : 10;
      const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit =
        Number.isFinite(rawLimit) && rawLimit > 0
          ? Math.min(rawLimit, 50)
          : 10;
      const rawSource =
        typeof req.query.source === "string" ? req.query.source : "all";
      const source: EditionSourceFilter =
        rawSource === "Yle Uutiset" || rawSource === "Ilta-Sanomat"
          ? rawSource
          : "all";
      const q =
        typeof req.query.q === "string" ? req.query.q.slice(0, 120) : "";

      let yle = 0;
      let is = 0;
      for (const item of index.items) {
        if (item.source === "Yle Uutiset") yle += 1;
        else if (item.source === "Ilta-Sanomat") is += 1;
      }

      const filtered = filterEditionItems(index.items, source, q, null);
      const paged = paginateItems(filtered, page, limit);

      const responseBody: EditionPageResponse = {
        updatedAt: index.updatedAt,
        retentionDays: index.retentionDays,
        languageSignature: index.languageSignature,
        page: paged.currentPage,
        limit,
        totalItems: paged.totalItems,
        totalPages: paged.totalPages,
        sourceCounts: {
          all: yle + is,
          "Yle Uutiset": yle,
          "Ilta-Sanomat": is,
        },
        items: paged.items,
      };
      res.json(responseBody);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load article index.";
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/articles/:id", dataRateLimiter, async (req, res) => {
    const rawId = req.params.id;
    if (typeof rawId !== "string") {
      res.status(400).json({ error: "Invalid article identifier." });
      return;
    }
    try {
      const article = await repo.readArticleById(rawId);
      if (!article) {
        res.status(404).json({ error: "Article not found." });
        return;
      }
      res.json(article);
    } catch {
      res.status(400).json({ error: "Invalid article identifier." });
    }
  });

  // Strict path-traversal guard for direct article folder reads
  app.get("/data/articles/:file", dataRateLimiter, async (req, res, next) => {
    const rawFile = req.params.file;
    if (typeof rawFile !== "string" || !SAFE_DATA_FILE_REGEX.test(rawFile)) {
      res.status(400).json({ error: "Invalid article path." });
      return;
    }
    try {
      const safePath = repo.resolveConfinedArticlePath(rawFile);
      if (serverConfig.isProduction) {
        const distArticlesDir = path.resolve(process.cwd(), "dist/data/articles");
        const distSafePath = path.resolve(distArticlesDir, rawFile);
        if (!distSafePath.startsWith(distArticlesDir + path.sep)) {
          res.status(403).json({ error: "Forbidden." });
          return;
        }
        res.sendFile(distSafePath, (err) => {
          if (err && !res.headersSent) {
            res.status(404).json({ error: "Article file not found." });
          }
        });
        return;
      }
      // In dev, verify the path is strictly inside public/data/articles before handing to Vite
      if (!safePath.startsWith(serverConfig.articlesDir + path.sep)) {
        res.status(403).json({ error: "Forbidden." });
        return;
      }
      next();
    } catch {
      res.status(403).json({ error: "Forbidden." });
    }
  });

  if (!serverConfig.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(staticPageLimiter, express.static(distDir));
    app.get("/{*splat}", staticPageLimiter, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(serverConfig.port, "0.0.0.0", () => {
    console.log(
      `Kieli & Lehti read-only server listening on http://localhost:${serverConfig.port}`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
