import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import type { AnalyzedArticle } from "../../../src/types/linguistics.ts";
import { validateArticleAnalysis } from "../../../src/utils/articleSchema.ts";
import {
  buildSanitizedSubprocessEnv,
  createFinnishMorphAnalyzer,
  DisabledMorphAnalyzer,
  isSafeBinarySpecifier,
  parseVoikkospellMorphOutput,
  PrecomputedMorphAnalyzer,
  VoikkoCliAnalyzer,
  type PrecomputedMorphBundle,
  type ProcessRunnerRequest,
} from "../analyzers/index.ts";

function buildMockVoikkospellStdout(words: string[]): string {
  const fixtures: Record<string, string[]> = {
    "–": [],
    Jos: [
      "C: Jos",
      "A(Jos):1:BASEFORM=jos",
      "A(Jos):1:CLASS=sidesana",
      "A(Jos):1:WORDBASES=+jos(jos)",
    ],
    Venäjä: [
      "C: Venäjä",
      "A(Venäjä):1:BASEFORM=Venäjä",
      "A(Venäjä):1:CLASS=paikannimi",
      "A(Venäjä):1:NUMBER=singular",
      "A(Venäjä):1:SIJAMUOTO=nimento",
      "A(Venäjä):1:WORDBASES=+Venäjä(Venäjä)",
    ],
    lopettaa: [
      "C: lopettaa",
      "A(lopettaa):1:BASEFORM=lopettaa",
      "A(lopettaa):1:CLASS=teonsana",
      "A(lopettaa):1:MOOD=indicative",
      "A(lopettaa):1:TENSE=present_simple",
      "A(lopettaa):1:PERSON=3",
      "A(lopettaa):1:NUMBER=singular",
      "A(lopettaa):1:NEGATIVE=false",
      "A(lopettaa):2:BASEFORM=lopettaa",
      "A(lopettaa):2:CLASS=teonsana",
      "A(lopettaa):2:MOOD=A-infinitive",
    ],
    aggressionsa: [
      "C: aggressionsa",
      "A(aggressionsa):1:BASEFORM=aggressio",
      "A(aggressionsa):1:CLASS=nimisana",
      "A(aggressionsa):1:NUMBER=singular",
      "A(aggressionsa):1:SIJAMUOTO=nimento",
      "A(aggressionsa):1:POSSESSIVE=3",
      "A(aggressionsa):1:WORDBASES=+aggressio(aggressio)",
    ],
    käytöksensä: [
      "C: käytöksensä",
      "A(käytöksensä):1:BASEFORM=käyttö",
      "A(käytöksensä):1:CLASS=nimisana",
      "A(käytöksensä):1:NUMBER=singular",
      "A(käytöksensä):1:SIJAMUOTO=tulento",
      "A(käytöksensä):1:POSSESSIVE=3",
      "A(käytöksensä):1:WORDBASES=+käyt(käyttää)+tö(+tö)",
      "A(käytöksensä):2:BASEFORM=käytös",
      "A(käytöksensä):2:CLASS=nimisana",
      "A(käytöksensä):2:NUMBER=singular",
      "A(käytöksensä):2:SIJAMUOTO=nimento",
      "A(käytöksensä):2:POSSESSIVE=3",
      "A(käytöksensä):2:WORDBASES=+käytös(käytös)",
    ],
    kuuden: [
      "C: kuuden",
      "A(kuuden):1:BASEFORM=kuusi",
      "A(kuuden):1:CLASS=lukusana",
      "A(kuuden):1:NUMBER=singular",
      "A(kuuden):1:SIJAMUOTO=omanto",
      "A(kuuden):2:BASEFORM=kuusi",
      "A(kuuden):2:CLASS=nimisana",
      "A(kuuden):2:NUMBER=singular",
      "A(kuuden):2:SIJAMUOTO=omanto",
    ],
    "AFP:n": ["W: AFP:n"],
    Tago: ["W: Tago"],
    mukaan: [
      "C: mukaan",
      "A(mukaan):1:BASEFORM=mukaan",
      "A(mukaan):1:CLASS=seikkasana",
      "A(mukaan):1:WORDBASES=+mukaan(mukaan)",
    ],
  };

  return words
    .flatMap((w) => fixtures[w] ?? [`W: ${w}`])
    .join("\n");
}

