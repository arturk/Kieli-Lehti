import {
  STATIC_GRAMMAR_RULE_BY_ID,
  type CanonicalGrammarRuleId,
  type GrammarScopeFamily,
  type StaticGrammarRule,
} from "../data/grammarScopeRules.ts";
import type { GrammarAnnotation } from "../types/linguistics.ts";

export interface ResolvedGrammarRuleMatch {
  rule: StaticGrammarRule;
  scope: GrammarScopeFamily;
}

const V2_RULE_ID_TO_CANONICAL: Record<string, CanonicalGrammarRuleId> = {
  "fi.case.inessiivi.v1": "inessiivi",
  "fi.case.elatiivi.v1": "elatiivi",
  "fi.case.illatiivi.v1": "illatiivi",
  "fi.case.adessiivi.v1": "adessiivi",
  "fi.case.ablatiivi.v1": "ablatiivi",
  "fi.case.allatiivi.v1": "allatiivi",
  "fi.case.partitiivi.v1": "partitiivi",
  "fi.rection.postpositio-genetiivi.v1": "postpositio-genetiivi",
  "fi.clause.kieltolause-aktiivi.v1": "kieltolause",
  "fi.clause.passiivi.v1": "passiivi",
  "fi.clause.perfekti.v1": "perfekti",
  "fi.clause.ehtolause.v1": "ehtolause",
  "fi.repair.omistusliite.v1": "omistusliite",
  "fi.repair.nominatiivi.v1": "nominatiivi",
  "fi.repair.partisiippi.v1": "partisiippirakenne",
};

const MA_ILLATIVE_SURFACE_RE = /[a-zäöå]{4,}(?:maan|mään)\b/i;
const MA_INESSIVE_SURFACE_RE = /[a-zäöå]{4,}(?:massa|mässä)\b/i;
const MA_ELATIVE_SURFACE_RE = /[a-zäöå]{4,}(?:masta|mästä)\b/i;

export function isCanonicalGrammarRuleId(
  id: string
): id is CanonicalGrammarRuleId {
  return STATIC_GRAMMAR_RULE_BY_ID.has(id as CanonicalGrammarRuleId);
}

function inferInfinitiveRuleFromAnnotation(
  ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">
): CanonicalGrammarRuleId {
  const labelLower = ann.label.toLowerCase();
  const featureLower = ann.finnishFeature.toLowerCase();
  const explLower = `${ann.explanations?.en ?? ""}\n${ann.explanations?.ru ?? ""}`.toLowerCase();

  if (
    labelLower.includes("-maan") ||
    labelLower.includes("-mään") ||
    labelLower.includes("ma-infinitiivin illatiivi") ||
    labelLower.includes("3. infinitiivin illatiivi") ||
    MA_ILLATIVE_SURFACE_RE.test(featureLower) ||
    explLower.includes("-maan") ||
    explLower.includes("-mään")
  ) {
    return "ma-infinitiivi-illatiivi";
  }

  if (
    labelLower.includes("-massa") ||
    labelLower.includes("-mässä") ||
    labelLower.includes("3. infinitiivin inessiivi") ||
    labelLower.includes("ma-infinitiivin inessiivi") ||
    labelLower.includes("progressiivinen") ||
    MA_INESSIVE_SURFACE_RE.test(featureLower) ||
    explLower.includes("-massa") ||
    explLower.includes("-mässä")
  ) {
    return "ma-infinitiivi-inessiivi";
  }

  if (
    labelLower.includes("-masta") ||
    labelLower.includes("-mästä") ||
    labelLower.includes("3. infinitiivin elatiivi") ||
    labelLower.includes("ma-infinitiivin elatiivi") ||
    MA_ELATIVE_SURFACE_RE.test(featureLower) ||
    explLower.includes("-masta") ||
    explLower.includes("-mästä")
  ) {
    return "ma-infinitiivi-elatiivi";
  }

  if (
    labelLower.includes("e-infinitiivi") ||
    labelLower.includes("2. infinitiivi")
  ) {
    return "e-infinitiivi";
  }

  return "a-infinitiivi";
}

