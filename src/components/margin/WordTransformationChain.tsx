import { Fragment, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import type { SupportedLocale } from "../../i18n/types";
import { LANGUAGE_LABELS } from "../../types/linguistics";

export interface TransformationStepNode {
  formFi: string;
  changeHint?: string;
  reason: Record<string, string>;
}

interface WordTransformationChainProps {
  wordSteps: ReadonlyArray<TransformationStepNode>;
  visibleLangs: ReadonlyArray<SupportedLocale>;
}

function getLangCode(lang: SupportedLocale): string {
  return lang === "fi" ? "FI" : LANGUAGE_LABELS[lang].code;
}

function renderSplitForm(formFi: string) {
  const parts = formFi.split("·");
  if (parts.length === 1) {
    return <span>{formFi}</span>;
  }
  return (
    <>
      {parts.map((part, idx) => (
        <Fragment key={`${part}-${idx}`}>
          {idx > 0 && (
            <span className="mx-[1px] opacity-45" aria-hidden="true">
              ·
            </span>
          )}
          <span className={idx > 0 ? "font-semibold" : undefined}>{part}</span>
        </Fragment>
      ))}
    </>
  );
}

export function WordTransformationChain({
  wordSteps,
  visibleLangs,
}: WordTransformationChainProps) {
  const { messages, t } = useI18n();
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  if (wordSteps.length === 0) return null;

  const totalSteps = wordSteps.length;
  const activeStep =
    focusedIndex !== null && focusedIndex >= 0 && focusedIndex < totalSteps
      ? wordSteps[focusedIndex]
      : null;

  const handleStepClick = (idx: number) => {
    setFocusedIndex((prev) => (prev === idx ? null : idx));
  };

  const handlePrev = () => {
    setFocusedIndex((prev) => {
      if (prev === null) return totalSteps - 1;
      return prev <= 0 ? totalSteps - 1 : prev - 1;
    });
  };

  const handleNext = () => {
    setFocusedIndex((prev) => {
      if (prev === null) return 0;
      return prev >= totalSteps - 1 ? 0 : prev + 1;
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--ink-muted)]">
          {messages.marginRail.exampleStepsLabel}
        </span>

        {totalSteps > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={messages.marginRail.examplePrevStepAria}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                setFocusedIndex((prev) => (prev === null ? 0 : null))
              }
              className={`rounded border px-2 py-0.5 font-mono-code text-[10px] font-medium tabular-nums whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] ${
                focusedIndex !== null
                  ? "border-[var(--accent-lapis)]/40 bg-[var(--accent-lapis)]/8 text-[var(--accent-lapis)]"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {focusedIndex !== null
                ? t(messages.marginRail.exampleStepCounter, {
                    current: focusedIndex + 1,
                    total: totalSteps,
                  })
                : messages.marginRail.exampleAllSteps}
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label={messages.marginRail.exampleNextStepAria}
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {wordSteps.map((step, idx) => {
          const isFocused = focusedIndex === idx;
          const isDimmed = focusedIndex !== null && !isFocused;

          return (
            <Fragment key={`${step.formFi}-${idx}`}>
              {idx > 0 && (
                <ArrowRight
                  className="h-3 w-3 text-[var(--ink-muted)] shrink-0"
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={() => handleStepClick(idx)}
                aria-pressed={isFocused}
                className={`inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-lapis)] ${
                  isFocused
                    ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)]/8 text-[var(--ink-primary)]"
                    : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:border-[var(--ink-muted)]"
                } ${isDimmed ? "opacity-60 hover:opacity-100" : "opacity-100"}`}
              >
                <span className="font-serif-editorial text-[13.5px] font-medium whitespace-nowrap">
                  {renderSplitForm(step.formFi)}
                </span>
                {step.changeHint && (
                  <span
                    className={`font-mono-code text-[10px] whitespace-nowrap ${
                      isFocused
                        ? "text-[var(--accent-lapis)] font-medium"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {step.changeHint}
                  </span>
                )}
              </button>
            </Fragment>
          );
        })}
      </div>

      {activeStep && focusedIndex !== null ? (
        <div className="rounded-md border border-[var(--accent-lapis)]/25 bg-[var(--bg-card)] px-3 py-2 space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--accent-lapis)]">
            <span className="font-mono-code tabular-nums">
              {String(focusedIndex + 1).padStart(2, "0")}
            </span>
            <span>{renderSplitForm(activeStep.formFi)}</span>
            {activeStep.changeHint && (
              <span className="font-mono-code text-[10px] text-[var(--ink-muted)]">
                ({activeStep.changeHint})
              </span>
            )}
          </div>
          {visibleLangs.map((lang) => {
            const text = activeStep.reason[lang];
            if (!text) return null;
            return (
              <p
                key={lang}
                className="flex items-baseline gap-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                {visibleLangs.length > 1 && (
                  <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                    {getLangCode(lang)}
                  </span>
                )}
                <span>{text}</span>
              </p>
            );
          })}
        </div>
      ) : (
        <ol className="space-y-1.5 pl-0.5">
          {wordSteps.map((step, idx) => (
            <li key={`${step.formFi}-reason-${idx}`} className="space-y-0.5">
              {visibleLangs.map((lang, langIdx) => {
                const text = step.reason[lang];
                if (!text) return null;
                return (
                  <div
                    key={lang}
                    className="flex items-baseline gap-2 text-xs leading-relaxed text-[var(--ink-secondary)]"
                  >
                    <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] tabular-nums shrink-0 w-4">
                      {langIdx === 0 ? String(idx + 1).padStart(2, "0") : ""}
                    </span>
                    {visibleLangs.length > 1 && (
                      <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                        {getLangCode(lang)}
                      </span>
                    )}
                    <span>
                      {langIdx === 0 && (
                        <span className="font-medium text-[var(--ink-primary)] mr-1.5">
                          {step.formFi}:
                        </span>
                      )}
                      {text}
                    </span>
                  </div>
                );
              })}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
