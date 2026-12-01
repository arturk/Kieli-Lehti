import type { AnalyzedArticle, GrammarCategory } from "../../../src/types/linguistics.ts";

export interface ExpectedGrammarTarget {
  spanId: string;
  targetText: string;
  expectedLemmas: string[];
  expectedCategories?: GrammarCategory[];
  acceptableLabels: string[];
  forbiddenLabels?: string[];
  forbiddenExplanationTerms?: string[];
  expectedFeatures?: Record<string, string>;
}

export interface ExpectedVocabTarget {
  vocabId: string;
  formInArticle: string;
  expectedLemmas: string[];
  expectedPos: string[];
  forbiddenNoteTokens?: string[];
  expectedFeatures?: Record<string, string>;
}

export interface SentenceGroundTruth {
  sentenceId: string;
  sentenceIndex: number;
  textFi: string;
  phenomenaTags: string[];
  expectedAnnotations: ExpectedGrammarTarget[];
}

export interface CorpusArticleEntry {
  articleId: string;
  sourceArticle: AnalyzedArticle;
  sentenceGroundTruth: SentenceGroundTruth[];
  vocabGroundTruth: ExpectedVocabTarget[];
}

export interface EvaluationCorpusV1 {
  corpusVersion: string;
  createdAt: string;
  description: string;
  articles: CorpusArticleEntry[];
}

export interface StructuralFinding {
  articleId: string;
  sentenceId?: string;
  code:
    | "sentence_count_mismatch"
    | "text_reconstruction_mismatch"
    | "missing_translation"
    | "span_alignment_mismatch"
    | "finnish_feature_mismatch"
    | "low_annotation_coverage"
    | "explanation_format_violation"
    | "explanation_jargon_violation";
  detail: string;
}

export interface LinguisticFinding {
  articleId: string;
  targetType: "grammar" | "vocab";
  targetId: string;
  surface: string;
  kind:
    | "grammar_contradiction_label"
    | "grammar_contradiction_explanation"
    | "grammar_lemma_mismatch"
    | "grammar_label_mismatch"
    | "vocab_lemma_mismatch"
    | "vocab_pos_mismatch"
    | "vocab_note_contradiction";
  actual: string;
  expected: string;
}

export interface BaselineArticleScore {
  articleId: string;
  source: string;
  titleFi: string;
  sentenceCount: number;
  annotatedSentenceCount: number;
  annotationCount: number;
  vocabCount: number;
  structuralValid: boolean;
  structuralFindingCount: number;
  explanationTwoSentencePassRate: number;
  grammarCheckedCount: number;
  grammarExactPassCount: number;
  grammarContradictionCount: number;
  vocabCheckedCount: number;
  vocabExactPassCount: number;
  vocabContradictionCount: number;
}

export interface BaselineReport {
  reportVersion: string;
  corpusVersion: string;
  mode: "offline" | "live-probe";
  generatedAt: string;
  totals: {
    articles: number;
    sentences: number;
    annotatedSentences: number;
    annotations: number;
    vocabEntries: number;
    structuralFindings: number;
    explanationTwoSentencePassRate: number;
    grammarChecked: number;
    grammarExactPassRate: number;
    grammarContradictionCount: number;
    vocabChecked: number;
    vocabExactPassRate: number;
    vocabContradictionCount: number;
  };
  perArticle: BaselineArticleScore[];
  structuralFindings: StructuralFinding[];
  linguisticFindings: LinguisticFinding[];
  liveProbe?: {
    articleId: string;
    latencyMs: number;
    providerMetricsNote: string;
    structuralPassed: boolean;
  };
  limitations: string[];
}
