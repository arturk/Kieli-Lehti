import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import type { SentenceLinguisticAnalysis } from "../../../src/types/linguistics.ts";
import { reconstructFinnishSentenceText } from "../../../src/utils/articleSchema.ts";
import { VoikkoCliAnalyzer } from "../analyzers/index.ts";
import {
  evaluateSentenceRules,
  FINNISH_GRAMMAR_RULES,
  resolveVocabMorphology,
  RULE_SET_VERSION,
  verifyAnalyzedArticle,
} from "../grammar/index.ts";
import type { EvaluationCorpusV1 } from "./corpusTypes.ts";
import { createCorpusMockAnalyzer } from "./corpusMockAnalyzer.ts";

async function runRuleFixtureSuite(): Promise<number> {
  let totalFixtures = 0;
  for (const rule of FINNISH_GRAMMAR_RULES) {
    const kinds = new Set(rule.fixtures.map((f) => f.kind));
    assert.ok(kinds.has("positive"), `${rule.id} missing positive fixture`);
    assert.ok(kinds.has("negative"), `${rule.id} missing negative fixture`);
    assert.ok(kinds.has("boundary"), `${rule.id} missing boundary fixture`);
    assert.ok(kinds.has("ambiguous"), `${rule.id} missing ambiguous fixture`);

    for (const fixture of rule.fixtures) {
      totalFixtures += 1;
      const analysis: SentenceLinguisticAnalysis = {
        sentenceId: fixture.sentenceId,
        tokens: fixture.tokens,
      };
      const res1 = rule.evaluate(analysis, fixture.sentenceText);
      const res2 = rule.evaluate(analysis, fixture.sentenceText);
      assert.deepEqual(res1, res2, `${rule.id} must be deterministic`);
      assert.equal(
        res1.state,
        fixture.expectedState,
        `${rule.id} [${fixture.kind}] "${fixture.description}" expected "${fixture.expectedState}", got "${res1.state}" (${res1.diagnostics.join(" ")})`
      );

      if (fixture.expectedTargetLemma) {
        assert.ok(
          res1.bindings.some((b) => b.lemma === fixture.expectedTargetLemma),
          `${rule.id} [${fixture.kind}] expected lemma "${fixture.expectedTargetLemma}" in bindings`
        );
      }
    }
  }
  return totalFixtures;
}

async function runVocabMorphologyUnitTests(analyzer: VoikkoCliAnalyzer): Promise<void> {
  const res = await analyzer.analyzeSentences([
    {
      sentenceId: "u-neg",
      text: "Raja ei avaudu ja aggressionsa sekä käytöksensä jatkuvat.",
    },
    {
      sentenceId: "u-part",
      text: "Seura ilmoitti purkaneensa sopimuksen ja veneiskuissa kuoli kuuden kuukauden aikana.",
    },
  ]);
  assert.equal(res.status, "available");
  const sNeg = res.analysesBySentenceId.get("u-neg")!;
  const sPart = res.analysesBySentenceId.get("u-part")!;

  const avaudu = resolveVocabMorphology(sNeg, "avaudu");
  assert.equal(avaudu.status, "matched");
  assert.equal(avaudu.lemma, "avautua");
  assert.equal(avaudu.partOfSpeech, "verbi");
  assert.equal(avaudu.morphologyNote, "kieltomuoto, aktiivin preesens (avaudu)");

  const aggressionsa = resolveVocabMorphology(sNeg, "aggressionsa");
  assert.equal(aggressionsa.status, "matched");
  assert.equal(aggressionsa.lemma, "aggressio");
  assert.equal(aggressionsa.partOfSpeech, "substantiivi");
  assert.equal(aggressionsa.morphologyNote, "nom./gen. + possessiivisuffiksi -nsa (aggressionsa)");
  assert.ok(!aggressionsa.morphologyNote?.includes("partitiivi"));

  // Ambiguity must be preserved on käytöksensä (käyttö vs käytös) and kuuden (NUM vs NOUN)
  const kaytoksensa = resolveVocabMorphology(sNeg, "käytöksensä");
  assert.equal(kaytoksensa.status, "ambiguous");
  assert.equal(kaytoksensa.candidates.length, 2);
  assert.equal(kaytoksensa.partOfSpeech, "substantiivi");
  assert.equal(kaytoksensa.sharedFeatures.Possessive, "3");

  const kuuden = resolveVocabMorphology(sPart, "kuuden");
  assert.equal(kuuden.status, "ambiguous");
  assert.equal(kuuden.lemma, "kuusi");
  assert.equal(kuuden.partOfSpeech, undefined);

  const purkaneensa = resolveVocabMorphology(sPart, "purkaneensa");
  assert.equal(purkaneensa.status, "matched");
  assert.equal(purkaneensa.lemma, "purkaa");
  assert.equal(purkaneensa.partOfSpeech, "verbi");
  assert.equal(
    purkaneensa.morphologyNote,
    "aktiivin 2. partisiippi + possessiivisuffiksi -nsa (purkaneensa)"
  );

  const veneiskuissa = resolveVocabMorphology(sPart, "veneiskuissa");
  assert.equal(veneiskuissa.status, "matched");
  assert.equal(veneiskuissa.morphologyNote, "mon. inessiivi (veneiskuissa)");

  const unknown = resolveVocabMorphology(sPart, "TuntematonSana");
  assert.equal(unknown.status, "unsupported");
}

