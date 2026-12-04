import type { ReactNode } from "react";
import type { CanonicalGrammarRuleId } from "../../data/grammarScopeRules";
import {
  getRuleSlotCssClass,
  type RuleLinkState,
} from "../../utils/grammarVisualSignature";

interface RuleSlotRowProps {
  ruleId: CanonicalGrammarRuleId;
  ruleLink?: RuleLinkState;
  className: string;
  children: ReactNode;
}

export function RuleSlotRow({
  ruleId,
  ruleLink,
  className,
  children,
}: RuleSlotRowProps) {
  const slotClass = getRuleSlotCssClass(ruleId, ruleLink?.ruleSlotMap);
  const hoveredRuleId = ruleLink?.hoveredRuleId ?? null;
  const onHoverRuleId = ruleLink?.onHoverRuleId;
  const isHighlighted = hoveredRuleId === ruleId;
  const isDimmed = hoveredRuleId != null && hoveredRuleId !== ruleId;

  return (
    <div
      tabIndex={onHoverRuleId ? 0 : undefined}
      onMouseEnter={() => onHoverRuleId?.(ruleId)}
      onMouseLeave={() => onHoverRuleId?.(null)}
      onFocus={() => onHoverRuleId?.(ruleId)}
      onBlur={() => onHoverRuleId?.(null)}
      className={`${className} rounded-md transition-all duration-150 ${slotClass} ${
        isHighlighted ? "rule-slot-card-active" : ""
      } ${isDimmed ? "opacity-45" : "opacity-100"} ${
        onHoverRuleId ? "cursor-pointer" : ""
      }`}
    >
      {children}
    </div>
  );
}
