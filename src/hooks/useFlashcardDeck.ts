import { useCallback, useEffect, useMemo, useState } from "react";
import type { BeginnerWordLookup } from "../data/beginnerStarterData";
import type {
  FlashcardDeckStore,
  SavedFlashcard,
} from "../types/flashcards";
import type {
  AlignedSentence,
  AnalyzedArticle,
  GrammarAnnotation,
  VocabEntry,
} from "../types/linguistics";
import {
  buildSavedGrammarCardId,
  buildSavedWordCardId,
  createSavedGrammarCardFromAnnotation,
  createSavedWordCardFromLookup,
  createSavedWordCardFromVocab,
  mergeFlashcardDecks,
  parseAndValidateFlashcardImport,
  readFlashcardDeckStore,
  serializeFlashcardDeckBackup,
  writeFlashcardDeckStore,
  type ParseImportResult,
} from "../utils/flashcardDeckStorage";

export function useFlashcardDeck() {
  const [store, setStore] = useState<FlashcardDeckStore>(() =>
    readFlashcardDeckStore()
  );

  useEffect(() => {
    writeFlashcardDeckStore(store);
  }, [store]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "kieli-lehti-flashcard-deck-v1") {
        setStore(readFlashcardDeckStore());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const savedCardIds = useMemo(
    () => new Set(store.savedCards.map((c) => c.id)),
    [store.savedCards]
  );

  const toggleCard = useCallback((nextCard: SavedFlashcard) => {
    setStore((prev) => {
      const exists = prev.savedCards.some((c) => c.id === nextCard.id);
      if (exists) {
        return {
          ...prev,
          savedCards: prev.savedCards.filter((c) => c.id !== nextCard.id),
        };
      }
      return {
        ...prev,
        savedCards: [nextCard, ...prev.savedCards],
      };
    });
  }, []);

  const toggleSaveVocabEntry = useCallback(
    (
      entry: VocabEntry,
      article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">
    ) => {
      const card = createSavedWordCardFromVocab(entry, article);
      toggleCard(card);
    },
    [toggleCard]
  );

  const toggleSaveWordLookup = useCallback(
    (
      lookup: BeginnerWordLookup,
      article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
      sentence?: AlignedSentence | null
    ) => {
      const card = createSavedWordCardFromLookup(lookup, article, sentence);
      toggleCard(card);
    },
    [toggleCard]
  );

  const toggleSaveGrammarAnnotation = useCallback(
    (
      annotation: GrammarAnnotation,
      article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
      sentence?: AlignedSentence | null
    ) => {
      const card = createSavedGrammarCardFromAnnotation(
        annotation,
        article,
        sentence
      );
      toggleCard(card);
    },
    [toggleCard]
  );

  const removeSavedCard = useCallback((cardId: string) => {
    setStore((prev) => ({
      ...prev,
      savedCards: prev.savedCards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const recordCardAttempt = useCallback((cardId: string, isCorrect: boolean) => {
    setStore((prev) => {
      const current = prev.practiceStats[cardId];
      return {
        ...prev,
        practiceStats: {
          ...prev.practiceStats,
          [cardId]: {
            attempts: (current?.attempts ?? 0) + 1,
            correctCount: (current?.correctCount ?? 0) + (isCorrect ? 1 : 0),
            lastPracticedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const exportDeckJson = useCallback((): string => {
    return serializeFlashcardDeckBackup(store);
  }, [store]);

  const importDeckJson = useCallback(
    (
      rawText: string,
      mode: "merge" | "replace"
    ): ParseImportResult & { importedCount?: number } => {
      const result = parseAndValidateFlashcardImport(rawText);
      if (!result.ok) return result;
      setStore((prev) =>
        mode === "replace"
          ? result.data
          : mergeFlashcardDecks(prev, result.data)
      );
      return {
        ok: true,
        data: result.data,
        importedCount: result.data.savedCards.length,
      };
    },
    []
  );

  const isVocabSaved = useCallback(
    (lemmaOrForm: string) =>
      savedCardIds.has(buildSavedWordCardId(lemmaOrForm)),
    [savedCardIds]
  );

  const isGrammarAnnotationSaved = useCallback(
    (
      annotation: Pick<
        GrammarAnnotation,
        "finnishFeature" | "ruleId" | "ruleIds" | "label" | "category"
      >
    ) => savedCardIds.has(buildSavedGrammarCardId(annotation)),
    [savedCardIds]
  );

  const savedWordCount = useMemo(
    () => store.savedCards.filter((c) => c.type === "word").length,
    [store.savedCards]
  );
  const savedGrammarCount = useMemo(
    () => store.savedCards.filter((c) => c.type === "grammar").length,
    [store.savedCards]
  );

  return {
    store,
    savedCards: store.savedCards,
    savedCardIds,
    savedWordCount,
    savedGrammarCount,
    practiceStats: store.practiceStats,
    isVocabSaved,
    isGrammarAnnotationSaved,
    toggleSaveVocabEntry,
    toggleSaveWordLookup,
    toggleSaveGrammarAnnotation,
    removeSavedCard,
    recordCardAttempt,
    exportDeckJson,
    importDeckJson,
  };
}
