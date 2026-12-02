import path from "node:path";

export type FinnishAnalyzerMode = "off" | "voikko-cli" | "precomputed";
export type HybridAnalysisMode = "off" | "shadow" | "selective";

export function parseFinnishAnalyzerMode(
  raw: string | undefined
): FinnishAnalyzerMode {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === "voikko-cli" || normalized === "precomputed") {
    return normalized;
  }
  return "off";
}

export function parseHybridAnalysisMode(
  raw: string | undefined
): HybridAnalysisMode {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === "shadow" || normalized === "selective") {
    return normalized;
  }
  return "off";
}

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
  get hybridAnalysisMode(): HybridAnalysisMode {
    return parseHybridAnalysisMode(process.env.HYBRID_ANALYSIS_MODE);
  },
  get finnishAnalyzerMode(): FinnishAnalyzerMode {
    return parseFinnishAnalyzerMode(process.env.FINNISH_ANALYZER_MODE);
  },
  get voikkoCliPath(): string {
    return process.env.VOIKKO_CLI_PATH || "voikkospell";
  },
  get voikkoCliTimeoutMs(): number {
    return Number(process.env.VOIKKO_CLI_TIMEOUT_MS) || 5_000;
  },
  get precomputedMorphFile(): string {
    return process.env.PRECOMPUTED_MORPH_FILE || "";
  },
  get prefetchedRawArticlesFile(): string {
    return process.env.PREFETCHED_RAW_ARTICLES_FILE || "";
  },
  get geminiApiKey(): string {
    return process.env.GEMINI_API_KEY ?? "";
  },
  get deepseekApiKey(): string {
    return process.env.DEEPSEEK_API_KEY ?? "";
  },
};
