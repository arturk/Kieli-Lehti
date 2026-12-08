import assert from "node:assert/strict";
import { ThinkingLevel } from "@google/genai";
import {
  inspectSliceRecoverability,
  materializeArticle,
  validateMaterializedArticle,
} from "../../ai/articleMaterializer.ts";
import {
  ArticleValidationError,
  packArticleBatches,
} from "../../ai/linguisticAnalyzer.ts";
import {
  buildSingleArticlePrompt,
  formatArticleForPrompt,
} from "../../ai/promptTemplates.ts";
import {
  AiProviderPool,
  classifyFailureKind,
  getGeminiThinkingLevelForTask,
  ProviderExecutionError,
  sanitizeErrorDetail,
} from "../../ai/providerPool.ts";
import {
  repairTranslationJoinSpacing,
  sanitizeSegments,
  splitBoundarySpacesOutsideSpans,
  trimSpuriousTrailingPeriod,
} from "../../ai/segmentAlignment.ts";
import { countUnannotatedSubstantiveSentences } from "../../services/sparseReanalyzer.ts";
import { extractIltaSanomatArticleFromHtml } from "../../sources/iltaSanomatAdapter.ts";
import { extractYleArticleFromHtml } from "../../sources/yleAdapter.ts";

export function verifySourceExtractionAndPipeline(): void {
  const repairedSegs = repairTranslationJoinSpacing([
    { text: "Many passengers", spanId: "s1" },
    { text: "wait", spanId: "s2" },
    { text: "." },
  ]);
  assert.equal(repairedSegs.map((s) => s.text).join(""), "Many passengers wait.");

  const yleHtml = `
    <html><body><article>
      <p class="yle__article__lead">Johdantoartikkeli kertoo aiheesta.</p>
      <div class="yle__article__content">
        <aside class="yle__article__aside">
          <h2>Juttu tiivistettynä</h2>
          <ul><li>Tiivistelmäkohta yksi.</li></ul>
          <p class="yle__article__paragraph">Faktalaatikon lisäteksti ohitetaan.</p>
        </aside>
        <p class="yle__article__paragraph">Ensimmäinen kappale.</p>
        <p class="yle__article__paragraph">Kyllä käy.</p>
        <blockquote><p class="yle__article__paragraph">Lainaus ohitetaan.</p></blockquote>
        <ul><li>Listakohta ohitetaan.</li></ul>
        <p class="yle__article__paragraph">Kolmas kappale jatkaa uutista.</p>
        <p class="yle__article__paragraph">Neljäs kappale tuo lisätietoa.</p>
        <h2 class="yle__article__heading yle__article__heading--2">Väliotsikko selventää</h2>
        <p class="yle__article__paragraph">Viides kappale ei enää katkea kesken.</p>
        <p class="yle__article__paragraph">Kuudes kappale päättää jutun.</p>
        <p class="yle__article__paragraph">Lue lisää tästä aiheesta</p>
      </div>
    </article></body></html>`;
  const extractedYle = extractYleArticleFromHtml(yleHtml, {
    guid: "yle-test-full",
    title: "Testi",
    link: "https://yle.fi/a/test",
    description: "Johdanto",
    pubDate: "2026-12-01T10:00:00.000Z",
    timestamp: 1,
    category: "Kotimaa",
  });
  assert.ok(extractedYle);
  assert.equal(extractedYle.paragraphs.length, 8);
  assert.ok(extractedYle.paragraphs.includes("Kyllä käy."));
  assert.ok(extractedYle.paragraphs.includes("Väliotsikko selventää"));
  assert.ok(extractedYle.paragraphs.includes("Kuudes kappale päättää jutun."));
  assert.equal(extractedYle.paragraphs.some((p) => p.includes("Tiivistelmäkohta")), false);
  assert.equal(extractedYle.paragraphs.some((p) => p.includes("Faktalaatikon")), false);
  assert.equal(extractedYle.paragraphs.some((p) => p.includes("Lainaus")), false);
  assert.equal(extractedYle.paragraphs.some((p) => p.includes("Listakohta")), false);

  const isNextData = {
    props: {
      pageProps: {
        page: {
          assetData: {
            paidType: "free",
            ingress: "Pääotsikon ingressi on tässä.",
            nodeTitle: "Politiikka",
            splitBody: [
              { type: "summary", bulletPoints: [{ type: "paragraph", crumbs: [{ type: "text", content: "Tiivistelmä ohitetaan." }] }] },
              { type: "paragraph", crumbs: [{ type: "text", content: "Ensimmäinen pitkä kappale." }] },
              { type: "paragraph", crumbs: [{ type: "text", content: "Toinen kappale." }] },
              { type: "blockquote", body: [{ type: "paragraph", crumbs: [{ type: "text", content: "Lainaus ohitetaan artikkelista." }] }] },
              { type: "paragraph", crumbs: [{ type: "text", content: "Neljäs kappale." }] },
              { type: "paragraph", crumbs: [{ type: "text", content: "Viides kappale jatkaa." }] },
              { type: "factbox", body: [{ type: "list", listContent: [{ type: "paragraph", crumbs: [{ type: "text", content: "Faktalaatikon ohje ohitetaan." }] }] }] },
            ],
          },
        },
      },
    },
  };
  const isHtml = `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(isNextData)}</script></body></html>`;
  const extractedIs = extractIltaSanomatArticleFromHtml(isHtml, {
    guid: "is-test-full",
    title: "IS Testi",
    link: "https://www.is.fi/politiikka/art-1.html",
    description: "Desc",
    pubDate: "2026-12-01T10:00:00.000Z",
    timestamp: 1,
    category: "Politiikka",
  });
  assert.ok(extractedIs);
  assert.equal(extractedIs.paragraphs.length, 5);
  assert.equal(extractedIs.paragraphs.some((p) => p.includes("Lainaus")), false);
  assert.equal(extractedIs.paragraphs.some((p) => p.includes("Faktalaatikon")), false);
  assert.equal(extractedIs.paragraphs.some((p) => p.includes("Tiivistelmä")), false);

  const longRaw = { ...extractedYle, paragraphs: Array.from({ length: 19 }, (_, i) => `Virke numero ${i + 1}.`) };
  const shortRaw = { ...extractedIs, paragraphs: ["Lyhyt yksi.", "Lyhyt kaksi."] };
  const packed = packArticleBatches([longRaw, shortRaw, shortRaw], 2, 20);
  assert.equal(packed.length, 2);
  assert.equal(packed[0].length, 1);
  assert.equal(packed[1].length, 2);

  const medRaw = { ...extractedIs, paragraphs: Array.from({ length: 5 }, (_, i) => `Lyhyt virke ${i + 1}.`) };
  const defaultPacked = packArticleBatches([medRaw, medRaw], 2);
  assert.equal(defaultPacked.length, 2);

  const headingTrimmed = trimSpuriousTrailingPeriod(
    [{ text: "Natolla on skenaarioita ", spanId: "s1" }, { text: "Kaliningradista." }],
    "Natolla on skenaarioita Kaliningradista"
  );
  assert.equal(
    headingTrimmed.map((s) => s.text).join(""),
    "Natolla on skenaarioita Kaliningradista"
  );
  const normalPreserved = trimSpuriousTrailingPeriod(
    [{ text: "Asumme talossa." }],
    "Asumme talossa."
  );
  assert.equal(normalPreserved.map((s) => s.text).join(""), "Asumme talossa.");

  const resilientExpected = [
    {
      sentenceIndex: 0,
      paragraphIndex: 0,
      text: "Natolla on skenaarioita Kaliningradista",
    },
    {
      sentenceIndex: 1,
      paragraphIndex: 1,
      text: "Tilanne jatkuu vakaana.",
    },
  ];
  const resilientMaterialized = materializeArticle(
    extractedYle,
    {
      titleTranslations: { en: "Test headline", ru: "Тестовый заголовок" },
      leadTranslations: { en: "Test lead", ru: "Тестовый лид" },
      sentences: [
        {
          sentenceIndex: 0,
          fiSegments: [
            { text: "Natolla on ", spanId: "S1" },
            { text: "skenaarioita Kaliningradista", spanId: "S1" },
            { text: "." },
          ],
          translations: {
            en: [{ text: "NATO has scenarios on Kaliningrad", spanId: "s1" }],
            ru: [{ text: "У НАТО есть сценарии по Калининграду" }],
          },
          grammarAnnotations: [
            {
              spanId: "s1",
              category: "case",
              label: "Elatiivi",
              ruleIds: ["elatiivi"],
              lemma: "Kaliningrad",
              simpleExplanations: {
                en: "Adds -sta at the end to mean about Kaliningrad.",
                ru: "Добавляет -sta в конец для значения «о Калининграде».",
              },
              grammarBookExplanations: {
                en: "Elative -sta marks the topic (elatiivi).",
                ru: "Элатив на -sta обозначает тему (elatiivi).",
              },
              usageExamples: [
                {
                  goal: {
                    en: "Talk about a city or topic",
                    ru: "Сказать, о каком городе или теме идёт речь",
                  },
                  steps: {
                    en: "Take the base word and glue -sta at the end.",
                    ru: "Возьмите слово и добавьте -sta в конец.",
                  },
                  wordSteps: [
                    {
                      formFi: "matka",
                      reason: {
                        en: "Start with the basic word.",
                        ru: "Возьмите базовое слово.",
                      },
                    },
                    {
                      formFi: "matka·sta",
                      changeHint: "+ sta",
                      reason: {
                        en: "Add -sta so it means 'about the trip'.",
                        ru: "Добавьте -sta для значения «о поездке».",
                      },
                    },
                  ],
                  trick: {
                    en: "Stories come out of a topic, so use -sta.",
                    ru: "Рассказ выходит «из» темы, поэтому нужно -sta.",
                  },
                  exampleFi: "Puhumme tästä asiasta.",
                  translation: {
                    en: "We are talking about this matter.",
                    ru: "Мы говорим об этом деле.",
                  },
                },
              ],
            },
          ],
        },
        {
          sentenceIndex: 1,
          fiSegments: [{ text: "Tilanne jatkuu vakaana." }],
          translations: {
            en: [{ text: "The situation remains stable." }],
            ru: [{ text: "Ситуация остаётся стабильной." }],
          },
          grammarAnnotations: [],
        },
      ],
      vocabulary: [
        {
          sentenceIndex: 0,
          lemma: "skenaario",
          formInArticle: "skenaarioita",
          partOfSpeech: "substantiivi",
          morphologyNote: "mon. part.",
          glosses: { en: "scenario", ru: "сценарий" },
        },
        {
          sentenceIndex: 1,
          lemma: "tilanne",
          formInArticle: "Tilanne",
          partOfSpeech: "substantiivi",
          morphologyNote: "yks. nom.",
          glosses: { en: "situation", ru: "ситуация" },
        },
        {
          sentenceIndex: 1,
          lemma: "jatkua",
          formInArticle: "jatkuu",
          partOfSpeech: "verbi",
          morphologyNote: "preesens",
          glosses: { en: "to continue", ru: "продолжаться" },
        },
      ],
    },
    resilientExpected
  );
  validateMaterializedArticle(extractedYle, resilientMaterialized, resilientExpected);
  assert.equal(
    resilientMaterialized.sentences[0].fiSegments.map((s) => s.text).join(""),
    "Natolla on skenaarioita Kaliningradista"
  );
  assert.equal(resilientMaterialized.sentences[0].grammarAnnotations.length, 1);
  assert.equal(
    resilientMaterialized.sentences[0].grammarAnnotations[0].mappings.en,
    "NATO has scenarios on Kaliningrad"
  );
  assert.equal(
    resilientMaterialized.sentences[0].grammarAnnotations[0].mappings.ru,
    "У НАТО есть сценарии по Калининграду"
  );

  const sparseChunkExpected = [
    resilientExpected[0],
    {
      sentenceIndex: 1,
      paragraphIndex: 1,
      text: "Rydmanin mielestä Luoman ei pitäisi tehdä niin, vaan puhua enemmän Jeesuksesta.",
    },
  ];
  const sparseChunkMaterialized = materializeArticle(
    extractedYle,
    {
      titleTranslations: { en: "Test headline", ru: "Тестовый заголовок" },
      leadTranslations: { en: "Test lead", ru: "Тестовый лид" },
      sentences: [
        {
          sentenceIndex: 0,
          fiSegments: [
            { text: "Natolla on ", spanId: "s1" },
            { text: "skenaarioita Kaliningradista", spanId: "s1" },
          ],
          translations: {
            en: [{ text: "NATO has scenarios on Kaliningrad", spanId: "s1" }],
            ru: [{ text: "У НАТО есть сценарии по Калининграду", spanId: "s1" }],
          },
          grammarAnnotations: [
            {
              spanId: "s1",
              category: "case",
              label: "Elatiivi",
              ruleIds: ["elatiivi"],
              lemma: "Kaliningrad",
              simpleExplanations: {
                en: "Adds -sta at the end to mean about Kaliningrad.",
                ru: "Добавляет -sta в конец для значения «о Калининграде».",
              },
              grammarBookExplanations: {
                en: "Elative -sta marks the topic (elatiivi).",
                ru: "Элатив на -sta обозначает тему (elatiivi).",
              },
              usageExamples: [
                {
                  goal: {
                    en: "Talk about a city or topic",
                    ru: "Сказать, о каком городе или теме идёт речь",
                  },
                  steps: {
                    en: "Take the base word and glue -sta at the end.",
                    ru: "Возьмите слово и добавьте -sta в конец.",
                  },
                  wordSteps: [
                    {
                      formFi: "matka",
                      reason: {
                        en: "Start with the basic word.",
                        ru: "Возьмите базовое слово.",
                      },
                    },
                    {
                      formFi: "matka·sta",
                      changeHint: "+ sta",
                      reason: {
                        en: "Add -sta so it means 'about the trip'.",
                        ru: "Добавьте -sta для значения «о поездке».",
                      },
                    },
                  ],
                  trick: {
                    en: "Stories come out of a topic, so use -sta.",
                    ru: "Рассказ выходит «из» темы, поэтому нужно -sta.",
                  },
                  exampleFi: "Puhumme tästä asiasta.",
                  translation: {
                    en: "We are talking about this matter.",
                    ru: "Мы говорим об этом деле.",
                  },
                },
              ],
            },
          ],
        },
        {
          sentenceIndex: 1,
          fiSegments: [
            {
              text: "Rydmanin mielestä Luoman ei pitäisi tehdä niin, vaan puhua enemmän Jeesuksesta.",
            },
          ],
          translations: {
            en: [
              {
                text: "In Rydman's opinion Luoma should not do so, but talk more about Jesus.",
              },
            ],
            ru: [
              {
                text: "По мнению Рюдмана, Луоме не стоит так делать, а лучше больше говорить об Иисусе.",
              },
            ],
          },
          grammarAnnotations: [],
        },
      ],
      vocabulary: [
        {
          sentenceIndex: 0,
          lemma: "skenaario",
          formInArticle: "skenaarioita",
          partOfSpeech: "substantiivi",
          morphologyNote: "mon. part.",
          glosses: { en: "scenario", ru: "сценарий" },
        },
        {
          sentenceIndex: 1,
          lemma: "mieli",
          formInArticle: "mielestä",
          partOfSpeech: "substantiivi",
          morphologyNote: "yks. elat.",
          glosses: { en: "opinion", ru: "мнение" },
        },
        {
          sentenceIndex: 1,
          lemma: "puhua",
          formInArticle: "puhua",
          partOfSpeech: "verbi",
          morphologyNote: "perusmuoto",
          glosses: { en: "to speak", ru: "говорить" },
        },
      ],
    },
    sparseChunkExpected
  );
  assert.throws(
    () =>
      validateMaterializedArticle(
        extractedYle,
        sparseChunkMaterialized,
        sparseChunkExpected
      ),
    ArticleValidationError
  );
  assert.equal(countUnannotatedSubstantiveSentences(sparseChunkMaterialized), 1);

  const sanitizedPunct = sanitizeSegments(
    [
      { text: " ”Puhuu", spanId: "s1" },
      { text: "–", spanId: "s1" },
      { text: "matka", spanId: "s1" },
      { text: "sta, ", spanId: "s1" },
    ],
    new Set(["s1"])
  );
  assert.deepEqual(sanitizedPunct, [
    { text: " ”" },
    { text: "Puhuu", spanId: "s1" },
    { text: "–" },
    { text: "matkasta", spanId: "s1" },
    { text: ", " },
  ]);
  const mergedAdjacent = splitBoundarySpacesOutsideSpans([
    { text: "matka", spanId: "s1" },
    { text: "sta", spanId: "s1" },
  ]);
  assert.deepEqual(mergedAdjacent, [{ text: "matkasta", spanId: "s1" }]);

  const missingWordStepsArticle = {
    ...resilientMaterialized,
    sentences: [
      {
        ...resilientMaterialized.sentences[0],
        grammarAnnotations: [
          {
            ...resilientMaterialized.sentences[0].grammarAnnotations[0],
            usageExamples: [
              {
                ...resilientMaterialized.sentences[0].grammarAnnotations[0]
                  .usageExamples![0],
                wordSteps: undefined,
              },
            ],
          },
        ],
      },
      resilientMaterialized.sentences[1],
    ],
  };
  assert.throws(
    () =>
      validateMaterializedArticle(
        extractedYle,
        missingWordStepsArticle,
        resilientExpected
      ),
    ArticleValidationError
  );

  const missingRuSpanExpected = [
    {
      sentenceIndex: 0,
      paragraphIndex: 0,
      text: "Hän kertoi asiasta hyvin selvästi.",
    },
  ];
  const missingRuSpanMaterialized = materializeArticle(
    extractedYle,
    {
      titleTranslations: { en: "Test headline", ru: "Тестовый заголовок" },
      leadTranslations: { en: "Test lead", ru: "Тестовый лид" },
      sentences: [
        {
          sentenceIndex: 0,
          fiSegments: [
            { text: "Hän kertoi " },
            { text: "asiasta", spanId: "s1" },
            { text: " hyvin selvästi." },
          ],
          translations: {
            en: [
              { text: "He spoke " },
              { text: "about the matter", spanId: "s1" },
              { text: " very clearly." },
            ],
            ru: [{ text: "Он говорил об этом деле очень ясно." }],
          },
          grammarAnnotations: [
            {
              spanId: "s1",
              category: "case",
              label: "Elatiivi",
              ruleIds: ["elatiivi"],
              lemma: "asia",
              simpleExplanations: {
                en: "Adds -sta at the end to show what he spoke about. English uses 'about' instead.",
                ru: "Добавляет -sta в конец слова для темы речи. В русском для этого ставят «о».",
              },
              grammarBookExplanations: {
                en: "Elative -sta marks the topic (elatiivi).",
                ru: "Элатив на -sta обозначает тему (elatiivi).",
              },
              usageExamples:
                resilientMaterialized.sentences[0].grammarAnnotations[0]
                  .usageExamples,
            },
          ],
        },
      ],
      vocabulary: [
        {
          sentenceIndex: 0,
          lemma: "asia",
          formInArticle: "asiasta",
          partOfSpeech: "substantiivi",
          morphologyNote: "yks. elat.",
          glosses: { en: "matter", ru: "дело" },
        },
        {
          sentenceIndex: 0,
          lemma: "kertoa",
          formInArticle: "kertoi",
          partOfSpeech: "verbi",
          morphologyNote: "imperfekti",
          glosses: { en: "to tell", ru: "рассказать" },
        },
        {
          sentenceIndex: 0,
          lemma: "selvästi",
          formInArticle: "selvästi",
          partOfSpeech: "adverbi",
          morphologyNote: "tapa",
          glosses: { en: "clearly", ru: "ясно" },
        },
      ],
    },
    missingRuSpanExpected
  );
  assert.throws(
    () =>
      validateMaterializedArticle(
        extractedYle,
        missingRuSpanMaterialized,
        missingRuSpanExpected
      ),
    ArticleValidationError
  );

  const chunkPrompt = buildSingleArticlePrompt(extractedYle, resilientExpected, {
    chunkIndex: 2,
    totalChunks: 3,
    titleTranslations: { en: "Test headline", ru: "Тестовый заголовок" },
    entityTerms: ["Марьяла", "Ойлерз", "НХЛ"],
  });
  assert.ok(chunkPrompt.includes("Chunk: 2/3"));
  assert.ok(chunkPrompt.includes("Марьяла, Ойлерз, НХЛ"));
  assert.ok(
    formatArticleForPrompt(extractedYle, resilientExpected).includes("[S0]")
  );

  assert.equal(
    getGeminiThinkingLevelForTask("gemini-4-hydrogen", "single-article"),
    ThinkingLevel.LOW
  );
  assert.equal(
    getGeminiThinkingLevelForTask("gemini-4-hydrogen", "batch-articles"),
    ThinkingLevel.LOW
  );
  assert.equal(
    getGeminiThinkingLevelForTask("gemini-4-hydrogen", "simplify-explanations"),
    ThinkingLevel.LOW
  );
  assert.equal(
    getGeminiThinkingLevelForTask("gemini-3.1-flash-lite", "single-article"),
    ThinkingLevel.LOW
  );
  assert.equal(
    getGeminiThinkingLevelForTask("gemini-3.1-flash-lite", "simplify-explanations"),
    ThinkingLevel.MINIMAL
  );
  assert.equal(
    classifyFailureKind(new Error("429 GenerateRequestsPerDay"), "429 GenerateRequestsPerDay"),
    "daily_quota"
  );
  assert.equal(
    classifyFailureKind(new Error("429 RESOURCE_EXHAUSTED"), "429 RESOURCE_EXHAUSTED"),
    "rate_limit_429"
  );
  assert.equal(
    classifyFailureKind(new Error("503 UNAVAILABLE"), "503 UNAVAILABLE"),
    "server_5xx"
  );
  const abortDomErr = new DOMException("This operation was aborted", "TimeoutError");
  assert.equal(
    classifyFailureKind(abortDomErr, abortDomErr.message),
    "timeout"
  );
  assert.equal(
    classifyFailureKind(new ArticleValidationError("Sentence S1 mismatch"), "Sentence S1 mismatch"),
    "validation"
  );
  assert.equal(
    sanitizeErrorDetail("POST https://example.com?key=secret123 Bearer abc.def"),
    "POST https://example.com?key=[REDACTED] Bearer [REDACTED]"
  );
  const chunkSkipVocabPrompt = buildSingleArticlePrompt(extractedYle, resilientExpected, {
    chunkIndex: 3,
    totalChunks: 4,
    skipVocabulary: true,
  });
  assert.ok(chunkSkipVocabPrompt.includes('return "vocabulary": []'));

  // Test partial recoverability: 1 missing wordSteps/trick or 1 unannotated sentence in a 3-sentence slice
  const threeSentenceExpected = [
    ...resilientExpected,
    {
      sentenceIndex: 2,
      paragraphIndex: 1,
      text: "Tilanne jatkuu edelleen hyvin vakaana koko maassa.",
    },
  ];
  const baseAnn = resilientMaterialized.sentences[0].grammarAnnotations[0];
  const threeSentenceRecoverable = {
    ...resilientMaterialized,
    sentences: [
      {
        ...resilientMaterialized.sentences[0],
        grammarAnnotations: [
          {
            ...baseAnn,
            usageExamples: [
              {
                ...baseAnn.usageExamples![0],
                wordSteps: [baseAnn.usageExamples![0].wordSteps![0]],
              },
            ],
          },
        ],
      },
      {
        ...resilientMaterialized.sentences[1],
        fiSegments: [{ text: "Tilanne jatkuu vakaana kaikilla alueilla nyt." }],
        translations: {
          en: [{ text: "The situation remains stable in all regions now." }],
          ru: [{ text: "Ситуация остаётся стабильной во всех регионах сейчас." }],
        },
        grammarAnnotations: [],
      },
      {
        id: `${resilientMaterialized.id}-sent-2`,
        paragraphIndex: 1,
        fiSegments: [
          { text: "Tilanne " },
          { text: "jatkuu edelleen", spanId: "s1" },
          { text: " hyvin vakaana koko maassa." },
        ],
        translations: {
          en: [
            { text: "The situation " },
            { text: "continues still", spanId: "s1" },
            { text: " very stable across the country." },
          ],
          ru: [
            { text: "Ситуация " },
            { text: "продолжает оставаться", spanId: "s1" },
            { text: " очень стабильной по всей стране." },
          ],
        },
        grammarAnnotations: [{ ...baseAnn, spanId: "s1" }],
      },
    ],
  };
  const threeExpectedWithLongS1 = [
    threeSentenceExpected[0],
    {
      sentenceIndex: 1,
      paragraphIndex: 1,
      text: "Tilanne jatkuu vakaana kaikilla alueilla nyt.",
    },
    threeSentenceExpected[2],
  ];
  const recoverReport = inspectSliceRecoverability(
    extractedYle,
    threeSentenceRecoverable,
    threeExpectedWithLongS1
  );
  assert.equal(recoverReport.fatalErrors.length, 0);
  assert.deepEqual(recoverReport.repairableSentenceIndices, [1]);
  assert.equal(recoverReport.missingUsageExampleTargets.length, 1);
  assert.equal(recoverReport.missingUsageExampleTargets[0].sentenceIdx, 0);

  // Systemic failure (2/3 sentences unannotated) must remain fatal inside executeJson
  const systemicFailure = {
    ...threeSentenceRecoverable,
    sentences: [
      threeSentenceRecoverable.sentences[0],
      threeSentenceRecoverable.sentences[1],
      {
        ...threeSentenceRecoverable.sentences[2],
        fiSegments: [{ text: "Tilanne jatkuu edelleen hyvin vakaana koko maassa." }],
        grammarAnnotations: [],
      },
    ],
  };
  const systemicReport = inspectSliceRecoverability(
    extractedYle,
    systemicFailure,
    threeExpectedWithLongS1
  );
  assert.ok(systemicReport.fatalErrors.length > 0);

  assert.equal(
    getGeminiThinkingLevelForTask("gemini-3.1-flash-lite", "repair-usage-examples"),
    ThinkingLevel.LOW
  );

  const pool = AiProviderPool.getInstance();
  assert.ok(
    pool.formatRunSummaryLines().some((l) => l.includes("gemini-4-hydrogen"))
  );
  assert.equal(pool.getTransientCooldownMs(1), 25_000);
  assert.equal(pool.getTransientCooldownMs(2), 60_000);
  assert.equal(pool.getTransientCooldownMs(3), 120_000);
  assert.equal(pool.getTransientCooldownMs(5), 180_000);

  const syntheticFreeProvider = {
    id: "test-gemini-temp",
    keyGroup: "gemini",
    model: "gemini-4-hydrogen",
    isPaid: false,
    preferredMaxBatchSize: 2,
    isConfigured: () => true,
    generateJson: async () => ({ jsonText: "{}", finishReason: "STOP" }),
  };
  const transient503 = new ProviderExecutionError("503 UNAVAILABLE", {
    failoverEligible: true,
    retryableSameProvider: true,
  });
  assert.equal(pool.applyFailurePolicy(syntheticFreeProvider, transient503, true), "cooldown_25s");
  assert.equal(pool.applyFailurePolicy(syntheticFreeProvider, transient503, true), "cooldown_60s");
  assert.equal(pool.applyFailurePolicy(syntheticFreeProvider, transient503, true), "cooldown_120s");
  assert.equal(pool.isProviderDisabled(syntheticFreeProvider.id), false);
  pool.recordProviderSuccess(syntheticFreeProvider.id);
  assert.equal(pool.getProviderCooldownUntil(syntheticFreeProvider.id), 0);
  assert.equal(pool.applyFailurePolicy(syntheticFreeProvider, transient503, true), "cooldown_25s");
  pool.recordProviderSuccess(syntheticFreeProvider.id);
}
