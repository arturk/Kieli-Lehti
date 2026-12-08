import { serverConfig } from "../../config/env.ts";
import { formatTokenUsage, stripMarkdownJsonFences } from "./errors.ts";
import {
  type AiGenerationResponse,
  type AiGenerationUsage,
  type AiJsonRequest,
  type AiModelProvider,
  ProviderExecutionError,
} from "./types.ts";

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

export class DeepSeekFlashProvider implements AiModelProvider {
  public readonly id = "deepseek";
  public readonly keyGroup = "deepseek";
  public readonly model = "deepseek-flash";
  public readonly isPaid = true;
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
