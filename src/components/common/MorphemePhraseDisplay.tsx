import { Fragment } from "react";
import type { CanonicalGrammarRuleId } from "../../data/grammarScopeRules";
import { getRuleSlotCssClass } from "../../utils/grammarVisualSignature";
import type { MorphemeTokenSplit } from "../../utils/morphemeSplitter";

interface MorphemeTokenUnitProps {
  token: MorphemeTokenSplit;
  showSplitDot: boolean;
}

function MorphemeTokenUnit({ token, showSplitDot }: MorphemeTokenUnitProps) {
  if (token.ending) {
    return (
      <>
        <span>{token.stem}</span>
        {showSplitDot && (
          <span aria-hidden="true" className="morpheme-split-dot">
            ·
          </span>
        )}
        <span className="morpheme-ending-chip">{token.ending}</span>
      </>
    );
  }

  return <span className="morpheme-trigger-word">{token.rawToken}</span>;
}

interface MorphemePhraseDisplayProps {
  tokens: ReadonlyArray<MorphemeTokenSplit>;
  fallback: string;
  ruleSlotMap?: ReadonlyMap<CanonicalGrammarRuleId, number>;
  highlightedRuleId?: CanonicalGrammarRuleId | null;
  onHoverRuleId?: (ruleId: CanonicalGrammarRuleId | null) => void;
  showSplitDot?: boolean;
}

export function MorphemePhraseDisplay({
  tokens,
  fallback,
  ruleSlotMap,
  highlightedRuleId,
  onHoverRuleId,
  showSplitDot = false,
}: MorphemePhraseDisplayProps) {
  if (tokens.length === 0) {
    return <>{fallback}</>;
  }

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.isWhitespace) {
          return <Fragment key={idx}>{tok.rawToken}</Fragment>;
        }

        const ruleId = tok.matchedRuleId;
        const slotClass = getRuleSlotCssClass(ruleId, ruleSlotMap);
        const isMatched = highlightedRuleId != null && ruleId === highlightedRuleId;
        const isDimmed = highlightedRuleId != null && ruleId !== highlightedRuleId;
        const isLinked = Boolean(tok.ending || (tok.isTriggerWord && ruleId));

        if (!isLinked) {
          return (
            <span
              key={idx}
              className={`transition-opacity duration-150 ${
                isDimmed ? "opacity-40" : "opacity-100"
              }`}
            >
              {tok.rawToken}
            </span>
          );
        }

        const interactive = Boolean(ruleId && onHoverRuleId);
        const hoverProps = interactive
          ? {
              tabIndex: 0,
              onMouseEnter: () => onHoverRuleId?.(ruleId),
              onMouseLeave: () => onHoverRuleId?.(null),
              onFocus: () => onHoverRuleId?.(ruleId),
              onBlur: () => onHoverRuleId?.(null),
            }
          : {};

        return (
          <span
            key={idx}
            className={`morpheme-word-group inline-block whitespace-nowrap ${slotClass} ${
              isMatched ? "is-rule-highlighted" : isDimmed ? "is-rule-dimmed" : ""
            } ${
              interactive
                ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] rounded"
                : ""
            }`}
            {...hoverProps}
          >
            <MorphemeTokenUnit token={tok} showSplitDot={showSplitDot} />
          </span>
        );
      })}
    </>
  );
}

interface MatchedRuleWordsProps {
  tokens: ReadonlyArray<MorphemeTokenSplit>;
  slotClass: string;
}

export function MatchedRuleWords({ tokens, slotClass }: MatchedRuleWordsProps) {
  if (tokens.length === 0) return null;

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-1 ${slotClass}`}>
      {tokens.map((tok, idx) => (
        <span
          key={`${tok.rawToken}-${idx}`}
          className="font-serif-editorial text-[14px] font-semibold text-[var(--ink-primary)] whitespace-nowrap"
        >
          <MorphemeTokenUnit token={tok} showSplitDot />
        </span>
      ))}
    </span>
  );
}
