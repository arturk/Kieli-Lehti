import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Square,
  Volume2,
} from "lucide-react";
import { useMemo } from "react";
import { useFinnishSpeech } from "../../hooks/useFinnishSpeech";
import { useI18n } from "../../i18n/I18nContext";
import type { ReviewCardViewModel } from "../../types/flashcards";
import { getRevealTargetLanguages } from "../../types/linguistics";
import { splitPhraseIntoMorphemes } from "../../utils/morphemeSplitter";
import { buildRecallChallenge } from "../../utils/recallChallengeBuilder";
import { MorphemePhraseDisplay } from "./MorphemePhraseDisplay";
import { RecallChallengeWidget } from "./RecallChallengeWidget";

interface FlashcardReviewSurfaceProps {
  cards: ReviewCardViewModel[];
  currentIndex: number;
  isFlipped: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onToggleFlip: () => void;
  showSourceMeta?: boolean;
  minCardHeightClass?: string;
}

export function FlashcardReviewSurface({
  cards,
  currentIndex,
  isFlipped,
  onChangeIndex,
  onToggleFlip,
  showSourceMeta = false,
  minCardHeightClass = "min-h-[168px]",
}: FlashcardReviewSurfaceProps) {
  const { locale, messages, t } = useI18n();
  const speech = useFinnishSpeech();

  const safeIndex =
    cards.length === 0 ? 0 : Math.min(Math.max(0, currentIndex), cards.length - 1);
  const currentCard = cards[safeIndex] ?? null;

  const recallChallenge = useMemo(() => {
    if (!currentCard || currentCard.kind !== "grammar") return null;
    return buildRecallChallenge(
      {
        promptFi: currentCard.promptFi,
        ruleIds: currentCard.ruleIds,
      },
      locale
    );
  }, [currentCard, locale]);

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
          <span>{currentCard.kindLabel}</span>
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
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
        </div>
      </div>

      <div
        className={`rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 p-6 space-y-5 ${minCardHeightClass} ${scopeClass}`}
      >
        <button
          type="button"
          onClick={onToggleFlip}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
        >
          <div className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
            {isFlipped ? (
              <MorphemePhraseDisplay
                tokens={morphemeTokens}
                fallback={promptDisplayText}
              />
            ) : (
              promptDisplayText
            )}
          </div>

          {currentCard.kind === "grammar" ? (
            <div className="mt-1.5">
              <span
                className={`grammar-span ${scopeClass} grammar-swatch inline-block text-xs font-medium`}
              >
                {currentCard.subtitleFi}
              </span>
            </div>
          ) : (
            <div className="mt-1 text-xs text-[var(--ink-secondary)]">
              {currentCard.subtitleFi}
            </div>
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
            resetKey={`${currentCard.id}::${safeIndex}`}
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
            onSolved={() => {
              if (!isFlipped) onToggleFlip();
            }}
          />
        )}

        {isFlipped && (
          <div className="space-y-3 border-t border-[var(--hairline)] pt-4">
            <div className="text-xs text-[var(--ink-muted)]">
              {currentCard.metaNote}
            </div>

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

            <div className="space-y-1.5 border-t border-[var(--hairline)]/70 pt-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-serif-editorial text-sm leading-relaxed text-[var(--ink-primary)]">
                  {currentCard.contextFi}
                </p>
                {speech.isSupported && currentCard.contextFi && (
                  <button
                    type="button"
                    onClick={() =>
                      speech.toggleSpeak(
                        `card-ctx::${currentCard.id}`,
                        currentCard.contextFi
                      )
                    }
                    aria-pressed={speech.speakingKey === `card-ctx::${currentCard.id}`}
                    aria-label={messages.reader.listenSentenceAria}
                    title={messages.reader.listenSentenceAria}
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                      speech.speakingKey === `card-ctx::${currentCard.id}`
                        ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                        : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {speech.speakingKey === `card-ctx::${currentCard.id}` ? (
                      <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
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
              {showSourceMeta && (
                <p className="pt-1 text-[11px] text-[var(--ink-muted)]">
                  {currentCard.source} · {currentCard.articleTitleFi}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={safeIndex <= 0}
          onClick={() => onChangeIndex(Math.max(0, safeIndex - 1))}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.lexicon.reviewPrev}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFlip}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--ink-primary)] hover:text-white transition-colors cursor-pointer"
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
          className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
        >
          <span>{messages.lexicon.reviewNext}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
