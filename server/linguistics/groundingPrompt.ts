import type {
  AnalyzedToken,
  SentenceLinguisticAnalysis,
} from "../../src/types/linguistics.ts";
import type { RuleEvaluationResult } from "./grammar/types.ts";

export interface SentenceGroundingInput {
  sentenceIndex: number;
  sentenceText: string;
  analysis: SentenceLinguisticAnalysis;
  ruleResults: ReadonlyArray<RuleEvaluationResult>;
}

const SKIPPED_CLOSED_WORDS = new Set(["ja", "tai", "sekä", "että", "kun", "mutta"]);

function formatCandidateCompact(cand: AnalyzedToken["candidates"][number]): string {
  const f = cand.features;
  const tagParts = [cand.partOfSpeech];
  if (f.Case) tagParts.push(f.Case);
  if (f.Number) tagParts.push(f.Number === "Plur" ? "Pl" : "Sg");
  if (f.Tense) tagParts.push(f.Tense);
  if (f.Voice) tagParts.push(f.Voice);
  if (f.VerbForm) tagParts.push(f.VerbForm);
  if (f.Participle) tagParts.push(f.Participle);
  if (f.Connegative === "Yes") tagParts.push("Conneg");
  if (f.Polarity === "Neg") tagParts.push("Neg");
  if (f.Possessive) tagParts.push(`Px${f.Possessive}`);
  return `${cand.lemma}(${tagParts.join("+")})`;
}

function formatTokenHint(tok: AnalyzedToken): string | null {
  if (tok.candidates.length === 0) {
    return null;
  }

  const first = tok.candidates[0];
  if (
    tok.candidates.length === 1 &&
    SKIPPED_CLOSED_WORDS.has(first.lemma.toLowerCase()) &&
    !first.features.Case &&
    !first.features.Polarity
  ) {
    return null;
  }

  if (tok.candidates.length === 1) {
    const f = first.features;
    // Flag common LLM hallucination traps explicitly
    if (f.Connegative === "Yes" && f.Voice === "Act") {
      return `${tok.text}=${first.lemma}(VERB+Act+Conneg,NOT-Pass)`;
    }
    if (f.VerbForm === "Part" && f.Participle === "past_active" && f.Possessive) {
      return `${tok.text}=${first.lemma}(VERB+PastPart+Px${f.Possessive},NOT-3Inf)`;
    }
    if (first.partOfSpeech !== "VERB" && f.Possessive && f.Case === "Nom") {
      return `${tok.text}=${first.lemma}(${first.partOfSpeech}+Nom/Gen+Px${f.Possessive},NOT-Par)`;
    }
    return `${tok.text}=${formatCandidateCompact(first)}`;
  }

  // Preserve ambiguity compactly up to 2 distinct readings
  const uniqueCompact = Array.from(
    new Set(tok.candidates.map(formatCandidateCompact))
  ).slice(0, 2);
  return `${tok.text}=[${uniqueCompact.join("|")}]`;
}

export function buildSentenceGroundingBrief(
  input: SentenceGroundingInput
): string {
  const tokenHints = input.analysis.tokens
    .map(formatTokenHint)
    .filter((h): h is string => Boolean(h));

  const matchedRules = input.ruleResults
    .filter((r) => r.state === "matched")
    .map((r) => {
      const targetWords = r.bindings.map((b) => b.text).join(" ");
      return `${r.label}("${targetWords}")`;
    });

  if (tokenHints.length === 0 && matchedRules.length === 0) {
    return "";
  }

  const parts: string[] = [];
  if (matchedRules.length > 0) {
    parts.push(`Rules: ${matchedRules.join(", ")}`);
  }
  if (tokenHints.length > 0) {
    parts.push(`Morph: ${tokenHints.join("; ")}`);
  }

  return `[S${input.sentenceIndex} FST]: ${parts.join(" | ")}`;
}

export function buildArticleGroundingPromptBlock(
  sentences: ReadonlyArray<SentenceGroundingInput>
): string {
  const lines = sentences
    .map(buildSentenceGroundingBrief)
    .filter((line) => line.length > 0);

  if (lines.length === 0) return "";
  return `Verified Finnish morphology hints (use to avoid case/voice/lemma errors while preserving natural phrase boundaries):\n${lines.join("\n")}`;
}
