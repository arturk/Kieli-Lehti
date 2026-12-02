import {
  CANONICAL_RULE_IDS,
  type CanonicalGrammarRuleId,
} from "../../src/data/grammarScopeRules.ts";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
} from "../../src/types/linguistics.ts";
import {
  extractCanonicalRuleIdsFromAnnotation,
  isCanonicalGrammarRuleId,
} from "../../src/utils/grammarScopeResolver.ts";

const CANONICAL_ID_SET = new Set<string>(CANONICAL_RULE_IDS);

const CEFR_TAG_RE = /\b(?:CEFR|A1|A2|B1|B2|C1|C2)\b/g;

const JARGON_BLOCKLIST = [
  "genitive-accusative",
  "morphological realization",
  "syntactic valence",
  "clitic particle",
  "participial modifier",
  "генитив-аккузатив",
  "тотальный объект",
  "препозиционное управление",
];

const NEGATIVE_VERB_RE = /\b(?:en|et|ei|eikä|emme|ette|eivät)\b/i;
const PASSIVE_SUFFIX_RE =
  /(?:taan|tään|daan|dään|laan|lään|naan|nään|raan|rään|tiin|ttiin|ttu|tty|tu|ty|da|dä|ta|tä|la|lä|na|nä|ra|rä)\b/i;
const POSSESSIVE_NSA_RE = /^[a-zäöå]{3,}(?:nsa|nsä)$/i;

export interface StaticCheckSummary {
  annotationsChecked: number;
  ruleIdsAttached: number;
  guardsAdjusted: number;
  warnings: string[];
}

export function getCanonicalRuleIdPromptList(): string {
  return CANONICAL_RULE_IDS.join(", ");
}

function sanitizePlainExplanationText(text: string): string {
  return text
    .replace(CEFR_TAG_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\(\s*\)/g, "")
    .trim();
}

function normalizeCandidateRuleIds(
  rawRuleIds: ReadonlyArray<string> | undefined
): CanonicalGrammarRuleId[] {
  if (!Array.isArray(rawRuleIds)) return [];
  const valid: CanonicalGrammarRuleId[] = [];
  for (const raw of rawRuleIds) {
    if (typeof raw !== "string") continue;
    const norm = raw.trim().toLowerCase();
    if (
      CANONICAL_ID_SET.has(norm) &&
      isCanonicalGrammarRuleId(norm) &&
      !valid.includes(norm)
    ) {
      valid.push(norm);
    }
  }
  return valid.slice(0, 3);
}

/**
 * Deterministic zero-token post-processing & static hygiene checks for LLM-analyzed articles.
 * Ensures every grammar annotation carries canonical multi-rule IDs, catches common Finnish
 * morphology traps without extra API calls, and enforces CEFR-free plain explanations.
 */
export function applyStaticGrammarChecks(article: AnalyzedArticle): {
  article: AnalyzedArticle;
  summary: StaticCheckSummary;
} {
  let annotationsChecked = 0;
  let ruleIdsAttached = 0;
  let guardsAdjusted = 0;
  const warnings: string[] = [];

  const nextSentences = article.sentences.map((sentence) => {
    const nextAnnotations: GrammarAnnotation[] = sentence.grammarAnnotations.map(
      (ann) => {
        annotationsChecked += 1;

        const cleanEn = sanitizePlainExplanationText(ann.explanations.en);
        const cleanRu = sanitizePlainExplanationText(ann.explanations.ru);

        for (const term of JARGON_BLOCKLIST) {
          if (
            cleanEn.toLowerCase().includes(term) ||
            cleanRu.toLowerCase().includes(term)
          ) {
            warnings.push(
              `${sentence.id}:${ann.spanId} contains technical term "${term}".`
            );
          }
        }

        const sanitizedAnn: GrammarAnnotation = {
          ...ann,
          explanations: {
            en: cleanEn,
            ru: cleanRu,
          },
        };

        const llmRuleIds = normalizeCandidateRuleIds(ann.ruleIds);
        let resolvedIds = extractCanonicalRuleIdsFromAnnotation({
          ...sanitizedAnn,
          ruleIds: llmRuleIds,
        });

        // Deterministic guard 1: active negative clause falsely tagged as passiivi
        if (
          resolvedIds.includes("passiivi") &&
          NEGATIVE_VERB_RE.test(sanitizedAnn.finnishFeature)
        ) {
          const tokens = sanitizedAnn.finnishFeature
            .trim()
            .split(/\s+/)
            .filter(Boolean);
          const hasAnyPassiveForm = tokens.some(
            (tok) =>
              !NEGATIVE_VERB_RE.test(tok) &&
              PASSIVE_SUFFIX_RE.test(tok.replace(/[.,!?;:]+$/g, ""))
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
        const cleanTokens = sanitizedAnn.finnishFeature
          .trim()
          .split(/\s+/)
          .map((t) => t.replace(/[.,!?;:»”"']+$/g, ""))
          .filter(Boolean);
        if (
          resolvedIds.length === 1 &&
          resolvedIds[0] === "partitiivi" &&
          cleanTokens.length === 1 &&
          POSSESSIVE_NSA_RE.test(cleanTokens[0])
        ) {
          resolvedIds = ["omistusliite"];
          guardsAdjusted += 1;
        }

        if (resolvedIds.length > 0) {
          ruleIdsAttached += 1;
          return {
            ...sanitizedAnn,
            ruleIds: resolvedIds,
          };
        }

        const withoutEmptyRuleIds = { ...sanitizedAnn };
        delete withoutEmptyRuleIds.ruleIds;
        return withoutEmptyRuleIds;
      }
    );

    return {
      ...sentence,
      grammarAnnotations: nextAnnotations,
    };
  });

  return {
    article: {
      ...article,
      sentences: nextSentences,
    },
    summary: {
      annotationsChecked,
      ruleIdsAttached,
      guardsAdjusted,
      warnings,
    },
  };
}
