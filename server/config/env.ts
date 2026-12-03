import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "public/data");

export const serverConfig = {
  port: Number(process.env.PORT) || 3000,
  isProduction: process.env.NODE_ENV === "production",
  articlesPerSource: 1,
  retentionDays: 0,
  maxArticlesPerBatch: 2,
  minRequestIntervalMs: 15_000,
  dataDir: DATA_DIR,
  articlesDir: path.join(DATA_DIR, "articles"),
  indexFile: path.join(DATA_DIR, "index.json"),
  get geminiApiKey(): string {
    return process.env.GEMINI_API_KEY ?? "";
  },
  get deepseekApiKey(): string {
    return process.env.DEEPSEEK_API_KEY ?? "";
  },
  get cloudflarePublishUrl(): string {
    return (process.env.CLOUDFLARE_PUBLISH_URL ?? "").trim().replace(/\/+$/, "");
  },
  get cloudflarePublishSecret(): string {
    return (process.env.CLOUDFLARE_PUBLISH_SECRET ?? "").trim();
  },
  get archiveTarget(): "fs" | "cloudflare" | "both" {
    const raw = (process.env.ARCHIVE_TARGET ?? "").trim().toLowerCase();
    if (raw === "cloudflare" || raw === "both" || raw === "fs") {
      return raw;
    }
    return "cloudflare";
  },
};
