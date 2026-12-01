import type { MorphCandidate } from "../../../src/types/linguistics.ts";

const CLOSED_CLASS_LEXICON: Record<string, MorphCandidate[]> = {
  ei: [
    {
      lemma: "ei",
      partOfSpeech: "AUX",
      features: { Polarity: "Neg", Person: "3", Number: "Sing" },
    },
  ],
  eivät: [
    {
      lemma: "ei",
      partOfSpeech: "AUX",
      features: { Polarity: "Neg", Person: "3", Number: "Plur" },
    },
  ],
  eikä: [
    {
      lemma: "ei",
      partOfSpeech: "AUX",
      features: { Polarity: "Neg", Person: "3", Number: "Sing", Clitic: "ka" },
    },
  ],
  jos: [{ lemma: "jos", partOfSpeech: "SCONJ", features: {} }],
  että: [{ lemma: "että", partOfSpeech: "SCONJ", features: {} }],
  kun: [{ lemma: "kun", partOfSpeech: "SCONJ", features: {} }],
  mutta: [{ lemma: "mutta", partOfSpeech: "CCONJ", features: {} }],
  sekä: [{ lemma: "sekä", partOfSpeech: "CCONJ", features: {} }],
  vaikka: [{ lemma: "vaikka", partOfSpeech: "SCONJ", features: {} }],
  mukaan: [
    {
      lemma: "mukaan",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  vastaan: [
    {
      lemma: "vastaan",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  kohtaan: [
    {
      lemma: "kohtaan",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  huolimatta: [
    {
      lemma: "huolimatta",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  kautta: [
    {
      lemma: "kautta",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  jälkeen: [
    {
      lemma: "jälkeen",
      partOfSpeech: "ADP",
      features: { AdpType: "Post" },
    },
  ],
  yli: [{ lemma: "yli", partOfSpeech: "ADP", features: { AdpType: "Prep" } }],
  on: [
    {
      lemma: "olla",
      partOfSpeech: "AUX",
      features: { Tense: "Pres", Person: "3", Number: "Sing", Voice: "Act" },
    },
  ],
  ole: [
    {
      lemma: "olla",
      partOfSpeech: "AUX",
      features: { Connegative: "Yes", Voice: "Act" },
    },
  ],
  ollut: [
    {
      lemma: "olla",
      partOfSpeech: "AUX",
      features: { VerbForm: "Part", Tense: "Past", Voice: "Act" },
    },
  ],
  oli: [
    {
      lemma: "olla",
      partOfSpeech: "AUX",
      features: { Tense: "Past", Person: "3", Number: "Sing", Voice: "Act" },
    },
  ],
  voi: [
    {
      lemma: "voida",
      partOfSpeech: "AUX",
      features: { Tense: "Pres", Person: "3", Number: "Sing", Voice: "Act" },
    },
  ],
};

const COLON_CASE_SUFFIXES: Array<[string, string]> = [
  ["ssa", "Ine"],
  ["ssä", "Ine"],
  ["sta", "Ela"],
  ["stä", "Ela"],
  ["lla", "Ade"],
  ["llä", "Ade"],
  ["lta", "Abl"],
  ["ltä", "Abl"],
  ["lle", "All"],
  ["ksi", "Tra"],
  ["na", "Ess"],
  ["nä", "Ess"],
  ["n", "Gen"],
  ["a", "Par"],
  ["ä", "Par"],
];

/**
 * Zero-dependency pure TypeScript suffix/closed-class morphological baseline.
 * Used in US-003 purely as a control baseline to measure FST improvement.
 */
export function analyzeWithTsBaseline(surface: string): MorphCandidate[] {
  const trimmed = surface.trim();
  if (!trimmed) return [];
  if (/^\d+([.,+=\-–/:]\d+)*$/.test(trimmed)) {
    return [
      {
        lemma: trimmed,
        partOfSpeech: "NUM",
        features: { NumType: "Card" },
      },
    ];
  }

  const lower = trimmed.toLowerCase();
  const closed = CLOSED_CLASS_LEXICON[lower];
  if (closed) {
    return closed.map((c) => ({ ...c, features: { ...c.features } }));
  }

  // Colon-inflected abbreviations/acronyms (e.g. AFP:n)
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 0 && colonIdx < trimmed.length - 1) {
    const stem = trimmed.slice(0, colonIdx);
    const suffix = trimmed.slice(colonIdx + 1).toLowerCase();
    for (const [sfx, caseTag] of COLON_CASE_SUFFIXES) {
      if (suffix === sfx) {
        return [
          {
            lemma: stem,
            partOfSpeech: "PROPN",
            features: { Case: caseTag, Number: "Sing", Abbr: "Yes" },
          },
        ];
      }
    }
  }

  const candidates: MorphCandidate[] = [];

  // Possessive suffix -nsa / -nsä (ambiguous between Gen Sg / Nom Sg / Nom Pl)
  if (/(nsa|nsä)$/i.test(lower) && lower.length > 5) {
    const stem = lower.slice(0, -3);
    candidates.push(
      {
        lemma: stem,
        partOfSpeech: "NOUN",
        features: { Case: "Gen", Number: "Sing", Possessive: "3" },
      },
      {
        lemma: stem,
        partOfSpeech: "NOUN",
        features: { Case: "Nom", Number: "Plur", Possessive: "3" },
      }
    );
  }

  // Passive participle -ttu / -tty / -tu / -ty
  if (/(ttu|tty|tu|ty)$/i.test(lower) && lower.length > 4) {
    candidates.push({
      lemma: lower,
      partOfSpeech: "VERB",
      features: { VerbForm: "Part", Voice: "Pass" },
    });
  }

  // Active past participle -nut / -nyt / -neet
  if (/(nut|nyt|neet)$/i.test(lower) && lower.length > 4) {
    candidates.push({
      lemma: lower,
      partOfSpeech: "VERB",
      features: { VerbForm: "Part", Voice: "Act", Tense: "Past" },
    });
  }

  // Local and oblique nominal suffixes (approximate without stem alternation)
  const suffixRules: Array<{
    re: RegExp;
    cut: number;
    add?: string;
    caseTag: string;
    number?: string;
  }> = [
    { re: /(issa|issä)$/i, cut: 4, caseTag: "Ine", number: "Plur" },
    { re: /(ssa|ssä)$/i, cut: 3, caseTag: "Ine", number: "Sing" },
    { re: /(ista|istä)$/i, cut: 4, caseTag: "Ela", number: "Plur" },
    { re: /(sta|stä)$/i, cut: 3, caseTag: "Ela", number: "Sing" },
    { re: /(illa|illä)$/i, cut: 4, caseTag: "Ade", number: "Plur" },
    { re: /(lla|llä)$/i, cut: 3, caseTag: "Ade", number: "Sing" },
    { re: /(ilta|iltä)$/i, cut: 4, caseTag: "Abl", number: "Plur" },
    { re: /(lta|ltä)$/i, cut: 3, caseTag: "Abl", number: "Sing" },
    { re: /(ille)$/i, cut: 4, caseTag: "All", number: "Plur" },
    { re: /(lle)$/i, cut: 3, caseTag: "All", number: "Sing" },
    { re: /(ksi)$/i, cut: 3, caseTag: "Tra", number: "Sing" },
    { re: /(seen|siin)$/i, cut: 4, caseTag: "Ill" },
    { re: /(ta|tä)$/i, cut: 2, caseTag: "Par", number: "Sing" },
    { re: /(ja|jä)$/i, cut: 2, caseTag: "Par", number: "Plur" },
    { re: /n$/i, cut: 1, caseTag: "Gen", number: "Sing" },
    { re: /t$/i, cut: 1, caseTag: "Nom", number: "Plur" },
  ];

  for (const rule of suffixRules) {
    if (rule.re.test(lower) && lower.length - rule.cut >= 3) {
      const stem = lower.slice(0, -rule.cut) + (rule.add ?? "");
      const features: Record<string, string> = { Case: rule.caseTag };
      if (rule.number) features.Number = rule.number;
      candidates.push({
        lemma: stem,
        partOfSpeech: "NOUN",
        features,
      });
    }
  }

  return candidates;
}
