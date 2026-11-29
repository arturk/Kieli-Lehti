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
    <div
      role="group"
      aria-label={messages.translationModeGroupAria}
      className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 w-fit max-w-full"
    >
      {TRANSLATION_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
            value === mode
              ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          }`}
        >
          {messages.translationModes[mode]}
        </button>
      ))}
    </div>
  );
}
