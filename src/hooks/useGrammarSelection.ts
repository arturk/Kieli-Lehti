import { useCallback, useMemo, useState } from "react";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
} from "../types/linguistics";

export interface ActiveGrammarContext {
  sentenceId: string;
  annotation: GrammarAnnotation;
  colorSlot: number;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
}

export function useGrammarSelection(activeArticle: AnalyzedArticle | null) {
  const [hoveredSpanKey, setHoveredSpanKey] = useState<string | null>(null);
  const [lockedSpanKey, setLockedSpanKey] = useState<string | null>(null);

  const activeGrammarContext = useMemo<ActiveGrammarContext | null>(() => {
    if (!activeArticle) return null;
    const targetKey = lockedSpanKey ?? hoveredSpanKey;
    if (!targetKey) return null;
    const [sentenceId, spanId] = targetKey.split("::");
    const sentence = activeArticle.sentences.find((s) => s.id === sentenceId);
    if (!sentence) return null;
    const annIndex = sentence.grammarAnnotations.findIndex(
      (a) => a.spanId === spanId
    );
    if (annIndex < 0) return null;
    const annotation = sentence.grammarAnnotations[annIndex];
    return {
      sentenceId,
      annotation,
      colorSlot: annIndex % 6,
      contextFi: sentence.fiSegments.map((s) => s.text).join(""),
      contextTranslations: {
        en: sentence.translations.en.map((s) => s.text).join(""),
        ru: sentence.translations.ru.map((s) => s.text).join(""),
      },
    };
  }, [activeArticle, hoveredSpanKey, lockedSpanKey]);

  const handleHoverSpan = useCallback(
    (sentenceId: string | null, spanId: string | null) => {
      if (!sentenceId || !spanId) {
        setHoveredSpanKey(null);
        return;
      }
      setHoveredSpanKey(`${sentenceId}::${spanId}`);
    },
    []
  );

  const handleToggleLockSpan = useCallback(
    (sentenceId: string, spanId: string) => {
      const key = `${sentenceId}::${spanId}`;
      setLockedSpanKey((prev) => (prev === key ? null : key));
    },
    []
  );

  const clearLock = useCallback(() => {
    setLockedSpanKey(null);
  }, []);

  const resetSelection = useCallback(() => {
    setHoveredSpanKey(null);
    setLockedSpanKey(null);
  }, []);

  return {
    hoveredSpanKey,
    lockedSpanKey,
    activeGrammarContext,
    handleHoverSpan,
    handleToggleLockSpan,
    clearLock,
    resetSelection,
  };
}