async function main() {
  // 1. Default disabled mode
  const disabled = createFinnishMorphAnalyzer("off");
  assert.ok(disabled instanceof DisabledMorphAnalyzer);
  const disabledAvail = await disabled.checkAvailability();
  assert.equal(disabledAvail.status, "unavailable");

  // 2. Environment scrubbing & binary path validation
  const scrubbed = buildSanitizedSubprocessEnv({
    PATH: "/usr/bin:/bin",
    GEMINI_API_KEY: "super-secret-gemini",
    DEEPSEEK_API_KEY: "super-secret-deepseek",
    GITHUB_TOKEN: "ghp_secret",
    CUSTOM_SECRET: "123",
  });
  assert.deepEqual(Object.keys(scrubbed).sort(), ["LANG", "LC_ALL", "PATH"]);
  assert.equal(scrubbed.GEMINI_API_KEY, undefined);
  assert.equal(scrubbed.DEEPSEEK_API_KEY, undefined);
  assert.equal(scrubbed.GITHUB_TOKEN, undefined);

  assert.equal(isSafeBinarySpecifier("voikkospell"), true);
  assert.equal(isSafeBinarySpecifier("/usr/bin/voikkospell"), true);
  assert.equal(isSafeBinarySpecifier("voikkospell; rm -rf /"), false);
  assert.equal(isSafeBinarySpecifier("../voikkospell"), false);

  const unsafePathAnalyzer = new VoikkoCliAnalyzer({
    cliPath: "voikkospell && whoami",
  });
  assert.equal((await unsafePathAnalyzer.checkAvailability()).status, "unavailable");

  // 3. Simulated missing binary (ENOENT) & timeout & malformed output
  const missingCli = new VoikkoCliAnalyzer({
    cliPath: "nonexistent-voikkospell-bin-xyz",
  });
  const missingRes = await missingCli.analyzeSentence("s0", "Koira juoksee.");
  assert.equal(missingRes.status, "unavailable");

  const timeoutCli = new VoikkoCliAnalyzer({
    runner: async (req) => {
      if (req.args.includes("--version")) {
        return { exitCode: 0, stdout: "voikkospell 4.3.2", stderr: "", timedOut: false };
      }
      return { exitCode: null, stdout: "", stderr: "Timed out", timedOut: true, errorCode: "ETIMEDOUT" };
    },
  });
  const timeoutRes = await timeoutCli.analyzeSentence("s0", "Koira juoksee.");
  assert.equal(timeoutRes.status, "unavailable");
  assert.match(timeoutRes.reason, /timed out/i);

  const malformedCli = new VoikkoCliAnalyzer({
    runner: async (req) => {
      if (req.args.includes("--version")) {
        return { exitCode: 0, stdout: "voikkospell 4.3.2", stderr: "", timedOut: false };
      }
      return { exitCode: 0, stdout: "GARBAGE NON VOIKKO OUTPUT\n", stderr: "", timedOut: false };
    },
  });
  const malformedRes = await malformedCli.analyzeSentence("s0", "Koira juoksee.");
  assert.equal(malformedRes.status, "unavailable");

  // 4. Full representative sentences + ambiguity + colon-abbreviation + unknown proper noun
  let lastRunnerEnv: NodeJS.ProcessEnv | undefined;
  const mockCli = new VoikkoCliAnalyzer({
    runner: async (req: ProcessRunnerRequest) => {
      lastRunnerEnv = req.env;
      if (req.args.includes("--version")) {
        return {
          exitCode: 0,
          stdout: "voikkospell version 4.3.2\n",
          stderr: "",
          timedOut: false,
        };
      }
      const inputWords = (req.stdin ?? "")
        .split(/\r?\n/)
        .map((w) => w.trim())
        .filter(Boolean);
      return {
        exitCode: 0,
        stdout: buildMockVoikkospellStdout(inputWords),
        stderr: "",
        timedOut: false,
      };
    },
  });

  const sent0Text =
    "Jos Venäjä lopettaa aggressionsa ja käytöksensä kuuden kuukauden ajan, Tago sanoi AFP:n mukaan.";
  const batchRes = await mockCli.analyzeSentences([
    { sentenceId: "test-sent-0", text: sent0Text },
  ]);
  assert.equal(batchRes.status, "available");
  assert.equal(lastRunnerEnv?.GEMINI_API_KEY, undefined);
  assert.equal(batchRes.analyzer.id, "voikko-cli");
  assert.equal(batchRes.analyzer.version, "voikkospell version 4.3.2");

  const sent0Analysis = batchRes.analysesBySentenceId.get("test-sent-0")!;
  assert.ok(sent0Analysis);

  // Verify exact UTF-16 slice alignment on every token
  for (const tok of sent0Analysis.tokens) {
    assert.equal(sent0Text.slice(tok.span.start, tok.span.end), tok.text);
  }

  // Verify ambiguity preserved on käytöksensä and kuuden and lopettaa
  const kaytoksensaTok = sent0Analysis.tokens.find((t) => t.text === "käytöksensä")!;
  assert.equal(kaytoksensaTok.candidates.length, 2);
  assert.deepEqual(
    kaytoksensaTok.candidates.map((c) => c.lemma),
    ["käyttö", "käytös"]
  );

  const kuudenTok = sent0Analysis.tokens.find((t) => t.text === "kuuden")!;
  assert.equal(kuudenTok.candidates.length, 2);
  assert.deepEqual(
    kuudenTok.candidates.map((c) => c.partOfSpeech),
    ["NUM", "NOUN"]
  );

  // Verify colon-inflected AFP:n fallback
  const afpTok = sent0Analysis.tokens.find((t) => t.text === "AFP:n")!;
  assert.equal(afpTok.candidates.length, 1);
  assert.equal(afpTok.candidates[0].lemma, "AFP");
  assert.equal(afpTok.candidates[0].features.Case, "Gen");

  // Verify unknown proper noun Tago yields empty candidates without crashing
  const tagoTok = sent0Analysis.tokens.find((t) => t.text === "Tago")!;
  assert.equal(tagoTok.candidates.length, 0);

  // Verify US-002 validateArticleAnalysis accepts the produced SentenceLinguisticAnalysis
  const sampleArticle: Pick<AnalyzedArticle, "sentences" | "analysis"> = {
    sentences: [
      {
        id: "test-sent-0",
        paragraphIndex: 0,
        fiSegments: [{ text: sent0Text }],
        translations: { en: [{ text: "x" }], ru: [{ text: "x" }] },
        grammarAnnotations: [],
      },
    ],
    analysis: {
      analyzer: batchRes.analyzer,
      ruleSetVersion: "pending-us005",
      sentences: [sent0Analysis],
    },
  };
  const schemaCheck = validateArticleAnalysis(sampleArticle);
  assert.equal(schemaCheck.valid, true, schemaCheck.errors.join("; "));

  // 5. Parser direct edge check (non-indexed A(...) fallback)
  const parsedFlat = parseVoikkospellMorphOutput(
    "C: koira\nA(koira):BASEFORM=koira\nA(koira):CLASS=nimisana\n"
  );
  assert.equal(parsedFlat.get("koira")?.[0]?.BASEFORM, "koira");

  // 6. PrecomputedMorphAnalyzer round-trip & corrupt-span rejection
  const tmpDir = path.resolve(process.cwd(), ".cache/eval/precomputed-check");
  const bundlePath = path.join(tmpDir, "morph-bundle.json");
  await fs.rm(tmpDir, { recursive: true, force: true });
  try {
    await fs.mkdir(tmpDir, { recursive: true });
    const bundle: PrecomputedMorphBundle = {
      analyzer: batchRes.analyzer,
      sentences: {
        "test-sent-0": sent0Analysis,
      },
    };
    await fs.writeFile(bundlePath, JSON.stringify(bundle), "utf8");
    const preAnalyzer = new PrecomputedMorphAnalyzer(bundlePath);
    const preRes = await preAnalyzer.analyzeSentence("test-sent-0", sent0Text);
    assert.equal(preRes.status, "available");
    assert.deepEqual(preRes.analysis, sent0Analysis);

    // Tampered text causes span mismatch -> unavailable
    const tamperedRes = await preAnalyzer.analyzeSentence(
      "test-sent-0",
      "Different sentence text."
    );
    assert.equal(tamperedRes.status, "unavailable");
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }

  console.log(
    "US-004 analyzer adapter verification passed: secret scrubbing, unsafe-path/ENOENT/timeout/malformed fallbacks, UTF-16 spans, ambiguity preservation, AFP:n fallback, and PrecomputedMorphAnalyzer all passed."
  );
}

main().catch((err) => {
  console.error("US-004 analyzer adapter verification failed:", err);
  process.exit(1);
});
