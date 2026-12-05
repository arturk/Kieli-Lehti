import { useCallback, useEffect, useState } from "react";
import type { RecallRating, SavedDeckItem } from "../types/flashcards";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import {
  applyMasteredToggle,
  applySrsRating,
  createGrammarSavedItem,
  createVocabSavedItem,
  localSavedDeckAdapter,
  makeGrammarDeckId,
  makeVocabDeckId,
  type SavedDeckStorageAdapter,
} from "../utils/savedDeckStorage";

export function useSavedDeck(
  adapter: SavedDeckStorageAdapter = localSavedDeckAdapter
) {
  const [items, setItems] = useState<SavedDeckItem[]>(() => adapter.load());

  useEffect(() => {
    if (!adapter.subscribe) return;
    return adapter.subscribe(() => setItems(adapter.load()));
  }, [adapter]);

  const updateItems = useCallback(
    (updater: (prev: SavedDeckItem[]) => SavedDeckItem[]) => {
      setItems((prev) => {
        const next = updater(prev);
        adapter.save(next);
        return next;
      });
    },
    [adapter]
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
        prev.map((item) => (item.id === id ? applyMasteredToggle(item) : item))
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

  const toggleCustomItem = useCallback(
    (newItem: SavedDeckItem) => {
      updateItems((prev) => {
        if (prev.some((item) => item.id === newItem.id)) {
          return prev.filter((item) => item.id !== newItem.id);
        }
        return [newItem, ...prev];
      });
    },
    [updateItems]
  );

  const addMissingItems = useCallback(
    (incoming: ReadonlyArray<SavedDeckItem>) => {
      updateItems((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const toAdd = incoming.filter((item) => !existingIds.has(item.id));
        if (toAdd.length === 0) return prev;
        return [...prev, ...toAdd];
      });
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
    toggleCustomItem,
    addMissingItems,
    toggleMastered,
    rateCard,
    removeItem,
    clearDeck,
  };
}
