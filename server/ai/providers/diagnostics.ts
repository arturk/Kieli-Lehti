import fs from "node:fs";
import type {
  AiFailureKind,
  AiGenerationUsage,
  AiModelProvider,
  ProviderRunStats,
} from "./types.ts";

export class ProviderDiagnosticsTracker {
  private readonly statsByProvider = new Map<string, ProviderRunStats>();

  private getOrCreate(provider: AiModelProvider): ProviderRunStats {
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

  public recordAttempt(provider: AiModelProvider): void {
    const stats = this.getOrCreate(provider);
    stats.attempts += 1;
  }

  public recordSuccess(
    provider: AiModelProvider,
    durationMs: number,
    usage?: AiGenerationUsage
  ): void {
    const stats = this.getOrCreate(provider);
    stats.successes += 1;
    stats.totalDurationMs += durationMs;
    stats.promptTokens += usage?.promptTokens ?? 0;
    stats.outputTokens += usage?.outputTokens ?? 0;
    stats.thinkingTokens += usage?.thinkingTokens ?? 0;
  }

  public recordFailure(
    provider: AiModelProvider,
    durationMs: number,
    kind: AiFailureKind,
    label: string,
    detail: string
  ): void {
    const stats = this.getOrCreate(provider);
    stats.failures += 1;
    stats.totalDurationMs += durationMs;
    stats.failureKinds[kind] = (stats.failureKinds[kind] ?? 0) + 1;
    stats.lastError = `[${label}] (${kind}) ${detail}`;
  }

  public snapshot(
    providers: ReadonlyArray<AiModelProvider>,
    resolveState: (provider: AiModelProvider) => ProviderRunStats["state"]
  ): ProviderRunStats[] {
    return providers.map((provider) => {
      const stats = this.getOrCreate(provider);
      stats.configured = provider.isConfigured();
      stats.state = resolveState(provider);
      return {
        ...stats,
        failureKinds: { ...stats.failureKinds },
      };
    });
  }

  public formatSummaryLines(statsList: ReadonlyArray<ProviderRunStats>): string[] {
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

  public writeGitHubStepSummary(statsList: ReadonlyArray<ProviderRunStats>): void {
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
}
