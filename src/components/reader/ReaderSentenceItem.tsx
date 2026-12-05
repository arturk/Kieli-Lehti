import { Square, Volume2 } from "lucide-react";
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
  showSyllables?: boolean;
  canInspectWord?: (rawWord: string) => boolean;
  onInspectWord?: (sentenceId: string, rawWord: string) => void;
  activePlainWordKey?: string | null;
  isSpeechSupported?: boolean;
  isSpeaking?: boolean;
  onToggleSpeakSentence?: (sentenceId: string, textFi: string) => void;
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
  showSyllables = false,
  canInspectWord,
  onInspectWord,
  activePlainWordKey,
  isSpeechSupported = false,
  isSpeaking = false,
  onToggleSpeakSentence,
}: ReaderSentenceItemProps) {
  const { messages } = useI18n();

  const annotationsById = useMemo(
    () =>
      new Map<string, GrammarAnnotation>(
        sentence.grammarAnnotations.map((a) => [a.spanId, a])
      ),
    [sentence.grammarAnnotations]
  );

  const sentenceFiText = useMemo(
    () => sentence.fiSegments.map((seg) => seg.text).join(""),
    [sentence.fiSegments]
  );

  return (
    <div
      className={`border-b border-[var(--hairline)]/80 pb-6 last:border-b-0 transition-colors ${
        isSpeaking ? "rounded-md bg-[var(--bg-surface)]/40 px-2.5 -mx-2.5 pt-2" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-1 flex flex-col items-center gap-1.5 shrink-0">
          <span className="font-mono-code text-[11px] text-[var(--ink-muted)] select-none">
            {sentenceNumberLabel}
          </span>
          {isSpeechSupported && onToggleSpeakSentence && (
            <button
              type="button"
              onClick={() => onToggleSpeakSentence(sentence.id, sentenceFiText)}
              aria-pressed={isSpeaking}
              aria-label={
                isSpeaking
                  ? messages.reader.stopAudioAria
                  : messages.reader.listenSentenceAria
              }
              title={
                isSpeaking
                  ? messages.reader.stopAudioAria
                  : messages.reader.listenSentenceAria
              }
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] ${
                isSpeaking
                  ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {isSpeaking ? (
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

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
              showSyllables={showSyllables}
              canInspectWord={canInspectWord}
              onInspectWord={onInspectWord}
              activePlainWordKey={activePlainWordKey}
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
