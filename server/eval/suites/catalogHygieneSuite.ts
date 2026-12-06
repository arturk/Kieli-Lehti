import assert from "node:assert/strict";
import { getExamplesForCanonicalRule } from "../../../src/data/grammarRuleExamples.ts";
import { GRAMMAR_SCOPE_FAMILIES } from "../../../src/data/grammarScopeRules.ts";

export const CEFR_RE = /\b(?:CEFR|A1|A2|B1|B2|C1|C2)\b/;
const JARGON_RE =
  /genitive-accusative|morphological realization|syntactic valence|clitic particle|participial modifier|генитив-аккузатив|тотальный объект|препозиционное управление/i;
const SIMPLE_JARGON_RE =
  /\b(?:governs|partitive|nominative|genitive|inessive|elative|illative|adessive|ablative|allative|essive|translative|infinitive|predicate|participial|morphological|syntactic|sijapääte|taivutusvartalo|subjekti|objekti|predikaatti|infinitiivi|partisiippi)\b|(?:управляет|падеж|партитив|номинатив|генитив|инессив|элатив|иллатив|инфинитив|предикат|сказуемое|подлежащее|дополнение|причастие|деепричастие|суффикс|\((?:monikon\s+)?(?:nominatiivi|genetiivi|partitiivi|inessiivi|elatiivi|illatiivi|adessiivi|ablatiivi|allatiivi|essiivi|translatiivi|preesens|imperfekti|perfekti|pluskvamperfekti|passiivi|kieltolause|konditionaali|a-infinitiivi|e-infinitiivi|ma-infinitiivi(?:-[a-zäö]+)?|verbirektio|omistusliite|lukusana-partitiivi|liitepartikkeli|ehtolause|relatiivilause|partisiippirakenne|eksistentiaalilause|konjunktio)\))/i;

export function verifyCatalogHygiene(): void {
  const seenIds = new Set<string>();
  let totalRules = 0;

  for (const family of GRAMMAR_SCOPE_FAMILIES) {
    assert.ok(family.id.length > 0);
    for (const loc of ["fi", "en", "ru"] as const) {
      assert.ok(family.title[loc].trim().length > 0);
      assert.ok(family.overview[loc].trim().length > 0);
      assert.equal(CEFR_RE.test(family.title[loc]), false);
      assert.equal(CEFR_RE.test(family.overview[loc]), false);
      assert.equal(JARGON_RE.test(family.overview[loc]), false);
    }

    assert.ok(
      family.rules.length >= 2 && family.rules.length <= 5,
      `Scope ${family.id} should stay concise (2-5 rules), got ${family.rules.length}`
    );

    for (const rule of family.rules) {
      totalRules += 1;
      assert.equal(rule.scopeId, family.id);
      assert.equal(seenIds.has(rule.id), false, `Duplicate rule id ${rule.id}`);
      seenIds.add(rule.id);
      assert.ok(rule.pattern.trim().length > 0);

      for (const loc of ["fi", "en", "ru"] as const) {
        for (const field of [
          rule.shortName[loc],
          rule.title[loc],
          rule.whenUsed[loc],
          rule.howFormed[loc],
          rule.shortContrast[loc],
          rule.simpleRule[loc],
        ]) {
          assert.ok(field.trim().length > 0, `Empty localized field on ${rule.id}.${loc}`);
          assert.equal(CEFR_RE.test(field), false, `CEFR leaked in ${rule.id}.${loc}`);
          assert.equal(JARGON_RE.test(field), false, `Jargon leaked in ${rule.id}.${loc}`);
        }
        assert.equal(
          SIMPLE_JARGON_RE.test(rule.simpleRule[loc]),
          false,
          `Grammar jargon leaked into simpleRule on ${rule.id}.${loc}: ${rule.simpleRule[loc]}`
        );
      }

      const catalogExamples = getExamplesForCanonicalRule(rule.id);
      assert.ok(
        catalogExamples.length >= 2,
        `Rule ${rule.id} should have at least 2 catalog examples, got ${catalogExamples.length}`
      );
      for (const [idx, ex] of catalogExamples.entries()) {
        assert.ok(
          ex.exampleFi.trim().length > 0,
          `Empty exampleFi on ${rule.id}[${idx}]`
        );
        assert.equal(
          CEFR_RE.test(ex.exampleFi),
          false,
          `CEFR leaked in ${rule.id}[${idx}].exampleFi`
        );
        const minSteps = rule.id === "nominatiivi" ? 1 : 2;
        assert.ok(
          ex.wordSteps.length >= minSteps,
          `Expected >=${minSteps} wordSteps on ${rule.id}[${idx}], got ${ex.wordSteps.length}`
        );
        for (const loc of ["fi", "en", "ru"] as const) {
          for (const field of [ex.goal[loc], ex.trick[loc], ex.translation[loc]]) {
            assert.ok(
              field.trim().length > 0,
              `Empty localized example field on ${rule.id}[${idx}].${loc}`
            );
            assert.equal(
              CEFR_RE.test(field),
              false,
              `CEFR leaked in ${rule.id}[${idx}].${loc}`
            );
          }
        }
        for (const [stepIdx, step] of ex.wordSteps.entries()) {
          assert.ok(
            step.formFi.trim().length > 0,
            `Empty formFi on ${rule.id}[${idx}].wordSteps[${stepIdx}]`
          );
          for (const loc of ["fi", "en", "ru"] as const) {
            assert.ok(
              step.reason[loc].trim().length > 0,
              `Empty step reason on ${rule.id}[${idx}].wordSteps[${stepIdx}].${loc}`
            );
            assert.equal(
              CEFR_RE.test(step.reason[loc]),
              false,
              `CEFR leaked in ${rule.id}[${idx}].wordSteps[${stepIdx}].${loc}`
            );
          }
        }
      }
    }
  }

  console.log(
    `Catalog check passed: ${GRAMMAR_SCOPE_FAMILIES.length} scopes, ${totalRules} trilingual rules (0 CEFR/jargon issues).`
  );
}
