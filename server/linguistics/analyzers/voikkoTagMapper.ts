import type { MorphCandidate } from "../../../src/types/linguistics.ts";

export type VoikkoRawAttributes = Record<string, string>;

const VOIKKO_CASE_TO_UD: Record<string, string> = {
  nimento: "Nom",
  omanto: "Gen",
  osanto: "Par",
  sisaolento: "Ine",
  sisaeronto: "Ela",
  sisatulento: "Ill",
  ulkoolento: "Ade",
  ulkoeronto: "Abl",
  ulkotulento: "All",
  olento: "Ess",
  tulento: "Tra",
  vajanto: "Abe",
  seuranto: "Com",
  keinonto: "Ins",
  kerrontosti: "Adv",
};

const VOIKKO_CLASS_TO_POS: Record<string, string> = {
  nimisana: "NOUN",
  laatusana: "ADJ",
  teonsana: "VERB",
  seikkasana: "ADV",
  asemosana: "PRON",
  lukusana: "NUM",
  sidesana: "CCONJ",
  suhdesana: "ADP",
  huudahdussana: "INTJ",
  kieltosana: "AUX",
  etunimi: "PROPN",
  sukunimi: "PROPN",
  paikannimi: "PROPN",
  nimi: "PROPN",
  lyhenne: "PROPN",
  etuliite: "X",
};

/**
 * Maps a single Voikko morphological reading into Kieli & Lehti's canonical
 * `MorphCandidate` shape, preserving raw ambiguity and compound metadata without
 * inventing synthetic confidence values.
 */
export function mapVoikkoAttributesToCandidate(
  raw: VoikkoRawAttributes
): MorphCandidate | null {
  const baseform = (raw.BASEFORM ?? "").replace(/=/g, "").trim();
  if (!baseform) return null;

  const voikkoClass = (raw.CLASS ?? "").trim();
  const partOfSpeech = VOIKKO_CLASS_TO_POS[voikkoClass] ?? (voikkoClass || "X");
  const features: Record<string, string> = {};

  if (voikkoClass) {
    features.VoikkoClass = voikkoClass;
  }

  if (raw.SIJAMUOTO && VOIKKO_CASE_TO_UD[raw.SIJAMUOTO]) {
    features.Case = VOIKKO_CASE_TO_UD[raw.SIJAMUOTO];
  } else if (raw.SIJAMUOTO) {
    features.VoikkoCase = raw.SIJAMUOTO;
  }

  if (raw.NUMBER === "singular") features.Number = "Sing";
  if (raw.NUMBER === "plural") features.Number = "Plur";
  if (raw.POSSESSIVE) features.Possessive = raw.POSSESSIVE;
  if (raw.PERSON) features.Person = raw.PERSON;
  if (raw.COMPARISON) features.Degree = raw.COMPARISON;

  if (raw.TENSE === "present_simple") features.Tense = "Pres";
  if (raw.TENSE === "past_imperfective") features.Tense = "Past";

  if (raw.MOOD) {
    features.Mood = raw.MOOD;
  }

  if (raw.PARTICIPLE) {
    features.VerbForm = "Part";
    features.Participle = raw.PARTICIPLE;
    features.Voice = raw.PARTICIPLE === "past_passive" ? "Pass" : "Act";
  } else if (voikkoClass === "teonsana") {
    if (
      raw.MOOD === "A-infinitive" ||
      raw.MOOD === "E-infinitive" ||
      raw.MOOD === "MA-infinitive"
    ) {
      features.VerbForm = "Inf";
    } else if (raw.MOOD === "MINEN-infinitive") {
      features.VerbForm = "Vnoun";
    } else if (raw.NEGATIVE === "both" && raw.MOOD === "imperative") {
      features.Connegative = "Yes";
      features.Voice = "Act";
    } else if (raw.MOOD === "passive" || raw.PERSON === "4") {
      features.Voice = "Pass";
    } else {
      features.Voice = "Act";
    }
  } else if (voikkoClass === "kieltosana") {
    features.Polarity = "Neg";
  }

  if (raw.NEGATIVE) {
    features.Negative = raw.NEGATIVE;
  }

  if (raw.WORDBASES) {
    features.WordBases = raw.WORDBASES;
  }

  return {
    lemma: baseform,
    partOfSpeech,
    features,
  };
}

export function mapVoikkoReadingList(
  readings: ReadonlyArray<VoikkoRawAttributes>
): MorphCandidate[] {
  const candidates: MorphCandidate[] = [];
  const seenKeys = new Set<string>();

  for (const reading of readings) {
    const candidate = mapVoikkoAttributesToCandidate(reading);
    if (!candidate) continue;
    const dedupKey = JSON.stringify([
      candidate.lemma,
      candidate.partOfSpeech,
      candidate.features,
    ]);
    if (!seenKeys.has(dedupKey)) {
      seenKeys.add(dedupKey);
      candidates.push(candidate);
    }
  }

  return candidates;
}
