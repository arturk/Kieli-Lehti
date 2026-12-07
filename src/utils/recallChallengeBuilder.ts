import { CORE_WORD_GLOSS_POOL } from "../data/beginnerStarterData";
import {
  STATIC_GRAMMAR_RULE_BY_ID,
  type CanonicalGrammarRuleId,
} from "../data/grammarScopeRules";
import type { SupportedLocale } from "../i18n/types";
import type { ReviewCardViewModel } from "../types/flashcards";
import { splitPhraseIntoMorphemes } from "./morphemeSplitter";

export interface RecallChallengeOption {
  ruleId: string;
  label: string;
  hint: string;
  isCorrect: boolean;
}

export interface RecallChallenge {
  mode: "cloze" | "scope" | "meaning";
  maskedPrompt: string;
  correctRuleId: string;
  options: RecallChallengeOption[];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: ReadonlyArray<T>, seedKey: string): T[] {
  const arr = [...items];
  let state = hashSeed(seedKey) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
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

      const options = selectChallengeScopeRules(
        targetMatch.scope.rules,
        targetRuleId
      ).map((sibling) => ({
        ruleId: sibling.id,
        label: sibling.pattern,
        hint: sibling.shortContrast[locale],
        isCorrect: sibling.id === targetRuleId,
      }));

      return {
        mode: "cloze",
        maskedPrompt,
        correctRuleId: targetRuleId,
        options: deterministicShuffle(options, `${params.promptFi}::${targetRuleId}`),
      };
    }
  }

  const primaryRuleId = ruleIds[0];
  const primaryMatch = STATIC_GRAMMAR_RULE_BY_ID.get(primaryRuleId);

  if (!primaryMatch || primaryMatch.scope.rules.length < 2) {
    return null;
  }

  const options = selectChallengeScopeRules(
    primaryMatch.scope.rules,
    primaryRuleId
  ).map((sibling) => ({
    ruleId: sibling.id,
    label: sibling.shortName[locale],
    hint: sibling.shortContrast[locale],
    isCorrect: sibling.id === primaryRuleId,
  }));

  return {
    mode: "scope",
    maskedPrompt: params.promptFi,
    correctRuleId: primaryRuleId,
    options: deterministicShuffle(options, `${params.promptFi}::${primaryRuleId}`),
  };
}

export function buildVocabRecallChallenge(
  card: ReviewCardViewModel,
  candidateCards: ReadonlyArray<ReviewCardViewModel>,
  locale: SupportedLocale
): RecallChallenge | null {
  const lang = locale === "ru" ? "ru" : "en";
  const correctLabel = (card.glosses[lang] || card.glosses.en || card.glosses.ru).trim();
  if (!correctLabel) return null;

  const seenLabels = new Set<string>([correctLabel.toLowerCase()]);
  const distractors: RecallChallengeOption[] = [];

  const shuffledDeckCandidates = deterministicShuffle(
    candidateCards.filter(
      (c) => c.kind === "vocabulary" && c.id !== card.id
    ),
    card.id
  );

  for (const candidate of shuffledDeckCandidates) {
    if (distractors.length >= 3) break;
    const label = (
      candidate.glosses[lang] ||
      candidate.glosses.en ||
      candidate.glosses.ru
    ).trim();
    if (!label || seenLabels.has(label.toLowerCase())) continue;
    seenLabels.add(label.toLowerCase());
    distractors.push({
      ruleId: `opt::${candidate.id}`,
      label,
      hint: "",
      isCorrect: false,
    });
  }

  if (distractors.length < 3) {
    const shuffledPool = deterministicShuffle(CORE_WORD_GLOSS_POOL, `${card.id}::pool`);
    for (const item of shuffledPool) {
      if (distractors.length >= 3) break;
      if (item.lemma.toLowerCase() === card.promptFi.toLowerCase()) continue;
      const label = (item.glosses[lang] || item.glosses.en).trim();
      if (!label || seenLabels.has(label.toLowerCase())) continue;
      seenLabels.add(label.toLowerCase());
      distractors.push({
        ruleId: `pool::${item.lemma}`,
        label,
        hint: "",
        isCorrect: false,
      });
    }
  }

  if (distractors.length === 0) return null;

  const allOptions: RecallChallengeOption[] = [
    {
      ruleId: `correct::${card.id}`,
      label: correctLabel,
      hint: "",
      isCorrect: true,
    },
    ...distractors,
  ];

  return {
    mode: "meaning",
    maskedPrompt: card.promptFi,
    correctRuleId: `correct::${card.id}`,
    options: deterministicShuffle(allOptions, `${card.id}::${locale}`),
  };
}
