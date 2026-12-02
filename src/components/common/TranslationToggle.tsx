import { Languages } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { getTargetLanguageForLocale } from "../../types/linguistics";

interface TranslationToggleProps {
  showTranslations: boolean;
  onChange: (show: boolean) => void;
}

export function TranslationToggle({
  showTranslations,
  onChange,
}: TranslationToggleProps) {
  const { locale, messages, t } = useI18n();
  const targetLang = getTargetLanguageForLocale(locale);

  if (!targetLang) {
    return (
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-lapis)] whitespace-nowrap shrink-0">
          <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{messages.translationToggle.label}</span>
        </span>
        <span className="text-xs text-[var(--ink-secondary)]">
          {messages.translationToggle.fiLocaleNotice}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-lapis)] whitespace-nowrap shrink-0">
        <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{messages.translationToggle.label}</span>
      </span>
      <div className="translation-glow-frame">
        <span aria-hidden="true" className="translation-glow-beam" />
        <div
          role="group"
          aria-label={messages.translationToggle.groupAria}
          className="relative z-10 inline-flex flex-wrap items-center gap-1 rounded-[8.5px] bg-[var(--bg-surface)] p-1 max-w-full"
        >
          <button
            type="button"
            aria-pressed={showTranslations}
            onClick={() => onChange(true)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
              showTranslations
                ? "bg-[var(--accent-lapis)] text-white shadow-xs"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--ink-primary)]"
            }`}
          >
            {t(messages.translationToggle.onLabel, {
              lang: targetLang.toUpperCase(),
            })}
          </button>
          <button
            type="button"
            aria-pressed={!showTranslations}
            onClick={() => onChange(false)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
              !showTranslations
                ? "bg-[var(--accent-lapis)] text-white shadow-xs"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--ink-primary)]"
            }`}
          >
            {messages.translationToggle.fiOnlyLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
