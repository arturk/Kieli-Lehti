import { Unlock, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import type { BeginnerWordLookup } from "../data/beginnerStarterData";
import type { ResonantExampleItem } from "../hooks/useGrammarSelection";
import { useI18n } from "../i18n/I18nContext";
import {
  getRevealTargetLanguages,
  getVisibleTargetLanguages,
  type GrammarAnnotation,
} from "../types/linguistics";
import { GrammarMarginPanel } from "./margin/GrammarMarginPanel";
import { MarginEmptyState } from "./margin/MarginEmptyState";
import { MobileNoteSummaryBar } from "./margin/MobileNoteSummaryBar";
import { WordLookupMarginPanel } from "./margin/WordLookupMarginPanel";

interface LinguisticMarginRailProps {
  sentenceId?: string | null;
  activeAnnotation: GrammarAnnotation | null;
  activeWordLookup?: BeginnerWordLookup | null;
  scopeCssClass?: string;
  showTranslations: boolean;
  isLocked: boolean;
  resonantExamples?: ReadonlyArray<ResonantExampleItem>;
  onJumpToSpan?: (sentenceId: string, spanId: string) => void;
  onClearLock: () => void;
  onDismiss?: () => void;
  isActiveSaved?: boolean;
  onToggleSaveActive?: () => void;
  isSpeechSupported?: boolean;
  speakingKey?: string | null;
  onToggleSpeak?: (key: string, text: string) => void;
}

export function LinguisticMarginRail({
  sentenceId,
  activeAnnotation,
  activeWordLookup = null,
  scopeCssClass,
  showTranslations,
  isLocked,
  resonantExamples = [],
  onJumpToSpan,
  onClearLock,
  onDismiss,
  isActiveSaved = false,
  onToggleSaveActive,
  isSpeechSupported = false,
  speakingKey = null,
  onToggleSpeak,
}: LinguisticMarginRailProps) {
  const { locale, messages } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);
  const [isMobileNoteExpanded, setIsMobileNoteExpanded] = useState(false);
  const mobileNoteContentId = useId();

  const hasAnyActiveContent = Boolean(activeAnnotation || activeWordLookup);

  useEffect(() => {
    setRevealInFiMode(false);
  }, [
    sentenceId,
    activeAnnotation?.spanId,
    activeAnnotation?.finnishFeature,
    activeWordLookup?.surface,
    showTranslations,
    locale,
  ]);

  useEffect(() => {
    if (!hasAnyActiveContent) {
      setIsMobileNoteExpanded(false);
    }
  }, [hasAnyActiveContent]);

  useEffect(() => {
    if (!hasAnyActiveContent) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isMobileNoteExpanded) {
        setIsMobileNoteExpanded(false);
      } else if (isLocked || activeWordLookup) {
        (onDismiss ?? onClearLock)();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasAnyActiveContent,
    isMobileNoteExpanded,
    isLocked,
    activeWordLookup,
    onDismiss,
    onClearLock,
  ]);

  const baseLangs = getVisibleTargetLanguages(locale, showTranslations);
  const isFiOnly = baseLangs.length === 0;
  const visibleLangs = isFiOnly
    ? revealInFiMode
      ? getRevealTargetLanguages(locale)
      : []
    : baseLangs;

  const mobileMapping =
    visibleLangs.length > 0
      ? activeAnnotation
        ? activeAnnotation.mappings[visibleLangs[0]]
        : activeWordLookup?.glosses[visibleLangs[0]]
      : undefined;

  return (
    <aside
      className={`space-y-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 ${
        hasAnyActiveContent
          ? "fixed inset-x-0 bottom-0 z-40 sm:px-4 lg:static lg:z-auto lg:p-0"
          : "hidden lg:block"
      }`}
    >
      <div className="mx-auto max-w-[800px] overflow-hidden rounded-t-xl border border-b-0 border-[var(--hairline)] bg-[var(--bg-card)] shadow-[0_-8px_24px_rgba(28,25,23,0.12)] lg:max-w-none lg:rounded-lg lg:border-b lg:p-6 lg:shadow-none">
        <div className="hidden items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3 lg:flex">
          <h2 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            {activeAnnotation || !activeWordLookup
              ? messages.marginRail.title
              : messages.marginRail.wordGuideTitle}
          </h2>
          {(isLocked || (!activeAnnotation && activeWordLookup)) && (
            <button
              type="button"
              onClick={activeAnnotation ? onClearLock : (onDismiss ?? onClearLock)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {activeAnnotation ? (
                <>
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>{messages.marginRail.unlock}</span>
                </>
              ) : (
                <>
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>{messages.marginRail.closeNoteAria}</span>
                </>
              )}
            </button>
          )}
        </div>

        {(activeAnnotation || activeWordLookup) && (
          <MobileNoteSummaryBar
            kicker={
              activeAnnotation
                ? activeAnnotation.label
                : `${messages.marginRail.wordGuideTitle} · ${activeWordLookup!.partOfSpeech}`
            }
            headline={
              activeAnnotation
                ? activeAnnotation.finnishFeature
                : activeWordLookup!.syllables
            }
            mapping={mobileMapping}
            isExpanded={isMobileNoteExpanded}
            contentId={mobileNoteContentId}
            onToggleExpand={() => setIsMobileNoteExpanded((expanded) => !expanded)}
            onClose={() => {
              setIsMobileNoteExpanded(false);
              (onDismiss ?? onClearLock)();
            }}
          />
        )}

        {activeAnnotation || activeWordLookup ? (
          <div
            id={mobileNoteContentId}
            className={`max-h-[70dvh] space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:mt-4 lg:max-h-none lg:overflow-visible lg:p-0 ${
              isMobileNoteExpanded ? "" : "hidden"
            } lg:block`}
          >
            {activeAnnotation ? (
              <GrammarMarginPanel
                sentenceId={sentenceId}
                activeAnnotation={activeAnnotation}
                scopeCssClass={scopeCssClass}
                showTranslations={showTranslations}
                isFiOnly={isFiOnly}
                visibleLangs={visibleLangs}
                revealInFiMode={revealInFiMode}
                onToggleRevealInFiMode={() => setRevealInFiMode((prev) => !prev)}
                onRevealInFiMode={() => setRevealInFiMode(true)}
                resonantExamples={resonantExamples}
                onJumpToSpan={onJumpToSpan}
                isActiveSaved={isActiveSaved}
                onToggleSaveActive={onToggleSaveActive}
                isSpeechSupported={isSpeechSupported}
                speakingKey={speakingKey}
                onToggleSpeak={onToggleSpeak}
              />
            ) : (
              <WordLookupMarginPanel
                lookup={activeWordLookup!}
                isFiOnly={isFiOnly}
                visibleLangs={visibleLangs}
                revealInFiMode={revealInFiMode}
                onToggleRevealInFiMode={() => setRevealInFiMode((prev) => !prev)}
                isActiveSaved={isActiveSaved}
                onToggleSaveActive={onToggleSaveActive}
                isSpeechSupported={isSpeechSupported}
                speakingKey={speakingKey}
                onToggleSpeak={onToggleSpeak}
              />
            )}
          </div>
        ) : (
          <MarginEmptyState isFiOnly={isFiOnly} />
        )}
      </div>
    </aside>
  );
}
