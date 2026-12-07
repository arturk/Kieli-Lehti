import { useCallback, useMemo, useState } from "react";
import {
  canLookupBeginnerWord,
  lookupBeginnerWordInArticle,
} from "../data/beginnerStarterData";
import type { SupportedLocale } from "../i18n/types";
import type { AnalyzedArticle } from "../types/linguistics";
import { normalizeLookupToken } from "../utils/finnishSyllables";

export function usePlainWordLookup(
  activeArticle: AnalyzedArticle | null,
  locale: SupportedLocale,
  onClearGrammarSelection: () => void
) {
  const [selectedPlainWord, setSelectedPlainWord] = useState<{
    sentenceId: string;
    rawWord: string;
  } | null>(null);

  const clearPlainWord = useCallback(() => {
    setSelectedPlainWord(null);
  }, []);

  const canInspectPlainWord = useCallback(
    (rawWord: string) =>
      canLookupBeginnerWord(rawWord, activeArticle?.vocabulary ?? []),
    [activeArticle?.vocabulary]
  );

  const activeWordLookup = useMemo(() => {
    if (!selectedPlainWord || !activeArticle) return null;
    return lookupBeginnerWordInArticle(
      selectedPlainWord.rawWord,
      activeArticle.vocabulary,
      locale
    );
  }, [selectedPlainWord, activeArticle, locale]);

  const activePlainWordKey = selectedPlainWord
    ? `${selectedPlainWord.sentenceId}::word::${normalizeLookupToken(selectedPlainWord.rawWord)}`
    : null;

  const handleInspectPlainWord = useCallback(
    (sentenceId: string, rawWord: string) => {
      const nextKey = `${sentenceId}::word::${normalizeLookupToken(rawWord)}`;
      onClearGrammarSelection();
      setSelectedPlainWord((prev) => {
        if (
          prev &&
          `${prev.sentenceId}::word::${normalizeLookupToken(prev.rawWord)}` ===
            nextKey
        ) {
          return null;
        }
        return { sentenceId, rawWord };
      });
    },
    [onClearGrammarSelection]
  );

  return {
    activeWordLookup,
    activePlainWordKey,
    activePlainWordSentenceId: selectedPlainWord?.sentenceId ?? null,
    canInspectPlainWord,
    handleInspectPlainWord,
    clearPlainWord,
  };
}
