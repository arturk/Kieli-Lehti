import type { AiFailureKind, AiGenerationUsage } from "./types.ts";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function stripMarkdownJsonFences(rawText: string): string {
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

export function isDailyQuotaExhausted(msg: string): boolean {
  return (
    msg.includes("PerDay") ||
    msg.includes("Daily") ||
    msg.includes("GenerateRequestsPerDay") ||
    msg.includes("limit: 0")
  );
}

export function isAuthError(msg: string): boolean {
  return (
    msg.includes("API_KEY_INVALID") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("not configured") ||
    msg.includes("401") ||
    msg.includes("402") ||
    msg.includes("403")
  );
}

export function isTimeoutError(err: unknown, msg: string): boolean {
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

export function isQuotaOrAvailabilityError(err: unknown, msg: string): boolean {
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

export function isModelOrRequestUnsupportedError(msg: string): boolean {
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

export function formatTokenUsage(usage?: AiGenerationUsage): string {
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
