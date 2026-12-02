import type {
  AnalyzedToken,
  MorphCandidate,
  SentenceLinguisticAnalysis,
} from "../../../src/types/linguistics.ts";
import type { VocabMorphologyResolution } from "./types.ts";

const CASE_UD_TO_FI: Record<string, string> = {
  Nom: "nominatiivi",
  Gen: "genetiivi",
  Par: "partitiivi",
  Ine: "inessiivi",
  Ela: "elatiivi",
  Ill: "illatiivi",
  Ade: "adessiivi",
  Abl: "ablatiivi",
  All: "allatiivi",
  Ess: "essiivi",
  Tra: "translatiivi",
  Abe: "abessiivi",
  Com: "komitatiivi",
  Ins: "instruktiivi",
};

const POS_UD_TO_FI: Record<string, string> = {
  NOUN: "substantiivi",
  PROPN: "erisnimi",
  VERB: "verbi",
  AUX: "verbi",
  ADJ: "adjektiivi",
  ADV: "adverbi",
  ADP: "postpositio",
  PRON: "pronomini",
  NUM: "lukusana",
  CCONJ: "konjunktio",
  SCONJ: "konjunktio",
  INTJ: "interjektio",
};

export function mapPosToFinnish(pos: string): string {
  return POS_UD_TO_FI[pos] ?? pos.toLowerCase();
}

export function areFinnishPosCompatible(expectedFiPos: string, actualFiPos: string): boolean {
  const exp = expectedFiPos.trim().toLowerCase();
  const act = actualFiPos.trim().toLowerCase();
  if (exp === act) return true;
  // Proper nouns are commonly listed as substantiivi in learner lexicons
  if (
    (exp === "erisnimi" && act === "substantiivi") ||
    (exp === "substantiivi" && act === "erisnimi")
  ) {
    return true;
  }
  return false;
}

function inferPossessiveSuffixDisplay(surface: string, possessiveTag?: string): string {
  if (!possessiveTag) return "";
  const lower = surface.toLowerCase();
  if (possessiveTag === "3") {
    if (lower.endsWith("nsä")) return "-nsä";
    if (lower.endsWith("nsa")) return "-nsa";
    if (lower.endsWith("än")) return "-än";
    if (lower.endsWith("an")) return "-an";
    if (lower.endsWith("en")) return "-en";
    if (lower.endsWith("on")) return "-on";
    if (lower.endsWith("ön")) return "-ön";
    if (lower.endsWith("un")) return "-un";
    if (lower.endsWith("yn")) return "-yn";
    return "-nsa/-nsä";
  }
  if (possessiveTag === "1s") return "-ni";
  if (possessiveTag === "2s") return "-si";
  if (possessiveTag === "1p") return "-mme";
  if (possessiveTag === "2p") return "-nne";
  return `-${possessiveTag}`;
}

