import { ProviderDiagnosticsTracker } from "./providers/diagnostics.ts";
import { DeepSeekFlashProvider } from "./providers/deepseekProvider.ts";
import {
  classifyFailureKind,
  formatTokenUsage,
  sanitizeErrorDetail,
  sleep,
} from "./providers/errors.ts";
import {
  GeminiProvider,
  getGeminiThinkingLevelForTask,
} from "./providers/geminiProvider.ts";
import {
  type AiFailureKind,
  type AiGenerationResponse,
  type AiGenerationUsage,
  type AiJsonRequest,
  type AiModelProvider,
  type AiProviderResult,
  type AiTaskKind,
  ProviderExecutionError,
  type ProviderRunStats,
} from "./providers/types.ts";

export {
  classifyFailureKind,
  getGeminiThinkingLevelForTask,
  ProviderExecutionError,
  sanitizeErrorDetail,
};

export type {
  AiFailureKind,
  AiGenerationResponse,
  AiGenerationUsage,
  AiJsonRequest,
  AiModelProvider,
  AiProviderResult,
  AiTaskKind,
  ProviderRunStats,
};

export class AiProviderPool {
  private static instance: AiProviderPool | null = null;
  private static readonly TRANSIENT_COOLDOWN_STEPS_MS = [
    25_000,
    60_000,
    120_000,
    180_000,
  ] as const;
  private static readonly FREE_COOLDOWN_GRACE_WAIT_MS = 20_000;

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
  private readonly diagnostics = new ProviderDiagnosticsTracker();
  private hasLoggedInventory = false;

  private constructor() {}

  public static getInstance(): AiProviderPool {
    if (!AiProviderPool.instance) {
      AiProviderPool.instance = new AiProviderPool();
    }
    return AiProviderPool.instance;
  }

  private resolveProviderState(provider: AiModelProvider): ProviderRunStats["state"] {
    if (!provider.isConfigured()) return "unconfigured";
    if (this.disabledProviders.has(provider.id)) return "disabled";
    const until = this.cooldownUntil.get(provider.id) ?? 0;
    return Date.now() < until ? "cooldown" : "ready";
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
    const first = this.getActiveProviders()[0];
    if (!first) return requestedBatchSize;
    return Math.max(1, Math.min(requestedBatchSize, first.preferredMaxBatchSize));
  }

  public getRunStats(): ProviderRunStats[] {
    return this.diagnostics.snapshot(this.providers, (provider) =>
      this.resolveProviderState(provider)
    );
  }

  public formatRunSummaryLines(): string[] {
    return this.diagnostics.formatSummaryLines(this.getRunStats());
  }

  public logRunSummary(onLog: (msg: string) => void = console.log): void {
    const statsList = this.getRunStats();
    if (!statsList.some((s) => s.attempts > 0)) return;

    for (const line of this.diagnostics.formatSummaryLines(statsList)) {
      onLog(line);
    }
    this.diagnostics.writeGitHubStepSummary(statsList);
  }

  private getImminentFreeCooldownWait(): {
    provider: AiModelProvider;
    waitMs: number;
  } | null {
    const now = Date.now();
    const freeNonDisabled = this.providers.filter(
      (provider) =>
        !provider.isPaid &&
        provider.isConfigured() &&
        !this.disabledProviders.has(provider.id)
    );
    if (freeNonDisabled.length === 0) return null;

    if (
      freeNonDisabled.some(
        (provider) => now >= (this.cooldownUntil.get(provider.id) ?? 0)
      )
    ) {
      return null;
    }

    let soonest: { provider: AiModelProvider; waitMs: number } | null = null;
    for (const provider of freeNonDisabled) {
      const remainMs = Math.max(
        0,
        (this.cooldownUntil.get(provider.id) ?? 0) - now
      );
      if (
        remainMs > 0 &&
        remainMs <= AiProviderPool.FREE_COOLDOWN_GRACE_WAIT_MS &&
        (!soonest || remainMs < soonest.waitMs)
      ) {
        soonest = { provider, waitMs: remainMs };
      }
    }
    return soonest;
  }

