import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "public/data");

export const serverConfig = {
  port: Number(process.env.PORT) || 3000,
  isProduction: process.env.NODE_ENV === "production",
  articlesPerSource: 2,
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
};
