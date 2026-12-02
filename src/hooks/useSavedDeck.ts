import { useCallback, useEffect, useState } from "react";
import type { RecallRating, SavedDeckItem } from "../types/flashcards";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import {
  applySrsRating,
  createGrammarSavedItem,
  createVocabSavedItem,
  makeGrammarDeckId,
  makeVocabDeckId,
  readSavedDeckFromStorage,
  SAVED_DECK_STORAGE_KEY,
  writeSavedDeckToStorage,
} from "../utils/savedDeckStorage";

export function useSavedDeck() {
  const [items, setItems] = useState<SavedDeckItem[]>(() =>
    readSavedDeckFromStorage()
  );

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SAVED_DECK_STORAGE_KEY) {
        setItems(readSavedDeckFromStorage());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateItems = useCallback(
    (updater: (prev: SavedDeckItem[]) => SavedDeckItem[]) => {
      setItems((prev) => {
        const next = updater(prev);
        writeSavedDeckToStorage(next);
        return next;
      });
    },
    []
  );

  const isSaved = useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items]
  );

  const toggleVocabEntry = useCallback(
    (article: AnalyzedArticle, entry: VocabEntry) => {
      const id = makeVocabDeckId(entry);
      updateItems((prev) => {
        if (prev.some((item) => item.id === id)) {
          return prev.filter((item) => item.id !== id);
        }
        return [createVocabSavedItem(article, entry), ...prev];
      });
    },
    [updateItems]
  );

  const toggleGrammarAnnotation = useCallback(
    (
      article: AnalyzedArticle,
      sentenceId: string,
      annotation: GrammarAnnotation,
      contextFi: string,
      contextTranslations: Record<TargetLanguage, string>
    ) => {
      const id = makeGrammarDeckId(sentenceId, annotation.spanId);
      updateItems((prev) => {
        if (prev.some((item) => item.id === id)) {
          return prev.filter((item) => item.id !== id);
        }
        return [
          createGrammarSavedItem(
            article,
            sentenceId,
            annotation,
            contextFi,
            contextTranslations
          ),
          ...prev,
        ];
      });
    },
    [updateItems]
  );

  const toggleMastered = useCallback(
    (id: string) => {
      updateItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextMastered = !item.mastered;
          const nowMs = Date.now();
          const dayMs = 24 * 60 * 60 * 1000;
          return {
            ...item,
            mastered: nextMastered,
            srs: {
              intervalDays: nextMastered ? 7 : 0,
              reps: nextMastered ? Math.max(2, item.srs?.reps ?? 0) : 0,
              lapses: item.srs?.lapses ?? 0,
              dueAt: new Date(
                nextMastered ? nowMs + 7 * dayMs : nowMs
              ).toISOString(),
              lastReviewedAt: new Date(nowMs).toISOString(),
            },
          };
        })
      );
    },
    [updateItems]
  );

  const rateCard = useCallback(
    (id: string, rating: RecallRating) => {
      updateItems((prev) =>
        prev.map((item) => (item.id === id ? applySrsRating(item, rating) : item))
      );
    },
    [updateItems]
  );

  const removeItem = useCallback(
    (id: string) => {
      updateItems((prev) => prev.filter((item) => item.id !== id));
    },
    [updateItems]
  );

  const clearDeck = useCallback(() => {
    updateItems(() => []);
  }, [updateItems]);

  return {
    items,
    isSaved,
    toggleVocabEntry,
    toggleGrammarAnnotation,
    toggleMastered,
    rateCard,
    removeItem,
    clearDeck,
  };
}
