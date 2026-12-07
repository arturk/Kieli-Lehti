import { Bookmark, BookmarkCheck } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";

interface SaveFlashcardButtonProps {
  isSaved: boolean;
  onToggle: () => void;
  variant?: "default" | "compact" | "icon";
}

export function SaveFlashcardButton({
  isSaved,
  onToggle,
  variant = "default",
}: SaveFlashcardButtonProps) {
  const { messages } = useI18n();
  const label = isSaved
    ? messages.flashcards.savedAction
    : messages.flashcards.saveAction;
  const ariaLabel = isSaved
    ? messages.flashcards.removeFromDeckAria
    : messages.flashcards.saveToDeckAria;

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isSaved}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
          isSaved
            ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
            : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
        }`}
      >
        {isSaved ? (
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isSaved}
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
        variant === "compact"
          ? "min-h-9 px-2.5 py-1 text-xs"
          : "min-h-10 px-3 py-1.5 text-xs"
      } ${
        isSaved
          ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
          : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
      }`}
    >
      {isSaved ? (
        <BookmarkCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}
