import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { SaveFlashcardButton } from "../common/SaveFlashcardButton";

interface MobileNoteSummaryBarProps {
  kicker: string;
  headline: string;
  mapping?: string;
  isExpanded: boolean;
  contentId: string;
  isSaved?: boolean;
  onToggleSave?: () => void;
  onToggleExpand: () => void;
  onClose: () => void;
}

export function MobileNoteSummaryBar({
  kicker,
  headline,
  mapping,
  isExpanded,
  contentId,
  isSaved = false,
  onToggleSave,
  onToggleExpand,
  onClose,
}: MobileNoteSummaryBarProps) {
  const { messages } = useI18n();

  return (
    <div
      className={`flex items-center gap-2 px-4 pt-3 lg:hidden ${
        isExpanded
          ? "border-b border-[var(--hairline)] pb-3"
          : "pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-medium text-[var(--ink-muted)]">
          {kicker}
        </p>
        <p className="truncate font-serif-editorial text-[15px] font-semibold leading-snug text-[var(--ink-primary)]">
          {headline}
          {mapping && (
            <span className="font-normal text-[var(--ink-secondary)]">
              {" "}
              — {mapping}
            </span>
          )}
        </p>
      </div>
      {onToggleSave && (
        <SaveFlashcardButton
          isSaved={isSaved}
          onToggle={onToggleSave}
          variant="icon"
        />
      )}
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={contentId}
        aria-label={
          isExpanded
            ? messages.marginRail.collapseNote
            : messages.marginRail.expandNote
        }
        onClick={onToggleExpand}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-3 text-xs font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
      >
        <span>
          {isExpanded
            ? messages.marginRail.collapseNote
            : messages.marginRail.expandNote}
        </span>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label={messages.marginRail.closeNoteAria}
        title={messages.marginRail.closeNoteAria}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