async function runCorpusVerification(analyzer: VoikkoCliAnalyzer): Promise<void> {
  const corpusPath = path.resolve(
    process.cwd(),
    "server/linguistics/eval/corpus.v1.json"
  );
  const corpus = JSON.parse(await fs.readFile(corpusPath, "utf8")) as EvaluationCorpusV1;

  const detectedGrammarContradictions: string[] = [];
  const detectedVocabContradictions: string[] = [];

  for (const entry of corpus.articles) {
    const article = entry.sourceArticle;
    const sentenceInputs = article.sentences.map((s) => ({
      sentenceId: s.id,
      text: reconstructFinnishSentenceText(s),
    }));

    const morphBatch = await analyzer.analyzeSentences(sentenceInputs);
    assert.equal(morphBatch.status, "available");

    const report = verifyAnalyzedArticle(article, morphBatch.analysesBySentenceId);
    assert.equal(report.ruleSetVersion, RULE_SET_VERSION);

    // Ensure rule evaluator ran deterministically on every sentence
    for (const s of article.sentences) {
      const sAnalysis = morphBatch.analysesBySentenceId.get(s.id)!;
      const rules = evaluateSentenceRules(sAnalysis, reconstructFinnishSentenceText(s));
      assert.equal(rules.length, FINNISH_GRAMMAR_RULES.length);
    }

    for (const gv of report.grammarVerifications) {
      if (gv.verification.status === "contradiction-repaired") {
        detectedGrammarContradictions.push(
          `${gv.sentenceId}:${gv.verification.spanId}`
        );
      }
    }
    for (const vv of report.vocabVerifications) {
      if (vv.status === "contradiction-repaired") {
        detectedVocabContradictions.push(vv.vocabId);
      }
    }
  }

  // Must catch ALL 3 baseline grammar contradictions with ZERO false positives
  assert.deepEqual(detectedGrammarContradictions.sort(), [
    "0239f2bc0be6-sent-3:s1",
    "0239f2bc0be6-sent-3:s2",
    "8f2ac083ed6c-sent-4:s2",
  ]);

  // Must catch ALL 4 baseline vocab contradictions with ZERO false positives
  assert.deepEqual(detectedVocabContradictions.sort(), [
    "0239f2bc0be6-vocab-3",
    "0239f2bc0be6-vocab-5",
    "8f2ac083ed6c-vocab-4",
    "8f2ac083ed6c-vocab-5",
  ]);
}

async function main() {
  const fixtureCount = await runRuleFixtureSuite();
  const analyzer = createCorpusMockAnalyzer();
  await runVocabMorphologyUnitTests(analyzer);
  await runCorpusVerification(analyzer);

  console.log(
    `US-005 verification passed: ${FINNISH_GRAMMAR_RULES.length} rules (${fixtureCount} pos/neg/boundary/ambiguous fixtures), VocabEntry morphology builder, and US-001 corpus verifier (3/3 grammar + 4/4 vocab contradictions caught, 0 false positives).`
  );
}

main().catch((err) => {
  console.error("US-005 rule engine verification failed:", err);
  process.exit(1);
});
