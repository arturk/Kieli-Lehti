import { CircleHelp, Layers } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import type { AppView } from "../types/navigation";
import { LocaleSwitcher } from "./LocaleSwitcher";

interface TopBarProps {
  activeView: AppView;
  canOpenLexicon: boolean;
  savedCardCount: number;
  onGoHome: () => void;
  onOpenLexicon: () => void;
  onOpenFlashcards: () => void;
  onOpenHelpModal: () => void;
}

export function TopBar({
  activeView,
  canOpenLexicon,
  savedCardCount,
  onGoHome,
  onOpenLexicon,
  onOpenFlashcards,
  onOpenHelpModal,
}: TopBarProps) {
  const { messages } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 py-3">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 sm:gap-2.5 font-serif-editorial text-base sm:text-xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)]"
        >
          <svg
            viewBox="0 0 20 14"
            className="h-3.5 w-5 shrink-0"
            aria-hidden="true"
          >
            <rect
              x="0.5"
              y="0.5"
              width="19"
              height="13"
              rx="1.5"
              fill="#FFFFFF"
              stroke="#CBD5E1"
            />
            <rect x="0.5" y="5" width="19" height="4" fill="#002F6C" />
            <rect x="5.5" y="0.5" width="4" height="13" fill="#002F6C" />
          </svg>
          <span>Kieli &amp; Lehti</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2.5 sm:gap-6 min-w-0"
        >
          <button
            type="button"
            onClick={onGoHome}
            className={`hidden md:inline-flex items-center border-b-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)] ${
              activeView === "edition"
                ? "border-[var(--accent-lapis)] text-[var(--ink-primary)]"
                : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {messages.nav.editionLabel}
          </button>

          {canOpenLexicon && (
            <button
              type="button"
              onClick={onOpenLexicon}
              className={`hidden md:inline-flex items-center border-b-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)] ${
                activeView === "lexicon"
                  ? "border-[var(--accent-lapis)] text-[var(--ink-primary)]"
                  : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {messages.nav.lexiconLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFlashcards}
            className={`inline-flex items-center gap-1.5 border-b-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)] ${
              activeView === "flashcards"
                ? "border-[var(--accent-lapis)] text-[var(--ink-primary)]"
                : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{messages.nav.flashcardsLabel}</span>
            {savedCardCount > 0 && (
              <span className="hidden sm:inline font-mono-code text-[11px] text-[var(--ink-muted)] tabular-nums">
                ({savedCardCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHelpModal}
            aria-label={messages.guide.helpButtonAria}
            className="inline-flex items-center gap-1.5 border-b-2 border-transparent py-1 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)]"
          >
            <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{messages.guide.helpButton}</span>
          </button>
        </nav>

        {/* Zone 3: Language Switcher */}
        <LocaleSwitcher />
      </div>
    </header>
  );
}
