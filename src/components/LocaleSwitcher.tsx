import { Globe } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { SUPPORTED_LOCALES } from "../i18n/types";

interface LocaleSwitcherProps {
  compact?: boolean;
  showLabel?: boolean;
}

export function LocaleSwitcher({
  compact = false,
  showLabel = false,
}: LocaleSwitcherProps) {
  const { locale, setLocale, messages } = useI18n();

  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      {showLabel && (
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] whitespace-nowrap shrink-0">
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.meta.uiLanguageLabel}</span>
        </span>
      )}
      <div
        role="group"
        aria-label={messages.meta.switchLanguageAria}
        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1"
      >
        {SUPPORTED_LOCALES.map((item) => {
          const isActive = locale === item.id;
          return (
            <button
              key={item.id}
              type="button"
              lang={item.id}
              title={item.nativeName}
              aria-label={item.nativeName}
              aria-pressed={isActive}
              onClick={() => setLocale(item.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
                isActive
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {compact ? item.shortCode : item.nativeName}
            </button>
          );
        })}
      </div>
    </div>
  );
}
