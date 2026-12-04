import fs from "node:fs";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { serverConfig } from "../config/env.ts";

export type AiTaskKind =
  | "single-article"
  | "batch-articles"
  | "simplify-explanations";

export type AiFailureKind =
  | "daily_quota"
  | "rate_limit_429"
  | "server_5xx"
  | "timeout"
  | "auth"
  | "unsupported_400_404"
  | "max_tokens"
  | "empty_response"
  | "json_parse"
  | "validation"
  | "unknown";

export interface AiJsonRequest {
  task: AiTaskKind;
  label: string;
  systemInstruction: string;
  userPrompt: string;
  responseSchema?: unknown;
  jsonContractHint: string;
  maxAttempts?: number;
}

export interface AiGenerationUsage {
  promptTokens?: number;
  outputTokens?: number;
  thinkingTokens?: number;
  totalTokens?: number;
}

export interface AiGenerationResponse {
  jsonText: string;
  finishReason: string;
  thinkingLevel?: string;
  usage?: AiGenerationUsage;
  paceWaitMs?: number;
}

export interface AiProviderResult {
  providerId: string;
  model: string;
  jsonText: string;
}

export interface ProviderRunStats {
  id: string;
  model: string;
  configured: boolean;
  attempts: number;
  successes: number;
  failures: number;
  totalDurationMs: number;
  promptTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  failureKinds: Partial<Record<AiFailureKind, number>>;
  lastError?: string;
  state: "ready" | "cooldown" | "disabled" | "unconfigured";
}

export class ProviderExecutionError extends Error {
  public readonly status?: number;
  public readonly disableForRun: boolean;
  public readonly disableGroupForRun: boolean;
  public readonly failoverEligible: boolean;
  public readonly retryableSameProvider: boolean;

  public constructor(
    message: string,
    options: {
      status?: number;
      disableForRun?: boolean;
      disableGroupForRun?: boolean;
      failoverEligible?: boolean;
      retryableSameProvider?: boolean;
    } = {}
  ) {
    super(message);
    this.name = "ProviderExecutionError";
    this.status = options.status;
    this.disableForRun = Boolean(options.disableForRun);
    this.disableGroupForRun = Boolean(options.disableGroupForRun);
    this.failoverEligible = Boolean(options.failoverEligible);
    this.retryableSameProvider = Boolean(options.retryableSameProvider);
  }
}

