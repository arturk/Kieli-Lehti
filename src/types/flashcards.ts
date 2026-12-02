import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules";
import type { NewsSource, TargetLanguage } from "./linguistics";

export type SavedDeckKind = "vocabulary" | "grammar";

export type RecallRating = "again" | "good" | "easy";

export interface SrsSchedule {
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: string;
  lastReviewedAt?: string;
}

export interface SavedDeckItem {
  id: string;
  kind: SavedDeckKind;
  articleId: string;
  articleTitleFi: string;
  source: NewsSource;
  promptFi: string;
  subtitleFi: string;
  metaNote: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  savedAt: string;
  mastered: boolean;
  ruleIds?: CanonicalGrammarRuleId[];
  scopeCssClass?: string;
  srs?: SrsSchedule;
}

export interface ReviewCardViewModel {
  id: string;
  kind: SavedDeckKind;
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
  canMarkMastered: boolean;
  mastered: boolean;
  ruleIds?: CanonicalGrammarRuleId[];
  scopeCssClass?: string;
  srs?: SrsSchedule;
  isDue: boolean;
}
