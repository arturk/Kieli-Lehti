import { Bookmark, BookmarkCheck } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";

interface SaveToDeckButtonProps {
  isSaved: boolean;
  onToggle: () => void;
}

export function SaveToDeckButton({ isSaved, onToggle }: SaveToDeckButtonProps) {
  const { messages } = useI18n();

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
        isSaved
          ? "border-[var(--accent-lapis)]/40 bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
          : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
      }`}
    >
      {isSaved ? (
        <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>
        {isSaved
          ? messages.marginRail.savedToDeck
          : messages.marginRail.saveToDeck}
      </span>
    </button>
  );
}
