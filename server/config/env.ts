import { ThinkingLevel } from "@google/genai";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "public/data");

export interface GeminiModelOption {
  readonly model: string;
  readonly thinkingLevel: ThinkingLevel;
}

export const serverConfig = {
  port: Number(process.env.PORT) || 3000,
  isProduction: process.env.NODE_ENV === "production",
  articlesPerSource: 3,
  retentionDays: 0,
  maxArticlesPerBatch: 6,
  minRequestIntervalMs: 15_000,
  geminiModels: [
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW },
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.LOW },
  ] as readonly GeminiModelOption[],
  dataDir: DATA_DIR,
  articlesDir: path.join(DATA_DIR, "articles"),
  indexFile: path.join(DATA_DIR, "index.json"),
  get geminiApiKey(): string {
    return process.env.GEMINI_API_KEY ?? "";
  },
};
