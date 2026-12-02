import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import type { SentenceLinguisticAnalysis } from "../../../src/types/linguistics.ts";
import { reconstructFinnishSentenceText } from "../../../src/utils/articleSchema.ts";
import { LinguisticAnalyzer } from "../../ai/linguisticAnalyzer.ts";
import { splitArticleParagraphs } from "../../utils/finnishSentences.ts";
import { VoikkoCliAnalyzer } from "../analyzers/index.ts";
import {
  evaluateSentenceRules,
  FINNISH_GRAMMAR_RULES,
} from "../grammar/index.ts";
import {
  buildArticleGroundingPromptBlock,
  type SentenceGroundingInput,
} from "../groundingPrompt.ts";
import {
  getRegisteredTemplateRuleIds,
  renderRuleTemplateExplanations,
  validateTwoSentenceTemplate,
} from "../templates/index.ts";
import type { EvaluationCorpusV1 } from "./corpusTypes.ts";

const GROUNDING_VOIKKO_FIXTURES: Record<string, string[]> = {
  Viro: ["C: Viro", "A(Viro):1:BASEFORM=Viro", "A(Viro):1:CLASS=paikannimi", "A(Viro):1:NUMBER=singular", "A(Viro):1:SIJAMUOTO=nimento"],
  sulkee: ["C: sulkee", "A(sulkee):1:BASEFORM=sulkea", "A(sulkee):1:CLASS=teonsana", "A(sulkee):1:MOOD=indicative", "A(sulkee):1:TENSE=present_simple", "A(sulkee):1:PERSON=3", "A(sulkee):1:NUMBER=singular"],
  Venäjälle: ["C: Venäjälle", "A(Venäjälle):1:BASEFORM=Venäjä", "A(Venäjälle):1:CLASS=paikannimi", "A(Venäjälle):1:NUMBER=singular", "A(Venäjälle):1:SIJAMUOTO=ulkotulento"],
  eikä: ["C: eikä", "A(eikä):1:BASEFORM=ei", "A(eikä):1:CLASS=kieltosana"],
  avaudu: ["C: avaudu", "A(avaudu):1:BASEFORM=avautua", "A(avaudu):1:CLASS=teonsana", "A(avaudu):1:MOOD=imperative", "A(avaudu):1:NUMBER=singular", "A(avaudu):1:PERSON=2", "A(avaudu):1:NEGATIVE=both"],
  aggressionsa: ["C: aggressionsa", "A(aggressionsa):1:BASEFORM=aggressio", "A(aggressionsa):1:CLASS=nimisana", "A(aggressionsa):1:NUMBER=singular", "A(aggressionsa):1:SIJAMUOTO=nimento", "A(aggressionsa):1:POSSESSIVE=3"],
  toimet: ["C: toimet", "A(toimet):1:BASEFORM=toimi", "A(toimet):1:CLASS=nimisana", "A(toimet):1:NUMBER=plural", "A(toimet):1:SIJAMUOTO=nimento"],
  muuttumista: ["C: muuttumista", "A(muuttumista):1:BASEFORM=muuttuminen", "A(muuttumista):1:CLASS=nimisana", "A(muuttumista):1:NUMBER=singular", "A(muuttumista):1:SIJAMUOTO=osanto"],
  mukaan: ["C: mukaan", "A(mukaan):1:BASEFORM=mukaan", "A(mukaan):1:CLASS=seikkasana"],
  purkaneensa: ["C: purkaneensa", "A(purkaneensa):1:BASEFORM=purkaa", "A(purkaneensa):1:CLASS=teonsana", "A(purkaneensa):1:PARTICIPLE=past_active", "A(purkaneensa):1:POSSESSIVE=3", "A(purkaneensa):1:NUMBER=plural", "A(purkaneensa):1:SIJAMUOTO=nimento"],
};

function createMockAnalyzer(): VoikkoCliAnalyzer {
  return new VoikkoCliAnalyzer({
    runner: async (req) => {
      if (req.args.includes("--version")) {
        return { exitCode: 0, stdout: "voikkospell 4.3.2\n", stderr: "", timedOut: false };
      }
      const words = (req.stdin ?? "")
        .split(/\r?\n/)
        .map((w) => w.trim())
        .filter(Boolean);
      const stdout = words
        .flatMap((w) => GROUNDING_VOIKKO_FIXTURES[w] ?? [`W: ${w}`])
        .join("\n");
      return { exitCode: 0, stdout, stderr: "", timedOut: false };
    },
  });
}

