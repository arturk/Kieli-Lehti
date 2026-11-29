import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Trash2,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import type { ReviewCardViewModel } from "../../types/flashcards";
import {
  getVisibleLanguages,
  type TargetLanguage,
  type TranslationMode,
} from "../../types/linguistics";

interface FlashcardReviewSurfaceProps {
  cards: ReviewCardViewModel[];
  currentIndex: number;
  isFlipped: boolean;
  translationMode: TranslationMode;
  onChangeIndex: (nextIndex: number) => void;
  onToggleFlip: () => void;
  onToggleMastered?: (id: string) => void;
  onRemoveCard?: (id: string) => void;
  onOpenArticle?: (articleId: string) => void;
  isSourceArticleAvailable?: (articleId: string) => boolean;
  showSourceMeta?: boolean;
  minCardHeightClass?: string;
}

export function FlashcardReviewSurface({
  cards,
  currentIndex,
  isFlipped,
  translationMode,
  onChangeIndex,
  onToggleFlip,
  onToggleMastered,
  onRemoveCard,
  onOpenArticle,
  isSourceArticleAvailable,
  showSourceMeta = false,
  minCardHeightClass = "min-h-[168px]",
}: FlashcardReviewSurfaceProps) {
  const { messages, t } = useI18n();

  if (cards.length === 0) return null;

  const safeIndex = Math.min(Math.max(0, currentIndex), cards.length - 1);
  const currentCard = cards[safeIndex];
  const visibleLangs = getVisibleLanguages(translationMode);
  const answerLangs: TargetLanguage[] =
    visibleLangs.length > 0 ? visibleLangs : ["en", "ru"];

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
          <span aria-hidden="true">·</span>
          <span>{currentCard.cefrLevel}</span>
          {currentCard.mastered && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#166534]">
                {messages.lexicon.reviewMastered}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {currentCard.canMarkMastered && onToggleMastered && (
            <button
              type="button"
              onClick={() => onToggleMastered(currentCard.id)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                currentCard.mastered
                  ? "border-[#166534]/40 bg-[var(--bg-surface)] text-[#166534]"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
              }`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.lexicon.reviewMarkMastered}</span>
            </button>
          )}
          {onRemoveCard && (
            <button
              type="button"
              onClick={() => onRemoveCard(currentCard.id)}
              aria-label={messages.lexicon.removeCard}
              title={messages.lexicon.removeCard}
              className="inline-flex items-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] p-1.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[#9a3412] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleFlip}
        className={`block w-full ${minCardHeightClass} rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 p-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55 focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer`}
      >
        <div className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
          {currentCard.promptFi}
        </div>
        <div className="mt-1 text-xs text-[var(--ink-secondary)]">
          {currentCard.subtitleFi}
        </div>

        {isFlipped ? (
          <div className="mt-5 space-y-3 border-t border-[var(--hairline)] pt-4">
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
              <p className="font-serif-editorial text-sm leading-relaxed text-[var(--ink-primary)]">
                {currentCard.contextFi}
              </p>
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
        ) : (
          <p className="mt-8 text-xs font-medium text-[var(--accent-lapis)]">
            {messages.lexicon.reviewFlipToReveal}
          </p>
        )}
      </button>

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

          {onOpenArticle &&
            (!isSourceArticleAvailable ||
              isSourceArticleAvailable(currentCard.articleId)) && (
              <button
                type="button"
                onClick={() => onOpenArticle(currentCard.articleId)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.savedPopup.openSourceArticle}</span>
              </button>
            )}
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
