import type {
  AnalysisProvenance,
  AnalyzedToken,
  GrammarCategory,
  MorphCandidate,
  SentenceLinguisticAnalysis,
  TextSpan,
  VerificationStatus,
} from "../../../src/types/linguistics.ts";

export const RULE_SET_VERSION = "fi-rules-1.0.0";

export type RuleEvaluationState =
  | "matched"
  | "ambiguous"
  | "not_applicable"
  | "unsupported";

export interface RuleMatchBinding {
  tokenId: string;
  text: string;
  span: TextSpan;
  lemma: string;
  partOfSpeech: string;
  features: Record<string, string>;
}

export interface RuleEvaluationResult {
  ruleId: string;
  ruleVersion: string;
  category: GrammarCategory;
  label: string;
  state: RuleEvaluationState;
  matchedSpan?: TextSpan;
  bindings: RuleMatchBinding[];
  diagnostics: string[];
}

export interface RuleExampleFixture {
  kind: "positive" | "negative" | "boundary" | "ambiguous";
  description: string;
  sentenceId: string;
  sentenceText: string;
  tokens: AnalyzedToken[];
  expectedState: RuleEvaluationState;
  expectedTargetLemma?: string;
}

export interface GrammarRuleDefinition {
  id: string;
  version: string;
  category: GrammarCategory;
  label: string;
  supportedScope: string;
  exceptions: string[];
  fixtures: RuleExampleFixture[];
  evaluate: (
    sentence: SentenceLinguisticAnalysis,
    sentenceText: string
  ) => RuleEvaluationResult;
}

export type VocabResolutionStatus =
  | "matched"
  | "ambiguous"
  | "unsupported";

export interface VocabMorphologyResolution {
  formInArticle: string;
  matchedToken?: AnalyzedToken;
  status: VocabResolutionStatus;
  lemma?: string;
  partOfSpeech?: string;
  morphologyNote?: string;
  sharedFeatures: Record<string, string>;
  candidates: MorphCandidate[];
  diagnostics: string[];
}

export type ContradictionKind =
  | "false_partitive_claim"
  | "false_passive_claim"
  | "false_third_infinitive_claim"
  | "case_mismatch"
  | "number_mismatch"
  | "lemma_mismatch"
  | "pos_mismatch";

export interface ContradictionDetail {
  kind: ContradictionKind;
  message: string;
  expected: string;
  actual: string;
}

export interface GrammarAnnotationVerification {
  spanId: string;
  finnishFeature: string;
  label: string;
  lemma: string;
  status: VerificationStatus;
  matchedRuleId?: string;
  matchedRuleVersion?: string;
  targetTokens: AnalyzedToken[];
  contradictions: ContradictionDetail[];
  diagnostics: string[];
  suggestedRepair?: {
    label?: string;
    lemma?: string;
    provenance: AnalysisProvenance;
    ruleId?: string;
    ruleVersion?: string;
  };
}

export interface VocabEntryVerification {
  vocabId: string;
  formInArticle: string;
  status: VerificationStatus;
  resolution: VocabMorphologyResolution;
  contradictions: ContradictionDetail[];
  diagnostics: string[];
  suggestedRepair?: {
    lemma?: string;
    partOfSpeech?: string;
    morphologyNote?: string;
    provenance: AnalysisProvenance;
  };
}

export interface ArticleVerificationReport {
  articleId: string;
  ruleSetVersion: string;
  ruleMatchesBySentence: Record<string, RuleEvaluationResult[]>;
  grammarVerifications: Array<{
    sentenceId: string;
    verification: GrammarAnnotationVerification;
  }>;
  vocabVerifications: VocabEntryVerification[];
  totals: {
    grammarChecked: number;
    grammarVerified: number;
    grammarAmbiguous: number;
    grammarContradictions: number;
    grammarUnverified: number;
    vocabChecked: number;
    vocabVerified: number;
    vocabAmbiguous: number;
    vocabContradictions: number;
    vocabUnverified: number;
  };
}
