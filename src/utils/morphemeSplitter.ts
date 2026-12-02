import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules.ts";

export interface MorphemeTokenSplit {
  rawToken: string;
  isWhitespace: boolean;
  stem: string;
  ending: string;
  matchedRuleId: CanonicalGrammarRuleId | null;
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
const NON_NOMINATIVE_T_WORDS = new Set(["että", "nyt", "mutta", "vaikka", "kun", "jos", "oli", "ovat", "olivat"]);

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

  const hasRule = (id: CanonicalGrammarRuleId) => ruleIds.includes(id);

  // 1. Negation verb itself
  if (hasRule("kieltolause") && NEGATION_WORD_RE.test(lower)) {
    return { stem: "", ending: word, matchedRuleId: "kieltolause" };
  }

  // 2. 3rd infinitive suffixes (must run before inner location cases)
  if (hasRule("ma-infinitiivi-illatiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(maan|mään)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "ma-infinitiivi-illatiivi" };
  }
  if (hasRule("ma-infinitiivi-inessiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(massa|mässä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "ma-infinitiivi-inessiivi" };
  }
  if (hasRule("ma-infinitiivi-elatiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(masta|mästä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "ma-infinitiivi-elatiivi" };
  }

  // 3. Perfect / pluperfect participles (active or passive)
  if (hasRule("perfekti") || hasRule("pluskvamperfekti")) {
    const activeRule: CanonicalGrammarRuleId = hasRule("pluskvamperfekti")
      ? "pluskvamperfekti"
      : "perfekti";
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(neet|nut|nyt|ttu|tty|tu|ty)$/);
    if (m && !AUXILIARY_OLLA_RE.test(lower)) {
      return { stem: m[1], ending: m[2], matchedRuleId: activeRule };
    }
  }

  // 4. Passive verb forms
  if (hasRule("passiivi")) {
    const m = word.match(
      /^([a-zäöåA-ZÄÖÅ]{2,})(taan|tään|daan|dään|laan|lään|naan|nään|raan|rään|ttiin|tiin|ttu|tty)$/
    );
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "passiivi" };
  }

  // 5. Conditional -isi-
  if (hasRule("konditionaali")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(isi(?:n|t|mme|tte|vat|vät)?)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "konditionaali" };
  }

  // 6. Inner & outer local cases
  if (hasRule("inessiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(ssa|ssä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "inessiivi" };
  }
  if (hasRule("elatiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(sta|stä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "elatiivi" };
  }
  if (hasRule("illatiivi")) {
    const m = word.match(
      /^([a-zäöåA-ZÄÖÅ]{2,})(seen|siin|h[aeiouyäö]n)$/
    );
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "illatiivi" };
    const dbl = word.match(
      /^([a-zäöåA-ZÄÖÅ]{2,}[aeiouyäö])([aeiouyäö]n)$/
    );
    if (
      dbl &&
      dbl[1].slice(-1).toLowerCase() === dbl[2].slice(0, 1).toLowerCase()
    ) {
      return { stem: dbl[1], ending: dbl[2], matchedRuleId: "illatiivi" };
    }
  }
  if (hasRule("adessiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(lla|llä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "adessiivi" };
  }
  if (hasRule("ablatiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(lta|ltä)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "ablatiivi" };
  }
  if (hasRule("allatiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(lle)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "allatiivi" };
  }

  // 7. State / role cases
  if (hasRule("translatiivi") && !NON_TRANSLATIVE_WORDS.has(lower)) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(ksi)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "translatiivi" };
  }
  if (hasRule("essiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(na|nä)$/);
    if (m && !POSTPOSITION_WORDS.has(lower)) {
      return { stem: m[1], ending: m[2], matchedRuleId: "essiivi" };
    }
  }

  // 8. E-infinitive
  if (hasRule("e-infinitiivi")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(essa|essä|en)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "e-infinitiivi" };
  }

  // 9. Possessive suffix
  if (hasRule("omistusliite")) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(nsa|nsä|mme|nne|ni|si)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "omistusliite" };
  }

  // 10. Partitive / numeral + partitive
  if (hasRule("partitiivi") || hasRule("lukusana-partitiivi")) {
    const pRule: CanonicalGrammarRuleId = hasRule("lukusana-partitiivi")
      ? "lukusana-partitiivi"
      : "partitiivi";
    const mLong = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(tta|ttä|ta|tä)$/);
    if (mLong) return { stem: mLong[1], ending: mLong[2], matchedRuleId: pRule };
    const mShort = word.match(/^([a-zäöåA-ZÄÖÅ]{3,}[aeiouyäöij])(a|ä)$/);
    if (mShort && !AUXILIARY_OLLA_RE.test(lower)) {
      return { stem: mShort[1], ending: mShort[2], matchedRuleId: pRule };
    }
  }

  // 11. Genitive / postposition + genitive
  if (hasRule("genetiivi") || hasRule("postpositio-genetiivi")) {
    const gRule: CanonicalGrammarRuleId = hasRule("postpositio-genetiivi")
      ? "postpositio-genetiivi"
      : "genetiivi";
    if (!POSTPOSITION_WORDS.has(lower) || !hasPostpositionNeighbor) {
      const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(den|tten|n)$/);
      if (m && !AUXILIARY_OLLA_RE.test(lower) && !POSTPOSITION_WORDS.has(lower)) {
        return { stem: m[1], ending: m[2], matchedRuleId: gRule };
      }
    }
  }

  // 12. Plural nominative -t
  if (hasRule("nominatiivi") && !NON_NOMINATIVE_T_WORDS.has(lower)) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{3,})(t)$/);
    if (m && !AUXILIARY_OLLA_RE.test(lower)) {
      return { stem: m[1], ending: m[2], matchedRuleId: "nominatiivi" };
    }
  }

  // 13. Verb imperfect -i- / -si-
  if (hasRule("imperfekti") && !AUXILIARY_OLLA_RE.test(lower)) {
    const m = word.match(/^([a-zäöåA-ZÄÖÅ]{2,})(si(?:n|t|mme|tte|vat|vät)?)$/);
    if (m) return { stem: m[1], ending: m[2], matchedRuleId: "imperfekti" };
  }

  return null;
}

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

  return parts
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
}
