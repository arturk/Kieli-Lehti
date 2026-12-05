import assert from "node:assert/strict";
import { ThinkingLevel } from "@google/genai";
import { getExamplesForCanonicalRule } from "../../src/data/grammarRuleExamples.ts";
import { GRAMMAR_SCOPE_FAMILIES } from "../../src/data/grammarScopeRules.ts";
import type { EditionPageResponse } from "../../src/types/archiveApi.ts";
import {
  getRevealTargetLanguages,
  getTargetLanguageForLocale,
  getVisibleTargetLanguages,
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
} from "../../src/types/linguistics.ts";
import {
  filterEditionItems,
  filterVocabEntries,
} from "../../src/utils/articleFiltering.ts";
import {
  getArticleSchemaVersion,
  sanitizeArticleDocument,
  validateArticleAnalysis,
} from "../../src/utils/articleSchema.ts";
import { hasEditionChanged } from "../../src/utils/editionFreshness.ts";
import {
  computeEditionEtag,
  EDITION_CACHE_CONTROL,
  matchesIfNoneMatch,
} from "../../worker/editionCache.ts";
import { resolveGrammarScopesForAnnotation } from "../../src/utils/grammarScopeResolver.ts";
import { splitGrammarHighlightedText } from "../../src/utils/grammarTextHighlighter.ts";
import {
  buildRuleSlotMap,
  getVisualSignatureForAnnotation,
} from "../../src/utils/grammarVisualSignature.ts";
import { splitPhraseIntoMorphemes } from "../../src/utils/morphemeSplitter.ts";
import { buildRecallChallenge } from "../../src/utils/recallChallengeBuilder.ts";
import {
  applyMasteredToggle,
  applySrsRating,
  isSavedItemDue,
} from "../../src/utils/savedDeckStorage.ts";
import {
  repairTranslationJoinSpacing,
  trimSpuriousTrailingPeriod,
} from "../ai/segmentAlignment.ts";
import {
  materializeArticle,
  validateMaterializedArticle,
} from "../ai/articleMaterializer.ts";
import {
  ArticleValidationError,
  packArticleBatches,
} from "../ai/linguisticAnalyzer.ts";
import {
  AiProviderPool,
  classifyFailureKind,
  getGeminiThinkingLevelForTask,
  sanitizeErrorDetail,
} from "../ai/providerPool.ts";
import { applyStaticGrammarChecks } from "../ai/staticGrammarValidator.ts";
import { cloudflarePublisher } from "../repositories/cloudflarePublisher.ts";
import { EditionRepository } from "../repositories/editionRepository.ts";
import { extractIltaSanomatArticleFromHtml } from "../sources/iltaSanomatAdapter.ts";
import { extractYleArticleFromHtml } from "../sources/yleAdapter.ts";

const CEFR_RE = /\b(?:CEFR|A1|A2|B1|B2|C1|C2)\b/;
const JARGON_RE =
  /genitive-accusative|morphological realization|syntactic valence|clitic particle|participial modifier|генитив-аккузатив|тотальный объект|препозиционное управление/i;
const SIMPLE_JARGON_RE =
  /\b(?:governs|partitive|nominative|genitive|inessive|elative|illative|adessive|ablative|allative|essive|translative|infinitive|predicate|participial|morphological|syntactic|sijapääte|taivutusvartalo|subjekti|objekti|predikaatti|infinitiivi|partisiippi)\b|(?:управляет|падеж|партитив|номинатив|генитив|инессив|элатив|иллатив|инфинитив|предикат|сказуемое|подлежащее|дополнение|причастие|деепричастие|суффикс|\((?:monikon\s+)?(?:nominatiivi|genetiivi|partitiivi|inessiivi|elatiivi|illatiivi|adessiivi|ablatiivi|allatiivi|essiivi|translatiivi|preesens|imperfekti|perfekti|pluskvamperfekti|passiivi|kieltolause|konditionaali|a-infinitiivi|e-infinitiivi|ma-infinitiivi(?:-[a-zäö]+)?|verbirektio|omistusliite|lukusana-partitiivi|ehtolause|relatiivilause|partisiippirakenne|eksistentiaalilause|konjunktio)\))/i;

