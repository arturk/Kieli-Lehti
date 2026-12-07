import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules.ts";
import type { GrammarAnnotation } from "../types/linguistics.ts";
import { extractCanonicalRuleIdsFromAnnotation } from "./grammarScopeResolver.ts";

const NEGATIVE_VERB_RE = /\b(?:en|et|ei|eikä|emme|ette|eivät)\b/i;
const PASSIVE_SUFFIX_RE =
  /(?:taan|tään|daan|dään|laan|lään|naan|nään|raan|rään|ttiin|tiin|ttu|tty|ttava|ttävä)$/i;
const ACTIVE_PARTICIPLE_NUT_RE = /^[a-zäöå]{3,}(?:nut|nyt|neet)$/i;
const AUXILIARY_OLLA_RE = /^(?:on|oli|ovat|olivat|ole|olisi|olisivat)$/i;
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
const MA_ILLATIVE_TOKEN_RE = /^[a-zäöå]{4,}(?:maan|mään)$/i;
const MA_INESSIVE_TOKEN_RE = /^[a-zäöå]{4,}(?:massa|mässä)$/i;
const MA_ELATIVE_TOKEN_RE = /^[a-zäöå]{4,}(?:masta|mästä)$/i;
const ABESSIVE_MATTA_TOKEN_RE = /^[a-zäöå]{4,}(?:matta|mättä)$/i;

const PERCEPTION_VERB_RE =
  /\b(?:tuntu(?:a|u|vat|i|isi|nut|nyt)?|kuulosta(?:a|vat|i|isi|nut)?|näyttä(?:ä|vät|i|isi|nyt)?|maistu(?:a|u|vat|i|isi|nut)?|tuoksu(?:a|u|vat|i|isi|nut)?|haise(?:e|vat|i|isi)?|vaikutta(?:a|vat|i|isi|nut)?)\b/i;
const STATE_CHANGE_VERB_RE =
  /\b(?:muuttu(?:a|u|vat|i|isi|nut)?|tul(?:la|ee|evat|i|isi|lut)|kasva(?:a|vat|i|isi|nut)?|käänty(?:ä|y|vät|i|isi|nyt)?|opiskel(?:la|ee|evat|i|isi|lut)|valmistu(?:a|u|vat|i|isi|nut)?)\b/i;
const A_INF_MODAL_VERB_RE =
  /\b(?:halu(?:ta|aa|avat|si|sivat|nneet)|voi(?:da|vat|si)?|täyty(?:y|i|isi)|pitä(?:ä|isi)|yrittä(?:ä|vät|i|isi|nyt)|aiko(?:a|o|vat|i)|osa(?:ta|a|avat|si)|saatta(?:a|vat|i|isi))\b/i;

const CASE_FAMILY_RULE_IDS = new Set<CanonicalGrammarRuleId>([
  "inessiivi",
  "elatiivi",
  "illatiivi",
  "adessiivi",
  "ablatiivi",
  "allatiivi",
  "nominatiivi",
  "genetiivi",
  "partitiivi",
  "essiivi",
  "translatiivi",
  "postpositio-genetiivi",
  "omistusliite",
  "lukusana-partitiivi",
]);

const CLAUSE_VERB_FAMILY_RULE_IDS = new Set<CanonicalGrammarRuleId>([
  "preesens",
  "imperfekti",
  "perfekti",
  "pluskvamperfekti",
  "passiivi",
  "kieltolause",
  "konditionaali",
  "ehtolause",
  "relatiivilause",
  "partisiippirakenne",
  "eksistentiaalilause",
]);

