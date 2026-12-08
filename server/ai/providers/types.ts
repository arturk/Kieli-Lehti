export type AiTaskKind =
  | "single-article"
  | "batch-articles"
  | "simplify-explanations"
  | "repair-usage-examples";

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
  readonly isPaid: boolean;
  readonly preferredMaxBatchSize: number;
  isConfigured(): boolean;
  generateJson(
    request: AiJsonRequest,
    onLog?: (msg: string) => void
  ): Promise<AiGenerationResponse>;
}