const HAS_PLUSKVAMPERFEKTI_RE = /(?:^|[^a-zäöå])pluskvamperfekti/i;
const HAS_PERFEKTI_RE = /(?:^|[^a-zäöå])perfekti/i;
const HAS_IMPERFEKTI_RE = /(?:^|[^a-zäöå])imperfekti/i;
const HAS_PREESENS_RE = /(?:^|[^a-zäöå])preesens/i;
const HAS_PASSIIVI_RE = /(?:^|[^a-zäöå])passiivi/i;
const HAS_KONDITIONAALI_RE = /(?:^|[^a-zäöå])konditionaali/i;
const HAS_INESSIIVI_RE = /(?:^|[^a-zäöå])inessiivi/i;
const HAS_ELATIIVI_RE = /(?:^|[^a-zäöå])elatiivi/i;
const HAS_ILLATIIVI_RE = /(?:^|[^a-zäöå])illatiivi/i;
const HAS_ADESSIIVI_RE = /(?:^|[^a-zäöå])adessiivi/i;
const HAS_ABLATIIVI_RE = /(?:^|[^a-zäöå])ablatiivi/i;
const HAS_ALLATIIVI_RE = /(?:^|[^a-zäöå])allatiivi/i;
const HAS_ESSIIVI_RE = /(?:^|[^a-zäöå])essiivi/i;
const HAS_TRANSLATIIVI_RE = /(?:^|[^a-zäöå])translatiivi/i;
const HAS_PARTITIIVI_RE = /(?:^|[^a-zäöå])partitiivi/i;
const HAS_GENETIIVI_RE = /(?:^|[^a-zäöå])(?:genetiivi|akkusatiivi|totaaliobjekti)/i;
const HAS_NOMINATIIVI_RE = /(?:^|[^a-zäöå])nominatiivi/i;

function matchSingleClauseFragment(
  fragmentLower: string,
  ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">
): CanonicalGrammarRuleId[] {
  const ids: CanonicalGrammarRuleId[] = [];
  const push = (id: CanonicalGrammarRuleId) => {
    if (!ids.includes(id)) ids.push(id);
  };

  // Multi-word specialized patterns checked first
  if (fragmentLower.includes("postpositio")) {
    push("postpositio-genetiivi");
    return ids;
  }

  if (
    fragmentLower.includes("lukusana") &&
    HAS_PARTITIIVI_RE.test(fragmentLower)
  ) {
    push("lukusana-partitiivi");
    return ids;
  }

  if (fragmentLower.includes("eksistentiaalilause")) {
    push("eksistentiaalilause");
  }

  if (fragmentLower.includes("verbirektio") || fragmentLower.includes("rektio")) {
    push("verbirektio");
  }

  if (HAS_PLUSKVAMPERFEKTI_RE.test(fragmentLower)) {
    push("pluskvamperfekti");
  } else if (HAS_PERFEKTI_RE.test(fragmentLower)) {
    push("perfekti");
  }

  if (HAS_IMPERFEKTI_RE.test(fragmentLower)) {
    push("imperfekti");
  }
  if (HAS_PREESENS_RE.test(fragmentLower)) {
    push("preesens");
  }
  if (HAS_PASSIIVI_RE.test(fragmentLower)) {
    push("passiivi");
  }
  if (HAS_KONDITIONAALI_RE.test(fragmentLower)) {
    push("konditionaali");
  }
  if (
    fragmentLower.includes("kieltolause") ||
    fragmentLower.includes("kieltoverbi")
  ) {
    push("kieltolause");
  }

  if (fragmentLower.includes("ehtolause")) {
    push("ehtolause");
  }

  if (fragmentLower.includes("relatiiv")) {
    push("relatiivilause");
  }

  if (
    fragmentLower.includes("partisiippi") ||
    fragmentLower.includes("referatiivi") ||
    fragmentLower.includes("temporaalirakenne")
  ) {
    push("partisiippirakenne");
  }

  if (
    fragmentLower.includes("infinitiivi") ||
    fragmentLower.includes("progressiivinen") ||
    fragmentLower.includes("modaalirakenne")
  ) {
    push(inferInfinitiveRuleFromAnnotation(ann));
  }

  if (
    fragmentLower.includes("possessiivisuffiksi") ||
    fragmentLower.includes("omistusliite")
  ) {
    push("omistusliite");
  }

  // Case detections (guarded by word-start boundaries & excluding infinitive labels)
  if (
    HAS_INESSIIVI_RE.test(fragmentLower) &&
    !fragmentLower.includes("infinitiivi")
  ) {
    push("inessiivi");
  }
  if (
    HAS_ELATIIVI_RE.test(fragmentLower) &&
    !fragmentLower.includes("infinitiivi")
  ) {
    push("elatiivi");
  }
  if (
    HAS_ILLATIIVI_RE.test(fragmentLower) &&
    !fragmentLower.includes("infinitiivi")
  ) {
    push("illatiivi");
  }
  if (HAS_ADESSIIVI_RE.test(fragmentLower)) {
    push("adessiivi");
  }
  if (HAS_ABLATIIVI_RE.test(fragmentLower)) {
    push("ablatiivi");
  }
  if (HAS_ALLATIIVI_RE.test(fragmentLower)) {
    push("allatiivi");
  }
  if (HAS_ESSIIVI_RE.test(fragmentLower)) {
    push("essiivi");
  }
  if (HAS_TRANSLATIIVI_RE.test(fragmentLower)) {
    push("translatiivi");
  }
  if (HAS_PARTITIIVI_RE.test(fragmentLower)) {
    push("partitiivi");
  }
  if (HAS_GENETIIVI_RE.test(fragmentLower)) {
    push("genetiivi");
  }
  if (HAS_NOMINATIIVI_RE.test(fragmentLower)) {
    push("nominatiivi");
  }

  if (
    !ids.includes("ehtolause") &&
    !ids.includes("relatiivilause") &&
    (fragmentLower.includes("konjunktio") ||
      fragmentLower.includes("että-lause") ||
      fragmentLower.includes("koska-lause") ||
      fragmentLower.includes("mutta-lause") ||
      fragmentLower.includes("kun-lause"))
  ) {
    push("konjunktio");
  }

  return ids;
}

