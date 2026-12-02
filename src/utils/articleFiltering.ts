import type { SavedDeckItem } from "../types/flashcards";
import type {
  ArticleSummary,
  NewsSource,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";

function matchesLocalizedTexts(
  queryLower: string,
  targetLang: TargetLanguage | null,
  translations: Record<TargetLanguage, string>
): boolean {
  if (targetLang) {
    return translations[targetLang].toLowerCase().includes(queryLower);
  }
  return (
    translations.en.toLowerCase().includes(queryLower) ||
    translations.ru.toLowerCase().includes(queryLower)
  );
}

export function filterEditionItems(
  items: ReadonlyArray<ArticleSummary>,
  sourceFilter: "all" | NewsSource,
  query: string,
  targetLang: TargetLanguage | null
): ArticleSummary[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (sourceFilter !== "all" && item.source !== sourceFilter) {
      return false;
    }
    if (!q) return true;
    return (
      item.titleFi.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q) ||
      matchesLocalizedTexts(q, targetLang, item.titleTranslations)
    );
  });
}

export function filterVocabEntries(
  entries: ReadonlyArray<VocabEntry>,
  query: string,
  targetLang: TargetLanguage | null
): VocabEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...entries];
  return entries.filter(
    (r) =>
      r.lemma.toLowerCase().includes(q) ||
      r.formInArticle.toLowerCase().includes(q) ||
      r.partOfSpeech.toLowerCase().includes(q) ||
      matchesLocalizedTexts(q, targetLang, r.glosses)
  );
}

export function filterSavedDeckItems(
  items: ReadonlyArray<SavedDeckItem>,
  query: string,
  targetLang: TargetLanguage | null
): SavedDeckItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter(
    (r) =>
      r.promptFi.toLowerCase().includes(q) ||
      r.subtitleFi.toLowerCase().includes(q) ||
      r.articleTitleFi.toLowerCase().includes(q) ||
      matchesLocalizedTexts(q, targetLang, r.glosses)
  );
}
