import { Plus } from "lucide-react";
import {
  createStarterCoreDeckItems,
  STARTER_CORE_CARD_COUNT,
} from "../../data/beginnerStarterData";
import { useI18n } from "../../i18n/I18nContext";
import type { SavedDeckItem } from "../../types/flashcards";

interface SavedDeckEmptyStateProps {
  onAddStarterDeck?: (items: SavedDeckItem[]) => void;
  onBackToArticleLexicon: () => void;
}

export function SavedDeckEmptyState({
  onAddStarterDeck,
  onBackToArticleLexicon,
}: SavedDeckEmptyStateProps) {
  const { messages, t } = useI18n();

  return (
    <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center space-y-3">
      <h2 className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
        {messages.lexicon.savedDeckEmptyTitle}
      </h2>
      <p className="mx-auto max-w-lg text-sm leading-relaxed text-[var(--ink-secondary)]">
        {messages.lexicon.savedDeckEmptyHint}
      </p>
      {onAddStarterDeck && (
        <p className="mx-auto max-w-lg text-xs leading-relaxed text-[var(--ink-muted)]">
          {messages.savedPopup.starterDeckHint}
        </p>
      )}
      <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
        {onAddStarterDeck && (
          <button
            type="button"
            onClick={() => onAddStarterDeck(createStarterCoreDeckItems())}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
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
          onClick={onBackToArticleLexicon}
          className="rounded-md bg-[var(--ink-primary)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
        >
          {messages.lexicon.backToArticleLexicon}
        </button>
      </div>
    </div>
  );
}
