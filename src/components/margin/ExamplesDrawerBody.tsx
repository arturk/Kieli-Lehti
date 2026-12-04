import { useState } from "react";
import { getExamplesForCanonicalRule } from "../../data/grammarRuleExamples";
import type { StaticGrammarRule } from "../../data/grammarScopeRules";
import { useI18n } from "../../i18n/I18nContext";
import type { SupportedLocale } from "../../i18n/types";
import {
  LANGUAGE_LABELS,
  type GrammarUsageExample,
  type TargetLanguage,
} from "../../types/linguistics";
import type { RuleLinkState } from "../../utils/grammarVisualSignature";
import { GrammarHighlightedText } from "../common/GrammarHighlightedText";
import { RuleSlotRow } from "./RuleSlotRow";
import { WordTransformationChain } from "./WordTransformationChain";

function getLangCode(lang: SupportedLocale): string {
  return lang === "fi" ? "FI" : LANGUAGE_LABELS[lang].code;
}

interface ExamplesDrawerBodyProps {
  usageExamples: ReadonlyArray<GrammarUsageExample>;
  matchedRules: ReadonlyArray<StaticGrammarRule>;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  showFiOnlyScopeFallback?: boolean;
  ruleLink?: RuleLinkState;
  spanAnimationKey: string;
}

interface ExampleCardShellProps {
  indexLabel: string;
  goalByLang: Record<string, string>;
  wordSteps?: ReadonlyArray<{
    formFi: string;
    changeHint?: string;
    reason: Record<string, string>;
  }>;
  fallbackStepsByLang?: Record<string, string>;
  trickByLang?: Record<string, string>;
  exampleFi: string;
  translationByLang: Record<string, string>;
  displayLangs: ReadonlyArray<SupportedLocale>;
  isFirst: boolean;
  chainResetKey: string;
}

function ExampleCardShell({
  indexLabel,
  goalByLang,
  wordSteps,
  fallbackStepsByLang,
  trickByLang,
  exampleFi,
  translationByLang,
  displayLangs,
  isFirst,
  chainResetKey,
}: ExampleCardShellProps) {
  const { messages } = useI18n();

  return (
    <li className={isFirst ? "pb-4 space-y-2.5" : "py-4 last:pb-0 space-y-2.5"}>
      <div className="space-y-1">
        {displayLangs.map((lang) => {
          const goalText = goalByLang[lang];
          if (!goalText) return null;
          return (
            <div key={lang} className="flex items-baseline gap-2">
              <span className="font-mono-code text-[11px] font-medium text-[var(--accent-lapis)] tabular-nums shrink-0">
                {displayLangs.length > 1
                  ? `${indexLabel}·${getLangCode(lang)}`
                  : indexLabel}
              </span>
              <p className="text-[13px] font-semibold leading-snug text-[var(--ink-primary)]">
                {goalText}
              </p>
            </div>
          );
        })}
      </div>

      {wordSteps && wordSteps.length > 0 ? (
        <WordTransformationChain
          key={chainResetKey}
          wordSteps={wordSteps}
          visibleLangs={displayLangs}
        />
      ) : (
        fallbackStepsByLang && (
          <div className="space-y-1">
            {displayLangs.map((lang) => {
              const stepText = fallbackStepsByLang[lang];
              if (!stepText) return null;
              return (
                <p
                  key={lang}
                  className="text-xs leading-relaxed text-[var(--ink-secondary)]"
                >
                  {lang === "en" || lang === "ru" ? (
                    <GrammarHighlightedText text={stepText} lang={lang} />
                  ) : (
                    stepText
                  )}
                </p>
              );
            })}
          </div>
        )
      )}

      <div className="rounded-md border border-[var(--hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1">
        <div className="font-serif-editorial text-[14px] font-medium text-[var(--ink-primary)]">
          {exampleFi}
        </div>
        {displayLangs.map((lang) => {
          if (lang === "fi") return null;
          const trText = translationByLang[lang];
          if (!trText) return null;
          return (
            <div
              key={lang}
              className="flex items-baseline gap-1.5 text-xs text-[var(--ink-secondary)]"
            >
              {displayLangs.length > 1 && (
                <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                  {LANGUAGE_LABELS[lang].code}
                </span>
              )}
              <span>{trText}</span>
            </div>
          );
        })}
      </div>

      {trickByLang && (
        <div className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-2 space-y-1">
          <div className="text-[11px] font-medium text-[var(--accent-lapis)]">
            {messages.marginRail.exampleTrickLabel}
          </div>
          {displayLangs.map((lang) => {
            const trickText = trickByLang[lang];
            if (!trickText) return null;
            return (
              <p
                key={lang}
                className="flex items-baseline gap-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                {displayLangs.length > 1 && (
                  <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                    {getLangCode(lang)}
                  </span>
                )}
                <span>{trickText}</span>
              </p>
            );
          })}
        </div>
      )}
    </li>
  );
}

