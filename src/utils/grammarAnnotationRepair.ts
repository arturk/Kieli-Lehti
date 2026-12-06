import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules.ts";
import type { GrammarAnnotation } from "../types/linguistics.ts";
import { extractCanonicalRuleIdsFromAnnotation } from "./grammarScopeResolver.ts";

const NEGATIVE_VERB_RE = /\b(?:en|et|ei|eikä|emme|ette|eivät)\b/i;
const PASSIVE_SUFFIX_RE =
  /(?:taan|tään|daan|dään|laan|lään|naan|nään|raan|rään|tiin|ttiin|ttu|tty|tu|ty|da|dä|ta|tä|la|lä|na|nä|ra|rä)\b/i;
const POSSESSIVE_NSA_RE = /^[a-zäöå]{3,}(?:nsa|nsä)$/i;

const NON_TRANSLATIVE_TOKENS = new Set([
  "yksi",
  "kaksi",
  "miksi",
  "siksi",
  "täksi",
  "vuoksi",
  "luoksi",
]);
const TRANSLATIVE_TOKEN_RE = /^[a-zäöå]{3,}ksi$/i;
const ABLATIVE_TOKEN_RE = /^[a-zäöå]{3,}(?:lta|ltä)$/i;
const ADESSIVE_TOKEN_RE = /^[a-zäöå]{3,}(?:lla|llä)$/i;
const ALLATIVE_TOKEN_RE = /^[a-zäöå]{3,}lle$/i;
const INESSIVE_TOKEN_RE = /^[a-zäöå]{2,}(?:ssa|ssä)$/i;
const ELATIVE_TOKEN_RE = /^[a-zäöå]{2,}(?:sta|stä)$/i;
const MA_INFINITIVE_LOCAL_RE = /(?:massa|mässä|masta|mästä)$/i;

const PERCEPTION_VERB_RE =
  /\b(?:tuntu(?:a|u|vat|i|isi|nut|nyt)?|kuulosta(?:a|vat|i|isi|nut)?|näyttä(?:ä|vät|i|isi|nyt)?|maistu(?:a|u|vat|i|isi|nut)?|tuoksu(?:a|u|vat|i|isi|nut)?|haise(?:e|vat|i|isi)?|vaikutta(?:a|vat|i|isi|nut)?)\b/i;
const STATE_CHANGE_VERB_RE =
  /\b(?:muuttu(?:a|u|vat|i|isi|nut)?|tul(?:la|ee|evat|i|isi|lut)|kasva(?:a|vat|i|isi|nut)?|käänty(?:ä|y|vät|i|isi|nyt)?|opiskel(?:la|ee|evat|i|isi|lut)|valmistu(?:a|u|vat|i|isi|nut)?)\b/i;

