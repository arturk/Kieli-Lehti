import type { SavedDeckItem } from "../types/flashcards";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import { getArticleCefrLevel } from "./difficulty";

export const SAVED_DECK_STORAGE_KEY = "kieli-lehti-saved-deck-v1";

export function makeVocabDeckId(entry: VocabEntry): string {
  return `vocab::${entry.id}`;
}

export function makeGrammarDeckId(sentenceId: string, spanId: string): string {
  return `grammar::${sentenceId}::${spanId}`;
}

export function readSavedDeckFromStorage(): SavedDeckItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_DECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDeckItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.promptFi === "string"
    );
  } catch {
    return [];
  }
}

export function writeSavedDeckToStorage(items: SavedDeckItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAVED_DECK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function createVocabSavedItem(
  article: AnalyzedArticle,
  entry: VocabEntry
): SavedDeckItem {
  return {
    id: makeVocabDeckId(entry),
    kind: "vocabulary",
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    cefrLevel: getArticleCefrLevel(article),
    promptFi: entry.lemma,
    subtitleFi:
      entry.formInArticle !== entry.lemma
        ? entry.formInArticle
        : entry.partOfSpeech,
    metaNote: `${entry.partOfSpeech} · ${entry.morphologyNote}`,
    glosses: { ...entry.glosses },
    contextFi: entry.contextFi,
    contextTranslations: { ...entry.contextTranslations },
    savedAt: new Date().toISOString(),
    mastered: false,
  };
}

export function createGrammarSavedItem(
  article: AnalyzedArticle,
  sentenceId: string,
  annotation: GrammarAnnotation,
  contextFi: string,
  contextTranslations: Record<TargetLanguage, string>
): SavedDeckItem {
  return {
    id: makeGrammarDeckId(sentenceId, annotation.spanId),
    kind: "grammar",
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    cefrLevel: getArticleCefrLevel(article),
    promptFi: annotation.finnishFeature,
    subtitleFi: annotation.label,
    metaNote: annotation.lemma,
    glosses: { ...annotation.mappings },
    contextFi,
    contextTranslations: {
      en: `${contextTranslations.en} (${annotation.explanations.en})`,
      ru: `${contextTranslations.ru} (${annotation.explanations.ru})`,
    },
    savedAt: new Date().toISOString(),
    mastered: false,
  };
}