function verifyCatalogHygiene(): void {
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

function verifyCompoundAndTrapResolver(): void {
  // 1. Screenshot case: "Perfekti + infinitiivi" on "on pyrkinyt ratkaisemaan"
  const compoundMatches = resolveGrammarScopesForAnnotation({
    category: "clause",
    label: "Perfekti + infinitiivi",
    finnishFeature: "on pyrkinyt ratkaisemaan",
    explanations: {
      en: "The perfect on pyrkinyt 'has sought' is followed by the -maan infinitive ratkaisemaan 'to solve'. English uses 'has sought to solve', and Finnish links the two verbs with the -maan form.",
      ru: "Перфект on pyrkinyt сочетается с инфинитивом на -maan ratkaisemaan.",
    },
  });
  const compoundIds = compoundMatches.map((m) => m.rule.id);
  assert.deepEqual(compoundIds, ["perfekti", "ma-infinitiivi-illatiivi"]);

  // 2. Progressive 3rd infinitive -massa/-mässä
  const progMatches = resolveGrammarScopesForAnnotation({
    category: "clause",
    label: "Olla + 3. infinitiivin inessiivi",
    finnishFeature: "on palaamassa",
    explanations: { en: "", ru: "" },
  });
  assert.deepEqual(
    progMatches.map((m) => m.rule.id),
    ["ma-infinitiivi-inessiivi"]
  );

  // 3. v2 ruleId compatibility
  const v2Matches = resolveGrammarScopesForAnnotation({
    category: "case",
    label: "Elatiivi",
    finnishFeature: "tilanteesta",
    explanations: { en: "", ru: "" },
    ruleId: "fi.case.elatiivi.v1",
  });
  assert.deepEqual(
    v2Matches.map((m) => m.rule.id),
    ["elatiivi"]
  );

  // 3b. Semantic signature, morpheme split, active-recall challenge & SRS scheduling
  const sig = getVisualSignatureForAnnotation({
    category: "case",
    label: "Elatiivi",
    finnishFeature: "tilanteesta",
    explanations: { en: "", ru: "" },
  });
  assert.equal(sig.cssClass, "grammar-scope-inner_location");
  assert.equal(sig.motionCue?.kind, "out");

  const splits = splitPhraseIntoMorphemes("on pyrkinyt ratkaisemaan", [
    "perfekti",
    "ma-infinitiivi-illatiivi",
  ]);
  const nonWs = splits.filter((t) => !t.isWhitespace);
  assert.equal(nonWs[0].isTriggerWord, true);
  assert.equal(nonWs[0].matchedRuleId, "perfekti");
  assert.equal(nonWs[1].stem, "pyrki");
  assert.equal(nonWs[1].ending, "nyt");
  assert.equal(nonWs[2].stem, "ratkaise");
  assert.equal(nonWs[2].ending, "maan");

  const rektionSplits = splitPhraseIntoMorphemes(
    "pyysi viittä tutkijaa kertomaan",
    ["verbirektio", "partitiivi", "ma-infinitiivi-illatiivi"]
  ).filter((t) => !t.isWhitespace);
  assert.equal(rektionSplits[0].stem, "pyysi");
  assert.equal(rektionSplits[0].isTriggerWord, true);
  assert.equal(rektionSplits[0].matchedRuleId, "verbirektio");
  assert.equal(rektionSplits[1].stem, "viit");
  assert.equal(rektionSplits[1].ending, "tä");
  assert.equal(rektionSplits[1].matchedRuleId, "partitiivi");
  assert.equal(rektionSplits[2].stem, "tutkija");
  assert.equal(rektionSplits[2].ending, "a");
  assert.equal(rektionSplits[2].matchedRuleId, "partitiivi");
  assert.equal(rektionSplits[3].stem, "kerto");
  assert.equal(rektionSplits[3].ending, "maan");
  assert.equal(rektionSplits[3].matchedRuleId, "ma-infinitiivi-illatiivi");

  const perheSplits = splitPhraseIntoMorphemes("perhettä", ["partitiivi"]).filter(
    (t) => !t.isWhitespace
  );
  assert.equal(perheSplits[0].stem, "perhe");
  assert.equal(perheSplits[0].ending, "ttä");

  const vuoroSplits = splitPhraseIntoMorphemes("uusia vuoroja", ["partitiivi"]).filter(
    (t) => !t.isWhitespace
  );
  assert.equal(vuoroSplits[0].stem, "uusi");
  assert.equal(vuoroSplits[0].ending, "a");
  assert.equal(vuoroSplits[1].stem, "vuoro");
  assert.equal(vuoroSplits[1].ending, "ja");

  const slotMap = buildRuleSlotMap([
    "verbirektio",
    "partitiivi",
    "ma-infinitiivi-illatiivi",
  ]);
  assert.equal(slotMap.get("verbirektio"), 0);
  assert.equal(slotMap.get("partitiivi"), 1);
  assert.equal(slotMap.get("ma-infinitiivi-illatiivi"), 2);

  const challenge = buildRecallChallenge(
    { promptFi: "tilanteesta", ruleIds: ["elatiivi"] },
    "en"
  );
  assert.ok(challenge);
  assert.equal(challenge.mode, "cloze");
  assert.equal(challenge.maskedPrompt, "tilantee___");
  assert.equal(
    challenge.options.find((o) => o.isCorrect)?.ruleId,
    "elatiivi"
  );

  // 3c-inline. Grammar prose inline highlighter (EN, RU, FI)
  const enHighlight = splitGrammarHighlightedText(
    "Add -n to the end, or slip -isi- step-by-step in 'talossa' (talo → talossa).",
    "en"
  );
  assert.deepEqual(
    enHighlight.filter((s) => s.kind !== "text"),
    [
      { text: "-n", kind: "ending" },
      { text: "-isi-", kind: "ending" },
      { text: "talossa", kind: "word" },
      { text: "talo", kind: "word" },
      { text: "talossa", kind: "word" },
    ]
  );

  const ruHighlight = splitGrammarHighlightedText(
    "Добавьте -n в конец, как «odottaa», чтобы что-то сделать по-фински.",
    "ru"
  );
  assert.deepEqual(
    ruHighlight.filter((s) => s.kind !== "text"),
    [
      { text: "-n", kind: "ending" },
      { text: "odottaa", kind: "word" },
    ]
  );

  const fiHighlight = splitGrammarHighlightedText(
    "Sanan perään tulee -n-lopun sijaan -ssa tai -ssä (talo → talossa).",
    "fi"
  );
  assert.deepEqual(
    fiHighlight.filter((s) => s.kind !== "text"),
    [
      { text: "-n", kind: "ending" },
      { text: "-ssa", kind: "ending" },
      { text: "-ssä", kind: "ending" },
      { text: "talo", kind: "word" },
      { text: "talossa", kind: "word" },
    ]
  );

  const scheduled = applySrsRating(
    {
      id: "grammar::s1::sp1",
      kind: "grammar",
      articleId: "a1",
      articleTitleFi: "Test",
      source: "Yle Uutiset",
      promptFi: "tilanteesta",
      subtitleFi: "Elatiivi",
      metaNote: "tilanne",
      glosses: { en: "about the situation", ru: "о ситуации" },
      contextFi: "Keskustelemme tilanteesta.",
      contextTranslations: { en: "We discuss the situation.", ru: "Мы обсуждаем ситуацию." },
      savedAt: "2026-12-01T00:00:00.000Z",
      mastered: false,
    },
    "good",
    Date.UTC(2026, 11, 2, 10, 0, 0)
  );
  assert.equal(scheduled.srs?.intervalDays, 1);
  assert.equal(
    isSavedItemDue(scheduled, Date.UTC(2026, 11, 2, 12, 0, 0)),
    false
  );
  assert.equal(
    isSavedItemDue(scheduled, Date.UTC(2026, 11, 3, 12, 0, 0)),
    true
  );

  const toggledMastered = applyMasteredToggle(scheduled);
  assert.equal(toggledMastered.mastered, true);
  assert.equal(applyMasteredToggle(toggledMastered).mastered, false);

  const filteredSummaries = filterEditionItems(
    [
      {
        id: "a1",
        guid: "g1",
        file: "a1.json",
        languageSignature: LANGUAGE_SIGNATURE,
        source: "Yle Uutiset",
        section: "Kotimaa",
        titleFi: "Talvijunat",
        titleTranslations: { en: "Winter trains", ru: "Зимние поезда" },
        url: "https://yle.fi/a/1",
        publishedAt: "2026-12-01T08:00:00.000Z",
        leadFi: "Lead",
        readingMinutes: 2,
        sentenceCount: 1,
        annotationCount: 1,
        vocabularyCount: 1,
      },
    ],
    "Yle Uutiset",
    "trains",
    "en"
  );
  assert.equal(filteredSummaries.length, 1);

  const filteredVocab = filterVocabEntries(
    [
      {
        id: "v1",
        lemma: "vuoro",
        formInArticle: "vuoroja",
        partOfSpeech: "substantiivi",
        morphologyNote: "part.",
        glosses: { en: "service", ru: "рейс" },
        contextFi: "Uusia vuoroja.",
        contextTranslations: { en: "New services.", ru: "Новые рейсы." },
      },
    ],
    "рейс",
    "ru"
  );
  assert.equal(filteredVocab.length, 1);

  const repairedSegs = repairTranslationJoinSpacing([
    { text: "Many passengers", spanId: "s1" },
    { text: "wait", spanId: "s2" },
    { text: "." },
  ]);
  assert.equal(repairedSegs.map((s) => s.text).join(""), "Many passengers wait.");

  // 3d. Full-article HTML extraction (no 5-paragraph truncation; keeps headings & body paragraphs, skips quotes/factboxes/lists)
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

  // 3e. Spurious trailing period recovery & partial spanId alignment (S30 & gemini-lite resilience)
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
  assert.ok(
    AiProviderPool.getInstance()
      .formatRunSummaryLines()
      .some((l) => l.includes("gemini-4-hydrogen"))
  );

  // 3c. Unified site & translation language mapping
  assert.equal(getTargetLanguageForLocale("en"), "en");
  assert.equal(getTargetLanguageForLocale("ru"), "ru");
  assert.equal(getTargetLanguageForLocale("fi"), null);
  assert.deepEqual(getVisibleTargetLanguages("en", true), ["en"]);
  assert.deepEqual(getVisibleTargetLanguages("ru", true), ["ru"]);
  assert.deepEqual(getVisibleTargetLanguages("fi", true), []);
  assert.deepEqual(getVisibleTargetLanguages("en", false), []);
  assert.deepEqual(getVisibleTargetLanguages("ru", false), []);
  assert.deepEqual(getRevealTargetLanguages("en"), ["en"]);
  assert.deepEqual(getRevealTargetLanguages("ru"), ["ru"]);
  assert.deepEqual(getRevealTargetLanguages("fi"), ["en", "ru"]);

  // 4. Static grammar checks on ingested article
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
  assert.equal(
    (anns[2].simpleExplanations?.en ?? "").includes("(omistusliite)"),
    false
  );
  assert.equal(
    (anns[2].simpleExplanations?.ru ?? "").includes("(omistusliite)"),
    false
  );
  assert.equal(
    (anns[2].grammarBookExplanations?.en ?? "").includes("(omistusliite)"),
    true
  );
  assert.equal(CEFR_RE.test(anns[2].grammarBookExplanations?.en ?? ""), false);
  assert.equal(anns[2].usageExamples?.length, 1);
  assert.equal(anns[2].usageExamples?.[0]?.wordSteps?.length, 2);
  assert.equal(
    CEFR_RE.test(anns[2].usageExamples?.[0]?.wordSteps?.[0]?.reason.en ?? ""),
    false
  );
  assert.equal(
    CEFR_RE.test(anns[2].usageExamples?.[0]?.trick?.en ?? ""),
    false
  );

  // Jargon inside simpleExplanations should surface a clear warning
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
    (
      jargonChecked.article.sentences[0].grammarAnnotations[0].simpleExplanations
        ?.en ?? ""
    ).includes("(partitiivi)"),
    false
  );
  assert.equal(
    (
      jargonChecked.article.sentences[0].grammarAnnotations[0].simpleExplanations
        ?.en ?? ""
    ).includes("(ma-infinitiivi-illatiivi)"),
    false
  );
  assert.ok(
    jargonChecked.summary.warnings.some((w) =>
      w.includes("simpleExplanations contains textbook term")
    )
  );

  const sanitized = sanitizeArticleDocument(checked.article);
  assert.equal(sanitized.warnings.length, 0);

  // Legacy article without new optional fields must pass cleanly with 0 warnings
  const legacySanitized = sanitizeArticleDocument({
    ...checked.article,
    schemaVersion: 1,
  });
  assert.equal(legacySanitized.warnings.length, 0);

  // Malformed optional usageExamples should be stripped gracefully without failing the article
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

  // Malformed optional wordSteps/trick inside an otherwise valid example should drop cleanly without losing parent example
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
    malformedStepsSanitized.article.sentences[0].grammarAnnotations[2]
      .usageExamples?.[0];
  assert.ok(cleanedEx);
  assert.equal(cleanedEx.wordSteps, undefined);
  assert.equal(cleanedEx.trick, undefined);
}

