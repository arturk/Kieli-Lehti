import { Languages } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { TRANSLATION_MODES, type TranslationMode } from "../../types/linguistics";

interface TranslationModeToggleProps {
  value: TranslationMode;
  onChange: (mode: TranslationMode) => void;
}

export function TranslationModeToggle({
  value,
  onChange,
}: TranslationModeToggleProps) {
  const { messages } = useI18n();

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-lapis)] whitespace-nowrap shrink-0">
        <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{messages.translationModeLabel}</span>
      </span>
      <div className="translation-glow-frame">
        <span aria-hidden="true" className="translation-glow-beam" />
        <div
          role="group"
          aria-label={messages.translationModeGroupAria}
          className="relative z-10 inline-flex flex-wrap items-center gap-1 rounded-[8.5px] bg-[var(--bg-surface)] p-1 max-w-full"
        >
          {TRANSLATION_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChange(mode)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
                value === mode
                  ? "bg-[var(--accent-lapis)] text-white shadow-xs"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--ink-primary)]"
              }`}
            >
              {messages.translationModes[mode]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
