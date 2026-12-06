import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules.ts";

export interface MorphemeTokenSplit {
  rawToken: string;
  isWhitespace: boolean;
  stem: string;
  ending: string;
  matchedRuleId: CanonicalGrammarRuleId | null;
  isTriggerWord?: boolean;
}

interface MorphemeSplitContext {
  word: string;
  lower: string;
  hasRule: (id: CanonicalGrammarRuleId) => boolean;
  hasPostpositionNeighbor: boolean;
}

interface MorphemeSplitRule {
  when: (ctx: MorphemeSplitContext) => boolean;
  match: (
    ctx: MorphemeSplitContext
  ) => { stem: string; ending: string; matchedRuleId: CanonicalGrammarRuleId } | null;
}

const POSTPOSITION_WORDS = new Set([
  "mukaan",
  "mukana",
  "vuoksi",
  "takia",
  "aikana",
  "kanssa",
  "lisäksi",
  "jälkeen",
  "ennen",
  "ilman",
  "kohti",
  "vastaan",
  "läpi",
  "kautta",
  "kesken",
  "ympäri",
  "välillä",
  "suhteen",
  "osalta",
  "avulla",
  "puolesta",
  "pohjalta",
  "perusteella",
  "johdosta",
  "seurauksena",
  "tavoitteena",
]);

const AUXILIARY_OLLA_RE = /^(?:olen|olet|on|olemme|olette|ovat|olin|olit|oli|olimme|olitte|olivat|ei|en|et|emme|ette|eivät)$/i;
const NEGATION_WORD_RE = /^(?:en|et|ei|eikä|emme|ette|eivät)$/i;
const NON_TRANSLATIVE_WORDS = new Set(["yksi", "kaksi", "miksi", "siksi", "täksi"]);
const NON_NOMINATIVE_T_WORDS = new Set([
  "että",
  "nyt",
  "mutta",
  "vaikka",
  "kun",
  "jos",
  "oli",
  "ovat",
  "olivat",
]);
const NON_ENCLITIC_WORDS = new Set([
  "laatikko",
  "viikko",
  "kirkko",
  "joukko",
  "aurinko",
  "verkko",
  "pakko",
  "tukko",
  "rauhan",
  "vanhan",
  "pahan",
  "turhan",
  "tarkkaan",
]);

function regexSplitRule(
  ruleId: CanonicalGrammarRuleId,
  pattern: RegExp,
  guard?: (ctx: MorphemeSplitContext) => boolean
): MorphemeSplitRule {
  return {
    when: (ctx) => ctx.hasRule(ruleId) && (!guard || guard(ctx)),
    match: (ctx) => {
      const m = ctx.word.match(pattern);
      return m ? { stem: m[1], ending: m[2], matchedRuleId: ruleId } : null;
    },
  };
}

/**
 * Ordered declarative morpheme-splitting rules.
 * Earlier rules take precedence (e.g. 3rd infinitive -maan/-massa/-masta before local cases).
 */