export interface AiModelProvider {
  readonly id: string;
  readonly keyGroup: string;
  readonly model: string;
  readonly preferredMaxBatchSize: number;
  isConfigured(): boolean;
  generateJson(
    request: AiJsonRequest,
    onLog?: (msg: string) => void
  ): Promise<AiGenerationResponse>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripMarkdownJsonFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function sanitizeErrorDetail(raw: string, maxLen = 360): string {
  const redacted = raw
    .replace(/([?&](?:key|api_key|token)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
    .replace(/\s+/g, " ")
    .trim();
  return redacted.length > maxLen
    ? `${redacted.slice(0, maxLen - 3)}...`
    : redacted;
}

function isDailyQuotaExhausted(msg: string): boolean {
  return (
    msg.includes("PerDay") ||
    msg.includes("Daily") ||
    msg.includes("GenerateRequestsPerDay") ||
    msg.includes("limit: 0")
  );
}

function isAuthError(msg: string): boolean {
  return (
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("not configured") ||
    msg.includes("401") ||
    msg.includes("402") ||
    msg.includes("403")
  );
}

function isTimeoutError(err: unknown, msg: string): boolean {
  const errName = err instanceof Error ? err.name : "";
  return (
    errName === "TimeoutError" ||
    errName === "AbortError" ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("ECONNRESET") ||
    msg.includes("TimeoutError") ||
    msg.includes("AbortError") ||
    msg.includes("operation was aborted") ||
    msg.includes("timed out")
  );
}

function isQuotaOrAvailabilityError(err: unknown, msg: string): boolean {
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("504") ||
    isTimeoutError(err, msg)
  );
}

function isModelOrRequestUnsupportedError(msg: string): boolean {
  return (
    msg.includes("INVALID_ARGUMENT") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("404") ||
    (msg.includes("400") &&
      (msg.includes("model") ||
        msg.includes("schema") ||
        msg.includes("thinking")))
  );
}

export function classifyFailureKind(err: unknown, msg: string): AiFailureKind {
  if (isAuthError(msg)) return "auth";
  if (isDailyQuotaExhausted(msg)) return "daily_quota";
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return "rate_limit_429";
  }
  if (isTimeoutError(err, msg)) return "timeout";
  if (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("504")
  ) {
    return "server_5xx";
  }
  if (isModelOrRequestUnsupportedError(msg)) return "unsupported_400_404";
  if (msg.includes("MAX_TOKENS")) return "max_tokens";
  if (msg.includes("Empty response") || msg.includes("Empty JSON content")) {
    return "empty_response";
  }
  const errName = err instanceof Error ? err.name : "";
  if (errName === "ArticleValidationError") return "validation";
  if (
    err instanceof SyntaxError ||
    msg.includes("JSON") ||
    msg.includes("missing articles array") ||
    msg.includes("missing items array")
  ) {
    return "json_parse";
  }
  return "unknown";
}

function formatTokenUsage(usage?: AiGenerationUsage): string {
  if (!usage) return "tokens=unknown";
  const parts: string[] = [];
  if (typeof usage.promptTokens === "number") parts.push(`in=${usage.promptTokens}`);
  if (typeof usage.outputTokens === "number") parts.push(`out=${usage.outputTokens}`);
  if (typeof usage.thinkingTokens === "number" && usage.thinkingTokens > 0) {
    parts.push(`think=${usage.thinkingTokens}`);
  }
  if (typeof usage.totalTokens === "number") parts.push(`total=${usage.totalTokens}`);
  return parts.length > 0 ? `tokens(${parts.join(",")})` : "tokens=unknown";
}

export function getGeminiThinkingLevelForTask(
  model: string,
  task: AiTaskKind
): ThinkingLevel {
  if (model.includes("flash-lite")) {
    return task === "simplify-explanations"
      ? ThinkingLevel.MINIMAL
      : ThinkingLevel.LOW;
  }
  return ThinkingLevel.LOW;
}

class GeminiProvider implements AiModelProvider {
  public readonly id: string;
  public readonly keyGroup = "gemini";
  public readonly model: string;
  public readonly preferredMaxBatchSize = serverConfig.maxArticlesPerBatch;
  private client: GoogleGenAI | null = null;
  private cachedApiKey = "";
  private lastRequestCompletedAt = 0;

  public constructor(options: { id: string; model: string }) {
    this.id = options.id;
    this.model = options.model;
  }

  public isConfigured(): boolean {
    const key = serverConfig.geminiApiKey;
    return Boolean(key && key !== "MY_GEMINI_API_KEY");
  }

  private getClient(): GoogleGenAI {
    const apiKey = serverConfig.geminiApiKey;
    if (!this.isConfigured()) {
      throw new ProviderExecutionError(
        "GEMINI_API_KEY is not configured.",
        { disableForRun: true, disableGroupForRun: true, failoverEligible: true }
      );
    }

    if (!this.client || this.cachedApiKey !== apiKey) {
      this.client = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
      this.cachedApiKey = apiKey;
    }

    return this.client;
  }

  private async paceForRateLimit(onLog?: (msg: string) => void): Promise<number> {
    if (this.lastRequestCompletedAt === 0) return 0;
    const elapsed = Date.now() - this.lastRequestCompletedAt;
    const waitMs = serverConfig.minRequestIntervalMs - elapsed;
    if (waitMs > 0) {
      onLog?.(
        `[AI Pace] Waiting ${waitMs}ms before ${this.id} (${this.model}) to respect free-tier RPM spacing.`
      );
      await sleep(waitMs);
      return waitMs;
    }
    return 0;
  }