export function extractCanonicalRuleIdsFromAnnotation(
  ann: Pick<
    GrammarAnnotation,
    "label" | "category" | "finnishFeature" | "explanations" | "ruleId" | "ruleIds"
  >
): CanonicalGrammarRuleId[] {
  const ordered: CanonicalGrammarRuleId[] = [];
  const add = (id: CanonicalGrammarRuleId | undefined) => {
    if (id && STATIC_GRAMMAR_RULE_BY_ID.has(id) && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  // 1. Explicit canonical ruleIds from streamlined v2/v3 ingestion
  if (Array.isArray(ann.ruleIds)) {
    for (const rawId of ann.ruleIds) {
      const normalized = rawId.trim().toLowerCase();
      if (isCanonicalGrammarRuleId(normalized)) {
        add(normalized);
      } else if (normalized in V2_RULE_ID_TO_CANONICAL) {
        add(V2_RULE_ID_TO_CANONICAL[normalized]);
      }
    }
  }

  // 2. Legacy v2 single ruleId
  if (ann.ruleId) {
    const normalizedV2 = ann.ruleId.trim().toLowerCase();
    if (isCanonicalGrammarRuleId(normalizedV2)) {
      add(normalizedV2);
    } else if (normalizedV2 in V2_RULE_ID_TO_CANONICAL) {
      add(V2_RULE_ID_TO_CANONICAL[normalizedV2]);
    }
  }

  // 3. Always inspect label + phrase surface so compound labels (like "Perfekti + infinitiivi"
  //    or v1 archive notes) resolve every participating rule cleanly.
  const fullLabelLower = ann.label.trim().toLowerCase();
  if (fullLabelLower) {
    // Handle composite phrases before naive "+" splitting
    if (fullLabelLower.includes("postpositio")) {
      add("postpositio-genetiivi");
    }
    if (
      fullLabelLower.includes("lukusana") &&
      fullLabelLower.includes("partitiivi")
    ) {
      add("lukusana-partitiivi");
    }

    const parts = fullLabelLower
      .split(/[+/|,]/)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of parts.length > 0 ? parts : [fullLabelLower]) {
      for (const matchedId of matchSingleClauseFragment(part, ann)) {
        // Avoid duplicating genetiivi alongside postpositio-genetiivi or partitiivi alongside lukusana-partitiivi
        if (
          matchedId === "genetiivi" &&
          ordered.includes("postpositio-genetiivi")
        ) {
          continue;
        }
        if (
          matchedId === "partitiivi" &&
          ordered.includes("lukusana-partitiivi")
        ) {
          continue;
        }
        add(matchedId);
      }
    }
  }

  // 4. Surface safeguard: if phrase clearly contains a -maan/-mään verb form alongside another rule
  //    (e.g., "on pyrkinyt ratkaisemaan") and no infinitive rule was added yet, surface it.
  if (
    MA_ILLATIVE_SURFACE_RE.test(ann.finnishFeature) &&
    !ordered.includes("ma-infinitiivi-illatiivi") &&
    (ann.explanations?.en?.toLowerCase().includes("-maan") ||
      ann.explanations?.en?.toLowerCase().includes("infinitive") ||
      ann.explanations?.ru?.toLowerCase().includes("инфинитив") ||
      fullLabelLower.includes("infinitiiv"))
  ) {
    add("ma-infinitiivi-illatiivi");
  }

  return ordered.slice(0, 3);
}

export function resolveGrammarScopesForAnnotation(
  ann: Pick<
    GrammarAnnotation,
    "label" | "category" | "finnishFeature" | "explanations" | "ruleId" | "ruleIds"
  >
): ResolvedGrammarRuleMatch[] {
  const ruleIds = extractCanonicalRuleIdsFromAnnotation(ann);
  const matches: ResolvedGrammarRuleMatch[] = [];
  for (const id of ruleIds) {
    const entry = STATIC_GRAMMAR_RULE_BY_ID.get(id);
    if (entry) {
      matches.push(entry);
    }
  }
  return matches;
}
