import { useMemo } from "react";
import { useI18n } from "../../i18n/I18nContext";
import {
  LANGUAGE_LABELS,
  type AlignedSentence,
  type GrammarAnnotation,
  type TargetLanguage,
} from "../../types/linguistics";
import { AnnotatedSegments } from "./SegmentRenderer";

interface ReaderSentenceItemProps {
  sentence: AlignedSentence;
  sentenceNumberLabel: string;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  isFiOnlyActive: boolean;
  isRevealed: boolean;
  onToggleReveal: (sentenceId: string) => void;
  activeSpanKey: string | null;
  lockedSpanKey: string | null;
  resonantSpanKeys?: ReadonlySet<string>;
  onHoverSpan: (sentenceId: string | null, spanId: string | null) => void;
  onToggleLockSpan: (sentenceId: string, spanId: string) => void;
}

export function ReaderSentenceItem({
  sentence,
  sentenceNumberLabel,
  visibleLangs,
  isFiOnlyActive,
  isRevealed,
  onToggleReveal,
  activeSpanKey,
  lockedSpanKey,
  resonantSpanKeys,
  onHoverSpan,
  onToggleLockSpan,
}: ReaderSentenceItemProps) {
  const { messages } = useI18n();

  const annotationsById = useMemo(
    () =>
      new Map<string, GrammarAnnotation>(
        sentence.grammarAnnotations.map((a) => [a.spanId, a])
      ),
    [sentence.grammarAnnotations]
  );

  return (
    <div className="border-b border-[var(--hairline)]/80 pb-6 last:border-b-0">
      <div className="flex items-start gap-3">
        <span className="font-mono-code mt-1.5 text-[11px] text-[var(--ink-muted)] select-none shrink-0">
          {sentenceNumberLabel}
        </span>

        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="font-serif-editorial text-[18px] leading-[1.78] text-[var(--ink-primary)]">
            <AnnotatedSegments
              sentenceId={sentence.id}
              segments={sentence.fiSegments}
              annotationsById={annotationsById}
              role="source"
              activeSpanKey={activeSpanKey}
              lockedSpanKey={lockedSpanKey}
              resonantSpanKeys={resonantSpanKeys}
              onHoverSpan={onHoverSpan}
              onToggleLockSpan={onToggleLockSpan}
            />
          </p>

          {visibleLangs.map((lang) => (
            <div key={lang} className="flex items-baseline gap-2.5">
              <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] select-none shrink-0 w-5">
                {LANGUAGE_LABELS[lang].code}
              </span>
              <p className="font-serif-editorial text-[15.5px] leading-[1.68] text-[var(--ink-primary)]/85">
                <AnnotatedSegments
                  sentenceId={sentence.id}
                  segments={sentence.translations[lang]}
                  annotationsById={annotationsById}
                  role="counterpart"
                  activeSpanKey={activeSpanKey}
                  lockedSpanKey={lockedSpanKey}
                  onHoverSpan={onHoverSpan}
                  onToggleLockSpan={onToggleLockSpan}
                />
              </p>
            </div>
          ))}

          {isFiOnlyActive && (
            <div>
              <button
                type="button"
                onClick={() => onToggleReveal(sentence.id)}
                className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
              >
                {isRevealed
                  ? messages.reader.hideTranslations
                  : messages.reader.revealTranslations}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