  public async generateJson(
    request: AiJsonRequest,
    onLog?: (msg: string) => void
  ): Promise<AiGenerationResponse> {
    const ai = this.getClient();
    const paceWaitMs = await this.paceForRateLimit(onLog);
    try {
      const thinkingLevel = getGeminiThinkingLevelForTask(this.model, request.task);
      const response = await ai.models.generateContent({
        model: this.model,
        contents: request.userPrompt,
        config: {
          systemInstruction: request.systemInstruction,
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: request.responseSchema,
          seed: 42,
          abortSignal: AbortSignal.timeout(90_000),
        },
      });

      const meta = response.usageMetadata;
      const usage: AiGenerationUsage | undefined = meta
        ? {
            promptTokens: meta.promptTokenCount,
            outputTokens: meta.candidatesTokenCount,
            thinkingTokens: meta.thoughtsTokenCount,
            totalTokens: meta.totalTokenCount,
          }
        : undefined;

      const finishReason = String(
        response.candidates?.[0]?.finishReason ?? "UNKNOWN"
      ).toUpperCase();
      if (finishReason.includes("MAX_TOKENS")) {
        throw new Error(
          `MAX_TOKENS reached on ${this.model} before finishing JSON output (${formatTokenUsage(usage)}).`
        );
      }

      const jsonText = stripMarkdownJsonFences(response.text ?? "");
      if (!jsonText) {
        throw new Error(
          `Empty response returned from ${this.model} (finishReason=${finishReason}, ${formatTokenUsage(usage)}).`
        );
      }

      return {
        jsonText,
        finishReason,
        thinkingLevel: String(thinkingLevel),
        usage,
        paceWaitMs,
      };
    } catch (err) {
      if (err instanceof ProviderExecutionError) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (isAuthError(msg)) {
        throw new ProviderExecutionError(msg, {
          disableForRun: true,
          disableGroupForRun: true,
          failoverEligible: true,
          retryableSameProvider: false,
        });
      }
      if (isDailyQuotaExhausted(msg)) {
        throw new ProviderExecutionError(msg, {
          disableForRun: true,
          failoverEligible: true,
          retryableSameProvider: false,
        });
      }
      if (isModelOrRequestUnsupportedError(msg)) {
        throw new ProviderExecutionError(msg, {
          disableForRun: true,
          failoverEligible: true,
          retryableSameProvider: false,
        });
      }
      if (isQuotaOrAvailabilityError(err, msg)) {
        throw new ProviderExecutionError(msg, {
          disableForRun: false,
          failoverEligible: true,
          retryableSameProvider: true,
        });
      }
      throw err;
    } finally {
      this.lastRequestCompletedAt = Date.now();
    }
  }
}

interface DeepSeekChoice {
  finish_reason?: string | null;
  message?: {
    content?: string | null;
    reasoning_content?: string | null;
  };
}

interface DeepSeekChatResponse {
  choices?: DeepSeekChoice[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    completion_tokens_details?: {
      reasoning_tokens?: number;
    };
  };
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

class DeepSeekFlashProvider implements AiModelProvider {
  public readonly id = "deepseek";
  public readonly keyGroup = "deepseek";
  public readonly model = "deepseek-flash";
  public readonly preferredMaxBatchSize = serverConfig.maxArticlesPerBatch;
  private readonly endpoint = "https://api.deepseek.com/chat/completions";

  public isConfigured(): boolean {
    const key = serverConfig.deepseekApiKey;
    return Boolean(key && key !== "MY_DEEPSEEK_API_KEY");
  }

  public async generateJson(request: AiJsonRequest): Promise<AiGenerationResponse> {
    if (!this.isConfigured()) {
      throw new ProviderExecutionError(
        "DEEPSEEK_API_KEY is not configured.",
        { disableForRun: true, failoverEligible: true }
      );
    }

    const systemContent = `${request.systemInstruction}\n\nJSON RESPONSE CONTRACT:\n${request.jsonContractHint}\nReturn ONLY a single valid JSON object.`;

    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serverConfig.deepseekApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemContent },
            { role: "user", content: request.userPrompt },
          ],
          thinking: { type: "disabled" },
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: 32768,
        }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new ProviderExecutionError(`DeepSeek network/timeout error: ${msg}`, {
        disableForRun: false,
        failoverEligible: true,
        retryableSameProvider: true,
      });
    }

    if (!response.ok) {
      const bodyText = await response.text().catch(() => "");
      const detail = bodyText.slice(0, 300);
      const status = response.status;

      if (status === 401 || status === 402 || status === 403) {
        throw new ProviderExecutionError(
          `DeepSeek API error (${status}): ${detail || response.statusText}`,
          {
            status,
            disableForRun: true,
            failoverEligible: true,
            retryableSameProvider: false,
          }
        );
      }

      if (status === 429 || status >= 500) {
        throw new ProviderExecutionError(
          `DeepSeek API error (${status}): ${detail || response.statusText}`,
          {
            status,
            disableForRun: false,
            failoverEligible: true,
            retryableSameProvider: true,
          }
        );
      }

      throw new Error(
        `DeepSeek API rejected request (${status}): ${detail || response.statusText}`
      );
    }

    const data = (await response.json()) as DeepSeekChatResponse;
    if (data.error?.message) {
      throw new Error(`DeepSeek API error: ${data.error.message}`);
    }

    const usage: AiGenerationUsage | undefined = data.usage
      ? {
          promptTokens: data.usage.prompt_tokens,
          outputTokens: data.usage.completion_tokens,
          thinkingTokens: data.usage.completion_tokens_details?.reasoning_tokens,
          totalTokens: data.usage.total_tokens,
        }
      : undefined;

    const choice = data.choices?.[0];
    const finishReason = (choice?.finish_reason ?? "UNKNOWN").toUpperCase();
    if (finishReason === "LENGTH") {
      throw new Error(
        `MAX_TOKENS reached on ${this.model} before finishing JSON output (${formatTokenUsage(usage)}).`
      );
    }

    const rawContent = choice?.message?.content ?? "";
    const jsonText = stripMarkdownJsonFences(rawContent);
    if (!jsonText) {
      throw new Error(
        `Empty JSON content returned from ${this.model} (finish_reason=${finishReason}, ${formatTokenUsage(usage)}).`
      );
    }

    return {
      jsonText,
      finishReason,
      usage,
    };
  }
}

