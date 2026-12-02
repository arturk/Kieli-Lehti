import type {
  AnalyzedToken,
  MorphCandidate,
  SentenceLinguisticAnalysis,
  TextSpan,
} from "../../../src/types/linguistics.ts";
import {
  RULE_SET_VERSION,
  type GrammarRuleDefinition,
  type RuleEvaluationResult,
  type RuleExampleFixture,
  type RuleMatchBinding,
} from "./types.ts";

const NOMINAL_POS = new Set(["NOUN", "PROPN", "ADJ", "PRON", "NUM"]);

export const GENITIVE_POSTPOSITIONS = new Set([
  "mukaan",
  "aikana",
  "ajan",
  "vuoksi",
  "kanssa",
  "johdosta",
  "lisäksi",
  "avulla",
  "takia",
  "ansiosta",
  "puolesta",
  "suhteen",
  "osalta",
  "perusteella",
  "jälkeen",
  "ennen",
  "läpi",
  "kautta",
  "takana",
  "edessä",
  "ulkopuolella",
  "sisällä",
]);

function hasAnyCandidates(sentence: SentenceLinguisticAnalysis): boolean {
  return sentence.tokens.some((tok) => tok.candidates.length > 0);
}

function toBinding(token: AnalyzedToken, candidate: MorphCandidate): RuleMatchBinding {
  return {
    tokenId: token.id,
    text: token.text,
    span: token.span,
    lemma: candidate.lemma,
    partOfSpeech: candidate.partOfSpeech,
    features: candidate.features,
  };
}

function mergeSpans(tokens: ReadonlyArray<AnalyzedToken>): TextSpan | undefined {
  if (tokens.length === 0) return undefined;
  let start = tokens[0].span.start;
  let end = tokens[0].span.end;
  for (const t of tokens) {
    if (t.span.start < start) start = t.span.start;
    if (t.span.end > end) end = t.span.end;
  }
  return { start, end };
}

function makeTok(
  id: string,
  sentenceText: string,
  word: string,
  candidates: MorphCandidate[],
  fromIndex = 0
): AnalyzedToken {
  const start = sentenceText.indexOf(word, fromIndex);
  if (start < 0) {
    throw new Error(`Fixture word "${word}" not found in "${sentenceText}"`);
  }
  return {
    id,
    text: word,
    span: { start, end: start + word.length },
    candidates,
  };
}

function makeLocalCaseRule(params: {
  id: string;
  label: string;
  caseTag: string;
  supportedScope: string;
  fixtures: RuleExampleFixture[];
}): GrammarRuleDefinition {
  return {
    id: params.id,
    version: "1.0.0",
    category: "case",
    label: params.label,
    supportedScope: params.supportedScope,
    exceptions: [
      `Tokens with competing non-${params.caseTag} readings yield "ambiguous" instead of forcing "${params.label}".`,
      "Tokens with empty FST candidate lists remain unsupported unless handled by an upstream colon-abbreviation rule.",
    ],
    fixtures: params.fixtures,
    evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
      if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
        return {
          ruleId: params.id,
          ruleVersion: "1.0.0",
          category: "case",
          label: params.label,
          state: "unsupported",
          bindings: [],
          diagnostics: ["Sentence has no FST morphological candidates."],
        };
      }

      const unambiguousMatches: Array<{ tok: AnalyzedToken; cand: MorphCandidate }> = [];
      const ambiguousMatches: Array<{ tok: AnalyzedToken; cand: MorphCandidate }> = [];

      for (const tok of sentence.tokens) {
        if (tok.candidates.length === 0) continue;
        const nominalCands = tok.candidates.filter(
          (c) => NOMINAL_POS.has(c.partOfSpeech) || c.features.Abbr === "Yes"
        );
        if (nominalCands.length === 0) continue;

        const matchingCase = nominalCands.filter((c) => c.features.Case === params.caseTag);
        if (matchingCase.length === 0) continue;

        const allCandsMatchCase = tok.candidates.every(
          (c) => c.features.Case === params.caseTag
        );
        if (allCandsMatchCase) {
          unambiguousMatches.push({ tok, cand: matchingCase[0] });
        } else {
          ambiguousMatches.push({ tok, cand: matchingCase[0] });
        }
      }

      if (unambiguousMatches.length > 0) {
        return {
          ruleId: params.id,
          ruleVersion: "1.0.0",
          category: "case",
          label: params.label,
          state: "matched",
          matchedSpan: mergeSpans(unambiguousMatches.map((m) => m.tok)),
          bindings: unambiguousMatches.map((m) => toBinding(m.tok, m.cand)),
          diagnostics: [
            `Matched ${unambiguousMatches.length} unambiguous ${params.caseTag} token(s).`,
          ],
        };
      }

      if (ambiguousMatches.length > 0) {
        return {
          ruleId: params.id,
          ruleVersion: "1.0.0",
          category: "case",
          label: params.label,
          state: "ambiguous",
          matchedSpan: mergeSpans(ambiguousMatches.map((m) => m.tok)),
          bindings: ambiguousMatches.map((m) => toBinding(m.tok, m.cand)),
          diagnostics: [
            `Candidate token(s) carry ${params.caseTag} alongside competing morphological readings.`,
          ],
        };
      }

      return {
        ruleId: params.id,
        ruleVersion: "1.0.0",
        category: "case",
        label: params.label,
        state: "not_applicable",
        bindings: [],
        diagnostics: [`No ${params.caseTag} candidates in sentence.`],
      };
    },
  };
}

