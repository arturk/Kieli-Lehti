import assert from "node:assert/strict";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
} from "../../../src/types/linguistics.ts";
import { sanitizeArticleDocument } from "../../../src/utils/articleSchema.ts";
import { resolveGrammarScopesForAnnotation } from "../../../src/utils/grammarScopeResolver.ts";
import {
  applyStaticGrammarChecks,
  collectSimpleExplanationRepairTargets,
  countPlainSentences,
} from "../../ai/staticGrammarValidator.ts";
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

  assert.equal(
    countPlainSentences(
      "Uses -sta on the end... like 'about it'. English says 'about' instead."
    ),
    2
  );
  assert.equal(
    countPlainSentences("Only one sentence with 3.5 percent inside."),
    1
  );

  const regressionTrapsArticle: AnalyzedArticle = {
    ...syntheticArticle,
    sentences: [
      {
        ...syntheticArticle.sentences[0],
        fiSegments: [
          { text: "Tapahtumapaikalta", spanId: "s1" },
          { text: " " },
          { text: "on löytynyt", spanId: "s2" },
          { text: " johtolankoja, he " },
          { text: "haluavat kokeilla", spanId: "s3" },
          { text: " uutta ennen ja " },
          { text: "olemaan käyttämättä", spanId: "s4" },
          { text: " puhelinta " },
          { text: "ennen ottelua", spanId: "s5" },
          { text: ", ja hän " },
          { text: "matkusti", spanId: "s6" },
          { text: "." },
        ],
        translations: {
          en: [
            { text: "At the scene", spanId: "s1" },
            { text: " clues " },
            { text: "have been found", spanId: "s2" },
            { text: ", they " },
            { text: "want to try", spanId: "s3" },
            { text: " new things and " },
            { text: "to refrain from using", spanId: "s4" },
            { text: " a phone " },
            { text: "before the match", spanId: "s5" },
            { text: ", and he " },
            { text: "traveled", spanId: "s6" },
            { text: "." },
          ],
          ru: [
            { text: "На месте происшествия", spanId: "s1" },
            { text: " " },
            { text: "были найдены", spanId: "s2" },
            { text: " улики, они " },
            { text: "хотят попробовать", spanId: "s3" },
            { text: " новое и " },
            { text: "воздерживаться от использования", spanId: "s4" },
            { text: " телефона " },
            { text: "перед матчем", spanId: "s5" },
            { text: ", и он " },
            { text: "поехал", spanId: "s6" },
            { text: "." },
          ],
        },
        grammarAnnotations: [
          {
            spanId: "s1",
            category: "case",
            label: "Elatiivi",
            ruleIds: ["elatiivi"],
            lemma: "tapahtumapaikka",
            finnishFeature: "Tapahtumapaikalta",
            mappings: { en: "At the scene", ru: "На месте происшествия" },
            explanations: {
              en: "The -lta ending shows the surface location from which something comes.",
              ru: "Окончание -lta показывает место происшествия.",
            },
            simpleExplanations: {
              en: "Adds -lta to show where clues were found. English says 'at the scene'.",
              ru: "Добавляет -lta, чтобы показать место находки. В русском говорят «на месте».",
            },
          },
          {
            spanId: "s2",
            category: "clause",
            label: "Passiivi",
            ruleIds: ["passiivi"],
            lemma: "löytyä",
            finnishFeature: "on löytynyt",
            mappings: { en: "have been found", ru: "были найдены" },
            explanations: {
              en: "Only one sentence here with stem jargon.",
              ru: "Только одно предложение про пассив.",
            },
            simpleExplanations: {
              en: "Only one sentence using the stem.",
              ru: "Одно предложение про пассив.",
            },
          },
          {
            spanId: "s3",
            category: "rection",
            label: "MA-infinitiivi-illatiivi",
            ruleIds: ["ma-infinitiivi-illatiivi"],
            lemma: "haluta kokeilla",
            finnishFeature: "haluavat kokeilla",
            mappings: { en: "want to try", ru: "хотят попробовать" },
            explanations: {
              en: "Stitches two action words together with -a at the end. English puts 'to' between them.",
              ru: "Соединяет два действия с помощью концовки -a. В русском просто идёт «хотят попробовать».",
            },
            simpleExplanations: {
              en: "Stitches two action words together with -a at the end. English puts 'to' between them.",
              ru: "Соединяет два действия с помощью концовки -a. В русском просто идёт «хотят попробовать».",
            },
          },
          {
            spanId: "s4",
            category: "rection",
            label: "MA-infinitiivi-inessiivi",
            ruleIds: ["ma-infinitiivi-inessiivi"],
            lemma: "olla käyttämättä",
            finnishFeature: "olemaan käyttämättä",
            mappings: {
              en: "to refrain from using",
              ru: "воздерживаться от использования",
            },
            explanations: {
              en: "Uses -matta to mean without doing something. English says 'without using'.",
              ru: "Добавляет -matta для значения «без использования». В русском говорят «не используя».",
            },
            simpleExplanations: {
              en: "Uses -matta to mean without doing something. English says 'without using'.",
              ru: "Добавляет -matta для значения «без использования». В русском говорят «не используя».",
            },
          },
          {
            spanId: "s5",
            category: "case",
            label: "Postpositio + genetiivi",
            ruleIds: ["postpositio-genetiivi"],
            lemma: "ennen ottelu",
            finnishFeature: "ennen ottelua",
            mappings: { en: "before the match", ru: "перед матчем" },
            explanations: {
              en: "Uses ennen before the word with -a at the end. English puts 'before' in front too.",
              ru: "Ставит ennen перед словом с концовкой -a. В русском тоже ставят «перед».",
            },
            simpleExplanations: {
              en: "Uses ennen before the word with -a at the end. English puts 'before' in front too.",
              ru: "Ставит ennen перед словом с концовкой -a. В русском тоже ставят «перед».",
            },
          },
          {
            spanId: "s6",
            category: "case",
            label: "Imperfekti",
            ruleIds: ["imperfekti"],
            lemma: "matkustaa",
            finnishFeature: "matkusti",
            mappings: { en: "traveled", ru: "поехал" },
            explanations: {
              en: "Adds -i to show the trip happened in the past. English uses -ed here.",
              ru: "Добавляет -i, чтобы показать прошлое время. В русском используют -л.",
            },
            simpleExplanations: {
              en: "Adds -i to show the trip happened in the past. English uses -ed here.",
              ru: "Добавляет -i, чтобы показать прошлое время. В русском используют -л.",
            },
          },
        ],
      },
    ],
  };

  const trapsChecked = applyStaticGrammarChecks(regressionTrapsArticle);
  const trapAnns = trapsChecked.article.sentences[0].grammarAnnotations;
  assert.equal(trapAnns[0].label, "Ablatiivi");
  assert.deepEqual(trapAnns[0].ruleIds, ["ablatiivi"]);
  assert.equal(trapAnns[1].label, "Perfekti");
  assert.deepEqual(trapAnns[1].ruleIds, ["perfekti"]);
  assert.equal(trapAnns[2].label, "A-infinitiivi");
  assert.deepEqual(trapAnns[2].ruleIds, ["a-infinitiivi"]);
  assert.equal(trapAnns[3].ruleIds?.includes("ma-infinitiivi-inessiivi"), false);
  assert.equal(trapAnns[3].ruleIds?.includes("verbirektio"), true);
  assert.equal(trapAnns[4].label, "Prepositio + partitiivi");
  assert.deepEqual(trapAnns[4].ruleIds, ["partitiivi"]);
  assert.equal(
    resolveGrammarScopesForAnnotation(trapAnns[4]).some(
      (r) => r.rule.id === "postpositio-genetiivi"
    ),
    false
  );
  assert.equal(trapAnns[5].category, "clause");

  const repairTargets = collectSimpleExplanationRepairTargets(
    trapsChecked.article
  );
  assert.equal(repairTargets.length, 1);
  assert.equal(repairTargets[0].annotationIdx, 1);
  assert.ok(repairTargets[0].reasons.some((r) => r.includes('en jargon "stem"')));
  assert.ok(
    repairTargets[0].reasons.some((r) => r.includes('ru jargon "пассив"'))
  );
}