  public getTransientCooldownMs(consecutiveFailures: number): number {
    const steps = AiProviderPool.TRANSIENT_COOLDOWN_STEPS_MS;
    const idx = Math.max(0, Math.min(consecutiveFailures - 1, steps.length - 1));
    return steps[idx];
  }

  public applyFailurePolicy(
    provider: AiModelProvider,
    err: ProviderExecutionError,
    hasBackup: boolean
  ): string {
    if (err.disableGroupForRun) {
      for (const sibling of this.providers) {
        if (sibling.keyGroup === provider.keyGroup) {
          this.disabledProviders.add(sibling.id);
        }
      }
      return `disable_group=${provider.keyGroup}`;
    }
    if (err.disableForRun) {
      this.disabledProviders.add(provider.id);
      return "disable_for_run";
    }
    if (hasBackup && err.failoverEligible) {
      const count = (this.transientFailureCount.get(provider.id) ?? 0) + 1;
      this.transientFailureCount.set(provider.id, count);
      const cooldownMs = this.getTransientCooldownMs(count);
      this.cooldownUntil.set(provider.id, Date.now() + cooldownMs);
      return `cooldown_${Math.round(cooldownMs / 1000)}s`;
    }
    return "";
  }

  public recordProviderSuccess(providerId: string): void {
    this.cooldownUntil.delete(providerId);
    this.transientFailureCount.delete(providerId);
  }

  public isProviderDisabled(providerId: string): boolean {
    return this.disabledProviders.has(providerId);
  }

  public getProviderCooldownUntil(providerId: string): number {
    return this.cooldownUntil.get(providerId) ?? 0;
  }

  public async executeJson<T>(
    request: AiJsonRequest,
    parseResult: (jsonText: string, provider: AiModelProvider) => T,
    onLog?: (msg: string) => void
  ): Promise<{ result: T; provider: AiModelProvider }> {
    this.logInventoryOnce(onLog);

    const imminentFree = this.getImminentFreeCooldownWait();
    if (imminentFree) {
      onLog?.(
        `[AI Pace] Waiting ${imminentFree.waitMs}ms for free provider ${imminentFree.provider.id} (${imminentFree.provider.model}) cooldown before using paid backup.`
      );
      await sleep(imminentFree.waitMs);
    }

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
      if (this.disabledProviders.has(provider.id)) continue;

      const hasBackup = activeProviders.some(
        (candidate, idx) => idx > i && !this.disabledProviders.has(candidate.id)
      );
      const defaultMaxAttempts = hasBackup ? 1 : 2;
      const maxAttempts = Math.max(
        1,
        Math.min(defaultMaxAttempts, request.maxAttempts ?? defaultMaxAttempts)
      );

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        this.diagnostics.recordAttempt(provider);
        const startedAt = Date.now();

        onLog?.(
          `[AI Try] [${request.label}] task=${request.task} provider=${provider.id} (${provider.model}) attempt=${attempt}/${maxAttempts} | promptChars=${request.userPrompt.length} | queue=[${queueSummary}]`
        );

        try {
          const generated = await provider.generateJson(request, onLog);
          const result = parseResult(generated.jsonText, provider);
          const durationMs = Date.now() - startedAt;

          this.diagnostics.recordSuccess(provider, durationMs, generated.usage);
          this.recordProviderSuccess(provider.id);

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

          this.diagnostics.recordFailure(provider, durationMs, kind, request.label, detail);

          const nextBackup = () =>
            activeProviders.find(
              (candidate, idx) =>
                idx > i && !this.disabledProviders.has(candidate.id)
            );

          if (err instanceof ProviderExecutionError) {
            const actionNote = this.applyFailurePolicy(provider, err, hasBackup);
            const nextProvider = hasBackup && err.failoverEligible ? nextBackup() : undefined;

            if (nextProvider) {
              onLog?.(
                `[AI Fail] [${request.label}] provider=${provider.id} (${provider.model}) after ${durationMs}ms | kind=${kind} | action=failover->${nextProvider.id}(${nextProvider.model}) [${actionNote}] | detail=${detail}`
              );
              break;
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
            const nextProvider = hasBackup ? nextBackup() : undefined;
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