async function verifyLiveArchiveCoverage(): Promise<void> {
  const repo = new EditionRepository();
  const files = await repo.listArticleFiles();

  let sourceLabel = "local archive";
  const articles: AnalyzedArticle[] = [];

  if (files.length > 0) {
    for (const fileName of files) {
      const article = await repo.readArticleFile(fileName);
      assert.ok(article, `Failed to load ${fileName}`);
      articles.push(article);
    }
    const index = await repo.readIndex();
    assert.ok(index && index.items.length > 0, "Expected valid index.json");
  } else if (cloudflarePublisher.isConfigured()) {
    sourceLabel = "Cloudflare D1";
    const remote = await cloudflarePublisher.fetchLatestArticles(30);
    assert.ok(remote.length > 0, "Expected archived articles in Cloudflare D1");
    articles.push(...remote);
  } else {
    console.log(
      "Archive check skipped: no local public/data/articles/ files and Cloudflare credentials not configured (catalog & synthetic checks passed)."
    );
    return;
  }

  let totalAnnotations = 0;
  let matchedAnnotations = 0;
  let multiRuleAnnotations = 0;

  for (const article of articles) {
    const schemaVersion = getArticleSchemaVersion(article);
    assert.ok(schemaVersion === 1 || schemaVersion === 2);

    const validation = validateArticleAnalysis(article);
    assert.equal(validation.valid, true, `Validation failed on ${article.id}`);
    const sanitized = sanitizeArticleDocument(article);
    assert.equal(
      sanitized.warnings.length,
      0,
      `Sanitize warnings on ${article.id}: ${sanitized.warnings.join("; ")}`
    );

    for (const sent of article.sentences) {
      for (const ann of sent.grammarAnnotations) {
        totalAnnotations += 1;
        const matches = resolveGrammarScopesForAnnotation(ann);
        if (matches.length > 0) matchedAnnotations += 1;
        if (matches.length > 1) multiRuleAnnotations += 1;
      }
    }
  }

  const coveragePct =
    totalAnnotations > 0
      ? ((matchedAnnotations / totalAnnotations) * 100).toFixed(1)
      : "0.0";
  assert.ok(
    matchedAnnotations / Math.max(1, totalAnnotations) >= 0.85,
    `Expected >=85% archive static-rule coverage, got ${coveragePct}%`
  );

  console.log(
    `Archive verification passed (${sourceLabel}): ${articles.length} articles, ${matchedAnnotations}/${totalAnnotations} (${coveragePct}%) annotations mapped to static scope rules (${multiRuleAnnotations} multi-rule compound entries).`
  );
}

