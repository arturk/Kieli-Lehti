import type { NewsSource, TargetLanguage } from "./linguistics";

export type SavedDeckKind = "vocabulary" | "grammar";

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
}

export interface ReviewCardViewModel {
  id: string;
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
}
