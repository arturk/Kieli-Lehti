import type {
  CanonicalGrammarRuleId,
  GrammarScopeFamily,
  StaticGrammarRule,
} from "../../data/grammarScopeRules";
import { useI18n } from "../../i18n/I18nContext";
import {
  getMotionClassForCue,
  getMotionCueForRule,
} from "../../utils/grammarVisualSignature";

interface GrammarScopeCardProps {
  scope: GrammarScopeFamily;
  rules: ReadonlyArray<StaticGrammarRule>;
  matchedRuleIdSet: ReadonlySet<CanonicalGrammarRuleId>;
  spanAnimationKey: string;
  showDivider?: boolean;
}

export function GrammarScopeCard({
  scope,
  rules,
  matchedRuleIdSet,
  spanAnimationKey,
  showDivider = false,
}: GrammarScopeCardProps) {
  const { locale, messages } = useI18n();

  return (
    <div
      className={
        showDivider ? "border-t border-[var(--hairline)] pt-4 space-y-3" : "space-y-3"
      }
    >
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
          {messages.marginRail.grammarScopeSection} ·{" "}
          <span className="text-[var(--ink-secondary)]">
            {scope.title[locale]}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
          {scope.overview[locale]}
        </p>
      </div>

      {rules.map((rule, ruleIdx) => {
        const cue = getMotionCueForRule(rule.id);
        return (
          <div
            key={rule.id}
            className={
              ruleIdx > 0
                ? "border-t border-[var(--hairline)] pt-3 space-y-2"
                : "space-y-2 pt-0.5"
            }
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
                {rule.title[locale]}
              </h3>
              <span className="inline-flex items-center gap-1.5 font-mono-code text-[11px] font-medium text-[var(--accent-lapis)]">
                {cue && (
                  <span
                    key={`${spanAnimationKey}::${rule.id}`}
                    aria-hidden="true"
                    className={getMotionClassForCue(cue.kind)}
                  >
                    {cue.symbol}
                  </span>
                )}
                <span>{rule.pattern}</span>
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                {messages.marginRail.usedWhenLabel}
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--ink-primary)]/90">
                {rule.whenUsed[locale]}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                {messages.marginRail.howFormedLabel}
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {rule.howFormed[locale]}
              </p>
            </div>
          </div>
        );
      })}

      <div className="pt-1 space-y-1.5">
        <div className="text-[11px] font-medium text-[var(--ink-muted)]">
          {messages.marginRail.scopeComparisonLabel}
        </div>
        <ul className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
          {scope.rules.map((sibling) => {
            const isMatchedRule = matchedRuleIdSet.has(sibling.id);
            const siblingCue = getMotionCueForRule(sibling.id);
            return (
              <li
                key={sibling.id}
                className={`py-2 text-xs transition-colors ${
                  isMatchedRule
                    ? "bg-[var(--bg-surface)] px-2.5 rounded"
                    : "px-1"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={
                      isMatchedRule
                        ? "font-semibold text-[var(--accent-lapis)]"
                        : "font-medium text-[var(--ink-primary)]/90"
                    }
                  >
                    {siblingCue && (
                      <span
                        aria-hidden="true"
                        className="mr-1.5 font-mono-code text-[11px] opacity-80"
                      >
                        {siblingCue.symbol}
                      </span>
                    )}
                    {sibling.shortName[locale]}
                  </span>
                  <span className="font-mono-code text-[11px] text-[var(--ink-secondary)] shrink-0">
                    {sibling.pattern}
                  </span>
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="text-[var(--ink-secondary)]">
                    {sibling.shortContrast[locale]}
                  </span>
                  {isMatchedRule && (
                    <span className="font-medium text-[var(--accent-lapis)] shrink-0">
                      {messages.marginRail.activeRuleTag}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
