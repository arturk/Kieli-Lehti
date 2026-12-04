import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { serverConfig } from "../config/env.ts";

export type AiTaskKind =
  | "single-article"
  | "batch-articles"
  | "simplify-explanations";

export interface AiJsonRequest {
  task: AiTaskKind;
  label: string;
  systemInstruction: string;
  userPrompt: string;
  responseSchema?: unknown;
  jsonContractHint: string;
  maxAttempts?: number;
}

export interface AiProviderResult {
  providerId: string;
  model: string;
  jsonText: string;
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
  generateJson(request: AiJsonRequest): Promise<string>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripMarkdownJsonFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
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
    msg.includes("403")
  );
}

function isQuotaOrAvailabilityError(msg: string): boolean {
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("504") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("ECONNRESET") ||
    msg.includes("TimeoutError") ||
    msg.includes("AbortError") ||
    msg.includes("timed out")
  );
}

function isModelOrRequestUnsupportedError(msg: string): boolean {
  return (
    msg.includes("INVALID_ARGUMENT") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("404") ||
    (msg.includes("400") && (msg.includes("model") || msg.includes("schema") || msg.includes("thinking")))
  );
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
  return task === "simplify-explanations"
    ? ThinkingLevel.LOW
    : ThinkingLevel.MEDIUM;
}

class GeminiProvider implements AiModelProvider {
  public readonly id: string;
  public readonly keyGroup = "gemini";
  public readonly model: string;
  public readonly preferredMaxBatchSize = serverConfig.maxArticlesPerBatch;
  private client: GoogleGenAI | null = null;
  private cachedApiKey = "";
  private lastRequestCompletedAt = 0;

  public constructor(options: {
    id: string;
    model: string;
  }) {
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

  private async paceForRateLimit(): Promise<void> {
    if (this.lastRequestCompletedAt === 0) return;
    const elapsed = Date.now() - this.lastRequestCompletedAt;
    const waitMs = serverConfig.minRequestIntervalMs - elapsed;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
  }

  public async generateJson(request: AiJsonRequest): Promise<string> {
    const ai = this.getClient();
    await this.paceForRateLimit();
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
          abortSignal: AbortSignal.timeout(120_000),
        },
      });

      const finishReason = String(
        response.candidates?.[0]?.finishReason ?? ""
      ).toUpperCase();
      if (finishReason.includes("MAX_TOKENS")) {
        throw new Error(
          `MAX_TOKENS reached on ${this.model} before finishing JSON output.`
        );
      }

      const jsonText = stripMarkdownJsonFences(response.text ?? "");
      if (!jsonText) {
        throw new Error(
          `Empty response returned from ${this.model} (finishReason=${finishReason || "unknown"}).`
        );
      }
      return jsonText;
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
      if (isQuotaOrAvailabilityError(msg)) {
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

  public async generateJson(request: AiJsonRequest): Promise<string> {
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

    const choice = data.choices?.[0];
    const finishReason = choice?.finish_reason ?? "";
    if (finishReason === "length") {
      throw new Error(
        `MAX_TOKENS reached on ${this.model} before finishing JSON output.`
      );
    }

    const rawContent = choice?.message?.content ?? "";
    const jsonText = stripMarkdownJsonFences(rawContent);
    if (!jsonText) {
      throw new Error(
        `Empty JSON content returned from ${this.model} (finish_reason=${finishReason || "unknown"}).`
      );
    }

    return jsonText;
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

  private constructor() {}

  public static getInstance(): AiProviderPool {
    if (!AiProviderPool.instance) {
      AiProviderPool.instance = new AiProviderPool();
    }
    return AiProviderPool.instance;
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

  public async executeJson<T>(
    request: AiJsonRequest,
    parseResult: (jsonText: string, provider: AiModelProvider) => T,
    onLog?: (msg: string) => void
  ): Promise<{ result: T; provider: AiModelProvider }> {
    const activeProviders = this.getActiveProviders();
    if (activeProviders.length === 0) {
      throw new Error(
        "No configured or available AI providers remain in the pool (check GEMINI_API_KEY / DEEPSEEK_API_KEY or daily quota)."
      );
    }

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
        try {
          const jsonText = await provider.generateJson(request);
          const result = parseResult(jsonText, provider);
          this.cooldownUntil.delete(provider.id);
          this.transientFailureCount.delete(provider.id);
          if (i > 0) {
            onLog?.(
              `[Pool: ${request.label}] Completed using backup provider ${provider.id} (${provider.model}).`
            );
          }
          return { result, provider };
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);

          if (err instanceof ProviderExecutionError) {
            let disabledNow = err.disableForRun;
            if (err.disableGroupForRun) {
              for (const sibling of this.providers) {
                if (sibling.keyGroup === provider.keyGroup) {
                  this.disabledProviders.add(sibling.id);
                }
              }
              disabledNow = true;
            } else if (disabledNow) {
              this.disabledProviders.add(provider.id);
            } else if (hasBackup && err.failoverEligible) {
              const count = (this.transientFailureCount.get(provider.id) ?? 0) + 1;
              this.transientFailureCount.set(provider.id, count);
              if (count >= 2) {
                this.disabledProviders.add(provider.id);
                disabledNow = true;
              } else {
                this.cooldownUntil.set(
                  provider.id,
                  Date.now() + AiProviderPool.TRANSIENT_COOLDOWN_MS
                );
              }
            }

            if (hasBackup && err.failoverEligible) {
              const nextProvider = activeProviders.find(
                (candidate, idx) =>
                  idx > i && !this.disabledProviders.has(candidate.id)
              );
              if (nextProvider) {
                onLog?.(
                  `[Pool: ${request.label}] ${provider.id} (${provider.model}) hit limit/error (${msg}); failing over to ${nextProvider.id} (${nextProvider.model})${disabledNow ? " (disabled for rest of run)" : " (5m cooldown on primary)"}.`
                );
                break;
              }
            }

            if (!err.retryableSameProvider || attempt === maxAttempts) {
              throw err;
            }

            const isRateLimit =
              msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
            const backoffMs = isRateLimit ? 20_000 : 15_000;
            onLog?.(
              `[Pool: ${request.label}] ${provider.id} (${provider.model}) attempt ${attempt}/${maxAttempts} failed (${msg}); retrying in ${Math.round(backoffMs / 1000)}s.`
            );
            await sleep(backoffMs);
            continue;
          }

          // Never retry deterministic MAX_TOKENS output-length failures on the exact same provider/batch
          if (msg.includes("MAX_TOKENS") || attempt === maxAttempts) {
            const nextProvider = hasBackup
              ? activeProviders.find(
                  (candidate, idx) =>
                    idx > i && !this.disabledProviders.has(candidate.id)
                )
              : undefined;
            if (nextProvider) {
              onLog?.(
                `[Pool: ${request.label}] ${provider.id} (${provider.model}) failed output/validation (${msg}); failing over to ${nextProvider.id} (${nextProvider.model}).`
              );
              break;
            }
            throw err;
          }
          onLog?.(
            `[Pool: ${request.label}] ${provider.id} (${provider.model}) parse/validation failed (${msg}); retrying once.`
          );
          await sleep(2_000);
        }
      }
    }

    throw lastError;
  }
}
