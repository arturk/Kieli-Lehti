import { serverConfig, type FinnishAnalyzerMode } from "../../config/env.ts";
import { PrecomputedMorphAnalyzer } from "./precomputedAnalyzer.ts";
import type {
  AnalyzerAvailabilityResult,
  BatchSentenceMorphResult,
  FinnishMorphAnalyzer,
  SentenceMorphInput,
  SentenceMorphResult,
} from "./types.ts";
import { VoikkoCliAnalyzer } from "./voikkoCliAnalyzer.ts";

export class DisabledMorphAnalyzer implements FinnishMorphAnalyzer {
  public readonly id = "disabled";

  public async version(): Promise<string> {
    return "disabled";
  }

  public async checkAvailability(): Promise<AnalyzerAvailabilityResult> {
    return {
      status: "unavailable",
      analyzerId: this.id,
      reason: "FINNISH_ANALYZER_MODE is set to off.",
    };
  }

  public async analyzeSentence(
    _sentenceId: string,
    _sentenceText: string
  ): Promise<SentenceMorphResult> {
    return {
      status: "unavailable",
      analyzerId: this.id,
      reason: "FINNISH_ANALYZER_MODE is set to off.",
    };
  }

  public async analyzeSentences(
    _sentences: ReadonlyArray<SentenceMorphInput>
  ): Promise<BatchSentenceMorphResult> {
    return {
      status: "unavailable",
      analyzerId: this.id,
      reason: "FINNISH_ANALYZER_MODE is set to off.",
    };
  }
}

export function createFinnishMorphAnalyzer(
  mode: FinnishAnalyzerMode = serverConfig.finnishAnalyzerMode
): FinnishMorphAnalyzer {
  if (mode === "voikko-cli") {
    return new VoikkoCliAnalyzer({
      cliPath: serverConfig.voikkoCliPath,
      timeoutMs: serverConfig.voikkoCliTimeoutMs,
    });
  }
  if (mode === "precomputed" && serverConfig.precomputedMorphFile) {
    return new PrecomputedMorphAnalyzer(serverConfig.precomputedMorphFile);
  }
  return new DisabledMorphAnalyzer();
}

export * from "./precomputedAnalyzer.ts";
export * from "./tokenization.ts";
export * from "./types.ts";
export * from "./voikkoCliAnalyzer.ts";
export * from "./voikkoTagMapper.ts";
