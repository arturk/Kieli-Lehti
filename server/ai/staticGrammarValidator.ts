import {
  CANONICAL_RULE_IDS,
  type CanonicalGrammarRuleId,
} from "../../src/data/grammarScopeRules.ts";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
} from "../../src/types/linguistics.ts";
import { isCanonicalGrammarRuleId } from "../../src/utils/grammarScopeResolver.ts";
import { repairGrammarAnnotation } from "../../src/utils/grammarAnnotationRepair.ts";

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

const SIMPLE_JARGON_BLOCKLIST = [
  "governs",
  "partitive",
  "nominative",
  "genitive",
  "inessive",
  "elative",
  "illative",
  "adessive",
  "ablative",
  "allative",
  "essive",
  "translative",
  "infinitive",
  "predicate",
  "morphological",
  "syntactic",
  "suffix",
  "stem",
  "clause",
  "modifier",
  "subject",
  "object",
  "plural",
  "singular",
  "passive",
  "participle",
  "conditional",
  "управляет",
  "падеж",
  "партитив",
  "номинатив",
  "генитив",
  "инессив",
  "элатив",
  "иллатив",
  "адессив",
  "аблатив",
  "аллатив",
  "эссив",
  "транслатив",
  "инфинитив",
  "предикат",
  "сказуемое",
  "подлежащее",
  "дополнен",
  "причасти",
  "деепричастие",
  "суффикс",
  "основа",
  "основу",
  "основе",
  "основы",
  "множественн",
  "единственн",
  "пассив",
  "глагол",
  "существительн",
  "прилагательн",
  "предлог",
  "послелог",
];

const BRACKETED_FINNISH_GRAMMAR_TAG_RE =
  /\s*\((?:(?:monikon|yksikön)\s+)?(?:nominatiivi|genetiivi|partitiivi|inessiivi|elatiivi|illatiivi|adessiivi|ablatiivi|allatiivi|essiivi|translatiivi|preesens|imperfekti|perfekti|pluskvamperfekti|passiivi|kieltolause|konditionaali|a-infinitiivi|e-infinitiivi|ma-infinitiivi(?:-[a-zäö]+)?|postpositio|verbirektio|omistusliite|lukusana-partitiivi|liitepartikkeli|ehtolause|relatiivilause|partisiippirakenne|partisiipit|eksistentiaalilause|konjunktio)(?:\s*[+,]\s*[a-zäö-]+)*\)/gi;

export interface StaticCheckSummary {
  annotationsChecked: number;
  ruleIdsAttached: number;
  guardsAdjusted: number;
  warnings: string[];
}

