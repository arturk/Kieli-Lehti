import { useCallback, useMemo, useState } from "react";
import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
} from "../types/linguistics";
import {
  getVisualSignatureForAnnotation,
  type GrammarMotionCueKind,
} from "../utils/grammarVisualSignature";

export interface ResonantExampleItem {
  key: string;
  sentenceId: string;
  spanId: string;
  sentenceLabel: string;
  finnishFeature: string;
}

export interface ActiveGrammarContext {
  sentenceId: string;
  annotation: GrammarAnnotation;
  scopeCssClass: string;
  ruleIds: CanonicalGrammarRuleId[];
  motionCue: { symbol: string; kind: GrammarMotionCueKind } | null;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
}

const EMPTY_RESONANT_SET: ReadonlySet<string> = new Set();

export function useGrammarSelection(activeArticle: AnalyzedArticle | null) {
  const [hoveredSpanKey, setHoveredSpanKey] = useState<string | null>(null);
  const [lockedSpanKey, setLockedSpanKey] = useState<string | null>(null);

  const indexedSpans = useMemo(() => {
    const entries: Array<{
      key: string;
      sentenceId: string;
      spanId: string;
      sentenceLabel: string;
      finnishFeature: string;
      ruleIds: CanonicalGrammarRuleId[];
    }> = [];

    if (!activeArticle) return entries;

    let currentParagraphIdx = -1;
    let displayParagraphNum = 0;
    let sentenceInParagraph = 0;

    for (const sent of activeArticle.sentences) {
      if (sent.paragraphIndex !== currentParagraphIdx) {
        currentParagraphIdx = sent.paragraphIndex;
        displayParagraphNum += 1;
        sentenceInParagraph = 1;
      } else {
        sentenceInParagraph += 1;
      }
      const sentenceLabel = `${String(displayParagraphNum).padStart(2, "0")}.${sentenceInParagraph}`;

      for (const ann of sent.grammarAnnotations) {
        const sig = getVisualSignatureForAnnotation(ann);
        entries.push({
          key: `${sent.id}::${ann.spanId}`,
          sentenceId: sent.id,
          spanId: ann.spanId,
          sentenceLabel,
          finnishFeature: ann.finnishFeature,
          ruleIds: sig.ruleIds,
        });
      }
    }

    return entries;
  }, [activeArticle]);

  const activeGrammarContext = useMemo<ActiveGrammarContext | null>(() => {
    if (!activeArticle) return null;
    const targetKey = lockedSpanKey ?? hoveredSpanKey;
    if (!targetKey) return null;
    const [sentenceId, spanId] = targetKey.split("::");
    const sentence = activeArticle.sentences.find((s) => s.id === sentenceId);
    if (!sentence) return null;
    const annotation = sentence.grammarAnnotations.find(
      (a) => a.spanId === spanId
    );
    if (!annotation) return null;

    const sig = getVisualSignatureForAnnotation(annotation);

    return {
      sentenceId,
      annotation,
      scopeCssClass: sig.cssClass,
      ruleIds: sig.ruleIds,
      motionCue: sig.motionCue,
      contextFi: sentence.fiSegments.map((s) => s.text).join(""),
      contextTranslations: {
        en: sentence.translations.en.map((s) => s.text).join(""),
        ru: sentence.translations.ru.map((s) => s.text).join(""),
      },
    };
  }, [activeArticle, hoveredSpanKey, lockedSpanKey]);

  const { resonantSpanKeys, resonantExamples } = useMemo(() => {
    if (!activeGrammarContext || activeGrammarContext.ruleIds.length === 0) {
      return {
        resonantSpanKeys: EMPTY_RESONANT_SET,
        resonantExamples: [] as ResonantExampleItem[],
      };
    }

    const activeKey = `${activeGrammarContext.sentenceId}::${activeGrammarContext.annotation.spanId}`;
    const activeRuleSet = new Set(activeGrammarContext.ruleIds);
    const keySet = new Set<string>();
    const examples: ResonantExampleItem[] = [];

    for (const entry of indexedSpans) {
      if (entry.key === activeKey) continue;
      if (entry.ruleIds.some((id) => activeRuleSet.has(id))) {
        keySet.add(entry.key);
        examples.push({
          key: entry.key,
          sentenceId: entry.sentenceId,
          spanId: entry.spanId,
          sentenceLabel: entry.sentenceLabel,
          finnishFeature: entry.finnishFeature,
        });
      }
    }

    return {
      resonantSpanKeys: keySet,
      resonantExamples: examples,
    };
  }, [activeGrammarContext, indexedSpans]);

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
      setLockedSpanKey((prev) => {
        if (prev === key) {
          setHoveredSpanKey((hovered) => (hovered === key ? null : hovered));
          return null;
        }
        return key;
      });
    },
    []
  );

  const jumpToSpan = useCallback((sentenceId: string, spanId: string) => {
    const key = `${sentenceId}::${spanId}`;
    setLockedSpanKey(key);
    setHoveredSpanKey(null);

    if (typeof document !== "undefined") {
      const target = document.querySelector<HTMLElement>(
        `[data-span-key="${CSS.escape(key)}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, []);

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
    resonantSpanKeys,
    resonantExamples,
    handleHoverSpan,
    handleToggleLockSpan,
    jumpToSpan,
    clearLock,
    resetSelection,
  };
}