async function testAllRuleTemplates(): Promise<number> {
  const registered = new Set(getRegisteredTemplateRuleIds());
  for (const rule of FINNISH_GRAMMAR_RULES) {
    assert.ok(registered.has(rule.id), `Missing template for rule ${rule.id}`);
  }

  let verifiedCount = 0;
  const fallback = {
    en: "LLM fallback sentence one. LLM fallback sentence two.",
    ru: "Резервное предложение один. Резервное предложение два.",
  };

  for (const rule of FINNISH_GRAMMAR_RULES) {
    for (const fixture of rule.fixtures) {
      const analysis: SentenceLinguisticAnalysis = {
        sentenceId: fixture.sentenceId,
        tokens: fixture.tokens,
      };
      const evalResult = rule.evaluate(analysis, fixture.sentenceText);
      const rendered = renderRuleTemplateExplanations({
        ruleResult: evalResult,
        sentenceText: fixture.sentenceText,
        fallbackExplanations: fallback,
      });

      if (evalResult.state === "matched") {
        assert.equal(
          rendered.rendered,
          true,
          `Expected template render for matched ${rule.id} [${fixture.kind}]: ${rendered.reason}`
        );
        const check = validateTwoSentenceTemplate(
          rendered.explanations.en,
          rendered.explanations.ru
        );
        assert.equal(
          check.valid,
          true,
          `Invalid template for ${rule.id}: ${check.issues.join("; ")}`
        );
        assert.ok(
          !rendered.cacheSignatures?.en.match(/CEFR|B1|B2|C1/i),
          "Cache signature must never contain CEFR levels"
        );
        verifiedCount += 1;
      } else {
        // Ambiguous, not_applicable, unsupported MUST NOT override fallback
        assert.equal(rendered.rendered, false);
        assert.deepEqual(rendered.explanations, fallback);
      }
    }
  }

  // Unknown rule id preserves fallback cleanly
  const missingRes = renderRuleTemplateExplanations({
    ruleResult: {
      ruleId: "fi.unknown.missing.v1",
      ruleVersion: "1.0.0",
      category: "case",
      label: "Unknown",
      state: "matched",
      bindings: [
        {
          tokenId: "t0",
          text: "sana",
          span: { start: 0, end: 4 },
          lemma: "sana",
          partOfSpeech: "NOUN",
          features: {},
        },
      ],
      diagnostics: [],
    },
    sentenceText: "sana",
    fallbackExplanations: fallback,
  });
  assert.equal(missingRes.rendered, false);
  assert.deepEqual(missingRes.explanations, fallback);

  return verifiedCount;
}

async function testGroundingPromptBuilder(): Promise<void> {
  const corpusPath = path.resolve(
    process.cwd(),
    "server/linguistics/eval/corpus.v1.json"
  );
  const corpus = JSON.parse(await fs.readFile(corpusPath, "utf8")) as EvaluationCorpusV1;
  const article0 = corpus.articles[0].sourceArticle;
  const article2 = corpus.articles[2].sourceArticle;

  const analyzer = createMockAnalyzer();
  const targets = [
    { idx: 0, sent: article0.sentences[1] }, // eikä raja avaudu
    { idx: 1, sent: article0.sentences[3] }, // aggressionsa ... toimet ... AFP:n mukaan
    { idx: 2, sent: article2.sentences[6] }, // purkaneensa
  ];

  const batch = await analyzer.analyzeSentences(
    targets.map((t) => ({
      sentenceId: t.sent.id,
      text: reconstructFinnishSentenceText(t.sent),
    }))
  );
  assert.equal(batch.status, "available");

  const inputs: SentenceGroundingInput[] = targets.map((t) => {
    const text = reconstructFinnishSentenceText(t.sent);
    const analysis = batch.analysesBySentenceId.get(t.sent.id)!;
    return {
      sentenceIndex: t.idx,
      sentenceText: text,
      analysis,
      ruleResults: evaluateSentenceRules(analysis, text),
    };
  });

  const block = buildArticleGroundingPromptBlock(inputs);
  assert.ok(block.includes("[S0 FST]:"));
  assert.ok(block.includes("avautua(VERB+Act+Conneg,NOT-Pass)"));
  assert.ok(block.includes("aggressio(NOUN+Nom/Gen+Px3,NOT-Par)"));
  assert.ok(block.includes('Postpositio + genetiivi("AFP:n mukaan")'));
  assert.ok(block.includes("purkaa(VERB+PastPart+Px3,NOT-3Inf)"));

  // Verify LinguisticAnalyzer.formatArticleForPrompt leaves default prompt intact when grounding is omitted
  const la = LinguisticAnalyzer.getInstance();
  const split = splitArticleParagraphs([article0.leadFi], article0.leadFi);
  const rawArticle = {
    guid: article0.guid,
    contentHash: article0.contentHash,
    sourceId: "yle" as const,
    source: article0.source,
    section: article0.section,
    titleFi: article0.titleFi,
    url: article0.url,
    publishedAt: article0.publishedAt,
    leadFi: article0.leadFi,
    paragraphs: [article0.leadFi],
  };

  const standardPrompt = la.formatArticleForPrompt(rawArticle, split);
  const groundedPrompt = la.formatArticleForPrompt(rawArticle, split, undefined, block);
  assert.ok(!standardPrompt.includes("Verified Finnish morphology hints"));
  assert.ok(groundedPrompt.startsWith(standardPrompt));
  assert.ok(groundedPrompt.includes(block));
}

async function main() {
  const renderedCount = await testAllRuleTemplates();
  await testGroundingPromptBuilder();
  console.log(
    `US-006 verification passed: all ${FINNISH_GRAMMAR_RULES.length} rules (${renderedCount} matched templates) validated as 2-sentence plain EN/RU explanations, ambiguous/unsupported/missing cases retained LLM fallback, and pre-LLM grounding snapshot verified.`
  );
}

main().catch((err) => {
  console.error("US-006 templates & grounding verification failed:", err);
  process.exit(1);
});
