import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { serverConfig } from "./server/config/env.ts";
import { EditionRepository } from "./server/repositories/editionRepository.ts";
import { editionUpdater } from "./server/services/editionUpdater.ts";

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

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/edition", dataRateLimiter, async (_req, res) => {
    try {
      const index = await editionUpdater.readIndexOnly();
      res.json(index);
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