export class AiProviderPool {
  private static instance: AiProviderPool | null = null;
  private static readonly TRANSIENT_COOLDOWN_MS = 300_000;
  private readonly providers: AiModelProvider[] = [
    new GeminiProvider({
      id: "gemini",
      model: "gemini-4-hydrogen",
    }),
    new GeminiProvider({
      id: "gemini-lite",
      model: "gemini-3.1-flash-lite",
    }),
    new DeepSeekFlashProvider(),
  ];
  private readonly disabledProviders = new Set<string>();
  private readonly cooldownUntil = new Map<string, number>();
  private readonly transientFailureCount = new Map<string, number>();
  private readonly statsByProvider = new Map<string, ProviderRunStats>();
  private hasLoggedInventory = false;

  private constructor() {}

  public static getInstance(): AiProviderPool {
    if (!AiProviderPool.instance) {
      AiProviderPool.instance = new AiProviderPool();
    }
    return AiProviderPool.instance;
  }

  private getOrCreateStats(provider: AiModelProvider): ProviderRunStats {
    let stats = this.statsByProvider.get(provider.id);
    if (!stats) {
      stats = {
        id: provider.id,
        model: provider.model,
        configured: provider.isConfigured(),
        attempts: 0,
        successes: 0,
        failures: 0,
        totalDurationMs: 0,
        promptTokens: 0,
        outputTokens: 0,
        thinkingTokens: 0,
        failureKinds: {},
        state: provider.isConfigured() ? "ready" : "unconfigured",
      };
      this.statsByProvider.set(provider.id, stats);
    }
    return stats;
  }

  private refreshProviderState(provider: AiModelProvider): ProviderRunStats["state"] {
    if (!provider.isConfigured()) return "unconfigured";
    if (this.disabledProviders.has(provider.id)) return "disabled";
    const until = this.cooldownUntil.get(provider.id) ?? 0;
    if (Date.now() < until) return "cooldown";
    return "ready";
  }

  private logInventoryOnce(onLog?: (msg: string) => void): void {
    if (this.hasLoggedInventory) return;
    this.hasLoggedInventory = true;
    const summary = this.providers
      .map(
        (p) =>
          `${p.id}(${p.model})=${p.isConfigured() ? "configured" : "unconfigured"}`
      )
      .join(", ");
    onLog?.(`[AI Pool Init] Priority order: ${summary}`);
  }

  public getActiveProviders(): AiModelProvider[] {
    const now = Date.now();
    const nonDisabled = this.providers.filter(
      (provider) =>
        provider.isConfigured() && !this.disabledProviders.has(provider.id)
    );
    const ready = nonDisabled.filter(
      (provider) => now >= (this.cooldownUntil.get(provider.id) ?? 0)
    );
    return ready.length > 0 ? ready : nonDisabled;
  }

  public getEffectiveBatchSize(requestedBatchSize: number): number {
    const active = this.getActiveProviders();
    const first = active[0];
    if (!first) return requestedBatchSize;
    return Math.max(1, Math.min(requestedBatchSize, first.preferredMaxBatchSize));
  }

  public getRunStats(): ProviderRunStats[] {
    return this.providers.map((provider) => {
      const stats = this.getOrCreateStats(provider);
      stats.configured = provider.isConfigured();
      stats.state = this.refreshProviderState(provider);
      return {
        ...stats,
        failureKinds: { ...stats.failureKinds },
      };
    });
  }

