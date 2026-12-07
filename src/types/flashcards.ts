import type {
  CanonicalGrammarRuleId,
  GrammarScopeId,
} from "../data/grammarScopeRules";
import type {
  GrammarCategory,
  NewsSource,
  TargetLanguage,
} from "./linguistics";

export type FlashcardOrigin = "article-vocab" | "article-grammar" | "core-rule";

export interface FlashcardWordStep {
  formFi: string;
  changeHint?: string;
  reason: string;
}

export interface ReviewCardViewModel {
  id: string;
  kind: "vocabulary" | "grammar";
  origin?: FlashcardOrigin;
  articleId: string;
  articleTitleFi: string;
  source: NewsSource;
  kindLabel: string;
  promptFi: string;
  subtitleFi: string;
  metaNote: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  ruleIds?: CanonicalGrammarRuleId[];
  scopeId?: GrammarScopeId;
  scopeCssClass?: string;
  syllables?: string;
  simpleRule?: string;
  howFormed?: string;
  trick?: string;
  wordSteps?: ReadonlyArray<FlashcardWordStep>;
  savedAt?: string;
}

export interface SavedWordCard {
  id: string;
  type: "word";
  lemma: string;
  formInArticle: string;
  partOfSpeech: string;
  morphologyNote: string;
  syllables?: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  source: NewsSource;
  articleId: string;
  articleTitleFi: string;
  savedAt: string;
}

export interface SavedGrammarCard {
  id: string;
  type: "grammar";
  finnishFeature: string;
  lemma: string;
  label: string;
  category: GrammarCategory;
  ruleIds: CanonicalGrammarRuleId[];
  scopeCssClass?: string;
  mappings: Record<TargetLanguage, string>;
  explanations: Record<TargetLanguage, string>;
  simpleExplanations?: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  source: NewsSource;
  articleId: string;
  articleTitleFi: string;
  savedAt: string;
}

export type SavedFlashcard = SavedWordCard | SavedGrammarCard;

export interface CardPracticeStat {
  attempts: number;
  correctCount: number;
  lastPracticedAt: string;
}

export interface FlashcardDeckStore {
  version: 1;
  savedCards: SavedFlashcard[];
  practiceStats: Record<string, CardPracticeStat>;
}

export interface FlashcardDeckBackupPayload extends FlashcardDeckStore {
  exportedAt: string;
}