function normalizeTokenText(raw: string): string {
  return raw
    .trim()
    .replace(/^[\s.,!?;:"'()[\]–—«»]+|[\s.,!?;:"'()[\]–—«»]+$/g, "")
    .toLowerCase();
}

export function findMatchingTokenInSentence(
  tokens: ReadonlyArray<AnalyzedToken>,
  formInArticle: string
): AnalyzedToken | undefined {
  const target = normalizeTokenText(formInArticle);
  if (!target) return undefined;

  const exact = tokens.find((t) => t.text.toLowerCase() === target);
  if (exact) return exact;

  return tokens.find((t) => normalizeTokenText(t.text) === target);
}

export function buildMorphologyNoteFromCandidate(
  surface: string,
  candidate: MorphCandidate
): string {
  const f = candidate.features;
  const possLabel = inferPossessiveSuffixDisplay(surface, f.Possessive);
  const numPrefix =
    f.Number === "Plur" ? "mon." : f.Number === "Sing" ? "yks." : "";
  const caseName = f.Case ? CASE_UD_TO_FI[f.Case] ?? f.Case.toLowerCase() : "";

  if (candidate.partOfSpeech === "VERB" || candidate.partOfSpeech === "AUX") {
    if (f.Polarity === "Neg") {
      return `kieltoverbi (${surface})`;
    }
    if (f.Connegative === "Yes" || (f.Negative === "both" && f.Voice === "Act")) {
      return `kieltomuoto, aktiivin preesens (${surface})`;
    }
    if (f.VerbForm === "Part") {
      const partDesc =
        f.Participle === "past_active"
          ? "aktiivin 2. partisiippi"
          : f.Participle === "past_passive"
            ? "passiivin 2. partisiippi"
            : f.Participle === "present_active"
              ? "aktiivin 1. partisiippi"
              : f.Participle === "present_passive"
                ? "passiivin 1. partisiippi"
                : "partisiippi";
      return possLabel
        ? `${partDesc} + possessiivisuffiksi ${possLabel} (${surface})`
        : `${partDesc} (${surface})`;
    }
    if (f.VerbForm === "Inf") {
      const infName =
        f.Mood === "E-infinitive"
          ? "E-infinitiivi"
          : f.Mood === "MA-infinitive"
            ? "MA-infinitiivi"
            : "A-infinitiivi";
      return caseName
        ? `${infName} (${caseName}) (${surface})`
        : `${infName} (${surface})`;
    }

    const moodOrTense =
      f.Mood === "conditional"
        ? "konditionaali"
        : f.Mood === "imperative"
          ? "imperatiivi"
          : f.Tense === "Past"
            ? "imperfekti"
            : "preesens";
    if (f.Voice === "Pass") {
      return `passiivin ${moodOrTense} (${surface})`;
    }
    const personPart = f.Person ? `${f.Person}. pers.` : "";
    const numWord =
      f.Number === "Plur" ? "mon." : f.Number === "Sing" ? "yks." : "";
    const prefix = [personPart, numWord, moodOrTense].filter(Boolean).join(" ");
    return `${prefix || "aktiivi"} (${surface})`;
  }

  // Voikko mor-standard collapses Nom/Sg, Gen/Sg, and Nom/Pl before -nsa/-nsä onto Case=Nom
  if (f.Possessive && f.Case === "Nom") {
    return `nom./gen. + possessiivisuffiksi ${possLabel} (${surface})`;
  }

  if (caseName) {
    const baseDesc = [numPrefix, caseName].filter(Boolean).join(" ");
    return possLabel
      ? `${baseDesc} + possessiivisuffiksi ${possLabel} (${surface})`
      : `${baseDesc} (${surface})`;
  }

  if (candidate.partOfSpeech === "ADV") {
    return `adverbi (${surface})`;
  }

  if (candidate.partOfSpeech === "ADP") {
    return `postpositio (${surface})`;
  }

  return `${mapPosToFinnish(candidate.partOfSpeech)} (${surface})`;
}

function collectSharedFeatures(
  candidates: ReadonlyArray<MorphCandidate>
): Record<string, string> {
  if (candidates.length === 0) return {};
  const shared: Record<string, string> = {};
  const firstFeatures = candidates[0].features;

  for (const [key, value] of Object.entries(firstFeatures)) {
    if (key === "WordBases" || key === "VoikkoClass") continue;
    if (candidates.every((c) => c.features[key] === value)) {
      shared[key] = value;
    }
  }
  return shared;
}

export function resolveVocabMorphology(
  sentence: SentenceLinguisticAnalysis,
  formInArticle: string
): VocabMorphologyResolution {
  const matchedToken = findMatchingTokenInSentence(sentence.tokens, formInArticle);
  if (!matchedToken || matchedToken.candidates.length === 0) {
    return {
      formInArticle,
      matchedToken,
      status: "unsupported",
      sharedFeatures: {},
      candidates: matchedToken?.candidates ?? [],
      diagnostics: [
        matchedToken
          ? `Token "${matchedToken.text}" has no FST candidates.`
          : `Form "${formInArticle}" was not found as a single token in sentence ${sentence.sentenceId}.`,
      ],
    };
  }

  const cands = matchedToken.candidates;
  const uniqueLemmas = Array.from(new Set(cands.map((c) => c.lemma)));
  const uniqueFiPos = Array.from(new Set(cands.map((c) => mapPosToFinnish(c.partOfSpeech))));
  const sharedFeatures = collectSharedFeatures(cands);

  const sharedLemma = uniqueLemmas.length === 1 ? uniqueLemmas[0] : undefined;
  const sharedPos = uniqueFiPos.length === 1 ? uniqueFiPos[0] : undefined;

  if (cands.length === 1) {
    const only = cands[0];
    return {
      formInArticle,
      matchedToken,
      status: "matched",
      lemma: only.lemma,
      partOfSpeech: mapPosToFinnish(only.partOfSpeech),
      morphologyNote: buildMorphologyNoteFromCandidate(matchedToken.text, only),
      sharedFeatures,
      candidates: cands,
      diagnostics: ["Unambiguous FST morphological analysis."],
    };
  }

  // Multiple FST candidates exist -> preserve uncertainty; only expose shared unambiguous lemma/POS
  const sharedNote =
    sharedFeatures.Possessive && cands.every((c) => c.partOfSpeech === "NOUN")
      ? `omistusliite ${inferPossessiveSuffixDisplay(matchedToken.text, sharedFeatures.Possessive)} (${matchedToken.text})`
      : undefined;

  return {
    formInArticle,
    matchedToken,
    status: "ambiguous",
    lemma: sharedLemma,
    partOfSpeech: sharedPos,
    morphologyNote: sharedNote,
    sharedFeatures,
    candidates: cands,
    diagnostics: [
      `Ambiguous across ${cands.length} FST candidate(s): ${cands
        .map((c) => `${c.lemma}:${c.partOfSpeech}:${c.features.Case ?? c.features.Mood ?? "-"}`)
        .join(", ")}.`,
    ],
  };
}
