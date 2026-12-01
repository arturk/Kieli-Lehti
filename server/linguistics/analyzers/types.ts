import type {
  AnalyzerMetadata,
  SentenceLinguisticAnalysis,
} from "../../../src/types/linguistics.ts";

export interface SentenceMorphInput {
  sentenceId: string;
  text: string;
}

export type AnalyzerAvailabilityResult =
  | {
      status: "available";
      analyzer: AnalyzerMetadata;
    }
  | {
      status: "unavailable";
      analyzerId: string;
      reason: string;
    };

export type SentenceMorphResult =
  | {
      status: "available";
      analyzer: AnalyzerMetadata;
      analysis: SentenceLinguisticAnalysis;
    }
  | {
      status: "unavailable";
      analyzerId: string;
      reason: string;
    };

export type BatchSentenceMorphResult =
  | {
      status: "available";
      analyzer: AnalyzerMetadata;
      analysesBySentenceId: Map<string, SentenceLinguisticAnalysis>;
    }
  | {
      status: "unavailable";
      analyzerId: string;
      reason: string;
    };

export interface FinnishMorphAnalyzer {
  readonly id: string;
  version(): Promise<string>;
  checkAvailability(): Promise<AnalyzerAvailabilityResult>;
  analyzeSentence(
    sentenceId: string,
    sentenceText: string
  ): Promise<SentenceMorphResult>;
  analyzeSentences(
    sentences: ReadonlyArray<SentenceMorphInput>
  ): Promise<BatchSentenceMorphResult>;
}
