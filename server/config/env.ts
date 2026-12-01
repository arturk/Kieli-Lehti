import path from "node:path";

export type FinnishAnalyzerMode = "off" | "voikko-cli" | "precomputed";

function parseFinnishAnalyzerMode(raw: string | undefined): FinnishAnalyzerMode {
  if (raw === "voikko-cli" || raw === "precomputed") return raw;
  return "off";
}

const DATA_DIR = path.resolve(process.cwd(), "public/data");

export const serverConfig = {
  port: Number(process.env.PORT) || 3000,
  isProduction: process.env.NODE_ENV === "production",
  articlesPerSource: 3,
  retentionDays: 0,
  maxArticlesPerBatch: 3,
  minRequestIntervalMs: 15_000,
  dataDir: DATA_DIR,
  articlesDir: path.join(DATA_DIR, "articles"),
  indexFile: path.join(DATA_DIR, "index.json"),
  finnishAnalyzerMode: parseFinnishAnalyzerMode(
    process.env.FINNISH_ANALYZER_MODE
  ),
  voikkoCliPath: process.env.VOIKKO_CLI_PATH || "voikkospell",
  voikkoCliTimeoutMs: Number(process.env.VOIKKO_CLI_TIMEOUT_MS) || 5_000,
  precomputedMorphFile: process.env.PRECOMPUTED_MORPH_FILE || "",
  get geminiApiKey(): string {
    return process.env.GEMINI_API_KEY ?? "";
  },
  get deepseekApiKey(): string {
    return process.env.DEEPSEEK_API_KEY ?? "";
  },
};
