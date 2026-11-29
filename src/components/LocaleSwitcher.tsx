import { useI18n } from "../i18n/I18nContext";
import { SUPPORTED_LOCALES } from "../i18n/types";

export function LocaleSwitcher() {
  const { locale, setLocale, messages } = useI18n();

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="hidden lg:inline text-xs font-medium text-[var(--ink-muted)] whitespace-nowrap shrink-0">
        {messages.meta.uiLanguageShortLabel}
      </span>
      <div
        role="group"
        aria-label={messages.meta.switchLanguageAria}
        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 shrink-0"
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
              <span className="sm:hidden">{item.shortCode}</span>
              <span className="hidden sm:inline">{item.nativeName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
