import assert from "node:assert/strict";
import {
  getRevealTargetLanguages,
  getTargetLanguageForLocale,
  getVisibleTargetLanguages,
  LANGUAGE_SIGNATURE,
} from "../../../src/types/linguistics.ts";
import {
  filterEditionItems,
  filterVocabEntries,
} from "../../../src/utils/articleFiltering.ts";
import { resolveGrammarScopesForAnnotation } from "../../../src/utils/grammarScopeResolver.ts";
import { splitGrammarHighlightedText } from "../../../src/utils/grammarTextHighlighter.ts";
import {
  buildRuleSlotMap,
  getVisualSignatureForAnnotation,
} from "../../../src/utils/grammarVisualSignature.ts";
import { splitPhraseIntoMorphemes } from "../../../src/utils/morphemeSplitter.ts";
import { buildRecallChallenge } from "../../../src/utils/recallChallengeBuilder.ts";
import {
  applyMasteredToggle,
  applySrsRating,
  isSavedItemDue,
} from "../../../src/utils/savedDeckStorage.ts";

export function verifyRuleResolutionAndMorphemes(): void {
  const compoundMatches = resolveGrammarScopesForAnnotation({
    category: "clause",
    label: "Perfekti + infinitiivi",
    finnishFeature: "on pyrkinyt ratkaisemaan",
    explanations: {
      en: "The perfect on pyrkinyt 'has sought' is followed by the -maan infinitive ratkaisemaan 'to solve'. English uses 'has sought to solve', and Finnish links the two verbs with the -maan form.",
      ru: "Перфект on pyrkinyt сочетается с инфинитивом на -maan ratkaisemaan.",
    },
  });
  assert.deepEqual(
    compoundMatches.map((m) => m.rule.id),
    ["perfekti", "ma-infinitiivi-illatiivi"]
  );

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
  ]).filter((t) => !t.isWhitespace);
  assert.equal(splits[0].isTriggerWord, true);
  assert.equal(splits[0].matchedRuleId, "perfekti");
  assert.equal(splits[1].stem, "pyrki");
  assert.equal(splits[1].ending, "nyt");
  assert.equal(splits[2].stem, "ratkaise");
  assert.equal(splits[2].ending, "maan");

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

  const encliticMatches = resolveGrammarScopesForAnnotation({
    category: "subject",
    label: "Enkliittinen partikkeli -kin",
    finnishFeature: "Henkilöstökin",
    explanations: {
      en: "The -kin ending adds 'also/too' onto the word.",
      ru: "Окончание -kin добавляет «тоже/также».",
    },
  });
  assert.deepEqual(
    encliticMatches.map((m) => m.rule.id),
    ["liitepartikkeli"]
  );
  const encliticSplits = splitPhraseIntoMorphemes("Henkilöstökin", [
    "liitepartikkeli",
  ]).filter((t) => !t.isWhitespace);
  assert.equal(encliticSplits[0].stem, "Henkilöstö");
  assert.equal(encliticSplits[0].ending, "kin");
}

export function verifyTextHighlighter(): void {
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
}

export function verifyRecallSrsAndFiltering(): void {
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

  const encliticChallenge = buildRecallChallenge(
    { promptFi: "Henkilöstökin", ruleIds: ["liitepartikkeli"] },
    "en"
  );
  assert.ok(encliticChallenge);
  assert.equal(encliticChallenge.mode, "cloze");
  assert.equal(encliticChallenge.maskedPrompt, "Henkilöstö___");
  assert.equal(
    encliticChallenge.options.find((o) => o.isCorrect)?.ruleId,
    "liitepartikkeli"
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
}