  public formatRunSummaryLines(): string[] {
    const statsList = this.getRunStats();
    const lines = ["[AI Summary] Provider run breakdown:"];
    for (const s of statsList) {
      if (!s.configured && s.attempts === 0) {
        lines.push(`  - ${s.id} (${s.model}): unconfigured`);
        continue;
      }
      const avgMs =
        s.attempts > 0 ? Math.round(s.totalDurationMs / s.attempts) : 0;
      const failSummary = Object.entries(s.failureKinds)
        .map(([k, count]) => `${k}=${count}`)
        .join(", ");
      const tokenStr = `tokens(in=${s.promptTokens}, out=${s.outputTokens}, think=${s.thinkingTokens})`;
      lines.push(
        `  - ${s.id} (${s.model}): state=${s.state} | attempts=${s.attempts} ok=${s.successes} fail=${s.failures} avg=${avgMs}ms | ${tokenStr}${
          failSummary ? ` | failKinds=[${failSummary}]` : ""
        }${s.lastError ? ` | lastErr="${s.lastError}"` : ""}`
      );
    }
    return lines;
  }

  public logRunSummary(onLog: (msg: string) => void = console.log): void {
    const statsList = this.getRunStats();
    const anyAttempt = statsList.some((s) => s.attempts > 0);
    if (!anyAttempt) return;

    for (const line of this.formatRunSummaryLines()) {
      onLog(line);
    }

    const summaryPath = (process.env.GITHUB_STEP_SUMMARY ?? "").trim();
    if (!summaryPath) return;

    const mdLines = [
      "### AI Model Diagnostics",
      "",
      "| Provider | Model | Final State | Attempts | OK | Fail | Avg ms | Tokens (in / out / think) | Failure Kinds |",
      "| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |",
    ];

    for (const s of statsList) {
      if (!s.configured && s.attempts === 0) continue;
      const avgMs =
        s.attempts > 0 ? Math.round(s.totalDurationMs / s.attempts) : 0;
      const failSummary =
        Object.entries(s.failureKinds)
          .map(([k, count]) => `${k}: ${count}`)
          .join(", ") || "—";
      mdLines.push(
        `| ${s.id} | \`${s.model}\` | ${s.state} | ${s.attempts} | ${s.successes} | ${s.failures} | ${avgMs} | ${s.promptTokens} / ${s.outputTokens} / ${s.thinkingTokens} | ${failSummary} |`
      );
    }

    const failedWithDetails = statsList.filter((s) => s.lastError);
    if (failedWithDetails.length > 0) {
      mdLines.push("", "**Last Failure Details:**");
      for (const s of failedWithDetails) {
        mdLines.push(`- \`${s.id}\` (\`${s.model}\`): ${s.lastError}`);
      }
    }
    mdLines.push("");

    try {
      fs.appendFileSync(summaryPath, `${mdLines.join("\n")}\n`, "utf8");
    } catch {
      // Ignore step-summary write issues so CLI exit status is never altered
    }
  }

