import {
  STATIC_GRAMMAR_RULE_BY_ID,
  type CanonicalGrammarRuleId,
} from "../data/grammarScopeRules";
import type { SupportedLocale } from "../i18n/types";
import { splitPhraseIntoMorphemes } from "./morphemeSplitter";

export interface RecallChallengeOption {
  ruleId: CanonicalGrammarRuleId;
  label: string;
  hint: string;
  isCorrect: boolean;
}

export interface RecallChallenge {
  mode: "cloze" | "scope";
  maskedPrompt: string;
  correctRuleId: CanonicalGrammarRuleId;
  options: RecallChallengeOption[];
}

function selectChallengeScopeRules<
  T extends { id: CanonicalGrammarRuleId },
>(rules: ReadonlyArray<T>, correctRuleId: CanonicalGrammarRuleId, maxOptions = 4): T[] {
  if (rules.length <= maxOptions) {
    return [...rules];
  }
  const selected = new Set<CanonicalGrammarRuleId>([correctRuleId]);
  for (const r of rules) {
    if (selected.size >= maxOptions) break;
    selected.add(r.id);
  }
  return rules.filter((r) => selected.has(r.id));
}

export function buildRecallChallenge(
  params: {
    promptFi: string;
    ruleIds?: ReadonlyArray<CanonicalGrammarRuleId>;
  },
  locale: SupportedLocale
): RecallChallenge | null {
  const ruleIds = params.ruleIds ?? [];
  if (ruleIds.length === 0) return null;

  const tokens = splitPhraseIntoMorphemes(params.promptFi, ruleIds);
  const splitTokenIdx = tokens.findIndex(
    (tok) =>
      !tok.isWhitespace &&
      tok.matchedRuleId !== null &&
      tok.stem.length >= 2 &&
      tok.ending.length >= 1
  );

  if (splitTokenIdx >= 0) {
    const targetToken = tokens[splitTokenIdx];
    const targetRuleId = targetToken.matchedRuleId!;
    const targetMatch = STATIC_GRAMMAR_RULE_BY_ID.get(targetRuleId);

    if (targetMatch && targetMatch.scope.rules.length >= 2) {
      const maskedPrompt = tokens
        .map((tok, idx) =>
          idx === splitTokenIdx ? `${tok.stem}___` : tok.rawToken
        )
        .join("");

      return {
        mode: "cloze",
        maskedPrompt,
        correctRuleId: targetRuleId,
        options: selectChallengeScopeRules(
          targetMatch.scope.rules,
          targetRuleId
        ).map((sibling) => ({
          ruleId: sibling.id,
          label: sibling.pattern,
          hint: sibling.shortContrast[locale],
          isCorrect: sibling.id === targetRuleId,
        })),
      };
    }
  }

  const primaryRuleId = ruleIds[0];
  const primaryMatch = STATIC_GRAMMAR_RULE_BY_ID.get(primaryRuleId);

  if (!primaryMatch || primaryMatch.scope.rules.length < 2) {
    return null;
  }

  return {
    mode: "scope",
    maskedPrompt: params.promptFi,
    correctRuleId: primaryRuleId,
    options: selectChallengeScopeRules(
      primaryMatch.scope.rules,
      primaryRuleId
    ).map((sibling) => ({
      ruleId: sibling.id,
      label: sibling.shortName[locale],
      hint: sibling.shortContrast[locale],
      isCorrect: sibling.id === primaryRuleId,
    })),
  };
}
