import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  createStarterCoreDeckItems,
  STARTER_CORE_CARD_COUNT,
  STARTER_DECK_ARTICLE_ID,
} from "../data/beginnerStarterData";
import { useI18n } from "../i18n/I18nContext";
import type { RecallRating, SavedDeckItem } from "../types/flashcards";
import { savedItemToReviewCard } from "../utils/flashcardMappers";
import { isSavedItemDue } from "../utils/savedDeckStorage";
import { FlashcardReviewSurface } from "./common/FlashcardReviewSurface";

interface SavedDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: SavedDeckItem[];
  onToggleMastered: (id: string) => void;
  onRateCard: (id: string, rating: RecallRating) => void;
  onRemoveItem: (id: string) => void;
  onClearDeck: () => void;
  onAddStarterDeck?: (items: SavedDeckItem[]) => void;
  onOpenArticle: (articleId: string) => void;
  availableArticleIds?: ReadonlySet<string>;
}

type DeckFilter = "due" | "all" | "mastered";

export function SavedDeckModal({
  isOpen,
  onClose,
  items,
  onToggleMastered,
  onRateCard,
  onRemoveItem,
  onClearDeck,
  onAddStarterDeck,
  onOpenArticle,
  availableArticleIds,
}: SavedDeckModalProps) {
  const { messages, t } = useI18n();
  const [filter, setFilter] = useState<DeckFilter>("all");
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const starterItems = useMemo(() => createStarterCoreDeckItems(), []);
  const hasMissingStarterCards = useMemo(() => {
    const existingIds = new Set(items.map((item) => item.id));
    return starterItems.some((item) => !existingIds.has(item.id));
  }, [items, starterItems]);

  const dueCount = useMemo(
    () => items.filter((item) => isSavedItemDue(item)).length,
    [items]
  );
  const masteredCount = useMemo(
    () => items.filter((item) => item.mastered).length,
    [items]
  );

  const filteredCards = useMemo(() => {
    const subset =
      filter === "due"
        ? items.filter((item) => isSavedItemDue(item))
        : filter === "mastered"
          ? items.filter((item) => item.mastered)
          : items;
    return subset.map((item) =>
      savedItemToReviewCard(item, messages.lexicon)
    );
  }, [items, filter, messages.lexicon]);

  useEffect(() => {
    if (!isOpen) return;
    setIsFlipped(false);
  }, [isOpen, filter]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (filteredCards.length === 0) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setCardIndex((prev) => Math.max(0, prev - 1));
        setIsFlipped(false);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setCardIndex((prev) =>
          Math.min(filteredCards.length - 1, prev + 1)
        );
        setIsFlipped(false);
      } else if (
        event.key === " " &&
        document.activeElement?.tagName !== "BUTTON"
      ) {
        event.preventDefault();
        setIsFlipped((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, filteredCards.length]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={messages.savedPopup.dialogAria}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {messages.savedPopup.kicker}
            </p>
            <h2 className="mt-1 font-serif-editorial text-xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
              {messages.savedPopup.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={messages.savedPopup.closeAria}
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 px-6 py-10 text-center space-y-3">
              <p className="font-serif-editorial text-lg font-semibold text-[var(--ink-primary)]">
                {messages.savedPopup.emptyTitle}
              </p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
                {messages.savedPopup.emptyHint}
              </p>
              {onAddStarterDeck && (
                <div className="pt-2 space-y-2.5">
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
                    {messages.savedPopup.starterDeckHint}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onAddStarterDeck(createStarterCoreDeckItems());
                      setFilter("all");
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {t(messages.savedPopup.loadStarterDeck, {
                        count: STARTER_CORE_CARD_COUNT,
                      })}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label={messages.savedPopup.filterGroupAria}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1"
                >
                  {(
                    [
                      {
                        id: "due" as const,
                        label: t(messages.savedPopup.filterDue, {
                          count: dueCount,
                        }),
                      },
                      {
                        id: "all" as const,
                        label: t(messages.savedPopup.filterAll, {
                          count: items.length,
                        }),
                      },
                      {
                        id: "mastered" as const,
                        label: t(messages.savedPopup.filterMastered, {
                          count: masteredCount,
                        }),
                      },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        setFilter(option.id);
                        setCardIndex(0);
                        setIsFlipped(false);
                      }}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                        filter === option.id
                          ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onAddStarterDeck && hasMissingStarterCards && (
                    <button
                      type="button"
                      onClick={() => onAddStarterDeck(createStarterCoreDeckItems())}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-lapis)]/40 bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--accent-lapis)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {t(messages.savedPopup.loadStarterDeck, {
                          count: STARTER_CORE_CARD_COUNT,
                        })}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClearDeck();
                      setFilter("all");
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[#9a3412] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{messages.savedPopup.clearDeck}</span>
                  </button>
                </div>
              </div>

              {filteredCards.length === 0 ? (
                <div className="rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 px-6 py-8 text-center space-y-3">
                  <p className="text-sm text-[var(--ink-secondary)]">
                    {messages.savedPopup.emptyFilterHint}
                  </p>
                  <button
                    type="button"
                    onClick={() => setFilter("all")}
                    className="rounded-md bg-[var(--ink-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {messages.savedPopup.showAllCards}
                  </button>
                </div>
              ) : (
                <FlashcardReviewSurface
                  cards={filteredCards}
                  currentIndex={cardIndex}
                  isFlipped={isFlipped}
                  onChangeIndex={(nextIndex) => {
                    setCardIndex(nextIndex);
                    setIsFlipped(false);
                  }}
                  onToggleFlip={() => setIsFlipped((prev) => !prev)}
                  onToggleMastered={onToggleMastered}
                  onRateCard={onRateCard}
                  onRemoveCard={(id) => {
                    onRemoveItem(id);
                    setIsFlipped(false);
                  }}
                  onOpenArticle={onOpenArticle}
                  isSourceArticleAvailable={(id) =>
                    id !== STARTER_DECK_ARTICLE_ID &&
                    (!availableArticleIds || availableArticleIds.has(id))
                  }
                  showSourceMeta
                  minCardHeightClass="min-h-[196px]"
                />
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] bg-[var(--bg-surface)]/45 px-6 py-3 text-[11px] text-[var(--ink-muted)]">
          <span>{messages.savedPopup.storageNote}</span>
          <span className="hidden sm:inline">{messages.savedPopup.keyboardHint}</span>
        </div>
      </div>
    </div>
  );
}