export function ExamplesDrawerBody({
  usageExamples,
  matchedRules,
  visibleLangs,
  showFiOnlyScopeFallback = false,
  ruleLink,
  spanAnimationKey,
}: ExamplesDrawerBodyProps) {
  const { locale, messages } = useI18n();
  const [expandedRuleIds, setExpandedRuleIds] = useState<Record<string, boolean>>(
    {}
  );

  const displayLangs: ReadonlyArray<SupportedLocale> =
    visibleLangs.length > 0
      ? visibleLangs
      : showFiOnlyScopeFallback
        ? ["fi"]
        : [];

  const ruleGroups = matchedRules
    .map((rule) => ({
      rule,
      examples: getExamplesForCanonicalRule(rule.id),
    }))
    .filter((entry) => entry.examples.length > 0);

  const hasPhraseExamples = usageExamples.length > 0 && visibleLangs.length > 0;
  const hasRuleExamples = ruleGroups.length > 0 && displayLangs.length > 0;

  if (!hasPhraseExamples && !hasRuleExamples) {
    return (
      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
        {messages.marginRail.legacyExamplesFallback}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {hasPhraseExamples && (
        <section className="space-y-2">
          {hasRuleExamples && (
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">
              {messages.marginRail.examplePhraseSectionLabel}
            </div>
          )}
          <ol className="divide-y divide-[var(--hairline)]">
            {usageExamples.map((example, idx) => (
              <ExampleCardShell
                key={`${spanAnimationKey}::ex-${idx}`}
                indexLabel={String(idx + 1).padStart(2, "0")}
                goalByLang={example.goal}
                wordSteps={example.wordSteps}
                fallbackStepsByLang={example.steps}
                trickByLang={example.trick}
                exampleFi={example.exampleFi}
                translationByLang={example.translation}
                displayLangs={visibleLangs}
                isFirst={idx === 0}
                chainResetKey={`${spanAnimationKey}::chain-ex-${idx}`}
              />
            ))}
          </ol>
        </section>
      )}

      {hasRuleExamples && (
        <section
          className={
            hasPhraseExamples
              ? "border-t border-[var(--hairline)] pt-3.5 space-y-3"
              : "space-y-3"
          }
        >
          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
            {messages.marginRail.exampleRulePatternsLabel}
          </div>

          <div className="space-y-4">
            {ruleGroups.map(({ rule, examples }, groupIdx) => {
              const showAllForRule =
                ruleGroups.length === 1 || Boolean(expandedRuleIds[rule.id]);
              const visibleRuleExamples = showAllForRule
                ? examples
                : examples.slice(0, 1);

              return (
                <div
                  key={`${spanAnimationKey}::rule-ex-${rule.id}`}
                  className={
                    groupIdx > 0
                      ? "border-t border-[var(--hairline)] pt-3.5 space-y-2"
                      : "space-y-2"
                  }
                >
                  <RuleSlotRow
                    ruleId={rule.id}
                    ruleLink={ruleLink}
                    className="px-2.5 py-2 -mx-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--ink-primary)]">
                        {rule.shortName[locale]}
                      </span>
                      <span className="rule-slot-label font-mono-code text-[11px] font-semibold">
                        {rule.pattern}
                      </span>
                    </div>

                    <ol className="divide-y divide-[var(--hairline)]">
                      {visibleRuleExamples.map((example, exIdx) => (
                        <ExampleCardShell
                          key={`${spanAnimationKey}::cat-${rule.id}-${exIdx}`}
                          indexLabel={String(exIdx + 1).padStart(2, "0")}
                          goalByLang={example.goal}
                          wordSteps={example.wordSteps}
                          trickByLang={example.trick}
                          exampleFi={example.exampleFi}
                          translationByLang={example.translation}
                          displayLangs={displayLangs}
                          isFirst={exIdx === 0}
                          chainResetKey={`${spanAnimationKey}::cat-chain-${rule.id}-${exIdx}`}
                        />
                      ))}
                    </ol>

                    {ruleGroups.length > 1 && examples.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRuleIds((prev) => ({
                            ...prev,
                            [rule.id]: !prev[rule.id],
                          }))
                        }
                        className="mt-1.5 text-[11px] font-medium text-[var(--accent-lapis)] hover:underline whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
                      >
                        {showAllForRule ? "− 1" : `+ ${examples.length - 1}`}
                      </button>
                    )}
                  </RuleSlotRow>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
