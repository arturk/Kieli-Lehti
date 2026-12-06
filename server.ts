import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { serverConfig } from "./server/config/env.ts";
import { registerCloudflareProxyRoutes } from "./server/proxy/cloudflareProxyRoutes.ts";

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);

  const dataRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const staticPageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1200,
    standardHeaders: true,
    legacyHeaders: false,
  });

  registerCloudflareProxyRoutes(app, { dataRateLimiter, staticPageLimiter });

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

  const server = app.listen(serverConfig.port, "0.0.0.0", () => {
    console.log(
      `Kieli & Lehti dev server listening on http://localhost:${serverConfig.port}`
    );
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