export const elatiiviRule = makeLocalCaseRule({
  id: "fi.case.elatiivi.v1",
  label: "Elatiivi",
  caseTag: "Ela",
  supportedScope: "Unambiguous singular/plural elative nominals (-sta/-stä).",
  fixtures: [
    {
      kind: "positive",
      description: "Unambiguous singular elative noun tilanteesta",
      sentenceId: "fix-ela-pos",
      sentenceText: "Viro voi keskustella tilanteesta.",
      tokens: [
        makeTok("t0", "Viro voi keskustella tilanteesta.", "Viro", [
          { lemma: "Viro", partOfSpeech: "PROPN", features: { Case: "Nom", Number: "Sing" } },
        ]),
        makeTok("t1", "Viro voi keskustella tilanteesta.", "tilanteesta", [
          { lemma: "tilanne", partOfSpeech: "NOUN", features: { Case: "Ela", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "tilanne",
    },
    {
      kind: "negative",
      description: "Nominative/illative sentence without elative",
      sentenceId: "fix-ela-neg",
      sentenceText: "Fortier matkustaa Ruotsiin.",
      tokens: [
        makeTok("t0", "Fortier matkustaa Ruotsiin.", "Ruotsiin", [
          { lemma: "Ruotsi", partOfSpeech: "PROPN", features: { Case: "Ill", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "No FST candidates returns unsupported",
      sentenceId: "fix-ela-bnd",
      sentenceText: "Tuntematon sana.",
      tokens: [makeTok("t0", "Tuntematon sana.", "Tuntematon", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Token with competing elative noun vs adverb reading preserves ambiguity",
      sentenceId: "fix-ela-amb",
      sentenceText: "Asia selviää alusta.",
      tokens: [
        makeTok("t0", "Asia selviää alusta.", "alusta", [
          { lemma: "alku", partOfSpeech: "NOUN", features: { Case: "Ela", Number: "Sing" } },
          { lemma: "alusta", partOfSpeech: "NOUN", features: { Case: "Nom", Number: "Sing" } },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const illatiiviRule = makeLocalCaseRule({
  id: "fi.case.illatiivi.v1",
  label: "Illatiivi",
  caseTag: "Ill",
  supportedScope: "Unambiguous singular/plural illative nominals (-Vn/-hVn/-seen/-siin).",
  fixtures: [
    {
      kind: "positive",
      description: "Unambiguous illative proper noun Ruotsiin",
      sentenceId: "fix-ill-pos",
      sentenceText: "Maxime Fortier on palaamassa Ruotsiin.",
      tokens: [
        makeTok("t0", "Maxime Fortier on palaamassa Ruotsiin.", "Ruotsiin", [
          { lemma: "Ruotsi", partOfSpeech: "PROPN", features: { Case: "Ill", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "Ruotsi",
    },
    {
      kind: "negative",
      description: "Inessive form Björklövenissä does not match illative",
      sentenceId: "fix-ill-neg",
      sentenceText: "Fortier pelasi Björklövenissä.",
      tokens: [
        makeTok("t0", "Fortier pelasi Björklövenissä.", "Björklövenissä", [
          { lemma: "Björklöven", partOfSpeech: "PROPN", features: { Case: "Ine", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Empty token candidate list returns unsupported",
      sentenceId: "fix-ill-bnd",
      sentenceText: "X.",
      tokens: [makeTok("t0", "X.", "X", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Homonymous illative vs postposition/adverb candidate returns ambiguous",
      sentenceId: "fix-ill-amb",
      sentenceText: "Katsomme eteen.",
      tokens: [
        makeTok("t0", "Katsomme eteen.", "eteen", [
          { lemma: "esi", partOfSpeech: "NOUN", features: { Case: "Ill", Number: "Sing" } },
          { lemma: "eteen", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const inessiiviRule = makeLocalCaseRule({
  id: "fi.case.inessiivi.v1",
  label: "Inessiivi",
  caseTag: "Ine",
  supportedScope: "Unambiguous singular/plural inessive nominals (-ssa/-ssä).",
  fixtures: [
    {
      kind: "positive",
      description: "Plural inessive compound veneiskuissa",
      sentenceId: "fix-ine-pos",
      sentenceText: "Yhdysvaltojen veneiskuissa on kuollut ihmisiä.",
      tokens: [
        makeTok("t0", "Yhdysvaltojen veneiskuissa on kuollut ihmisiä.", "veneiskuissa", [
          { lemma: "veneisku", partOfSpeech: "NOUN", features: { Case: "Ine", Number: "Plur" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "veneisku",
    },
    {
      kind: "negative",
      description: "Adessive SaiPassa vs elative does not match when only Ade present",
      sentenceId: "fix-ine-neg",
      sentenceText: "Viime kaudella hän pelasi hyvin.",
      tokens: [
        makeTok("t0", "Viime kaudella hän pelasi hyvin.", "kaudella", [
          { lemma: "kausi", partOfSpeech: "NOUN", features: { Case: "Ade", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Colon-inflected abbreviation EU:ssa matches inessive via Abbr=Yes",
      sentenceId: "fix-ine-bnd",
      sentenceText: "Päätös tehtiin EU:ssa.",
      tokens: [
        makeTok("t0", "Päätös tehtiin EU:ssa.", "EU:ssa", [
          { lemma: "EU", partOfSpeech: "PROPN", features: { Case: "Ine", Number: "Sing", Abbr: "Yes" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "EU",
    },
    {
      kind: "ambiguous",
      description: "3rd-infinitive inessive palaamassa vs nominal candidate returns ambiguous",
      sentenceId: "fix-ine-amb",
      sentenceText: "Uutinen koski maassa olevaa asiaa.",
      tokens: [
        makeTok("t0", "Uutinen koski maassa olevaa asiaa.", "maassa", [
          { lemma: "maa", partOfSpeech: "NOUN", features: { Case: "Ine", Number: "Sing" } },
          { lemma: "maassa", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const allatiiviRule = makeLocalCaseRule({
  id: "fi.case.allatiivi.v1",
  label: "Allatiivi",
  caseTag: "All",
  supportedScope: "Unambiguous singular/plural allative nominals (-lle).",
  fixtures: [
    {
      kind: "positive",
      description: "Singular allative noun pelaajalle",
      sentenceId: "fix-all-pos",
      sentenceText: "Seurassa vapautui paikka pelaajalle.",
      tokens: [
        makeTok("t0", "Seurassa vapautui paikka pelaajalle.", "pelaajalle", [
          { lemma: "pelaaja", partOfSpeech: "NOUN", features: { Case: "All", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "pelaaja",
    },
    {
      kind: "negative",
      description: "Adessive Karibialla does not match allative",
      sentenceId: "fix-all-neg",
      sentenceText: "Vene oli Karibialla.",
      tokens: [
        makeTok("t0", "Vene oli Karibialla.", "Karibialla", [
          { lemma: "Karibia", partOfSpeech: "PROPN", features: { Case: "Ade", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Empty analysis returns unsupported",
      sentenceId: "fix-all-bnd",
      sentenceText: "Nimi.",
      tokens: [makeTok("t0", "Nimi.", "Nimi", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Token with competing All noun vs adverb returns ambiguous",
      sentenceId: "fix-all-amb",
      sentenceText: "Hän meni rannalle.",
      tokens: [
        makeTok("t0", "Hän meni rannalle.", "rannalle", [
          { lemma: "ranta", partOfSpeech: "NOUN", features: { Case: "All", Number: "Sing" } },
          { lemma: "rannalle", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const adessiiviRule = makeLocalCaseRule({
  id: "fi.case.adessiivi.v1",
  label: "Adessiivi",
  caseTag: "Ade",
  supportedScope: "Unambiguous singular/plural adessive nominals (-lla/-llä).",
  fixtures: [
    {
      kind: "positive",
      description: "Singular adessive loppusuoralla",
      sentenceId: "fix-ade-pos",
      sentenceText: "Neuvottelut ovat loppusuoralla.",
      tokens: [
        makeTok("t0", "Neuvottelut ovat loppusuoralla.", "loppusuoralla", [
          { lemma: "loppusuora", partOfSpeech: "NOUN", features: { Case: "Ade", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "loppusuora",
    },
    {
      kind: "negative",
      description: "Elative seurasta does not match adessive",
      sentenceId: "fix-ade-neg",
      sentenceText: "Hän lähtee seurasta.",
      tokens: [
        makeTok("t0", "Hän lähtee seurasta.", "seurasta", [
          { lemma: "seura", partOfSpeech: "NOUN", features: { Case: "Ela", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Unsupported when all tokens have 0 FST candidates",
      sentenceId: "fix-ade-bnd",
      sentenceText: "Tago.",
      tokens: [makeTok("t0", "Tago.", "Tago", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Competing Ade vs adverb reading yields ambiguous",
      sentenceId: "fix-ade-amb",
      sentenceText: "Olemme perillä.",
      tokens: [
        makeTok("t0", "Olemme perillä.", "perillä", [
          { lemma: "perä", partOfSpeech: "NOUN", features: { Case: "Ade", Number: "Plur" } },
          { lemma: "perillä", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const ablatiiviRule = makeLocalCaseRule({
  id: "fi.case.ablatiivi.v1",
  label: "Ablatiivi",
  caseTag: "Abl",
  supportedScope: "Unambiguous singular/plural ablative nominals (-lta/-ltä).",
  fixtures: [
    {
      kind: "positive",
      description: "Singular ablative noun asemalta",
      sentenceId: "fix-abl-pos",
      sentenceText: "Juna lähti asemalta.",
      tokens: [
        makeTok("t0", "Juna lähti asemalta.", "asemalta", [
          { lemma: "asema", partOfSpeech: "NOUN", features: { Case: "Abl", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "asema",
    },
    {
      kind: "negative",
      description: "Allative asemalle does not match ablative",
      sentenceId: "fix-abl-neg",
      sentenceText: "Juna saapui asemalle.",
      tokens: [
        makeTok("t0", "Juna saapui asemalle.", "asemalle", [
          { lemma: "asema", partOfSpeech: "NOUN", features: { Case: "All", Number: "Sing" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Unsupported when no FST candidates exist",
      sentenceId: "fix-abl-bnd",
      sentenceText: "Tuntematon.",
      tokens: [makeTok("t0", "Tuntematon.", "Tuntematon", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Word with Abl and ADV candidates preserves ambiguous state",
      sentenceId: "fix-abl-amb",
      sentenceText: "Saimme tuoreeltaan tiedon.",
      tokens: [
        makeTok("t0", "Saimme tuoreeltaan tiedon.", "tuoreeltaan", [
          { lemma: "tuore", partOfSpeech: "ADJ", features: { Case: "Abl", Number: "Sing", Possessive: "3" } },
          { lemma: "tuoreeltaan", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
});

export const postpositioGenetiiviRule: GrammarRuleDefinition = {
  id: "fi.rection.postpositio-genetiivi.v1",
  version: "1.0.0",
  category: "rection",
  label: "Postpositio + genetiivi",
  supportedScope:
    "Genitive nominal (including colon-inflected abbreviations like AFP:n) immediately followed by a genitive-governing postposition such as mukaan, aikana, vuoksi, kanssa.",
  exceptions: [
    "Partitive-governing postpositions (vastaan, kohtaan) are excluded.",
    "Prepositions preceding a genitive/partitive complement are out of scope.",
    "Adverbial uses without a preceding genitive nominal (e.g. 'tule mukaan') return not_applicable.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Colon-inflected AFP:n + mukaan",
      sentenceId: "fix-postp-pos",
      sentenceText: "Tago sanoi uutistoimisto AFP:n mukaan.",
      tokens: [
        makeTok("t0", "Tago sanoi uutistoimisto AFP:n mukaan.", "uutistoimisto", [
          { lemma: "uutistoimisto", partOfSpeech: "NOUN", features: { Case: "Nom", Number: "Sing" } },
        ]),
        makeTok("t1", "Tago sanoi uutistoimisto AFP:n mukaan.", "AFP:n", [
          { lemma: "AFP", partOfSpeech: "PROPN", features: { Case: "Gen", Number: "Sing", Abbr: "Yes" } },
        ]),
        makeTok("t2", "Tago sanoi uutistoimisto AFP:n mukaan.", "mukaan", [
          { lemma: "mukaan", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "mukaan",
    },
    {
      kind: "negative",
      description: "Partitive complement Ukrainaa + vastaan is not genitive postposition",
      sentenceId: "fix-postp-neg",
      sentenceText: "Hyökkäys Ukrainaa vastaan jatkuu.",
      tokens: [
        makeTok("t0", "Hyökkäys Ukrainaa vastaan jatkuu.", "Ukrainaa", [
          { lemma: "Ukraina", partOfSpeech: "PROPN", features: { Case: "Par", Number: "Sing" } },
        ]),
        makeTok("t1", "Hyökkäys Ukrainaa vastaan jatkuu.", "vastaan", [
          { lemma: "vastaan", partOfSpeech: "ADP", features: {} },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Standalone adverb mukaan without preceding genitive returns not_applicable",
      sentenceId: "fix-postp-bnd",
      sentenceText: "Tule mukaan.",
      tokens: [
        makeTok("t0", "Tule mukaan.", "Tule", [
          { lemma: "tulla", partOfSpeech: "VERB", features: { Mood: "imperative", Voice: "Act" } },
        ]),
        makeTok("t1", "Tule mukaan.", "mukaan", [
          { lemma: "mukaan", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "ambiguous",
      description: "Preceding token has competing Nom and Gen readings returns ambiguous",
      sentenceId: "fix-postp-amb",
      sentenceText: "Päätöksen ajan mukaan.",
      tokens: [
        makeTok("t0", "Päätöksen ajan mukaan.", "ajan", [
          { lemma: "aika", partOfSpeech: "NOUN", features: { Case: "Gen", Number: "Sing" } },
          { lemma: "ajaa", partOfSpeech: "VERB", features: { Person: "1", Number: "Sing", Tense: "Pres" } },
        ]),
        makeTok("t1", "Päätöksen ajan mukaan.", "mukaan", [
          { lemma: "mukaan", partOfSpeech: "ADV", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    const matchedPairs: Array<{ gov: AnalyzedToken; govCand: MorphCandidate; postp: AnalyzedToken; postpCand: MorphCandidate }> = [];
    const ambiguousPairs: Array<{ gov: AnalyzedToken; govCand: MorphCandidate; postp: AnalyzedToken; postpCand: MorphCandidate }> = [];

    for (let i = 1; i < sentence.tokens.length; i += 1) {
      const postpTok = sentence.tokens[i];
      const postpSurface = postpTok.text.toLowerCase();
      const postpCand = postpTok.candidates.find(
        (c) =>
          (GENITIVE_POSTPOSITIONS.has(c.lemma.toLowerCase()) ||
            GENITIVE_POSTPOSITIONS.has(postpSurface)) &&
          (c.partOfSpeech === "ADP" || c.partOfSpeech === "ADV" || c.partOfSpeech === "NOUN")
      );
      if (!postpCand || !GENITIVE_POSTPOSITIONS.has(postpSurface)) continue;

      const prevTok = sentence.tokens[i - 1];
      if (prevTok.candidates.length === 0) continue;

      const genCands = prevTok.candidates.filter((c) => c.features.Case === "Gen");
      if (genCands.length === 0) continue;

      const allPrevAreGen = prevTok.candidates.every((c) => c.features.Case === "Gen");
      if (allPrevAreGen) {
        matchedPairs.push({
          gov: prevTok,
          govCand: genCands[0],
          postp: postpTok,
          postpCand,
        });
      } else {
        ambiguousPairs.push({
          gov: prevTok,
          govCand: genCands[0],
          postp: postpTok,
          postpCand,
        });
      }
    }

    if (matchedPairs.length > 0) {
      const first = matchedPairs[0];
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "matched",
        matchedSpan: mergeSpans([first.gov, first.postp]),
        bindings: [
          toBinding(first.gov, first.govCand),
          toBinding(first.postp, first.postpCand),
        ],
        diagnostics: [
          `Matched genitive complement "${first.gov.text}" + postposition "${first.postp.text}".`,
        ],
      };
    }

    if (ambiguousPairs.length > 0) {
      const first = ambiguousPairs[0];
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "ambiguous",
        matchedSpan: mergeSpans([first.gov, first.postp]),
        bindings: [
          toBinding(first.gov, first.govCand),
          toBinding(first.postp, first.postpCand),
        ],
        diagnostics: [
          `Preceding token "${first.gov.text}" has both Gen and non-Gen readings before "${first.postp.text}".`,
        ],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No genitive + postposition pair found."],
    };
  },
};

export const partitiiviRule: GrammarRuleDefinition = {
  id: "fi.case.partitiivi.v1",
  version: "1.0.0",
  category: "case",
  label: "Partitiivi",
  supportedScope:
    "Unambiguous partitive nominals (Case=Par without possessive-suffix false positives) and numeral + partitive singular phrases (e.g. 'kolme kautta').",
  exceptions: [
    "Words carrying a possessive suffix (e.g. aggressionsa, toimensa) are never matched as partitive via -a/-ä surface heuristics.",
    "Plural nominative total objects (e.g. 'toimet', 'tehopisteet') return not_applicable.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Unambiguous partitive noun muuttumista and numeral+partitive kolme kautta",
      sentenceId: "fix-par-pos",
      sentenceText: "Voimme harkita tilanteen muuttumista.",
      tokens: [
        makeTok("t0", "Voimme harkita tilanteen muuttumista.", "muuttumista", [
          { lemma: "muuttuminen", partOfSpeech: "NOUN", features: { Case: "Par", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "muuttuminen",
    },
    {
      kind: "negative",
      description: "Plural nominative total object tehopisteet and possessive aggressionsa do not match partitive",
      sentenceId: "fix-par-neg",
      sentenceText: "Venäjä lopettaa aggressionsa ja toimet.",
      tokens: [
        makeTok("t0", "Venäjä lopettaa aggressionsa ja toimet.", "aggressionsa", [
          { lemma: "aggressio", partOfSpeech: "NOUN", features: { Case: "Nom", Number: "Sing", Possessive: "3" } },
        ]),
        makeTok("t1", "Venäjä lopettaa aggressionsa ja toimet.", "toimet", [
          { lemma: "toimi", partOfSpeech: "NOUN", features: { Case: "Nom", Number: "Plur" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Numeral > 1 disambiguates kautta (kausi Par vs ADP kautta)",
      sentenceId: "fix-par-bnd",
      sentenceText: "Fortier pelasi kolme kautta.",
      tokens: [
        makeTok("t0", "Fortier pelasi kolme kautta.", "kolme", [
          { lemma: "kolme", partOfSpeech: "NUM", features: { Case: "Nom", Number: "Sing" } },
        ]),
        makeTok("t1", "Fortier pelasi kolme kautta.", "kautta", [
          { lemma: "kausi", partOfSpeech: "NOUN", features: { Case: "Par", Number: "Sing" } },
          { lemma: "kautta", partOfSpeech: "ADP", features: {} },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "kausi",
    },
    {
      kind: "ambiguous",
      description: "Standalone kautta without numeral preserves ambiguous state",
      sentenceId: "fix-par-amb",
      sentenceText: "Tieto kulki median kautta.",
      tokens: [
        makeTok("t0", "Tieto kulki median kautta.", "median", [
          { lemma: "media", partOfSpeech: "NOUN", features: { Case: "Gen", Number: "Sing" } },
        ]),
        makeTok("t1", "Tieto kulki median kautta.", "kautta", [
          { lemma: "kausi", partOfSpeech: "NOUN", features: { Case: "Par", Number: "Sing" } },
          { lemma: "kautta", partOfSpeech: "ADP", features: {} },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    const matched: Array<{ tokens: AnalyzedToken[]; binding: RuleMatchBinding }> = [];
    const ambiguous: Array<{ tok: AnalyzedToken; cand: MorphCandidate }> = [];

    for (let i = 0; i < sentence.tokens.length; i += 1) {
      const tok = sentence.tokens[i];
      if (tok.candidates.length === 0) continue;

      const parCands = tok.candidates.filter(
        (c) =>
          (NOMINAL_POS.has(c.partOfSpeech) || c.features.Abbr === "Yes") &&
          c.features.Case === "Par"
      );
      if (parCands.length === 0) continue;

      const allPar = tok.candidates.every((c) => c.features.Case === "Par");
      if (allPar) {
        matched.push({ tokens: [tok], binding: toBinding(tok, parCands[0]) });
        continue;
      }

      // Numeral (>1 or numeric digits >= 2) immediately preceding a singular partitive noun disambiguates e.g. "kolme kautta"
      const prevTok = i > 0 ? sentence.tokens[i - 1] : undefined;
      const prevIsPluralQuantifierNumeral = Boolean(
        prevTok &&
          (prevTok.candidates.some(
            (c) => c.partOfSpeech === "NUM" && c.lemma !== "yksi"
          ) ||
            /^\d+$/.test(prevTok.text)) &&
          parCands.some((c) => c.features.Number === "Sing")
      );

      if (prevIsPluralQuantifierNumeral && prevTok) {
        const singPar = parCands.find((c) => c.features.Number === "Sing")!;
        matched.push({
          tokens: [prevTok, tok],
          binding: toBinding(tok, singPar),
        });
      } else {
        ambiguous.push({ tok, cand: parCands[0] });
      }
    }

    if (matched.length > 0) {
      const first = matched[0];
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "matched",
        matchedSpan: mergeSpans(first.tokens),
        bindings: matched.map((m) => m.binding),
        diagnostics: [`Matched ${matched.length} partitive target(s).`],
      };
    }

    if (ambiguous.length > 0) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "ambiguous",
        matchedSpan: ambiguous[0].tok.span,
        bindings: ambiguous.map((a) => toBinding(a.tok, a.cand)),
        diagnostics: [
          `Token "${ambiguous[0].tok.text}" has competing Partitiivi and non-Partitiivi readings.`,
        ],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No partitive candidates found in sentence."],
    };
  },
};

export const kieltolauseAktiiviRule: GrammarRuleDefinition = {
  id: "fi.clause.kieltolause-aktiivi.v1",
  version: "1.0.0",
  category: "clause",
  label: "Kieltolause",
  supportedScope:
    "Finnish negation verb (ei/eikä/en/et/emme/ette/eivät) paired within 1–3 tokens with an active connegative verb (e.g. 'ei avaudu').",
  exceptions: [
    "Passive negative forms (e.g. 'ei tehdä') are excluded from active Kieltolause.",
    "Elliptical negation without a connegative verb in window yields ambiguous.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Active negative connegative eikä raja avaudu",
      sentenceId: "fix-neg-pos",
      sentenceText: "Raja suljetaan, eikä raja avaudu huomenna.",
      tokens: [
        makeTok("t0", "Raja suljetaan, eikä raja avaudu huomenna.", "eikä", [
          { lemma: "ei", partOfSpeech: "AUX", features: { Polarity: "Neg" } },
        ]),
        makeTok("t1", "Raja suljetaan, eikä raja avaudu huomenna.", "raja", [
          { lemma: "raja", partOfSpeech: "NOUN", features: { Case: "Nom", Number: "Sing" } },
        ]),
        makeTok("t2", "Raja suljetaan, eikä raja avaudu huomenna.", "avaudu", [
          {
            lemma: "avautua",
            partOfSpeech: "VERB",
            features: { Mood: "imperative", Voice: "Act", Connegative: "Yes", Negative: "both" },
          },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "avautua",
    },
    {
      kind: "negative",
      description: "Affirmative verb sentence has no negation",
      sentenceId: "fix-neg-neg",
      sentenceText: "Raja avautuu huomenna.",
      tokens: [
        makeTok("t0", "Raja avautuu huomenna.", "avautuu", [
          { lemma: "avautua", partOfSpeech: "VERB", features: { Mood: "indicative", Voice: "Act", Person: "3" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Passive negative 'ei tehdä' is excluded from active negation rule",
      sentenceId: "fix-neg-bnd",
      sentenceText: "Päätöstä ei tehdä tänään.",
      tokens: [
        makeTok("t0", "Päätöstä ei tehdä tänään.", "ei", [
          { lemma: "ei", partOfSpeech: "AUX", features: { Polarity: "Neg" } },
        ]),
        makeTok("t1", "Päätöstä ei tehdä tänään.", "tehdä", [
          { lemma: "tehdä", partOfSpeech: "VERB", features: { Voice: "Pass", Negative: "both" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "ambiguous",
      description: "Negation verb without nearby connegative returns ambiguous",
      sentenceId: "fix-neg-amb",
      sentenceText: "Hän sanoi ei.",
      tokens: [
        makeTok("t0", "Hän sanoi ei.", "ei", [
          { lemma: "ei", partOfSpeech: "AUX", features: { Polarity: "Neg" } },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    let sawNeg = false;
    let sawPassiveNeg = false;
    let firstNegTok: AnalyzedToken | undefined;
    let firstNegCand: MorphCandidate | undefined;

    for (let i = 0; i < sentence.tokens.length; i += 1) {
      const tok = sentence.tokens[i];
      const negCand = tok.candidates.find(
        (c) => c.lemma === "ei" || c.features.Polarity === "Neg"
      );
      if (!negCand) continue;

      sawNeg = true;
      if (!firstNegTok) {
        firstNegTok = tok;
        firstNegCand = negCand;
      }

      for (let j = i + 1; j <= Math.min(sentence.tokens.length - 1, i + 4); j += 1) {
        const verbTok = sentence.tokens[j];
        const passiveConneg = verbTok.candidates.find(
          (c) => c.partOfSpeech === "VERB" && c.features.Voice === "Pass"
        );
        if (passiveConneg && !verbTok.candidates.some((c) => c.features.Voice === "Act")) {
          sawPassiveNeg = true;
          break;
        }
        const activeConneg = verbTok.candidates.find(
          (c) =>
            c.partOfSpeech === "VERB" &&
            c.features.Voice === "Act" &&
            (c.features.Connegative === "Yes" || c.features.Negative === "both")
        );
        if (activeConneg) {
          return {
            ruleId: this.id,
            ruleVersion: this.version,
            category: this.category,
            label: this.label,
            state: "matched",
            matchedSpan: mergeSpans([tok, verbTok]),
            bindings: [toBinding(tok, negCand), toBinding(verbTok, activeConneg)],
            diagnostics: [
              `Matched active negation "${tok.text} ... ${verbTok.text}" (connegative "${activeConneg.lemma}").`,
            ],
          };
        }
      }
    }

    if (sawPassiveNeg) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "not_applicable",
        bindings: [],
        diagnostics: ["Negation governs a passive verb, not an active connegative."],
      };
    }

    if (sawNeg && firstNegTok && firstNegCand) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "ambiguous",
        matchedSpan: firstNegTok.span,
        bindings: [toBinding(firstNegTok, firstNegCand)],
        diagnostics: ["Negation verb present without an unambiguous active connegative in window."],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No Finnish negation verb found."],
    };
  },
};

export const passiiviRule: GrammarRuleDefinition = {
  id: "fi.clause.passiivi.v1",
  version: "1.0.0",
  category: "clause",
  label: "Passiivi",
  supportedScope:
    "Finite passive verbs (e.g. tehtiin, kaavaillaan, tehdään) and passive perfect (on tehty).",
  exceptions: [
    "Active connegative forms (e.g. 'ei avaudu') are strictly excluded.",
    "Standalone passive past participles modifying a noun (e.g. 'potkittu hyökkääjä') are adjectival participles, not finite passive clauses.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Finite past passive Isku tehtiin",
      sentenceId: "fix-pas-pos",
      sentenceText: "Isku tehtiin maanantaina.",
      tokens: [
        makeTok("t0", "Isku tehtiin maanantaina.", "tehtiin", [
          { lemma: "tehdä", partOfSpeech: "VERB", features: { Voice: "Pass", Tense: "Past" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "tehdä",
    },
    {
      kind: "negative",
      description: "Active connegative ei avaudu must NOT match Passiivi",
      sentenceId: "fix-pas-neg",
      sentenceText: "Raja ei avaudu huomenna.",
      tokens: [
        makeTok("t0", "Raja ei avaudu huomenna.", "ei", [
          { lemma: "ei", partOfSpeech: "AUX", features: { Polarity: "Neg" } },
        ]),
        makeTok("t1", "Raja ei avaudu huomenna.", "avaudu", [
          { lemma: "avautua", partOfSpeech: "VERB", features: { Voice: "Act", Connegative: "Yes" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Prenominal passive participle potkittu without finite olla is excluded",
      sentenceId: "fix-pas-bnd",
      sentenceText: "Pois potkittu pelaaja palasi.",
      tokens: [
        makeTok("t0", "Pois potkittu pelaaja palasi.", "potkittu", [
          { lemma: "potkia", partOfSpeech: "VERB", features: { VerbForm: "Part", Participle: "past_passive", Voice: "Pass", Case: "Nom" } },
        ]),
        makeTok("t1", "Pois potkittu pelaaja palasi.", "palasi", [
          { lemma: "palata", partOfSpeech: "VERB", features: { Voice: "Act", Tense: "Past", Person: "3" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "ambiguous",
      description: "Form with competing active and passive readings yields ambiguous",
      sentenceId: "fix-pas-amb",
      sentenceText: "Sitä luetaan ja annetaan.",
      tokens: [
        makeTok("t0", "Sitä luetaan ja annetaan.", "luetaan", [
          { lemma: "lukea", partOfSpeech: "VERB", features: { Voice: "Pass", Tense: "Pres" } },
          { lemma: "lukea", partOfSpeech: "VERB", features: { Voice: "Act", Person: "1" } },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    const ambiguousHits: Array<{ tok: AnalyzedToken; cand: MorphCandidate }> = [];

    for (let i = 0; i < sentence.tokens.length; i += 1) {
      const tok = sentence.tokens[i];
      if (tok.candidates.length === 0) continue;

      const finitePassCands = tok.candidates.filter(
        (c) =>
          c.partOfSpeech === "VERB" &&
          c.features.Voice === "Pass" &&
          c.features.VerbForm !== "Part"
      );

      if (finitePassCands.length > 0) {
        const allPass = tok.candidates.every(
          (c) => c.partOfSpeech === "VERB" && c.features.Voice === "Pass"
        );
        if (allPass) {
          return {
            ruleId: this.id,
            ruleVersion: this.version,
            category: this.category,
            label: this.label,
            state: "matched",
            matchedSpan: tok.span,
            bindings: [toBinding(tok, finitePassCands[0])],
            diagnostics: [`Matched finite passive verb "${tok.text}".`],
          };
        }
        ambiguousHits.push({ tok, cand: finitePassCands[0] });
      }

      // Check passive perfect: finite olla + past_passive participle
      const isOlla = tok.candidates.some(
        (c) => c.partOfSpeech === "VERB" && c.lemma === "olla"
      );
      if (isOlla) {
        for (let j = i + 1; j <= Math.min(sentence.tokens.length - 1, i + 3); j += 1) {
          const partTok = sentence.tokens[j];
          const passPart = partTok.candidates.find(
            (c) =>
              c.features.VerbForm === "Part" &&
              c.features.Participle === "past_passive"
          );
          if (passPart) {
            return {
              ruleId: this.id,
              ruleVersion: this.version,
              category: this.category,
              label: this.label,
              state: "matched",
              matchedSpan: mergeSpans([tok, partTok]),
              bindings: [
                toBinding(tok, tok.candidates[0]),
                toBinding(partTok, passPart),
              ],
              diagnostics: [
                `Matched passive compound "${tok.text} ... ${partTok.text}".`,
              ],
            };
          }
        }
      }
    }

    if (ambiguousHits.length > 0) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "ambiguous",
        matchedSpan: ambiguousHits[0].tok.span,
        bindings: ambiguousHits.map((h) => toBinding(h.tok, h.cand)),
        diagnostics: ["Verb has both passive and non-passive readings."],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No finite passive verb found in sentence."],
    };
  },
};

export const perfektiRule: GrammarRuleDefinition = {
  id: "fi.clause.perfekti.v1",
  version: "1.0.0",
  category: "clause",
  label: "Perfekti",
  supportedScope:
    "Present-tense auxiliary 'olla' (on/ovat/olemme/olette/ei ole) paired within 1–3 tokens with a past participle (-nut/-nyt/-neet or passive -tu/-ty).",
  exceptions: [
    "Past-tense 'oli' + participle (pluskvamperfekti) is excluded.",
    "Progressive 3rd infinitive 'on palaamassa' (-massa/-mässä) is excluded.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Present olla + past active participle Viro on aiemmin kertonut",
      sentenceId: "fix-prf-pos",
      sentenceText: "Viro on aiemmin kertonut asiasta.",
      tokens: [
        makeTok("t0", "Viro on aiemmin kertonut asiasta.", "on", [
          { lemma: "olla", partOfSpeech: "VERB", features: { Tense: "Pres", Person: "3", Number: "Sing", Voice: "Act" } },
        ]),
        makeTok("t1", "Viro on aiemmin kertonut asiasta.", "aiemmin", [
          { lemma: "aiemmin", partOfSpeech: "ADV", features: {} },
        ]),
        makeTok("t2", "Viro on aiemmin kertonut asiasta.", "kertonut", [
          { lemma: "kertoa", partOfSpeech: "VERB", features: { VerbForm: "Part", Participle: "past_active", Voice: "Act", Case: "Nom", Number: "Sing" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "kertoa",
    },
    {
      kind: "negative",
      description: "Progressive 3rd infinitive 'on palaamassa' is NOT perfekti",
      sentenceId: "fix-prf-neg",
      sentenceText: "Fortier on palaamassa Ruotsiin.",
      tokens: [
        makeTok("t0", "Fortier on palaamassa Ruotsiin.", "on", [
          { lemma: "olla", partOfSpeech: "VERB", features: { Tense: "Pres", Person: "3", Number: "Sing" } },
        ]),
        makeTok("t1", "Fortier on palaamassa Ruotsiin.", "palaamassa", [
          { lemma: "palata", partOfSpeech: "VERB", features: { VerbForm: "Inf", Mood: "MA-infinitive", Case: "Ine" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "Past tense 'oli kertonut' is pluperfect (not perfekti)",
      sentenceId: "fix-prf-bnd",
      sentenceText: "Viro oli kertonut asiasta.",
      tokens: [
        makeTok("t0", "Viro oli kertonut asiasta.", "oli", [
          { lemma: "olla", partOfSpeech: "VERB", features: { Tense: "Past", Person: "3", Number: "Sing" } },
        ]),
        makeTok("t1", "Viro oli kertonut asiasta.", "kertonut", [
          { lemma: "kertoa", partOfSpeech: "VERB", features: { VerbForm: "Part", Participle: "past_active", Voice: "Act" } },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "ambiguous",
      description: "Present olla + participle that also has an adjectival/nominal competing reading returns ambiguous",
      sentenceId: "fix-prf-amb",
      sentenceText: "Tilanne on muuttunut.",
      tokens: [
        makeTok("t0", "Tilanne on muuttunut.", "on", [
          { lemma: "olla", partOfSpeech: "VERB", features: { Tense: "Pres", Person: "3", Number: "Sing" } },
        ]),
        makeTok("t1", "Tilanne on muuttunut.", "muuttunut", [
          { lemma: "muuttua", partOfSpeech: "VERB", features: { VerbForm: "Part", Participle: "past_active", Voice: "Act" } },
          { lemma: "muuttunut", partOfSpeech: "ADJ", features: { Case: "Nom", Number: "Sing" } },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    for (let i = 0; i < sentence.tokens.length; i += 1) {
      const auxTok = sentence.tokens[i];
      const ollaPres = auxTok.candidates.find(
        (c) =>
          c.partOfSpeech === "VERB" &&
          c.lemma === "olla" &&
          (c.features.Tense === "Pres" || c.features.Connegative === "Yes")
      );
      if (!ollaPres) continue;

      for (let j = i + 1; j <= Math.min(sentence.tokens.length - 1, i + 3); j += 1) {
        const partTok = sentence.tokens[j];
        const pastPartCands = partTok.candidates.filter(
          (c) =>
            c.partOfSpeech === "VERB" &&
            c.features.VerbForm === "Part" &&
            (c.features.Participle === "past_active" ||
              c.features.Participle === "past_passive")
        );
        if (pastPartCands.length === 0) continue;

        const hasCompetingNonPart = partTok.candidates.some(
          (c) => c.partOfSpeech !== "VERB" || c.features.VerbForm !== "Part"
        );
        return {
          ruleId: this.id,
          ruleVersion: this.version,
          category: this.category,
          label: this.label,
          state: hasCompetingNonPart ? "ambiguous" : "matched",
          matchedSpan: mergeSpans([auxTok, partTok]),
          bindings: [
            toBinding(auxTok, ollaPres),
            toBinding(partTok, pastPartCands[0]),
          ],
          diagnostics: [
            hasCompetingNonPart
              ? `Participle "${partTok.text}" also has a competing non-participial reading.`
              : `Matched present perfect "${auxTok.text} ... ${partTok.text}".`,
          ],
        };
      }
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No present 'olla' + past participle construction found."],
    };
  },
};

export const ehtolauseRule: GrammarRuleDefinition = {
  id: "fi.clause.ehtolause.v1",
  version: "1.0.0",
  category: "clause",
  label: "Ehtolause",
  supportedScope:
    "Conditional subordinator 'jos' paired with a finite verb in the same clause.",
  exceptions: [
    "Verbless elliptical fragments starting with 'jos' (e.g. 'Jos mahdollista.') return ambiguous.",
  ],
  fixtures: [
    {
      kind: "positive",
      description: "Jos + finite verb lopettaa",
      sentenceId: "fix-cond-pos",
      sentenceText: "Viro keskustelee, jos Venäjä lopettaa.",
      tokens: [
        makeTok("t0", "Viro keskustelee, jos Venäjä lopettaa.", "jos", [
          { lemma: "jos", partOfSpeech: "CCONJ", features: {} },
        ]),
        makeTok("t1", "Viro keskustelee, jos Venäjä lopettaa.", "lopettaa", [
          { lemma: "lopettaa", partOfSpeech: "VERB", features: { Mood: "indicative", Tense: "Pres", Person: "3" } },
        ]),
      ],
      expectedState: "matched",
      expectedTargetLemma: "jos",
    },
    {
      kind: "negative",
      description: "Clause with että instead of jos does not match Ehtolause",
      sentenceId: "fix-cond-neg",
      sentenceText: "Hän sanoi, että raja pysyy kiinni.",
      tokens: [
        makeTok("t0", "Hän sanoi, että raja pysyy kiinni.", "että", [
          { lemma: "että", partOfSpeech: "CCONJ", features: {} },
        ]),
      ],
      expectedState: "not_applicable",
    },
    {
      kind: "boundary",
      description: "No FST candidates returns unsupported",
      sentenceId: "fix-cond-bnd",
      sentenceText: "Jos?",
      tokens: [makeTok("t0", "Jos?", "Jos", [])],
      expectedState: "unsupported",
    },
    {
      kind: "ambiguous",
      description: "Jos without a following finite verb returns ambiguous",
      sentenceId: "fix-cond-amb",
      sentenceText: "Jos mahdollista.",
      tokens: [
        makeTok("t0", "Jos mahdollista.", "Jos", [
          { lemma: "jos", partOfSpeech: "CCONJ", features: {} },
        ]),
        makeTok("t1", "Jos mahdollista.", "mahdollista", [
          { lemma: "mahdollinen", partOfSpeech: "ADJ", features: { Case: "Par", Number: "Sing" } },
        ]),
      ],
      expectedState: "ambiguous",
    },
  ],
  evaluate(sentence: SentenceLinguisticAnalysis): RuleEvaluationResult {
    if (sentence.tokens.length === 0 || !hasAnyCandidates(sentence)) {
      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "unsupported",
        bindings: [],
        diagnostics: ["Sentence has no FST candidates."],
      };
    }

    for (let i = 0; i < sentence.tokens.length; i += 1) {
      const tok = sentence.tokens[i];
      const josCand = tok.candidates.find(
        (c) =>
          c.lemma.toLowerCase() === "jos" &&
          (c.partOfSpeech === "CCONJ" || c.partOfSpeech === "SCONJ")
      );
      if (!josCand) continue;

      const finiteVerbInClause = sentence.tokens.slice(i + 1).find((nextTok) =>
        nextTok.candidates.some(
          (c) =>
            c.partOfSpeech === "VERB" &&
            (c.features.Mood === "indicative" ||
              c.features.Mood === "conditional" ||
              c.features.Voice === "Pass")
        )
      );

      if (finiteVerbInClause) {
        const verbCand = finiteVerbInClause.candidates.find(
          (c) => c.partOfSpeech === "VERB"
        )!;
        return {
          ruleId: this.id,
          ruleVersion: this.version,
          category: this.category,
          label: this.label,
          state: "matched",
          matchedSpan: mergeSpans([tok, finiteVerbInClause]),
          bindings: [toBinding(tok, josCand), toBinding(finiteVerbInClause, verbCand)],
          diagnostics: [
            `Matched conditional clause introduced by "${tok.text}" with verb "${finiteVerbInClause.text}".`,
          ],
        };
      }

      return {
        ruleId: this.id,
        ruleVersion: this.version,
        category: this.category,
        label: this.label,
        state: "ambiguous",
        matchedSpan: tok.span,
        bindings: [toBinding(tok, josCand)],
        diagnostics: ["Conditional 'jos' found without a finite verb in the remaining clause."],
      };
    }

    return {
      ruleId: this.id,
      ruleVersion: this.version,
      category: this.category,
      label: this.label,
      state: "not_applicable",
      bindings: [],
      diagnostics: ["No conditional conjunction 'jos' found."],
    };
  },
};

export const FINNISH_GRAMMAR_RULES: ReadonlyArray<GrammarRuleDefinition> = [
  elatiiviRule,
  illatiiviRule,
  inessiiviRule,
  allatiiviRule,
  adessiiviRule,
  ablatiiviRule,
  postpositioGenetiiviRule,
  partitiiviRule,
  kieltolauseAktiiviRule,
  passiiviRule,
  perfektiRule,
  ehtolauseRule,
];

export function evaluateSentenceRules(
  sentence: SentenceLinguisticAnalysis,
  sentenceText: string,
  rules: ReadonlyArray<GrammarRuleDefinition> = FINNISH_GRAMMAR_RULES
): RuleEvaluationResult[] {
  return rules.map((rule) => rule.evaluate(sentence, sentenceText));
}

export { RULE_SET_VERSION };
