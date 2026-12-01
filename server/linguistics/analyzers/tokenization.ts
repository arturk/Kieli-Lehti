import type { MorphCandidate, TextSpan } from "../../../src/types/linguistics.ts";

export interface TokenOccurrence {
  id: string;
  text: string;
  span: TextSpan;
}

const FINNISH_WORD_TOKEN_RE = /[\p{L}\p{N}]+(?:[:\-][\p{L}\p{N}]+)*/gu;

const COLON_CASE_SUFFIXES: ReadonlyArray<readonly [string, string, string?]> = [
  ["ssa", "Ine", "Sing"],
  ["ssä", "Ine", "Sing"],
  ["sta", "Ela", "Sing"],
  ["stä", "Ela", "Sing"],
  ["lla", "Ade", "Sing"],
  ["llä", "Ade", "Sing"],
  ["lta", "Abl", "Sing"],
  ["ltä", "Abl", "Sing"],
  ["lle", "All", "Sing"],
  ["ksi", "Tra", "Sing"],
  ["na", "Ess", "Sing"],
  ["nä", "Ess", "Sing"],
  ["tta", "Abe", "Sing"],
  ["ttä", "Abe", "Sing"],
  ["n", "Gen", "Sing"],
  ["a", "Par", "Sing"],
  ["ä", "Par", "Sing"],
  ["ta", "Par", "Sing"],
  ["tä", "Par", "Sing"],
  ["t", "Nom", "Plur"],
];

/**
 * Deterministic UTF-16 word tokenizer yielding half-open [start, end) spans
 * matching `sentenceText.slice(start, end) === token.text`.
 */
export function tokenizeFinnishSentence(sentenceText: string): TokenOccurrence[] {
  const tokens: TokenOccurrence[] = [];
  const regex = new RegExp(FINNISH_WORD_TOKEN_RE.source, FINNISH_WORD_TOKEN_RE.flags);
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sentenceText)) !== null) {
    const text = match[0];
    const start = match.index;
    const end = start + text.length;
    if (sentenceText.slice(start, end) !== text) {
      continue;
    }
    tokens.push({
      id: `t${tokens.length}`,
      text,
      span: { start, end },
    });
  }

  return tokens;
}

/**
 * Handles colon-inflected acronyms/abbreviations and foreign brands (e.g. `AFP:n`,
 * `SpaceX:n`, `EU:ssa`) when the primary FST dictionary returns no readings.
 */
export function parseColonInflectedAbbreviation(
  surface: string
): MorphCandidate[] {
  const colonIdx = surface.indexOf(":");
  if (colonIdx <= 0 || colonIdx >= surface.length - 1) {
    return [];
  }

  const stem = surface.slice(0, colonIdx);
  const suffix = surface.slice(colonIdx + 1).toLowerCase();

  // Require an acronym/brand-like stem containing at least one letter or digit
  if (!/[\p{L}\p{N}]/u.test(stem)) {
    return [];
  }

  const candidates: MorphCandidate[] = [];
  for (const [sfx, caseTag, numberTag] of COLON_CASE_SUFFIXES) {
    if (suffix === sfx) {
      const features: Record<string, string> = {
        Case: caseTag,
        Abbr: "Yes",
      };
      if (numberTag) features.Number = numberTag;
      candidates.push({
        lemma: stem,
        partOfSpeech: "PROPN",
        features,
      });
    }
  }

  return candidates;
}
