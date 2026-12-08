import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { serverConfig } from "../../config/env.ts";
import {
  formatTokenUsage,
  isAuthError,
  isDailyQuotaExhausted,
  isModelOrRequestUnsupportedError,
  isQuotaOrAvailabilityError,
  sleep,
  stripMarkdownJsonFences,
} from "./errors.ts";
import {
  type AiGenerationResponse,
  type AiGenerationUsage,
  type AiJsonRequest,
  type AiModelProvider,
  type AiTaskKind,
  ProviderExecutionError,
} from "./types.ts";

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

export class GeminiProvider implements AiModelProvider {
  public readonly id: string;
  public readonly keyGroup = "gemini";
  public readonly model: string;
  public readonly isPaid = false;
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
          abortSignal: AbortSignal.timeout(120_000),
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
      if (isDailyQuotaExhausted(msg) || isModelOrRequestUnsupportedError(msg)) {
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
