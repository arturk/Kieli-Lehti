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

type AnnotationInput = Pick<
  GrammarAnnotation,
  "label" | "category" | "finnishFeature" | "explanations" | "ruleId" | "ruleIds"
>;

interface LabelFragmentRule {
  test: (
    fragmentLower: string,
    ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">,
    matchedSoFar: ReadonlyArray<CanonicalGrammarRuleId>
  ) => boolean;
  resolve: (
    ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">
  ) => CanonicalGrammarRuleId;
  stopAfterMatch?: boolean;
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

export function isCanonicalGrammarRuleId(
  id: string
): id is CanonicalGrammarRuleId {
  return STATIC_GRAMMAR_RULE_BY_ID.has(id as CanonicalGrammarRuleId);
}

function normalizeRuleIdToken(rawId: string): CanonicalGrammarRuleId | null {
  const normalized = rawId.trim().toLowerCase();
  if (isCanonicalGrammarRuleId(normalized)) return normalized;
  return V2_RULE_ID_TO_CANONICAL[normalized] ?? null;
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

function regexLabelRule(
  ruleId: CanonicalGrammarRuleId,
  pattern: RegExp,
  extraGuard?: (fragmentLower: string) => boolean
): LabelFragmentRule {
  return {
    test: (fragmentLower) =>
      pattern.test(fragmentLower) && (!extraGuard || extraGuard(fragmentLower)),
    resolve: () => ruleId,
  };
}

const LABEL_FRAGMENT_RULES: ReadonlyArray<LabelFragmentRule> = [
  // Multi-word specialized patterns checked first
  {
    test: (f) => f.includes("postpositio") && !f.includes("prepositio"),
    resolve: () => "postpositio-genetiivi",
    stopAfterMatch: true,
  },
  {
    test: (f) => f.includes("lukusana") && HAS_PARTITIIVI_RE.test(f),
    resolve: () => "lukusana-partitiivi",
    stopAfterMatch: true,
  },
  {
    test: (f) => f.includes("eksistentiaalilause"),
    resolve: () => "eksistentiaalilause",
  },
  {
    test: (f) => f.includes("verbirektio") || f.includes("rektio"),
    resolve: () => "verbirektio",
  },
  regexLabelRule("pluskvamperfekti", HAS_PLUSKVAMPERFEKTI_RE),
  {
    test: (f, _ann, matched) =>
      !matched.includes("pluskvamperfekti") && HAS_PERFEKTI_RE.test(f),
    resolve: () => "perfekti",
  },
  regexLabelRule("imperfekti", HAS_IMPERFEKTI_RE),
  regexLabelRule("preesens", HAS_PREESENS_RE),
  regexLabelRule("passiivi", HAS_PASSIIVI_RE),
  regexLabelRule("konditionaali", HAS_KONDITIONAALI_RE),
  {
    test: (f) => f.includes("kieltolause") || f.includes("kieltoverbi"),
    resolve: () => "kieltolause",
  },
  { test: (f) => f.includes("ehtolause"), resolve: () => "ehtolause" },
  { test: (f) => f.includes("relatiiv"), resolve: () => "relatiivilause" },
  {
    test: (f) =>
      f.includes("partisiippi") ||
      f.includes("referatiivi") ||
      f.includes("temporaalirakenne"),
    resolve: () => "partisiippirakenne",
  },
  {
    test: (f) =>
      f.includes("infinitiivi") ||
      f.includes("progressiivinen") ||
      f.includes("modaalirakenne"),
    resolve: (ann) => inferInfinitiveRuleFromAnnotation(ann),
  },
  {
    test: (f) =>
      f.includes("possessiivisuffiksi") || f.includes("omistusliite"),
    resolve: () => "omistusliite",
  },
  {
    test: (f, ann) =>
      f.includes("liitepartikkeli") ||
      f.includes("enkliittinen") ||
      (f.includes("partikkeli") &&
        /(?:^|\s|[-–—/])(?:kin|kaan|kään|ko|kö|han|hän|pa|pä)\b/i.test(
          `${f} ${ann.explanations?.en ?? ""} ${ann.explanations?.ru ?? ""}`
        )),
    resolve: () => "liitepartikkeli",
  },

  // Case detections (inner local cases exclude infinitive labels)
  regexLabelRule(
    "inessiivi",
    HAS_INESSIIVI_RE,
    (f) => !f.includes("infinitiivi")
  ),
  regexLabelRule(
    "elatiivi",
    HAS_ELATIIVI_RE,
    (f) => !f.includes("infinitiivi")
  ),
  regexLabelRule(
    "illatiivi",
    HAS_ILLATIIVI_RE,
    (f) => !f.includes("infinitiivi")
  ),
  regexLabelRule("adessiivi", HAS_ADESSIIVI_RE),
  regexLabelRule("ablatiivi", HAS_ABLATIIVI_RE),
  regexLabelRule("allatiivi", HAS_ALLATIIVI_RE),
  regexLabelRule("essiivi", HAS_ESSIIVI_RE),
  regexLabelRule("translatiivi", HAS_TRANSLATIIVI_RE),
  regexLabelRule("partitiivi", HAS_PARTITIIVI_RE),
  regexLabelRule("genetiivi", HAS_GENETIIVI_RE),
  regexLabelRule("nominatiivi", HAS_NOMINATIIVI_RE),
  {
    test: (f, _ann, matched) =>
      !matched.includes("ehtolause") &&
      !matched.includes("relatiivilause") &&
      (f.includes("konjunktio") ||
        f.includes("että-lause") ||
        f.includes("koska-lause") ||
        f.includes("mutta-lause") ||
        f.includes("kun-lause")),
    resolve: () => "konjunktio",
  },
];

function matchSingleClauseFragment(
  fragmentLower: string,
  ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">
): CanonicalGrammarRuleId[] {
  const ids: CanonicalGrammarRuleId[] = [];
  for (const rule of LABEL_FRAGMENT_RULES) {
    if (!rule.test(fragmentLower, ann, ids)) continue;
    const resolved = rule.resolve(ann);
    if (!ids.includes(resolved)) {
      ids.push(resolved);
    }
    if (rule.stopAfterMatch) {
      return ids;
    }
  }
  return ids;
}

function collectExplicitRuleIds(
  ann: Pick<GrammarAnnotation, "ruleId" | "ruleIds">,
  add: (id: CanonicalGrammarRuleId | null | undefined) => void
): void {
  if (Array.isArray(ann.ruleIds)) {
    for (const rawId of ann.ruleIds) {
      add(normalizeRuleIdToken(rawId));
    }
  }
  if (ann.ruleId) {
    add(normalizeRuleIdToken(ann.ruleId));
  }
}

function collectLabelRuleIds(
  ann: Pick<GrammarAnnotation, "label" | "finnishFeature" | "explanations">,
  ordered: ReadonlyArray<CanonicalGrammarRuleId>,
  add: (id: CanonicalGrammarRuleId | null | undefined) => void
): void {
  const fullLabelLower = ann.label.trim().toLowerCase();
  if (!fullLabelLower) return;

  if (fullLabelLower.includes("postpositio") && !fullLabelLower.includes("prepositio")) {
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

export function extractCanonicalRuleIdsFromAnnotation(
  ann: AnnotationInput
): CanonicalGrammarRuleId[] {
  const ordered: CanonicalGrammarRuleId[] = [];
  const add = (id: CanonicalGrammarRuleId | null | undefined) => {
    if (id && STATIC_GRAMMAR_RULE_BY_ID.has(id) && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  collectExplicitRuleIds(ann, add);
  collectLabelRuleIds(ann, ordered, add);

  // Surface safeguard: surface -maan/-mään infinitive alongside another rule if omitted
  const fullLabelLower = ann.label.trim().toLowerCase();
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
  ann: AnnotationInput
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
