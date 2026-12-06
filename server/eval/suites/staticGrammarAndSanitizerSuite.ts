import assert from "node:assert/strict";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
} from "../../../src/types/linguistics.ts";
import { sanitizeArticleDocument } from "../../../src/utils/articleSchema.ts";
import { applyStaticGrammarChecks } from "../../ai/staticGrammarValidator.ts";
import { CEFR_RE } from "./catalogHygieneSuite.ts";

export function verifyStaticChecksAndSanitizer(): void {
  const syntheticArticle: AnalyzedArticle = {
    schemaVersion: 2,
    id: "static-check-test",
    guid: "urn:test:static-check",
    contentHash: "hash",
    languageSignature: LANGUAGE_SIGNATURE,
    source: "Yle Uutiset",
    section: "Kotimaa",
    titleFi: "Testi",
    titleTranslations: { en: "Test", ru: "Тест" },
    url: "https://yle.fi/a/test",
    publishedAt: "2026-12-01T08:00:00.000Z",
    leadFi: "Raja ei avaudu, eikä päätöksensä muutu.",
    leadTranslations: { en: "Border does not open.", ru: "Граница не откроется." },
    readingMinutes: 1,
    sentences: [
      {
        id: "static-check-test-sent-0",
        paragraphIndex: 0,
        fiSegments: [
          { text: "Raja " },
          { text: "ei avaudu", spanId: "s1" },
          { text: ", ja hän on pyrkinyt " },
          { text: "ratkaisemaan", spanId: "s2" },
          { text: " " },
          { text: "aggressionsa", spanId: "s3" },
          { text: "." },
        ],
        translations: {
          en: [
            { text: "The border " },
            { text: "does not open", spanId: "s1" },
            { text: ", and he has sought " },
            { text: "to solve", spanId: "s2" },
            { text: " " },
            { text: "his aggression", spanId: "s3" },
            { text: "." },
          ],
          ru: [
            { text: "Граница " },
            { text: "не откроется", spanId: "s1" },
            { text: ", и он стремился " },
            { text: "решить", spanId: "s2" },
            { text: " " },
            { text: "свою агрессию", spanId: "s3" },
            { text: "." },
          ],
        },
        grammarAnnotations: [
          {
            spanId: "s1",
            category: "clause",
            label: "Passiivi",
            ruleIds: ["passiivi"],
            lemma: "ei avautua",
            finnishFeature: "ei avaudu",
            mappings: { en: "does not open", ru: "не откроется" },
            explanations: {
              en: "Uses active negation (kieltolause) at B1 level.",
              ru: "Используется отрицание (kieltolause).",
            },
          },
          {
            spanId: "s2",
            category: "clause",
            label: "Perfekti + infinitiivi",
            lemma: "pyrkiä ratkaisemaan",
            finnishFeature: "on pyrkinyt ratkaisemaan",
            mappings: { en: "has sought to solve", ru: "стремился решить" },
            explanations: {
              en: "Uses -maan infinitive.",
              ru: "Используется инфинитив на -maan.",
            },
          },
          {
            spanId: "s3",
            category: "case",
            label: "Partitiivi",
            ruleIds: ["partitiivi"],
            lemma: "aggressio",
            finnishFeature: "aggressionsa",
            mappings: { en: "his aggression", ru: "свою агрессию" },
            explanations: {
              en: "Has a possessive suffix.",
              ru: "Имеет притяжательный суффикс.",
            },
            simpleExplanations: {
              en: "Adds -nsa at B1 level to show it belongs to him (omistusliite).",
              ru: "Добавляет -nsa, чтобы показать принадлежность (omistusliite).",
            },
            grammarBookExplanations: {
              en: "3rd-person possessive suffix -nsa attaches to the vowel stem at B2 level (omistusliite).",
              ru: "Притяжательный суффикс 3-го лица -nsa присоединяется к гласной основе (omistusliite).",
            },
            usageExamples: [
              {
                goal: {
                  en: "I want to say something is his or hers",
                  ru: "Хочу сказать, что предмет принадлежит ему или ей",
                },
                steps: {
                  en: "Take the noun stem and attach -nsa or -nsä.",
                  ru: "Возьмите основу слова и добавьте -nsa или -nsä.",
                },
                wordSteps: [
                  {
                    formFi: "auto",
                    reason: {
                      en: "Start with the basic dictionary noun at B1 level.",
                      ru: "Начните с базового слова.",
                    },
                  },
                  {
                    formFi: "auto·nsa",
                    changeHint: "+ nsa",
                    reason: {
                      en: "Add -nsa to show it belongs to him.",
                      ru: "Добавьте -nsa, чтобы показать принадлежность.",
                    },
                  },
                ],
                trick: {
                  en: "Teacher trick at B2: -nsa / -nsä works like a mini 'his/her' badge.",
                  ru: "Приём: -nsa / -nsä работает как наклейка «его/её» на слове.",
                },
                exampleFi: "Hän otti autonsa.",
                translation: {
                  en: "He took his car.",
                  ru: "Он взял свою машину.",
                },
              },
            ],
          },
        ],
      },
    ],
    vocabulary: [],
  };

  const checked = applyStaticGrammarChecks(syntheticArticle);
  assert.equal(checked.summary.guardsAdjusted, 2);
  const anns = checked.article.sentences[0].grammarAnnotations;
  assert.deepEqual(anns[0].ruleIds, ["kieltolause"]);
  assert.equal(CEFR_RE.test(anns[0].explanations.en), false);
  assert.deepEqual(anns[1].ruleIds, ["perfekti", "ma-infinitiivi-illatiivi"]);
  assert.deepEqual(anns[2].ruleIds, ["omistusliite"]);
  assert.equal(CEFR_RE.test(anns[2].simpleExplanations?.en ?? ""), false);
  assert.equal((anns[2].simpleExplanations?.en ?? "").includes("(omistusliite)"), false);
  assert.equal((anns[2].simpleExplanations?.ru ?? "").includes("(omistusliite)"), false);
  assert.equal((anns[2].grammarBookExplanations?.en ?? "").includes("(omistusliite)"), true);
  assert.equal(CEFR_RE.test(anns[2].grammarBookExplanations?.en ?? ""), false);
  assert.equal(anns[2].usageExamples?.length, 1);
  assert.equal(anns[2].usageExamples?.[0]?.wordSteps?.length, 2);
  assert.equal(CEFR_RE.test(anns[2].usageExamples?.[0]?.wordSteps?.[0]?.reason.en ?? ""), false);
  assert.equal(CEFR_RE.test(anns[2].usageExamples?.[0]?.trick?.en ?? ""), false);

  const ablativeMismatchArticle: AnalyzedArticle = {
    ...syntheticArticle,
    sentences: [
      {
        ...syntheticArticle.sentences[0],
        grammarAnnotations: [
          {
            spanId: "s1",
            category: "case",
            label: "Translatiivi",
            ruleIds: ["translatiivi"],
            lemma: "raju",
            finnishFeature: "ja sanoi, että leikkaukset tuntuvat poikkeuksellisen rajuilta",
            mappings: {
              en: "and said that the cuts feel exceptionally harsh",
              ru: "и сказал, что сокращения кажутся исключительно суровыми",
            },
            explanations: {
              en: "The -lta ending shows how something feels.",
              ru: "Окончание -lta показывает, как что-то ощущается.",
            },
            grammarBookExplanations: {
              en: "The translative (translatiivi) uses -ksi, but here 'tuntua' uses an adessive (adessiivi) -lta/-ltä to describe a perception.",
              ru: "Транслатив (translatiivi) обычно использует -ksi, но глагол «tuntua» требует адессива (adessiivi) -lta/-ltä.",
            },
          },
          {
            spanId: "s2",
            category: "case",
            label: "Inessiivi",
            ruleIds: ["inessiivi"],
            lemma: "tulos",
            finnishFeature: "uusista tuloksista",
            mappings: { en: "about the new results", ru: "о новых результатах" },
            explanations: {
              en: "Uses -sta to show what someone talks about.",
              ru: "Используется -sta для темы речи.",
            },
          },
        ],
      },
    ],
  };
  const ablativeRepaired = applyStaticGrammarChecks(ablativeMismatchArticle);
  assert.equal(ablativeRepaired.summary.guardsAdjusted, 2);
  const repairedAbl = ablativeRepaired.article.sentences[0].grammarAnnotations[0];
  assert.equal(repairedAbl.label, "Ablatiivi");
  assert.deepEqual(repairedAbl.ruleIds, ["ablatiivi"]);
  assert.equal(repairedAbl.verificationStatus, "contradiction-repaired");
  assert.equal(repairedAbl.grammarBookExplanations?.en.includes("ablatiivi"), true);
  assert.equal(ablativeRepaired.article.sentences[0].grammarAnnotations[1].label, "Elatiivi");
  assert.deepEqual(
    ablativeRepaired.article.sentences[0].grammarAnnotations[1].ruleIds,
    ["elatiivi"]
  );

  const readTimeRepaired = sanitizeArticleDocument(ablativeMismatchArticle);
  assert.equal(readTimeRepaired.article.sentences[0].grammarAnnotations[0].label, "Ablatiivi");
  assert.deepEqual(
    readTimeRepaired.article.sentences[0].grammarAnnotations[0].ruleIds,
    ["ablatiivi"]
  );

  const jargonWarningArticle: AnalyzedArticle = {
    ...syntheticArticle,
    sentences: [
      {
        ...syntheticArticle.sentences[0],
        grammarAnnotations: [
          {
            ...anns[2],
            simpleExplanations: {
              en: "The verb pyysi governs the partitive viittä tutkijaa (partitiivi) and the -maan form kertomaan (ma-infinitiivi-illatiivi).",
              ru: "Глагол pyysi требует формы на -maan.",
            },
          },
        ],
      },
    ],
  };
  const jargonChecked = applyStaticGrammarChecks(jargonWarningArticle);
  assert.equal(
    (jargonChecked.article.sentences[0].grammarAnnotations[0].simpleExplanations?.en ?? "").includes("(partitiivi)"),
    false
  );
  assert.equal(
    (jargonChecked.article.sentences[0].grammarAnnotations[0].simpleExplanations?.en ?? "").includes("(ma-infinitiivi-illatiivi)"),
    false
  );
  assert.ok(
    jargonChecked.summary.warnings.some((w) =>
      w.includes("simpleExplanations contains textbook term")
    )
  );

  assert.equal(sanitizeArticleDocument(checked.article).warnings.length, 0);
  assert.equal(
    sanitizeArticleDocument({ ...checked.article, schemaVersion: 1 }).warnings.length,
    0
  );

  const malformedInput = {
    ...checked.article,
    sentences: [
      {
        ...checked.article.sentences[0],
        grammarAnnotations: [
          {
            ...anns[0],
            usageExamples: [{ bad: true }],
          } as unknown as (typeof anns)[number],
          ...anns.slice(1),
        ],
      },
    ],
  };
  const malformedSanitized = sanitizeArticleDocument(malformedInput);
  assert.equal(malformedSanitized.warnings.length, 1);
  assert.equal(
    malformedSanitized.article.sentences[0].grammarAnnotations[0].usageExamples,
    undefined
  );

  const malformedStepsInput = {
    ...checked.article,
    sentences: [
      {
        ...checked.article.sentences[0],
        grammarAnnotations: [
          ...anns.slice(0, 2),
          {
            ...anns[2],
            usageExamples: [
              {
                ...anns[2].usageExamples![0],
                wordSteps: [{ bad: true }],
                trick: { en: "only english" },
              } as unknown as NonNullable<(typeof anns)[2]["usageExamples"]>[number],
            ],
          },
        ],
      },
    ],
  };
  const malformedStepsSanitized = sanitizeArticleDocument(malformedStepsInput);
  assert.equal(malformedStepsSanitized.warnings.length, 0);
  const cleanedEx =
    malformedStepsSanitized.article.sentences[0].grammarAnnotations[2].usageExamples?.[0];
  assert.ok(cleanedEx);
  assert.equal(cleanedEx.wordSteps, undefined);
  assert.equal(cleanedEx.trick, undefined);
}
