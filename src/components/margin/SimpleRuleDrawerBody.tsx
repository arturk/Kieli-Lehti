import {
  LANGUAGE_LABELS,
  type GrammarAnnotation,
  type TargetLanguage,
} from "../../types/linguistics";
import type { ResolvedGrammarRuleMatch } from "../../utils/grammarScopeResolver";
import {
  getRuleSlotCssClass,
  type RuleLinkState,
} from "../../utils/grammarVisualSignature";
import { GrammarHighlightedText } from "../common/GrammarHighlightedText";
import { MatchedRuleWords } from "../common/MorphemePhraseDisplay";
import { RuleSlotRow } from "./RuleSlotRow";

interface SimpleRuleDrawerBodyProps {
  activeAnnotation: GrammarAnnotation;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  matchedRules: ReadonlyArray<ResolvedGrammarRuleMatch["rule"]>;
  ruleLink?: RuleLinkState;
}

export function SimpleRuleDrawerBody({
  activeAnnotation,
  visibleLangs,
  matchedRules,
  ruleLink,
}: SimpleRuleDrawerBodyProps) {
  const hasVisibleLangs = visibleLangs.length > 0;
  const dedicatedSimpleByLang = activeAnnotation.simpleExplanations;
  const useStaticSimpleForLegacy =
    !dedicatedSimpleByLang && matchedRules.length > 0;
  const tokensByRuleId = ruleLink?.tokensByRuleId;
  const ruleSlotMap = ruleLink?.ruleSlotMap;

  if (dedicatedSimpleByLang) {
    const hasMappedTokens = matchedRules.some(
      (rule) => (tokensByRuleId?.get(rule.id)?.length ?? 0) > 0
    );

    return (
      <div className="space-y-3">
        {visibleLangs.map((lang) => (
          <div key={lang} className="space-y-1">
            {visibleLangs.length > 1 && (
              <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)]">
                {LANGUAGE_LABELS[lang].code}
              </span>
            )}
            <p
              className={`text-sm leading-relaxed ${
                lang === "en"
                  ? "text-[var(--ink-primary)]/90"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              <GrammarHighlightedText
                text={dedicatedSimpleByLang[lang]}
                lang={lang}
              />
            </p>
          </div>
        ))}

        {hasMappedTokens && (
          <div className="border-t border-[var(--hairline)] pt-2.5 space-y-1.5">
            {matchedRules.map((rule) => {
              const ruleTokens = tokensByRuleId?.get(rule.id) ?? [];
              if (ruleTokens.length === 0) return null;
              const slotClass = getRuleSlotCssClass(rule.id, ruleSlotMap);
              return (
                <RuleSlotRow
                  key={`${rule.id}::map`}
                  ruleId={rule.id}
                  ruleLink={ruleLink}
                  className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 px-2 py-1 -mx-2"
                >
                  <span className="rule-slot-label font-mono-code text-[11px] font-semibold">
                    {rule.pattern}
                  </span>
                  <MatchedRuleWords tokens={ruleTokens} slotClass={slotClass} />
                </RuleSlotRow>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (useStaticSimpleForLegacy) {
    const targetLangs = hasVisibleLangs ? visibleLangs : (["fi"] as const);

    return (
      <div className="space-y-3">
        {targetLangs.map((lang) => (
          <div key={lang} className="space-y-2.5">
            {hasVisibleLangs && visibleLangs.length > 1 && lang !== "fi" && (
              <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)]">
                {LANGUAGE_LABELS[lang].code}
              </span>
            )}
            <div className="divide-y divide-[var(--hairline)]">
              {matchedRules.map((rule, ruleIdx) => {
                const slotClass = getRuleSlotCssClass(rule.id, ruleSlotMap);
                const ruleTokens = tokensByRuleId?.get(rule.id) ?? [];
                return (
                  <RuleSlotRow
                    key={`${rule.id}::${lang}`}
                    ruleId={rule.id}
                    ruleLink={ruleLink}
                    className={`${
                      ruleIdx === 0 ? "pb-2.5" : "py-2.5 last:pb-0"
                    } px-2.5 -mx-2.5`}
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 mb-1">
                      <span className="rule-slot-label font-mono-code text-[11px] font-semibold">
                        {rule.pattern}
                      </span>
                      {ruleTokens.length > 0 && (
                        <MatchedRuleWords
                          tokens={ruleTokens}
                          slotClass={slotClass}
                        />
                      )}
                    </div>
                    <p
                      className={`text-sm leading-relaxed ${
                        lang === "en" || lang === "fi"
                          ? "text-[var(--ink-primary)]/90"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      <GrammarHighlightedText
                        text={rule.simpleRule[lang]}
                        lang={lang}
                      />
                    </p>
                  </RuleSlotRow>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {visibleLangs.map((lang) => (
        <div key={lang} className="space-y-1">
          {visibleLangs.length > 1 && (
            <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)]">
              {LANGUAGE_LABELS[lang].code}
            </span>
          )}
          <p
            className={`text-sm leading-relaxed ${
              lang === "en"
                ? "text-[var(--ink-primary)]/90"
                : "text-[var(--ink-secondary)]"
            }`}
          >
            <GrammarHighlightedText
              text={activeAnnotation.explanations[lang]}
              lang={lang}
            />
          </p>
        </div>
      ))}
    </div>
  );
}