function tokenizeLowerWords(phrase: string): string[] {
  return phrase
    .trim()
    .split(/\s+/)
    .map((tok) =>
      tok
        .replace(/^["'‘“«(\[]+/, "")
        .replace(/[.,!?;:)"'’”»\]]+$/, "")
        .toLowerCase()
    )
    .filter(Boolean);
}

function replaceRuleId(
  ids: CanonicalGrammarRuleId[],
  fromId: CanonicalGrammarRuleId,
  toId: CanonicalGrammarRuleId
): CanonicalGrammarRuleId[] {
  const next: CanonicalGrammarRuleId[] = [];
  for (const id of ids) {
    const candidate = id === fromId ? toId : id;
    if (!next.includes(candidate)) {
      next.push(candidate);
    }
  }
  return next.slice(0, 3);
}

function replaceCaseWordInLabel(
  label: string,
  fromPattern: RegExp,
  toLabel: string
): string {
  if (fromPattern.test(label)) {
    return label.replace(fromPattern, toLabel);
  }
  return label;
}

function arraysEqual(a: ReadonlyArray<string> | undefined, b: ReadonlyArray<string>): boolean {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function rewriteConflictingCaseText(
  text: string,
  fromEnRe: RegExp,
  toEn: string,
  fromRuRe: RegExp,
  toRu: string
): string {
  return text.replace(fromEnRe, toEn).replace(fromRuRe, toRu);
}

export interface AnnotationRepairResult {
  annotation: GrammarAnnotation;
  guardsAdjusted: number;
  attachedRuleIds: boolean;
}

/**
 * Shared deterministic repair pass run at ingestion (`applyStaticGrammarChecks`)
 * AND safely on read/publish (`sanitizeArticleDocument`) so catalog updates and
 * morphological contradiction guards apply consistently to both new and archived articles.
 */
export function repairGrammarAnnotation(
  ann: GrammarAnnotation,
  explicitSeedRuleIds?: CanonicalGrammarRuleId[]
): AnnotationRepairResult {
  let next = ann;
  let guardsAdjusted = 0;

  let resolvedIds = extractCanonicalRuleIdsFromAnnotation(
    explicitSeedRuleIds ? { ...next, ruleIds: explicitSeedRuleIds } : next
  );

  const tokens = tokenizeLowerWords(next.finnishFeature);
  const explanationBlob = [
    next.explanations?.en ?? "",
    next.explanations?.ru ?? "",
    next.simpleExplanations?.en ?? "",
    next.simpleExplanations?.ru ?? "",
    next.grammarBookExplanations?.en ?? "",
    next.grammarBookExplanations?.ru ?? "",
  ]
    .join("\n")
    .toLowerCase();

  // Deterministic guard 1: active negative clause falsely tagged as passiivi
  if (
    resolvedIds.includes("passiivi") &&
    NEGATIVE_VERB_RE.test(next.finnishFeature)
  ) {
    const hasAnyPassiveForm = tokens.some(
      (tok) => !NEGATIVE_VERB_RE.test(tok) && PASSIVE_SUFFIX_RE.test(tok)
    );
    if (!hasAnyPassiveForm) {
      resolvedIds = resolvedIds.filter((id) => id !== "passiivi");
      if (!resolvedIds.includes("kieltolause")) {
        resolvedIds = ["kieltolause" as const, ...resolvedIds].slice(0, 3);
      }
      guardsAdjusted += 1;
    }
  }

  // Deterministic guard 2: standalone -nsa/-nsä possessive wrongly tagged solely as partitiivi
  if (
    resolvedIds.length === 1 &&
    resolvedIds[0] === "partitiivi" &&
    tokens.length === 1 &&
    POSSESSIVE_NSA_RE.test(tokens[0])
  ) {
    resolvedIds = ["omistusliite"];
    guardsAdjusted += 1;
  }

  const hasGenuineTranslativeToken = tokens.some(
    (tok) => !NON_TRANSLATIVE_TOKENS.has(tok) && TRANSLATIVE_TOKEN_RE.test(tok)
  );
  const hasAblativeToken = tokens.some((tok) => ABLATIVE_TOKEN_RE.test(tok));
  const hasAdessiveToken = tokens.some((tok) => ADESSIVE_TOKEN_RE.test(tok));
  const hasAllativeToken = tokens.some((tok) => ALLATIVE_TOKEN_RE.test(tok));

  // Deterministic guard 3: translatiivi (-ksi) mislabeled on ablatiivi (-lta/-ltä) perception expressions
  if (
    resolvedIds.includes("translatiivi") &&
    !resolvedIds.includes("ablatiivi") &&
    !hasGenuineTranslativeToken &&
    hasAblativeToken &&
    (PERCEPTION_VERB_RE.test(next.finnishFeature) || /-lt[aä]\b/i.test(explanationBlob))
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "translatiivi", "ablatiivi");
    const nextLabel = replaceCaseWordInLabel(next.label, /\btranslatiivi\b/gi, "Ablatiivi");

    const fixProse = (text: string): string =>
      rewriteConflictingCaseText(
        text,
        /\btranslative\b/gi,
        "ablative",
        /транслатив[а-я]*/gi,
        "аблатив"
      );

    const bookBlob = `${next.grammarBookExplanations?.en ?? ""}\n${
      next.grammarBookExplanations?.ru ?? ""
    }`.toLowerCase();
    const bookHasContradiction =
      bookBlob.includes("translati") ||
      bookBlob.includes("adessi") ||
      bookBlob.includes("транслат") ||
      bookBlob.includes("адессив");

    next = {
      ...next,
      label: nextLabel,
      explanations: {
        en: fixProse(next.explanations.en),
        ru: fixProse(next.explanations.ru),
      },
      ...(next.simpleExplanations
        ? {
            simpleExplanations: {
              en: fixProse(next.simpleExplanations.en),
              ru: fixProse(next.simpleExplanations.ru),
            },
          }
        : {}),
      ...(next.grammarBookExplanations
        ? {
            grammarBookExplanations: bookHasContradiction
              ? {
                  en: "Perception verbs such as 'tuntua' (to feel/seem), 'kuulostaa' (to sound), and 'näyttää' (to look) govern the ablative case (ablatiivi) ending in -lta/-ltä rather than the translative (-ksi).",
                  ru: "Глаголы восприятия вроде «tuntua» (казаться/ощущаться), «kuulostaa» (звучать) и «näyttää» (выглядеть) требуют аблатива (ablatiivi) на -lta/-ltä, а не транслатива (-ksi).",
                }
              : {
                  en: fixProse(next.grammarBookExplanations.en),
                  ru: fixProse(next.grammarBookExplanations.ru),
                },
          }
        : {}),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  // Deterministic guard 4: symmetric ablatiivi (-lta/-ltä) mislabeled on translatiivi (-ksi)
  if (
    resolvedIds.includes("ablatiivi") &&
    !resolvedIds.includes("translatiivi") &&
    !hasAblativeToken &&
    hasGenuineTranslativeToken &&
    (STATE_CHANGE_VERB_RE.test(next.finnishFeature) || /-ksi\b/i.test(explanationBlob))
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "ablatiivi", "translatiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\bablatiivi\b/gi, "Translatiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  // Deterministic guard 5: unambiguous inessiivi (-ssa/-ssä) <-> elatiivi (-sta/-stä) swap (excluding 3rd infinitives)
  const hasPureInessiveToken = tokens.some(
    (tok) => INESSIVE_TOKEN_RE.test(tok) && !MA_INFINITIVE_LOCAL_RE.test(tok)
  );
  const hasPureElativeToken = tokens.some(
    (tok) => ELATIVE_TOKEN_RE.test(tok) && !MA_INFINITIVE_LOCAL_RE.test(tok)
  );
  if (
    resolvedIds.includes("inessiivi") &&
    !resolvedIds.includes("elatiivi") &&
    !resolvedIds.includes("ma-infinitiivi-inessiivi") &&
    !resolvedIds.includes("e-infinitiivi") &&
    !hasPureInessiveToken &&
    hasPureElativeToken &&
    /-st[aä]\b/i.test(explanationBlob) &&
    !/-ss[aä]\b/i.test(explanationBlob)
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "inessiivi", "elatiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\binessiivi\b/gi, "Elatiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  } else if (
    resolvedIds.includes("elatiivi") &&
    !resolvedIds.includes("inessiivi") &&
    !resolvedIds.includes("ma-infinitiivi-elatiivi") &&
    !hasPureElativeToken &&
    hasPureInessiveToken &&
    /-ss[aä]\b/i.test(explanationBlob) &&
    !/-st[aä]\b/i.test(explanationBlob)
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "elatiivi", "inessiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\belatiivi\b/gi, "Inessiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  // Deterministic guard 6: unambiguous adessiivi (-lla/-llä) <-> allatiivi (-lle) swap
  if (
    resolvedIds.includes("allatiivi") &&
    !resolvedIds.includes("adessiivi") &&
    !hasAllativeToken &&
    hasAdessiveToken &&
    /-ll[aä]\b/i.test(explanationBlob) &&
    !/-lle\b/i.test(explanationBlob)
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "allatiivi", "adessiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\ballatiivi\b/gi, "Adessiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  } else if (
    resolvedIds.includes("adessiivi") &&
    !resolvedIds.includes("allatiivi") &&
    !hasAdessiveToken &&
    hasAllativeToken &&
    /-lle\b/i.test(explanationBlob) &&
    !/-ll[aä]\b/i.test(explanationBlob)
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "adessiivi", "allatiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\badessiivi\b/gi, "Allatiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  let attachedRuleIds = false;
  if (resolvedIds.length > 0) {
    attachedRuleIds = true;
    if (!arraysEqual(next.ruleIds, resolvedIds)) {
      next = {
        ...next,
        ruleIds: resolvedIds,
      };
    }
  } else if (next.ruleIds !== undefined) {
    const cleaned = { ...next };
    delete cleaned.ruleIds;
    next = cleaned;
  }

  return {
    annotation: next,
    guardsAdjusted,
    attachedRuleIds,
  };
}