const CONNECTOR_FAMILY_RULE_IDS = new Set<CanonicalGrammarRuleId>([
  "liitepartikkeli",
  "konjunktio",
]);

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

  // Deterministic guard 7: unambiguous elatiivi (-sta/-stä) <-> ablatiivi (-lta/-ltä) swap
  if (
    resolvedIds.includes("elatiivi") &&
    !resolvedIds.includes("ablatiivi") &&
    !resolvedIds.includes("ma-infinitiivi-elatiivi") &&
    !hasPureElativeToken &&
    hasAblativeToken
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "elatiivi", "ablatiivi");
    const fixProse = (text: string): string =>
      rewriteConflictingCaseText(
        text,
        /\belative\b/gi,
        "ablative",
        /элатив[а-я]*/gi,
        "аблатив"
      );
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\belatiivi\b/gi, "Ablatiivi"),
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
            grammarBookExplanations: {
              en: fixProse(next.grammarBookExplanations.en),
              ru: fixProse(next.grammarBookExplanations.ru),
            },
          }
        : {}),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  } else if (
    resolvedIds.includes("ablatiivi") &&
    !resolvedIds.includes("elatiivi") &&
    !hasAblativeToken &&
    hasPureElativeToken &&
    /-st[aä]\b/i.test(explanationBlob)
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "ablatiivi", "elatiivi");
    next = {
      ...next,
      label: replaceCaseWordInLabel(next.label, /\bablatiivi\b/gi, "Elatiivi"),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  // Deterministic guard 8: active intransitive -nut/-nyt (e.g. "on löytynyt") falsely tagged as passiivi
  if (resolvedIds.includes("passiivi")) {
    const hasPassiveForm = tokens.some((tok) => PASSIVE_SUFFIX_RE.test(tok));
    const hasActiveNutParticiple = tokens.some((tok) =>
      ACTIVE_PARTICIPLE_NUT_RE.test(tok)
    );
    const hasOllaAux = tokens.some((tok) => AUXILIARY_OLLA_RE.test(tok));
    if (!hasPassiveForm && hasActiveNutParticiple && hasOllaAux) {
      const targetTense: CanonicalGrammarRuleId = tokens.some(
        (tok) => tok === "oli" || tok === "olivat"
      )
        ? "pluskvamperfekti"
        : "perfekti";
      resolvedIds = resolvedIds.filter((id) => id !== "passiivi");
      if (!resolvedIds.includes(targetTense)) {
        resolvedIds = [targetTense, ...resolvedIds].slice(0, 3);
      }
      const nextLabel = next.label
        .replace(/passiivin\s+/gi, "")
        .replace(/\bpassiivi\b/gi, targetTense === "pluskvamperfekti" ? "Pluskvamperfekti" : "Perfekti")
        .trim();
      const fixBook = next.grammarBookExplanations
        ? {
            en: "The active perfect (perfekti) combines present-tense olla with the -nut/-nyt participle to show a completed event whose result is present now, without passive morphology.",
            ru: "Активный перфект (perfekti) сочетает глагол olla в настоящем времени с причастием на -nut/-nyt, показывая совершившееся событие без пассивного суффикса.",
          }
        : undefined;
      next = {
        ...next,
        label: nextLabel ? nextLabel.charAt(0).toUpperCase() + nextLabel.slice(1) : "Perfekti",
        ...(fixBook ? { grammarBookExplanations: fixBook } : {}),
        verificationStatus: "contradiction-repaired",
      };
      guardsAdjusted += 1;
    }
  }

  // Deterministic guard 9: A-infinitive or -matta/-mättä abessive falsely tagged as ma-infinitiivi-*
  const hasMaIllative = tokens.some((tok) => MA_ILLATIVE_TOKEN_RE.test(tok));
  const hasMaInessive = tokens.some((tok) => MA_INESSIVE_TOKEN_RE.test(tok));
  const hasMaElative = tokens.some((tok) => MA_ELATIVE_TOKEN_RE.test(tok));
  const hasAbessiveMatta = tokens.some((tok) => ABESSIVE_MATTA_TOKEN_RE.test(tok));

  if (
    resolvedIds.includes("ma-infinitiivi-illatiivi") &&
    !hasMaIllative &&
    (resolvedIds.includes("a-infinitiivi") ||
      A_INF_MODAL_VERB_RE.test(next.finnishFeature) ||
      next.label.toLowerCase().includes("a-infinitiivi"))
  ) {
    resolvedIds = resolvedIds.filter((id) => id !== "ma-infinitiivi-illatiivi");
    if (!resolvedIds.includes("a-infinitiivi")) {
      resolvedIds = ["a-infinitiivi" as const, ...resolvedIds].slice(0, 3);
    }
    next = {
      ...next,
      label: replaceCaseWordInLabel(
        next.label,
        /\bma-infinitiivi-illatiivi\b/gi,
        "A-infinitiivi"
      ),
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  if (
    resolvedIds.includes("ma-infinitiivi-inessiivi") &&
    !hasMaInessive &&
    hasAbessiveMatta
  ) {
    resolvedIds = resolvedIds.filter((id) => id !== "ma-infinitiivi-inessiivi");
    if (hasMaIllative && !resolvedIds.includes("ma-infinitiivi-illatiivi")) {
      resolvedIds = [...resolvedIds, "ma-infinitiivi-illatiivi" as const].slice(0, 3);
    }
    if (!resolvedIds.includes("verbirektio")) {
      resolvedIds = [...resolvedIds, "verbirektio" as const].slice(0, 3);
    }
    next = {
      ...next,
      label: hasMaIllative
        ? "MA-infinitiivi (-maan) + abessiivi (-matta)"
        : "Verbirektio + abessiivi (-matta)",
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  if (resolvedIds.includes("ma-infinitiivi-elatiivi") && !hasMaElative) {
    resolvedIds = replaceRuleId(resolvedIds, "ma-infinitiivi-elatiivi", "elatiivi");
    guardsAdjusted += 1;
  }

  // Deterministic guard 10: preposition "ennen + partitiivi" falsely tagged as postpositio-genetiivi
  if (
    resolvedIds.includes("postpositio-genetiivi") &&
    tokens.length >= 2 &&
    tokens[0] === "ennen"
  ) {
    resolvedIds = replaceRuleId(resolvedIds, "postpositio-genetiivi", "partitiivi");
    next = {
      ...next,
      label: /postpositio/i.test(next.label)
        ? next.label
            .replace(/postpositio/gi, "Prepositio")
            .replace(/genetiivi/gi, "partitiivi")
        : "Prepositio + partitiivi",
      verificationStatus: "contradiction-repaired",
    };
    guardsAdjusted += 1;
  }

  // Deterministic guard 11: category "case" used on pure verb/clause or connector annotations
  if (
    next.category === "case" &&
    resolvedIds.length > 0 &&
    !resolvedIds.some((id) => CASE_FAMILY_RULE_IDS.has(id) || id === "verbirektio")
  ) {
    if (resolvedIds.every((id) => CONNECTOR_FAMILY_RULE_IDS.has(id))) {
      next = { ...next, category: "connector" };
      guardsAdjusted += 1;
    } else if (resolvedIds.some((id) => CLAUSE_VERB_FAMILY_RULE_IDS.has(id))) {
      next = { ...next, category: "clause" };
      guardsAdjusted += 1;
    }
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
