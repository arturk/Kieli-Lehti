import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { useFinnishSpeech } from "../../hooks/useFinnishSpeech";
import { useI18n } from "../../i18n/I18nContext";
import type { ReviewCardViewModel } from "../../types/flashcards";
import { getRevealTargetLanguages } from "../../types/linguistics";
import { splitPhraseIntoMorphemes } from "../../utils/morphemeSplitter";
import {
  buildRecallChallenge,
  buildVocabRecallChallenge,
} from "../../utils/recallChallengeBuilder";
import { MorphemePhraseDisplay } from "./MorphemePhraseDisplay";
import { RecallChallengeWidget } from "./RecallChallengeWidget";

interface FlashcardReviewSurfaceProps {
  cards: ReviewCardViewModel[];
  quizDeckCards?: ReadonlyArray<ReviewCardViewModel>;
  currentIndex: number;
  isFlipped: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onToggleFlip: () => void;
  onRecordAttempt?: (cardId: string, isCorrect: boolean) => void;
  onRemoveCard?: (cardId: string) => void;
  showSourceMeta?: boolean;
  minCardHeightClass?: string;
  keyboardShortcutsEnabled?: boolean;
}

export function FlashcardReviewSurface({
  cards,
  quizDeckCards,
  currentIndex,
  isFlipped,
  onChangeIndex,
  onToggleFlip,
  onRecordAttempt,
  onRemoveCard,
  showSourceMeta = false,
  minCardHeightClass = "min-h-[168px]",
  keyboardShortcutsEnabled = false,
}: FlashcardReviewSurfaceProps) {
  const { locale, messages, t } = useI18n();
  const speech = useFinnishSpeech();

  const safeIndex =
    cards.length === 0 ? 0 : Math.min(Math.max(0, currentIndex), cards.length - 1);
  const currentCard = cards[safeIndex] ?? null;

  useEffect(() => {
    if (!keyboardShortcutsEnabled || !currentCard) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowLeft" && safeIndex > 0) {
        event.preventDefault();
        onChangeIndex(safeIndex - 1);
      } else if (event.key === "ArrowRight" && safeIndex < cards.length - 1) {
        event.preventDefault();
        onChangeIndex(safeIndex + 1);
      } else if (event.key === " " && target?.tagName !== "BUTTON") {
        event.preventDefault();
        onToggleFlip();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    keyboardShortcutsEnabled,
    currentCard,
    safeIndex,
    cards.length,
    onChangeIndex,
    onToggleFlip,
  ]);

  const recallChallenge = useMemo(() => {
    if (!currentCard) return null;
    if (currentCard.kind === "grammar") {
      return buildRecallChallenge(
        {
          promptFi: currentCard.promptFi,
          ruleIds: currentCard.ruleIds,
        },
        locale
      );
    }
    return buildVocabRecallChallenge(
      currentCard,
      quizDeckCards ?? cards,
      locale
    );
  }, [currentCard, quizDeckCards, cards, locale]);

  const morphemeTokens = useMemo(() => {
    if (!currentCard || currentCard.kind !== "grammar" || !currentCard.ruleIds) {
      return [];
    }
    return splitPhraseIntoMorphemes(currentCard.promptFi, currentCard.ruleIds);
  }, [currentCard]);

  if (!currentCard) return null;

  const answerLangs = getRevealTargetLanguages(locale);

  const promptDisplayText =
    !isFlipped && recallChallenge?.mode === "cloze"
      ? recallChallenge.maskedPrompt
      : currentCard.promptFi;

  const scopeClass = currentCard.scopeCssClass ?? "grammar-slot-0";
  const hideGrammarSubtitleForQuiz =
    !isFlipped &&
    currentCard.kind === "grammar" &&
    Boolean(recallChallenge);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-code tabular-nums">
          <span>
            {t(messages.lexicon.reviewProgress, {
              current: safeIndex + 1,
              total: cards.length,
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-sans-ui">{currentCard.kindLabel}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {speech.isSupported && (
            <button
              type="button"
              onClick={() =>
                speech.toggleSpeak(
                  `card-prompt::${currentCard.id}`,
                  currentCard.promptFi.replace(/·/g, "")
                )
              }
              aria-pressed={speech.speakingKey === `card-prompt::${currentCard.id}`}
              aria-label={messages.reader.listenPhraseAria}
              title={messages.reader.listenPhraseAria}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                speech.speakingKey === `card-prompt::${currentCard.id}`
                  ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {speech.speakingKey === `card-prompt::${currentCard.id}` ? (
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{messages.reader.listenPhraseAria}</span>
            </button>
          )}

          {onRemoveCard && currentCard.origin !== "core-rule" && (
            <button
              type="button"
              onClick={() => onRemoveCard(currentCard.id)}
              aria-label={messages.flashcards.removeCardAria}
              title={messages.flashcards.removeCardAria}
              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{messages.flashcards.removeCard}</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={`rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 p-5 sm:p-6 space-y-5 ${minCardHeightClass} ${scopeClass}`}
      >
        <button
          type="button"
          onClick={onToggleFlip}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
        >
          <div className="font-serif-editorial text-2xl sm:text-[1.75rem] font-semibold leading-snug text-[var(--ink-primary)] [text-wrap:balance]">
            {isFlipped ? (
              <MorphemePhraseDisplay
                tokens={morphemeTokens}
                fallback={promptDisplayText}
              />
            ) : (
              promptDisplayText
            )}
          </div>

          {currentCard.syllables && currentCard.syllables !== currentCard.promptFi && (
            <div className="mt-1 font-mono-code text-xs text-[var(--ink-muted)]">
              {currentCard.syllables}
            </div>
          )}

          {!hideGrammarSubtitleForQuiz && currentCard.subtitleFi && (
            currentCard.kind === "grammar" ? (
              <div className="mt-2">
                <span
                  className={`grammar-span ${scopeClass} grammar-swatch inline-block text-xs font-medium`}
                >
                  {currentCard.subtitleFi}
                </span>
              </div>
            ) : (
              <div className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                {currentCard.subtitleFi}
              </div>
            )
          )}

          {!isFlipped && !recallChallenge && (
            <p className="mt-6 text-xs font-medium text-[var(--accent-lapis)]">
              {messages.lexicon.reviewFlipToReveal}
            </p>
          )}
        </button>

        {!isFlipped && recallChallenge && (
          <RecallChallengeWidget
            challenge={recallChallenge}
            resetKey={`${currentCard.id}::${safeIndex}::${locale}`}
            variant="grid"
            headerAction={
              <button
                type="button"
                onClick={onToggleFlip}
                className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
              >
                {messages.lexicon.reviewFlipToReveal}
              </button>
            }
            onAttempt={(isCorrect) => onRecordAttempt?.(currentCard.id, isCorrect)}
            onSolved={() => {
              if (!isFlipped) onToggleFlip();
            }}
          />
        )}

        {isFlipped && (
          <div className="space-y-4 border-t border-[var(--hairline)] pt-4">
            {currentCard.simpleRule && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {messages.marginRail.drawerSimpleTitle}
                </div>
                <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
                  {currentCard.simpleRule}
                </p>
              </div>
            )}

            {currentCard.metaNote && (
              <div className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {currentCard.metaNote}
              </div>
            )}

            {currentCard.howFormed && (
              <div className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                <span className="font-medium text-[var(--ink-primary)]">
                  {messages.marginRail.howFormedLabel}:{" "}
                </span>
                {currentCard.howFormed}
              </div>
            )}

            {currentCard.wordSteps && currentCard.wordSteps.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {messages.marginRail.exampleStepsLabel}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentCard.wordSteps.map((step, idx) => (
                    <span
                      key={`${step.formFi}-${idx}`}
                      className="inline-flex items-baseline gap-1.5 rounded border border-[var(--hairline)] bg-[var(--bg-card)] px-2 py-1 text-xs"
                    >
                      <span className="font-serif-editorial font-semibold text-[var(--ink-primary)]">
                        {step.formFi}
                      </span>
                      {step.changeHint && (
                        <span className="font-mono-code text-[11px] text-[var(--accent-lapis)]">
                          ({step.changeHint})
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {currentCard.trick && (
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                <span className="font-medium text-[var(--ink-primary)]">
                  {messages.marginRail.exampleTrickLabel}:{" "}
                </span>
                {currentCard.trick}
              </p>
            )}

            <div className="space-y-1">
              {answerLangs.map((lang) => (
                <div
                  key={lang}
                  className="flex items-baseline gap-2 font-serif-editorial text-base text-[var(--ink-primary)]"
                >
                  <span className="w-5 shrink-0 font-mono-code text-[10px] font-medium text-[var(--ink-muted)]">
                    {lang.toUpperCase()}
                  </span>
                  <span>{currentCard.glosses[lang]}</span>
                </div>
              ))}
            </div>

            {(currentCard.contextFi || showSourceMeta) && (
              <div className="space-y-1.5 border-t border-[var(--hairline)]/70 pt-3">
                {currentCard.contextFi &&
                  currentCard.contextFi !== currentCard.promptFi && (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-serif-editorial text-sm leading-relaxed text-[var(--ink-primary)]">
                          {currentCard.contextFi}
                        </p>
                        {speech.isSupported && (
                          <button
                            type="button"
                            onClick={() =>
                              speech.toggleSpeak(
                                `card-ctx::${currentCard.id}`,
                                currentCard.contextFi
                              )
                            }
                            aria-pressed={
                              speech.speakingKey === `card-ctx::${currentCard.id}`
                            }
                            aria-label={messages.reader.listenSentenceAria}
                            title={messages.reader.listenSentenceAria}
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                              speech.speakingKey === `card-ctx::${currentCard.id}`
                                ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                                : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                            }`}
                          >
                            {speech.speakingKey === `card-ctx::${currentCard.id}` ? (
                              <Square
                                className="h-3 w-3 fill-current"
                                aria-hidden="true"
                              />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                      {answerLangs.map((lang) => (
                        <p
                          key={lang}
                          className="text-xs leading-relaxed text-[var(--ink-secondary)]"
                        >
                          <span className="mr-1.5 font-mono-code text-[10px] text-[var(--ink-muted)]">
                            {lang.toUpperCase()}
                          </span>
                          {currentCard.contextTranslations[lang]}
                        </p>
                      ))}
                    </>
                  )}
                {showSourceMeta && currentCard.articleTitleFi && (
                  <p className="pt-1 text-[11px] text-[var(--ink-muted)]">
                    {currentCard.origin === "core-rule"
                      ? currentCard.articleTitleFi
                      : `${currentCard.source} · ${currentCard.articleTitleFi}`}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={safeIndex <= 0}
          onClick={() => onChangeIndex(Math.max(0, safeIndex - 1))}
          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.lexicon.reviewPrev}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFlip}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--ink-primary)] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isFlipped
                ? messages.lexicon.reviewFlipToPrompt
                : messages.lexicon.reviewFlipToReveal}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={safeIndex >= cards.length - 1}
          onClick={() =>
            onChangeIndex(Math.min(cards.length - 1, safeIndex + 1))
          }
          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
        >
          <span>{messages.lexicon.reviewNext}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
