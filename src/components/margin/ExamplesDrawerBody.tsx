import { useI18n } from "../../i18n/I18nContext";
import {
  LANGUAGE_LABELS,
  type GrammarUsageExample,
  type TargetLanguage,
} from "../../types/linguistics";
import { GrammarHighlightedText } from "../common/GrammarHighlightedText";

interface ExamplesDrawerBodyProps {
  usageExamples: ReadonlyArray<GrammarUsageExample>;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  spanAnimationKey: string;
}

export function ExamplesDrawerBody({
  usageExamples,
  visibleLangs,
  spanAnimationKey,
}: ExamplesDrawerBodyProps) {
  const { messages } = useI18n();

  if (usageExamples.length === 0) {
    return (
      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
        {messages.marginRail.legacyExamplesFallback}
      </p>
    );
  }

  return (
    <ol className="divide-y divide-[var(--hairline)]">
      {usageExamples.map((example, idx) => (
        <li
          key={`${spanAnimationKey}::ex-${idx}`}
          className={idx === 0 ? "pb-3.5 space-y-2" : "py-3.5 last:pb-0 space-y-2"}
        >
          <div className="space-y-1">
            {visibleLangs.map((lang) => (
              <div key={lang} className="flex items-baseline gap-2">
                <span className="font-mono-code text-[11px] font-medium text-[var(--accent-lapis)] tabular-nums shrink-0">
                  {visibleLangs.length > 1
                    ? `${String(idx + 1).padStart(2, "0")}·${LANGUAGE_LABELS[lang].code}`
                    : String(idx + 1).padStart(2, "0")}
                </span>
                <p className="text-[13px] font-semibold leading-snug text-[var(--ink-primary)]">
                  {example.goal[lang]}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            {visibleLangs.map((lang) => (
              <p
                key={lang}
                className="text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                <GrammarHighlightedText text={example.steps[lang]} lang={lang} />
              </p>
            ))}
          </div>

          <div className="rounded-md border border-[var(--hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1">
            <div className="font-serif-editorial text-[14px] font-medium text-[var(--ink-primary)]">
              {example.exampleFi}
            </div>
            {visibleLangs.map((lang) => (
              <div
                key={lang}
                className="flex items-baseline gap-1.5 text-xs text-[var(--ink-secondary)]"
              >
                {visibleLangs.length > 1 && (
                  <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                    {LANGUAGE_LABELS[lang].code}
                  </span>
                )}
                <span>{example.translation[lang]}</span>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