const MORPHEME_SPLIT_RULES: ReadonlyArray<MorphemeSplitRule> = [
  // 1. Negation verb itself
  {
    when: (ctx) => ctx.hasRule("kieltolause") && NEGATION_WORD_RE.test(ctx.lower),
    match: (ctx) => ({ stem: "", ending: ctx.word, matchedRuleId: "kieltolause" }),
  },

  // 2. 3rd infinitive suffixes (must run before inner location cases)
  regexSplitRule("ma-infinitiivi-illatiivi", /^([a-zäöåA-ZÄÖÅ]{3,})(maan|mään)$/),
  regexSplitRule("ma-infinitiivi-inessiivi", /^([a-zäöåA-ZÄÖÅ]{3,})(massa|mässä)$/),
  regexSplitRule("ma-infinitiivi-elatiivi", /^([a-zäöåA-ZÄÖÅ]{3,})(masta|mästä)$/),

  // 3. Perfect / pluperfect participles (active or passive)
  {
    when: (ctx) =>
      (ctx.hasRule("perfekti") || ctx.hasRule("pluskvamperfekti")) &&
      !AUXILIARY_OLLA_RE.test(ctx.lower),
    match: (ctx) => {
      const m = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(neet|nut|nyt|ttu|tty|tu|ty)$/);
      if (!m) return null;
      return {
        stem: m[1],
        ending: m[2],
        matchedRuleId: ctx.hasRule("pluskvamperfekti")
          ? "pluskvamperfekti"
          : "perfekti",
      };
    },
  },

  // 4. Passive verb forms
  regexSplitRule(
    "passiivi",
    /^([a-zäöåA-ZÄÖÅ]{2,})(taan|tään|daan|dään|laan|lään|naan|nään|raan|rään|ttiin|tiin|ttu|tty)$/
  ),

  // 5. Conditional -isi-
  regexSplitRule(
    "konditionaali",
    /^([a-zäöåA-ZÄÖÅ]{2,})(isi(?:n|t|mme|tte|vat|vät)?)$/
  ),

  // 6. Inner & outer local cases
  regexSplitRule("inessiivi", /^([a-zäöåA-ZÄÖÅ]{2,})(ssa|ssä)$/),
  regexSplitRule("elatiivi", /^([a-zäöåA-ZÄÖÅ]{2,})(sta|stä)$/),
  {
    when: (ctx) => ctx.hasRule("illatiivi"),
    match: (ctx) => {
      const m = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(seen|siin|h[aeiouyäö]n)$/);
      if (m) return { stem: m[1], ending: m[2], matchedRuleId: "illatiivi" };
      const dbl = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{2,}[aeiouyäö])([aeiouyäö]n)$/);
      if (
        dbl &&
        dbl[1].slice(-1).toLowerCase() === dbl[2].slice(0, 1).toLowerCase()
      ) {
        return { stem: dbl[1], ending: dbl[2], matchedRuleId: "illatiivi" };
      }
      return null;
    },
  },
  regexSplitRule("adessiivi", /^([a-zäöåA-ZÄÖÅ]{2,})(lla|llä)$/),
  regexSplitRule("ablatiivi", /^([a-zäöåA-ZÄÖÅ]{2,})(lta|ltä)$/),
  regexSplitRule("allatiivi", /^([a-zäöåA-ZÄÖÅ]{2,})(lle)$/),

  // 7. State / role cases
  regexSplitRule(
    "translatiivi",
    /^([a-zäöåA-ZÄÖÅ]{3,})(ksi)$/,
    (ctx) => !NON_TRANSLATIVE_WORDS.has(ctx.lower)
  ),
  regexSplitRule(
    "essiivi",
    /^([a-zäöåA-ZÄÖÅ]{3,})(na|nä)$/,
    (ctx) => !POSTPOSITION_WORDS.has(ctx.lower)
  ),

  // 8. E-infinitive
  regexSplitRule("e-infinitiivi", /^([a-zäöåA-ZÄÖÅ]{3,})(essa|essä|en)$/),

  // 9. Enclitic particles & possessive suffixes (trailing clitic comes first at the word end)
  regexSplitRule(
    "liitepartikkeli",
    /^([a-zäöåA-ZÄÖÅ]{2,})(kin|kaan|kään|ko|kö|han|hän)$/,
    (ctx) =>
      !NON_ENCLITIC_WORDS.has(ctx.lower) && !AUXILIARY_OLLA_RE.test(ctx.lower)
  ),
  regexSplitRule(
    "omistusliite",
    /^([a-zäöåA-ZÄÖÅ]{3,})(nsa|nsä|mme|nne|ni|si)$/
  ),

  // 10. Partitive / numeral + partitive
  {
    when: (ctx) =>
      ctx.hasRule("partitiivi") || ctx.hasRule("lukusana-partitiivi"),
    match: (ctx) => {
      const pRule: CanonicalGrammarRuleId = ctx.hasRule("lukusana-partitiivi")
        ? "lukusana-partitiivi"
        : "partitiivi";
      const mEStem = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{2,}[e])(tta|ttä)$/);
      if (mEStem) return { stem: mEStem[1], ending: mEStem[2], matchedRuleId: pRule };
      const mLong = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(tta|ttä|ta|tä)$/);
      if (mLong) return { stem: mLong[1], ending: mLong[2], matchedRuleId: pRule };
      const mPluralJa = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{3,}[aeiouyäö])(ja|jä)$/);
      if (mPluralJa) return { stem: mPluralJa[1], ending: mPluralJa[2], matchedRuleId: pRule };
      const mShort = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{3,}[aeiouyäöij])(a|ä)$/);
      if (mShort && !AUXILIARY_OLLA_RE.test(ctx.lower)) {
        return { stem: mShort[1], ending: mShort[2], matchedRuleId: pRule };
      }
      return null;
    },
  },

  // 11. Genitive / postposition + genitive
  {
    when: (ctx) =>
      (ctx.hasRule("genetiivi") || ctx.hasRule("postpositio-genetiivi")) &&
      !AUXILIARY_OLLA_RE.test(ctx.lower) &&
      !POSTPOSITION_WORDS.has(ctx.lower),
    match: (ctx) => {
      const m = ctx.word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(den|tten|n)$/);
      if (!m) return null;
      return {
        stem: m[1],
        ending: m[2],
        matchedRuleId: ctx.hasRule("postpositio-genetiivi")
          ? "postpositio-genetiivi"
          : "genetiivi",
      };
    },
  },

  // 12. Plural nominative -t
  regexSplitRule(
    "nominatiivi",
    /^([a-zäöåA-ZÄÖÅ]{3,})(t)$/,
    (ctx) =>
      !NON_NOMINATIVE_T_WORDS.has(ctx.lower) && !AUXILIARY_OLLA_RE.test(ctx.lower)
  ),

  // 13. Verb imperfect -i- / -si-
  regexSplitRule(
    "imperfekti",
    /^([a-zäöåA-ZÄÖÅ]{2,})(si(?:n|t|mme|tte|vat|vät)?)$/,
    (ctx) => !AUXILIARY_OLLA_RE.test(ctx.lower)
  ),
];

