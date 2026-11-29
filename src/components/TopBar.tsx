import { Bookmark, CircleHelp } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { LocaleSwitcher } from "./LocaleSwitcher";

interface TopBarProps {
  onGoHome: () => void;
  savedCount: number;
  onOpenSavedModal: () => void;
  onOpenHelpModal: () => void;
}

export function TopBar({
  onGoHome,
  savedCount,
  onOpenSavedModal,
  onOpenHelpModal,
}: TopBarProps) {
  const { messages, t } = useI18n();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="font-serif-editorial text-xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)]"
          >
            Kieli &amp; Lehti
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHelpModal}
              aria-label={messages.guide.helpButtonAria}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2 sm:px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{messages.guide.helpButton}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSavedModal}
              aria-label={messages.savedPopup.topBarButtonAria}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 tabular-nums hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              <Bookmark
                className={`h-3.5 w-3.5 shrink-0 ${
                  savedCount > 0 ? "text-[var(--accent-lapis)]" : "text-[var(--ink-muted)]"
                }`}
                aria-hidden="true"
              />
              <span>{t(messages.savedPopup.topBarButton, { count: savedCount })}</span>
            </button>
          </div>
        </div>

        <LocaleSwitcher />
      </div>
    </header>
  );
}