export interface SimpleExplanationRepairTarget {
  sentenceIdx: number;
  annotationIdx: number;
  reasons: string[];
  input: {
    idx: number;
    finnishFeature: string;
    label: string;
    lemma: string;
    sentenceFi: string;
    mappings: { en: string; ru: string };
    currentExplanations: { en: string; ru: string };
  };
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

export function sanitizeSimpleExplanationText(text: string): string {
  return sanitizePlainExplanationText(text)
    .replace(BRACKETED_FINNISH_GRAMMAR_TAG_RE, "")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function countPlainSentences(text: string): number {
  const normalized = text
    .trim()
    .replace(/\.{3}|…/g, " ")
    .replace(/\b(?:e\.g\.|i\.e\.|esim\.|mm\.)/gi, "eg")
    .replace(/(?:^|\s)(?:т\.е\.|т\.д\.|т\.п\.|напр\.)/gi, " тд")
    .replace(/(\d)\.(?=\d)/g, "$1")
    .replace(/\([^)\n]{1,80}\)/g, (m) => m.replace(/[.!?]/g, ""))
    .replace(
      /(?<=^|[\s(])(?:"[^"\n]{1,80}"|'[^'\n]{1,80}'|“[^”\n]{1,80}”|‘[^’\n]{1,80}’|«[^»\n]{1,80}»)(?=$|[\s.,!?;:)])/g,
      (m) => m.replace(/[.!?]/g, "")
    );
  if (!normalized) return 0;
  const parts = normalized
    .split(/[.!?]+(?=\s+|$)/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return parts.length;
}

function findSimpleJargonTerm(text: string): string | null {
  const lower = text.toLowerCase();
  for (const term of SIMPLE_JARGON_BLOCKLIST) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const isAscii = /^[a-z]+$/i.test(term);
    const re = isAscii
      ? new RegExp(`\\b${escaped}\\b`, "i")
      : new RegExp(`(?:^|[^а-яёa-zäöå])${escaped}`, "i");
    if (re.test(lower)) {
      return term;
    }
  }
  return null;
}

export function inspectSimpleExplanationQuality(
  simple: { en: string; ru: string } | undefined
): string[] {
  if (!simple || !simple.en.trim() || !simple.ru.trim()) {
    return ["missing simpleExplanations"];
  }
  const reasons: string[] = [];
  const enTerm = findSimpleJargonTerm(simple.en);
  if (enTerm) reasons.push(`en jargon "${enTerm}"`);
  const ruTerm = findSimpleJargonTerm(simple.ru);
  if (ruTerm) reasons.push(`ru jargon "${ruTerm}"`);
  const enCount = countPlainSentences(simple.en);
  if (enCount !== 2) reasons.push(`en sentence count ${enCount}`);
  const ruCount = countPlainSentences(simple.ru);
  if (ruCount !== 2) reasons.push(`ru sentence count ${ruCount}`);
  return reasons;
}

export function collectSimpleExplanationRepairTargets(
  article: AnalyzedArticle
): SimpleExplanationRepairTarget[] {
  const targets: SimpleExplanationRepairTarget[] = [];
  article.sentences.forEach((sentence, sentenceIdx) => {
    const sentenceFi = sentence.fiSegments.map((seg) => seg.text).join("");
    sentence.grammarAnnotations.forEach((ann, annotationIdx) => {
      const reasons = inspectSimpleExplanationQuality(ann.simpleExplanations);
      if (reasons.length === 0) return;
      targets.push({
        sentenceIdx,
        annotationIdx,
        reasons,
        input: {
          idx: targets.length,
          finnishFeature: ann.finnishFeature,
          label: ann.label,
          lemma: ann.lemma,
          sentenceFi,
          mappings: ann.mappings,
          currentExplanations: ann.simpleExplanations ?? ann.explanations,
        },
      });
    });
  });
  return targets;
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

        const sanitizedSimple = ann.simpleExplanations
          ? {
              en: sanitizeSimpleExplanationText(ann.simpleExplanations.en),
              ru: sanitizeSimpleExplanationText(ann.simpleExplanations.ru),
            }
          : undefined;

        if (sanitizedSimple) {
          for (const reason of inspectSimpleExplanationQuality(sanitizedSimple)) {
            if (reason.includes("jargon")) {
              warnings.push(
                `${sentence.id}:${ann.spanId} simpleExplanations contains textbook term (${reason}).`
              );
            } else {
              warnings.push(
                `${sentence.id}:${ann.spanId} simpleExplanations ${reason}.`
              );
            }
          }
        }

        const sanitizedBook = ann.grammarBookExplanations
          ? {
              en: sanitizePlainExplanationText(ann.grammarBookExplanations.en),
              ru: sanitizePlainExplanationText(ann.grammarBookExplanations.ru),
            }
          : undefined;

        const sanitizedExamples = ann.usageExamples?.map((ex) => {
          const sanitizedWordSteps = ex.wordSteps
            ?.map((ws) => ({
              formFi: sanitizePlainExplanationText(ws.formFi),
              ...(ws.changeHint?.trim()
                ? { changeHint: ws.changeHint.trim() }
                : {}),
              reason: {
                en: sanitizePlainExplanationText(ws.reason.en),
                ru: sanitizePlainExplanationText(ws.reason.ru),
              },
            }))
            .filter((ws) => ws.formFi && ws.reason.en && ws.reason.ru);

          const trickEn = ex.trick?.en
            ? sanitizePlainExplanationText(ex.trick.en)
            : "";
          const trickRu = ex.trick?.ru
            ? sanitizePlainExplanationText(ex.trick.ru)
            : "";

          return {
            goal: {
              en: sanitizePlainExplanationText(ex.goal.en),
              ru: sanitizePlainExplanationText(ex.goal.ru),
            },
            steps: {
              en: sanitizePlainExplanationText(ex.steps.en),
              ru: sanitizePlainExplanationText(ex.steps.ru),
            },
            ...(sanitizedWordSteps && sanitizedWordSteps.length > 0
              ? { wordSteps: sanitizedWordSteps }
              : {}),
            ...(trickEn && trickRu
              ? { trick: { en: trickEn, ru: trickRu } }
              : {}),
            exampleFi: sanitizePlainExplanationText(ex.exampleFi),
            translation: {
              en: sanitizePlainExplanationText(ex.translation.en),
              ru: sanitizePlainExplanationText(ex.translation.ru),
            },
          };
        });

        const sanitizedAnn: GrammarAnnotation = {
          ...ann,
          explanations: {
            en: cleanEn,
            ru: cleanRu,
          },
          ...(sanitizedSimple ? { simpleExplanations: sanitizedSimple } : {}),
          ...(sanitizedBook ? { grammarBookExplanations: sanitizedBook } : {}),
          ...(sanitizedExamples && sanitizedExamples.length > 0
            ? { usageExamples: sanitizedExamples }
            : {}),
        };

        const llmRuleIds = normalizeCandidateRuleIds(ann.ruleIds);
        const repairedResult = repairGrammarAnnotation(sanitizedAnn, llmRuleIds);
        guardsAdjusted += repairedResult.guardsAdjusted;
        if (repairedResult.attachedRuleIds) {
          ruleIdsAttached += 1;
        }
        return repairedResult.annotation;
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