  public async executeJson<T>(
    request: AiJsonRequest,
    parseResult: (jsonText: string, provider: AiModelProvider) => T,
    onLog?: (msg: string) => void
  ): Promise<{ result: T; provider: AiModelProvider }> {
    this.logInventoryOnce(onLog);

    const activeProviders = this.getActiveProviders();
    if (activeProviders.length === 0) {
      throw new Error(
        "No configured or available AI providers remain in the pool (check GEMINI_API_KEY / DEEPSEEK_API_KEY or daily quota)."
      );
    }

    const queueSummary = activeProviders
      .map((p) => {
        const until = this.cooldownUntil.get(p.id) ?? 0;
        const remainSec = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        return remainSec > 0 ? `${p.id}[cooldown ${remainSec}s]` : p.id;
      })
      .join(" -> ");

    let lastError: unknown;

    for (let i = 0; i < activeProviders.length; i += 1) {
      const provider = activeProviders[i];
      if (this.disabledProviders.has(provider.id)) {
        continue;
      }
      const hasBackup = activeProviders.some(
        (candidate, idx) => idx > i && !this.disabledProviders.has(candidate.id)
      );
      const defaultMaxAttempts = hasBackup ? 1 : 2;
      const maxAttempts = Math.max(
        1,
        Math.min(defaultMaxAttempts, request.maxAttempts ?? defaultMaxAttempts)
      );

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const stats = this.getOrCreateStats(provider);
        stats.attempts += 1;
        const startedAt = Date.now();

        onLog?.(
          `[AI Try] [${request.label}] task=${request.task} provider=${provider.id} (${provider.model}) attempt=${attempt}/${maxAttempts} | promptChars=${request.userPrompt.length} | queue=[${queueSummary}]`
        );

        try {
          const generated = await provider.generateJson(request, onLog);
          const result = parseResult(generated.jsonText, provider);
          const durationMs = Date.now() - startedAt;

          stats.successes += 1;
          stats.totalDurationMs += durationMs;
          stats.promptTokens += generated.usage?.promptTokens ?? 0;
          stats.outputTokens += generated.usage?.outputTokens ?? 0;
          stats.thinkingTokens += generated.usage?.thinkingTokens ?? 0;

          this.cooldownUntil.delete(provider.id);
          this.transientFailureCount.delete(provider.id);

          const thinkingPart = generated.thinkingLevel
            ? ` | thinking=${generated.thinkingLevel}`
            : "";
          onLog?.(
            `[AI OK] [${request.label}] provider=${provider.id} (${provider.model}) in ${durationMs}ms | finish=${generated.finishReason}${thinkingPart} | ${formatTokenUsage(generated.usage)} | outChars=${generated.jsonText.length}${i > 0 ? " [BACKUP]" : ""}`
          );
          return { result, provider };
        } catch (err) {
          lastError = err;
          const durationMs = Date.now() - startedAt;
          const rawMsg = err instanceof Error ? err.message : String(err);
          const detail = sanitizeErrorDetail(rawMsg);
          const kind = classifyFailureKind(err, rawMsg);

          stats.failures += 1;
          stats.totalDurationMs += durationMs;
          stats.failureKinds[kind] = (stats.failureKinds[kind] ?? 0) + 1;
          stats.lastError = `[${request.label}] (${kind}) ${detail}`;

          if (err instanceof ProviderExecutionError) {
            let actionNote = "";
            if (err.disableGroupForRun) {
              for (const sibling of this.providers) {
                if (sibling.keyGroup === provider.keyGroup) {
                  this.disabledProviders.add(sibling.id);
                }
              }
              actionNote = `disable_group=${provider.keyGroup}`;
            } else if (err.disableForRun) {
              this.disabledProviders.add(provider.id);
              actionNote = "disable_for_run";
            } else if (hasBackup && err.failoverEligible) {
              const count = (this.transientFailureCount.get(provider.id) ?? 0) + 1;
              this.transientFailureCount.set(provider.id, count);
              if (count >= 2) {
                this.disabledProviders.add(provider.id);
                actionNote = "disable_after_2_transient_failures";
              } else {
                this.cooldownUntil.set(
                  provider.id,
                  Date.now() + AiProviderPool.TRANSIENT_COOLDOWN_MS
                );
                actionNote = "cooldown_5m";
              }
            }

            if (hasBackup && err.failoverEligible) {
              const nextProvider = activeProviders.find(
                (candidate, idx) =>
                  idx > i && !this.disabledProviders.has(candidate.id)
              );
              if (nextProvider) {
                onLog?.(
                  `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=failover->${nextProvider.id}(${nextProvider.model}) [${actionNote}] | detail=${detail}`
                );
                break;
              }
            }

            if (!err.retryableSameProvider || attempt === maxAttempts) {
              onLog?.(
                `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=abort [${actionNote || "no_backup_or_nonretryable"}] | detail=${detail}`
              );
              throw err;
            }

            const isRateLimit =
              rawMsg.includes("429") || rawMsg.includes("RESOURCE_EXHAUSTED");
            const backoffMs = isRateLimit ? 20_000 : 15_000;
            onLog?.(
              `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=retry_same_in_${Math.round(backoffMs / 1000)}s | detail=${detail}`
            );
            await sleep(backoffMs);
            continue;
          }

          // Never retry deterministic MAX_TOKENS output-length failures on the exact same provider/batch
          if (rawMsg.includes("MAX_TOKENS") || attempt === maxAttempts) {
            const nextProvider = hasBackup
              ? activeProviders.find(
                  (candidate, idx) =>
                    idx > i && !this.disabledProviders.has(candidate.id)
                )
              : undefined;
            if (nextProvider) {
              onLog?.(
                `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=failover->${nextProvider.id}(${nextProvider.model}) | detail=${detail}`
              );
              break;
            }
            onLog?.(
              `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=abort | detail=${detail}`
            );
            throw err;
          }
          onLog?.(
            `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=retry_same_in_2s | detail=${detail}`
          );
          await sleep(2_000);
        }
      }
    }

    throw lastError;
  }
}
