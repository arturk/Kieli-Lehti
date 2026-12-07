import type { BeginnerWordLookup } from "../../data/beginnerStarterData";
import { useI18n } from "../../i18n/I18nContext";
import { LANGUAGE_LABELS, type TargetLanguage } from "../../types/linguistics";
import { SaveFlashcardButton } from "../common/SaveFlashcardButton";
import { SpeechButton } from "../common/SpeechButton";

interface WordLookupMarginPanelProps {
  lookup: BeginnerWordLookup;
  isFiOnly: boolean;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  revealInFiMode: boolean;
  onToggleRevealInFiMode: () => void;
  isSpeechSupported: boolean;
  speakingKey: string | null;
  onToggleSpeak?: (key: string, text: string) => void;
  isSaved?: boolean;
  onToggleSave?: () => void;
}

export function WordLookupMarginPanel({
  lookup,
  isFiOnly,
  visibleLangs,
  revealInFiMode,
  onToggleRevealInFiMode,
  isSpeechSupported,
  speakingKey,
  onToggleSpeak,
  isSaved = false,
  onToggleSave,
}: WordLookupMarginPanelProps) {
  const { locale, messages } = useI18n();
  const speechKey = `word::${lookup.surface}`;

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
          {lookup.partOfSpeech}
        </span>
        {onToggleSave && (
          <SaveFlashcardButton
            isSaved={isSaved}
            onToggle={onToggleSave}
            variant="compact"
          />
        )}
      </div>

      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
            {lookup.surface}
          </div>
          {lookup.syllables !== lookup.surface && (
            <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {messages.marginRail.syllablesPrefix}{" "}
              <span className="font-mono-code text-[var(--ink-primary)]">
                {lookup.syllables}
              </span>
            </div>
          )}
        </div>
        {isSpeechSupported && onToggleSpeak && (
          <SpeechButton
            isPlaying={speakingKey === speechKey}
            onClick={() => onToggleSpeak(speechKey, lookup.surface)}
            ariaLabel={messages.reader.listenPhraseAria}
          />
        )}
      </div>

      <div className="text-xs text-[var(--ink-muted)] space-y-0.5">
        <div>
          {messages.marginRail.lemmaLabel}{" "}
          <span className="font-mono-code text-[var(--ink-primary)]">
            {lookup.lemma}
          </span>
        </div>
        {lookup.morphologyNote && (
          <div className="text-[var(--ink-secondary)]">
            {lookup.morphologyNote}
          </div>
        )}
      </div>

      {visibleLangs.length > 0 && (
        <div className="border-t border-[var(--hairline)] pt-3 space-y-2">
          <div className="text-xs font-medium text-[var(--ink-muted)]">
            {messages.marginRail.parallelCorrespondence}
          </div>
          {visibleLangs.map((lang) => (
            <div key={lang} className="flex items-baseline gap-2">
              <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] w-5 shrink-0">
                {LANGUAGE_LABELS[lang].code}
              </span>
              <span className="font-serif-editorial text-[15px] text-[var(--ink-primary)]">
                {lookup.glosses[lang]}
              </span>
            </div>
          ))}
        </div>
      )}

      {isFiOnly && (
        <div className="border-t border-[var(--hairline)] pt-3">
          <button
            type="button"
            onClick={onToggleRevealInFiMode}
            className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
          >
            {revealInFiMode
              ? messages.marginRail.hideNote
              : messages.marginRail.revealNote}
          </button>
        </div>
      )}

      {lookup.tip && (
        <div className="border-t border-[var(--hairline)] pt-3 space-y-1">
          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
            {messages.marginRail.wordTipLabel}
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {lookup.tip[locale]}
          </p>
        </div>
      )}
    </>
  );
}