async function verifyEditionCacheAndFreshness(): Promise<void> {
  assert.ok(EDITION_CACHE_CONTROL.includes("max-age=0"));
  assert.ok(EDITION_CACHE_CONTROL.includes("must-revalidate"));
  assert.ok(EDITION_CACHE_CONTROL.includes("s-maxage=86400"));

  const sampleEdition: EditionPageResponse = {
    updatedAt: "2026-12-04T09:00:00.000Z",
    retentionDays: 14,
    languageSignature: LANGUAGE_SIGNATURE,
    page: 1,
    limit: 10,
    totalItems: 1,
    totalPages: 1,
    sourceCounts: {
      all: 1,
      "Yle Uutiset": 1,
      "Ilta-Sanomat": 0,
    },
    items: [
      {
        id: "art-1",
        guid: "guid-1",
        file: "art-1.json",
        contentHash: "hash-1",
        revision: "rev-1",
        languageSignature: LANGUAGE_SIGNATURE,
        source: "Yle Uutiset",
        section: "Kotimaa",
        titleFi: "Ensimmäinen uutinen",
        titleTranslations: { en: "First story", ru: "Первая новость" },
        url: "https://yle.fi/a/1",
        publishedAt: "2026-12-04T08:00:00.000Z",
        analyzedAt: "2026-12-04T08:05:00.000Z",
        leadFi: "Johtolause",
        readingMinutes: 2,
        sentenceCount: 5,
        annotationCount: 6,
        vocabularyCount: 4,
      },
    ],
  };

  const etagA = await computeEditionEtag(sampleEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "",
  });
  const etagASame = await computeEditionEtag(sampleEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "   ",
  });
  assert.equal(etagA, etagASame);

  const updatedEdition: EditionPageResponse = {
    ...sampleEdition,
    updatedAt: "2026-12-04T10:00:00.000Z",
    totalItems: 2,
    sourceCounts: {
      all: 2,
      "Yle Uutiset": 2,
      "Ilta-Sanomat": 0,
    },
    items: [
      {
        ...sampleEdition.items[0],
        id: "art-2",
        guid: "guid-2",
        revision: "rev-2",
      },
      ...sampleEdition.items,
    ],
  };
  const etagB = await computeEditionEtag(updatedEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "",
  });
  assert.notEqual(etagA, etagB);

  assert.equal(matchesIfNoneMatch(etagA, etagA), true);
  assert.equal(matchesIfNoneMatch(`W/${etagA}`, etagA), true);
  assert.equal(matchesIfNoneMatch(`"other", ${etagA}`, etagA), true);
  assert.equal(matchesIfNoneMatch("*", etagA), true);
  assert.equal(matchesIfNoneMatch(etagB, etagA), false);
  assert.equal(matchesIfNoneMatch(null, etagA), false);

  assert.equal(hasEditionChanged(null, sampleEdition), true);
  assert.equal(hasEditionChanged(sampleEdition, { ...sampleEdition }), false);
  assert.equal(hasEditionChanged(sampleEdition, updatedEdition), true);
}

async function main(): Promise<void> {
  verifyCatalogHygiene();
  verifyCompoundAndTrapResolver();
  await verifyEditionCacheAndFreshness();
  await verifyLiveArchiveCoverage();
}

main().catch((err) => {
  console.error("Archive & static rule verification failed:", err);
  process.exit(1);
});
