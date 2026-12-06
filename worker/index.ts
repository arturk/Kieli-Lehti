import {
  handleInternalCheckGuids,
  handleInternalLatest,
  handleInternalLatestGuids,
  handleInternalPublish,
} from "./routes/internalApi.ts";
import {
  handleApiArticleById,
  handleApiEdition,
  handleApiHealth,
} from "./routes/publicApi.ts";
import {
  handleDocumentRequest,
  handleRobotsTxt,
  handleSitemapPageXml,
  handleSitemapXml,
} from "./routes/seoRoutes.ts";
import type { WorkerEnv } from "./types.ts";

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: ExecutionContext
  ): Promise<Response> {
    const { pathname } = new URL(request.url);
    const { method } = request;

    if (method === "GET") {
      if (pathname === "/robots.txt") return handleRobotsTxt(request);
      if (pathname === "/sitemap.xml") return handleSitemapXml(request, env);

      const sitemapPageMatch = /^\/sitemap-([1-9][0-9]*)\.xml$/.exec(pathname);
      if (sitemapPageMatch) {
        return handleSitemapPageXml(
          request,
          env,
          Number.parseInt(sitemapPageMatch[1], 10)
        );
      }

      if (pathname === "/api/health") return handleApiHealth(env);
      if (pathname === "/api/edition") return handleApiEdition(request, env);
      if (pathname.startsWith("/api/articles/")) {
        const rawId = decodeURIComponent(pathname.slice("/api/articles/".length));
        return handleApiArticleById(request, env, rawId);
      }

      if (pathname === "/internal/latest-guids") {
        return handleInternalLatestGuids(request, env);
      }
      if (pathname === "/internal/latest") {
        return handleInternalLatest(request, env);
      }

      if (pathname === "/" || pathname === "/index.html") {
        return handleDocumentRequest(request, env);
      }
    }

    if (method === "POST") {
      if (pathname === "/internal/check-guids") {
        return handleInternalCheckGuids(request, env);
      }
      if (pathname === "/internal/publish") {
        return handleInternalPublish(request, env, ctx);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
