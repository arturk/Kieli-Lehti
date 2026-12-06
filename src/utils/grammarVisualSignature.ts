import type {
  CanonicalGrammarRuleId,
  GrammarScopeId,
} from "../data/grammarScopeRules.ts";
import type { GrammarAnnotation, GrammarCategory } from "../types/linguistics.ts";
import { resolveGrammarScopesForAnnotation } from "./grammarScopeResolver.ts";
import type { MorphemeTokenSplit } from "./morphemeSplitter.ts";

export type GrammarMotionCueKind =
  | "inside"
  | "out"
  | "in"
  | "surface"
  | "off"
  | "onto"
  | "transform"
  | "timeline"
  | "chain"
  | "negate"
  | "link";

export interface GrammarVisualSignature {
  scopeId: GrammarScopeId | null;
  primaryRuleId: CanonicalGrammarRuleId | null;
  ruleIds: CanonicalGrammarRuleId[];
  cssClass: string;
  motionCue: {
    symbol: string;
    kind: GrammarMotionCueKind;
  } | null;
}

const CATEGORY_FALLBACK_SLOT: Record<GrammarCategory, number> = {
  case: 0,
  clause: 1,
  rection: 2,
  connector: 3,
  subject: 5,
};

const RULE_MOTION_CUE: Partial<
  Record<CanonicalGrammarRuleId, { symbol: string; kind: GrammarMotionCueKind }>
> = {
  inessiivi: { symbol: "●", kind: "inside" },
  elatiivi: { symbol: "←", kind: "out" },
  illatiivi: { symbol: "→", kind: "in" },
  adessiivi: { symbol: "◉", kind: "surface" },
  ablatiivi: { symbol: "↖", kind: "off" },
  allatiivi: { symbol: "↘", kind: "onto" },
  essiivi: { symbol: "◆", kind: "surface" },
  translatiivi: { symbol: "↻", kind: "transform" },
  preesens: { symbol: "●", kind: "timeline" },
  imperfekti: { symbol: "←", kind: "timeline" },
  perfekti: { symbol: "↳", kind: "timeline" },
  pluskvamperfekti: { symbol: "⇤", kind: "timeline" },
  kieltolause: { symbol: "✕", kind: "negate" },
  konditionaali: { symbol: "⇄", kind: "transform" },
  "ma-infinitiivi-illatiivi": { symbol: "→", kind: "in" },
  "ma-infinitiivi-inessiivi": { symbol: "●", kind: "inside" },
  "ma-infinitiivi-elatiivi": { symbol: "←", kind: "out" },
  "postpositio-genetiivi": { symbol: "↔", kind: "link" },
  verbirektio: { symbol: "↦", kind: "chain" },
  liitepartikkeli: { symbol: "+", kind: "link" },
};

export function getScopeCssClass(
  scopeId: GrammarScopeId | null,
  fallbackCategory: GrammarCategory = "case"
): string {
  if (scopeId) {
    return `grammar-scope-${scopeId}`;
  }
  const slot = CATEGORY_FALLBACK_SLOT[fallbackCategory] ?? 0;
  return `grammar-slot-${slot}`;
}

export function getMotionCueForRule(
  ruleId: CanonicalGrammarRuleId | null | undefined
): { symbol: string; kind: GrammarMotionCueKind } | null {
  if (!ruleId) return null;
  return RULE_MOTION_CUE[ruleId] ?? null;
}

export function getMotionClassForCue(
  kind: GrammarMotionCueKind | undefined
): string {
  if (kind === "in" || kind === "onto") return "cue-motion-in";
  if (kind === "out" || kind === "off") return "cue-motion-out";
  return "cue-motion-default";
}

export function buildRuleSlotMap(
  ruleIds: ReadonlyArray<CanonicalGrammarRuleId>
): ReadonlyMap<CanonicalGrammarRuleId, number> {
  const map = new Map<CanonicalGrammarRuleId, number>();
  ruleIds.forEach((id, idx) => {
    if (!map.has(id)) {
      map.set(id, idx % 3);
    }
  });
  return map;
}

export interface RuleLinkState {
  ruleSlotMap?: ReadonlyMap<CanonicalGrammarRuleId, number>;
  tokensByRuleId?: ReadonlyMap<
    CanonicalGrammarRuleId,
    ReadonlyArray<MorphemeTokenSplit>
  >;
  hoveredRuleId?: CanonicalGrammarRuleId | null;
  onHoverRuleId?: (ruleId: CanonicalGrammarRuleId | null) => void;
}

export function getRuleSlotCssClass(
  ruleId: CanonicalGrammarRuleId | null | undefined,
  ruleSlotMap?: ReadonlyMap<CanonicalGrammarRuleId, number>
): string {
  if (!ruleId || !ruleSlotMap) return "";
  const slot = ruleSlotMap.get(ruleId);
  return typeof slot === "number" ? `rule-slot-${slot}` : "";
}

export function getVisualSignatureForAnnotation(
  annotation: Pick<
    GrammarAnnotation,
    "category" | "label" | "finnishFeature" | "explanations" | "ruleId" | "ruleIds"
  >
): GrammarVisualSignature {
  const matches = resolveGrammarScopesForAnnotation(annotation);
  const primary = matches[0] ?? null;
  const scopeId = primary?.scope.id ?? null;
  const primaryRuleId = primary?.rule.id ?? null;

  return {
    scopeId,
    primaryRuleId,
    ruleIds: matches.map((m) => m.rule.id),
    cssClass: getScopeCssClass(scopeId, annotation.category),
    motionCue: getMotionCueForRule(primaryRuleId),
  };
}
