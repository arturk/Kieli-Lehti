import { ArrowUpRight, Coffee, X } from "lucide-react";
import { useState } from "react";
import nordicCoffeeImage from "../assets/images/nordic_coffee_broadsheet_1795942834737.jpg";
import { useI18n } from "../i18n/I18nContext";
import { LocaleSwitcher } from "./LocaleSwitcher";

const PAYPAL_DONATE_URL =
  "https://www.paypal.com/donate/?hosted_button_id=6Y9MHRLTFJE2S";

function SupportCompactCard({
  onMinimize,
}: {
  onMinimize?: () => void;
}) {
  const { messages } = useI18n();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <aside
      aria-label={messages.support.sectionAria}
      className="relative flex items-center gap-3 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]/95 p-3 shadow-sm backdrop-blur-sm"
    >
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--bg-surface)]">
        {imageFailed ? (
          <Coffee className="h-5 w-5 text-[var(--accent-lapis)]" aria-hidden="true" />
        ) : (
          <img
            src={nordicCoffeeImage}
            alt={messages.support.dockImageAlt}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-serif-editorial text-xs font-semibold leading-snug text-[var(--ink-primary)] truncate">
            {messages.support.dockTitle}
          </p>
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              aria-label={messages.support.dockMinimizeAria}
              className="-mr-1 -mt-1 rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <a
          href={PAYPAL_DONATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={messages.support.donateAria}
          className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
        >
          <Coffee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{messages.support.dockButton}</span>
          <ArrowUpRight className="h-3 w-3 opacity-80 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}

export function SupportFloatingCard() {
  const { messages } = useI18n();
  const [isMinimized, setIsMinimized] = useState(false);

  return (
    <div className="hidden md:block md:fixed md:bottom-5 md:right-5 md:z-20">
      {isMinimized ? (
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]/95 px-3 py-2 text-xs font-medium text-[var(--ink-primary)] shadow-sm backdrop-blur-sm whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        >
          <Coffee className="h-3.5 w-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
          <span>{messages.support.dockRestoreLabel}</span>
        </button>
      ) : (
        <div className="w-[264px]">
          <SupportCompactCard onMinimize={() => setIsMinimized(true)} />
        </div>
      )}
    </div>
  );
}

export function SiteFooter() {
  const { messages } = useI18n();

  return (
    <footer className="mt-16 border-t border-[var(--hairline)] bg-[var(--bg-surface)]/45">
      <div className="mx-auto max-w-[1360px] px-6 py-8 space-y-6">
        <div className="md:hidden max-w-xs">
          <SupportCompactCard />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <p>{messages.support.siteFooterTagline}</p>

          <div className="flex flex-wrap items-center gap-5">
            <LocaleSwitcher showLabel />
            <a
              href={PAYPAL_DONATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0"
            >
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.support.siteFooterSupportLink}</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