function stripPunctuationEdge(token: string): {
  leading: string;
  core: string;
  trailing: string;
} {
  const leadingMatch = token.match(/^["'‘“«(\[]+/);
  const trailingMatch = token.match(/[.,!?;:)"'’”»\]]+$/);
  const leading = leadingMatch ? leadingMatch[0] : "";
  const trailing =
    trailingMatch && trailingMatch[0].length < token.length - leading.length
      ? trailingMatch[0]
      : "";
  const core = token.slice(leading.length, token.length - trailing.length);
  return { leading, core, trailing };
}

function trySplitWordEnding(
  word: string,
  ruleIds: ReadonlyArray<CanonicalGrammarRuleId>,
  hasPostpositionNeighbor: boolean
): { stem: string; ending: string; matchedRuleId: CanonicalGrammarRuleId } | null {
  const lower = word.toLowerCase();
  if (lower.length < 2) return null;

  const ctx: MorphemeSplitContext = {
    word,
    lower,
    hasRule: (id) => ruleIds.includes(id),
    hasPostpositionNeighbor,
  };

  for (const rule of MORPHEME_SPLIT_RULES) {
    if (!rule.when(ctx)) continue;
    const hit = rule.match(ctx);
    if (hit) return hit;
  }

  return null;
}

const NON_TRIGGER_WORDS = new Set([
  "minä",
  "sinä",
  "hän",
  "me",
  "te",
  "he",
  "se",
  "ne",
  "tämä",
  "tuo",
  "nämä",
  "nuo",
  "että",
  "ja",
  "mutta",
  "koska",
  "kun",
  "jos",
  "vaikka",
  "sekä",
  "eli",
  "tai",
  "yksi",
  "kaksi",
  "kolme",
  "neljä",
  "viisi",
  "kuusi",
  "seitsemän",
  "kahdeksan",
  "yhdeksän",
  "kymmenen",
]);

const PRESENT_OLLA_RE = /^(?:olen|olet|on|olemme|olette|ovat)$/i;
const PAST_OLLA_RE = /^(?:olin|olit|oli|olimme|olitte|olivat)$/i;

/**
 * Splits words in a Finnish feature phrase into `stem + ending` pairs matching
 * the active canonical rules, so UI surfaces can visually snap inflectional endings.
 */
export function splitPhraseIntoMorphemes(
  phrase: string,
  ruleIds: ReadonlyArray<CanonicalGrammarRuleId>
): MorphemeTokenSplit[] {
  const parts = phrase.split(/(\s+)/);
  const nonSpaceLower = parts
    .filter((p) => !/^\s+$/.test(p) && p.length > 0)
    .map((p) => stripPunctuationEdge(p).core.toLowerCase());
  const hasPostposition = nonSpaceLower.some((w) => POSTPOSITION_WORDS.has(w));

  const tokens: MorphemeTokenSplit[] = parts
    .filter((p) => p.length > 0)
    .map((rawToken) => {
      if (/^\s+$/.test(rawToken)) {
        return {
          rawToken,
          isWhitespace: true,
          stem: rawToken,
          ending: "",
          matchedRuleId: null,
        };
      }

      const { leading, core, trailing } = stripPunctuationEdge(rawToken);
      const split =
        core.length >= 2 && ruleIds.length > 0
          ? trySplitWordEnding(core, ruleIds, hasPostposition)
          : null;

      if (!split) {
        return {
          rawToken,
          isWhitespace: false,
          stem: rawToken,
          ending: "",
          matchedRuleId: null,
        };
      }

      return {
        rawToken,
        isWhitespace: false,
        stem: `${leading}${split.stem}`,
        ending: `${split.ending}${trailing}`,
        matchedRuleId: split.matchedRuleId,
      };
    });

  // Tag auxiliary olla verbs for perfekti / pluskvamperfekti
  const hasPerfekti = ruleIds.includes("perfekti");
  const hasPluskvam = ruleIds.includes("pluskvamperfekti");
  if (hasPerfekti || hasPluskvam) {
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.isWhitespace || tok.matchedRuleId) continue;
      const coreLower = stripPunctuationEdge(tok.rawToken).core.toLowerCase();
      if (hasPerfekti && PRESENT_OLLA_RE.test(coreLower)) {
        tokens[i] = { ...tok, matchedRuleId: "perfekti", isTriggerWord: true };
      } else if (hasPluskvam && PAST_OLLA_RE.test(coreLower)) {
        tokens[i] = { ...tok, matchedRuleId: "pluskvamperfekti", isTriggerWord: true };
      }
    }
  }

  // Tag governing trigger verb for verbirektio when multi-word phrase has an unsplit head verb
  if (ruleIds.includes("verbirektio")) {
    const wordCount = tokens.filter((t) => !t.isWhitespace).length;
    if (wordCount >= 2) {
      for (let i = 0; i < tokens.length; i += 1) {
        const tok = tokens[i];
        if (tok.isWhitespace || tok.matchedRuleId) continue;
        const coreLower = stripPunctuationEdge(tok.rawToken).core.toLowerCase();
        if (
          coreLower.length >= 2 &&
          !NON_TRIGGER_WORDS.has(coreLower) &&
          !AUXILIARY_OLLA_RE.test(coreLower) &&
          !/^\d+$/.test(coreLower)
        ) {
          tokens[i] = { ...tok, matchedRuleId: "verbirektio", isTriggerWord: true };
          break;
        }
      }
    }
  }

  return tokens;
}
