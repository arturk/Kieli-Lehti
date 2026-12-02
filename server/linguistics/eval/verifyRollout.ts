import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import type { AnalyzedArticle } from "../../../src/types/linguistics.ts";
import {
  getArticleSchemaVersion,
  reconstructFinnishSentenceText,
  sanitizeArticleDocument,
  validateArticleAnalysis,
} from "../../../src/utils/articleSchema.ts";
import { DecisionQaValidator } from "../../ai/decisionQaValidator.ts";
import { LinguisticAnalyzer } from "../../ai/linguisticAnalyzer.ts";
import { AiProviderPool, type AiJsonRequest, type AiModelProvider } from "../../ai/providerPool.ts";
import {
  parseFinnishAnalyzerMode,
  parseHybridAnalysisMode,
  serverConfig,
} from "../../config/env.ts";
import { EditionRepository } from "../../repositories/editionRepository.ts";
import { EditionUpdater } from "../../services/editionUpdater.ts";
import { reconstructRawArticle } from "../../services/sparseReanalyzer.ts";
import { NewsSourceFactory } from "../../sources/newsSourceFactory.ts";
import type { RawNewsArticle } from "../../sources/types.ts";
import {
  PrecomputedMorphAnalyzer,
  VoikkoCliAnalyzer,
  type PrecomputedMorphBundle,
} from "../analyzers/index.ts";
import {
  buildSentenceInputsForRawArticles,
  deriveDeterministicArticleId,
} from "../hybridPipeline.ts";
import { CORPUS_VOIKKO_FIXTURES, createCorpusMockAnalyzer } from "./corpusMockAnalyzer.ts";
import type { EvaluationCorpusV1 } from "./corpusTypes.ts";

function toMockLlmSinglePayload(article: AnalyzedArticle) {
  const sentTexts = article.sentences.map((s) =>
    reconstructFinnishSentenceText(s).trim()
  );

  return {
    titleTranslations: article.titleTranslations,
    leadTranslations: article.leadTranslations,
    sentences: article.sentences.map((sent, idx) => ({
      sentenceIndex: idx,
      fiSegments: sent.fiSegments,
      translations: sent.translations,
      grammarAnnotations: sent.grammarAnnotations.map((ann) => ({
        spanId: ann.spanId,
        category: ann.category,
        label: ann.label,
        lemma: ann.lemma,
        explanations: ann.explanations,
      })),
    })),
    vocabulary: article.vocabulary.map((v) => {
      const matchedIdx = sentTexts.findIndex(
        (t) => t === v.contextFi.trim() || t.includes(v.formInArticle)
      );
      return {
        sentenceIndex: matchedIdx >= 0 ? matchedIdx : 0,
        lemma: v.lemma,
        formInArticle: v.formInArticle,
        partOfSpeech: v.partOfSpeech,
        morphologyNote: v.morphologyNote,
        glosses: v.glosses,
      };
    }),
  };
}

function buildInlineMockVoikkoCliAnalyzer(): VoikkoCliAnalyzer {
  return new VoikkoCliAnalyzer({
    runner: async (req) => {
      if (req.args.includes("--version")) {
        return {
          exitCode: 0,
          stdout: "voikkospell version 4.3.2 (rollout-mock)\n",
          stderr: "",
          timedOut: false,
        };
      }
      const words = (req.stdin ?? "")
        .split(/\r?\n/)
        .map((w) => w.trim())
        .filter(Boolean);
      const stdout = words
        .flatMap((w) => CORPUS_VOIKKO_FIXTURES[w] ?? [`W: ${w}`])
        .join("\n");
      return {
        exitCode: 0,
        stdout,
        stderr: "",
        timedOut: false,
      };
    },
  });
}

async function verifyEnvConfigSwitching(): Promise<void> {
  assert.equal(parseHybridAnalysisMode(undefined), "off");
  assert.equal(parseHybridAnalysisMode(""), "off");
  assert.equal(parseHybridAnalysisMode("OFF"), "off");
  assert.equal(parseHybridAnalysisMode("shadow"), "shadow");
  assert.equal(parseHybridAnalysisMode("SELECTIVE"), "selective");
  assert.equal(parseHybridAnalysisMode("bogus-mode"), "off");

  assert.equal(parseFinnishAnalyzerMode(undefined), "off");
  assert.equal(parseFinnishAnalyzerMode("voikko-cli"), "voikko-cli");
  assert.equal(parseFinnishAnalyzerMode("precomputed"), "precomputed");
  assert.equal(parseFinnishAnalyzerMode("unknown"), "off");

  const prevHybrid = process.env.HYBRID_ANALYSIS_MODE;
  try {
    delete process.env.HYBRID_ANALYSIS_MODE;
    assert.equal(serverConfig.hybridAnalysisMode, "off");
    process.env.HYBRID_ANALYSIS_MODE = "selective";
    assert.equal(serverConfig.hybridAnalysisMode, "selective");
    process.env.HYBRID_ANALYSIS_MODE = "shadow";
    assert.equal(serverConfig.hybridAnalysisMode, "shadow");
  } finally {
    if (prevHybrid === undefined) delete process.env.HYBRID_ANALYSIS_MODE;
    else process.env.HYBRID_ANALYSIS_MODE = prevHybrid;
  }
}

async function verifyHybridModesAndFallback(
  corpus: EvaluationCorpusV1
): Promise<void> {
  const llm = LinguisticAnalyzer.getInstance();
  const entry = corpus.articles[0]; // Contains deliberate baseline contradictions (aggressionsa/toimet)
  const rawBase = reconstructRawArticle(entry.sourceArticle);

  const recordedPrompts: AiJsonRequest[] = [];
  const pool = AiProviderPool.getInstance();
  const originalExecuteJson = pool.executeJson.bind(pool);
  const qa = DecisionQaValidator.getInstance();
  const originalQaIsDisabled = qa.isDisabled.bind(qa);

  const fakeProvider: AiModelProvider = {
    id: "offline-rollout-stub",
    model: "stub-v1",
    preferredMaxBatchSize: 2,
    isConfigured: () => true,
    generateJson: async () => "{}",
  };

  qa.isDisabled = () => true;
  pool.executeJson = (async <T>(
    request: AiJsonRequest,
    parseResult: (jsonText: string, provider: AiModelProvider) => T
  ) => {
    recordedPrompts.push(request);
    if (request.task === "single-article") {
      const jsonText = JSON.stringify(toMockLlmSinglePayload(entry.sourceArticle));
      return { result: parseResult(jsonText, fakeProvider), provider: fakeProvider };
    }
    throw new Error(`Unexpected mocked task: ${request.task}`);
  }) as typeof pool.executeJson;

  try {
    // 1. HYBRID_ANALYSIS_MODE=off
    const offRaw: RawNewsArticle = {
      ...rawBase,
      guid: `${rawBase.guid}#rollout-off`,
      contentHash: `${rawBase.contentHash}-off`,
    };
    const offLogs: string[] = [];
    const offArticle = await llm.analyzeArticle(offRaw, (m) => offLogs.push(m), {
      hybridMode: "off",
      morphAnalyzer: buildInlineMockVoikkoCliAnalyzer(),
    });
    assert.equal(getArticleSchemaVersion(offArticle), 1);
    assert.equal(offArticle.analysis, undefined);
    assert.equal(
      recordedPrompts[recordedPrompts.length - 1]?.userPrompt.includes("FST]:"),
      false,
      "Mode 'off' must NOT inject FST grounding hints."
    );
    assert.equal(
      offLogs.some((l) => l.includes("[Hybrid")),
      false,
      "Mode 'off' must NOT run hybrid post-processing."
    );

    // 2. HYBRID_ANALYSIS_MODE=shadow
    const shadowRaw: RawNewsArticle = {
      ...rawBase,
      guid: `${rawBase.guid}#rollout-shadow`,
      contentHash: `${rawBase.contentHash}-shadow`,
    };
    const shadowLogs: string[] = [];
    const shadowArticle = await llm.analyzeArticle(
      shadowRaw,
      (m) => shadowLogs.push(m),
      {
        hybridMode: "shadow",
        morphAnalyzer: buildInlineMockVoikkoCliAnalyzer(),
      }
    );
    assert.equal(getArticleSchemaVersion(shadowArticle), 1);
    assert.equal(shadowArticle.analysis, undefined);
    assert.equal(
      recordedPrompts[recordedPrompts.length - 1]?.userPrompt.includes("FST]:"),
      false,
      "Mode 'shadow' must NOT inject FST grounding hints into LLM prompts."
    );
    assert.equal(
      shadowLogs.some((l) => l.includes("[Hybrid Shadow]")),
      true,
      "Mode 'shadow' must emit [Hybrid Shadow] diagnostics."
    );

    // 3. HYBRID_ANALYSIS_MODE=selective with VoikkoCliAnalyzer mock
    const selectiveRaw: RawNewsArticle = {
      ...rawBase,
      guid: `${rawBase.guid}#rollout-selective`,
      contentHash: `${rawBase.contentHash}-selective`,
    };
    const selectiveLogs: string[] = [];
    const selectiveArticle = await llm.analyzeArticle(
      selectiveRaw,
      (m) => selectiveLogs.push(m),
      {
        hybridMode: "selective",
        morphAnalyzer: buildInlineMockVoikkoCliAnalyzer(),
      }
    );
    assert.equal(getArticleSchemaVersion(selectiveArticle), 2);
    assert.ok(selectiveArticle.analysis, "Mode 'selective' must persist analysis metadata.");
    assert.equal(validateArticleAnalysis(selectiveArticle).valid, true);
    assert.equal(
      recordedPrompts[recordedPrompts.length - 1]?.userPrompt.includes("FST]:"),
      true,
      "Mode 'selective' must inject [S{N} FST] pre-LLM grounding hints."
    );
    assert.equal(
      selectiveLogs.some((l) => l.includes("[Hybrid Selective]")),
      true
    );
    // Verify contradiction repair took effect on corpus entry[0]
    const repairedCount = selectiveArticle.sentences.reduce(
      (sum, s) =>
        sum +
        s.grammarAnnotations.filter(
          (a) => a.verificationStatus === "contradiction-repaired"
        ).length,
      0
    );
    assert.ok(
      repairedCount > 0,
      "Expected at least 1 grammar contradiction repaired in selective mode."
    );

    // 4. HYBRID_ANALYSIS_MODE=selective with simulated analyzer failures (ENOENT & timeout)
    const missingCli = new VoikkoCliAnalyzer({
      cliPath: "nonexistent-voikkospell-rollout-test",
    });
    const enoentRaw: RawNewsArticle = {
      ...rawBase,
      guid: `${rawBase.guid}#rollout-enoent`,
      contentHash: `${rawBase.contentHash}-enoent`,
    };
    const enoentLogs: string[] = [];
    const enoentFallback = await llm.analyzeArticle(
      enoentRaw,
      (m) => enoentLogs.push(m),
      {
        hybridMode: "selective",
        morphAnalyzer: missingCli,
      }
    );
    assert.equal(getArticleSchemaVersion(enoentFallback), 1);
    assert.equal(enoentFallback.analysis, undefined);
    assert.equal(enoentFallback.sentences.length, entry.sourceArticle.sentences.length);
    assert.equal(
      enoentLogs.some((l) => l.includes("unavailable") || l.includes("failed")),
      true,
      "Expected warning log when Voikko CLI binary is missing."
    );

    const throwingAnalyzer = {
      id: "throwing-mock",
      version: async () => "0.0.0",
      checkAvailability: async () => ({
        status: "unavailable" as const,
        analyzerId: "throwing-mock",
        reason: "simulated crash",
      }),
      analyzeSentence: async () => {
        throw new Error("Simulated ETIMEDOUT");
      },
      analyzeSentences: async () => {
        throw new Error("Simulated ETIMEDOUT");
      },
    };
    const timeoutRaw: RawNewsArticle = {
      ...rawBase,
      guid: `${rawBase.guid}#rollout-timeout`,
      contentHash: `${rawBase.contentHash}-timeout`,
    };
    const timeoutFallback = await llm.analyzeArticle(
      timeoutRaw,
      undefined,
      {
        hybridMode: "selective",
        morphAnalyzer: throwingAnalyzer,
      }
    );
    assert.equal(getArticleSchemaVersion(timeoutFallback), 1);
    assert.equal(timeoutFallback.analysis, undefined);
  } finally {
    pool.executeJson = originalExecuteJson;
    qa.isDisabled = originalQaIsDisabled;
  }
}

async function verifyEditionUpdaterArtifactAndMixedArchive(
  corpus: EvaluationCorpusV1
): Promise<void> {
  const tmpRoot = path.resolve(process.cwd(), ".cache/eval/rollout-check");
  const tmpArticlesDir = path.join(tmpRoot, "articles");
  const tmpIndexFile = path.join(tmpRoot, "index.json");
  const rawBundlePath = path.join(tmpRoot, "raw-articles.json");
  const morphBundlePath = path.join(tmpRoot, "morph-bundle.json");

  await fs.rm(tmpRoot, { recursive: true, force: true });

  const pool = AiProviderPool.getInstance();
  const originalExecuteJson = pool.executeJson.bind(pool);
  const qa = DecisionQaValidator.getInstance();
  const originalQaIsDisabled = qa.isDisabled.bind(qa);
  const originalFetchNew = NewsSourceFactory.fetchNewFromAllSources.bind(NewsSourceFactory);

  const prevEnv = {
    HYBRID_ANALYSIS_MODE: process.env.HYBRID_ANALYSIS_MODE,
    FINNISH_ANALYZER_MODE: process.env.FINNISH_ANALYZER_MODE,
    PRECOMPUTED_MORPH_FILE: process.env.PRECOMPUTED_MORPH_FILE,
    PREFETCHED_RAW_ARTICLES_FILE: process.env.PREFETCHED_RAW_ARTICLES_FILE,
  };

  try {
    await fs.mkdir(tmpArticlesDir, { recursive: true });
    const repo = new EditionRepository(tmpArticlesDir, tmpIndexFile);

    // 1. Seed 1 genuine legacy v1 article from public/data/articles/ into temp repo
    const prodRepo = new EditionRepository();
    const prodFiles = await prodRepo.listArticleFiles();
    assert.ok(prodFiles.length > 0, "Expected archived articles in public/data/articles/");
    const legacyV1 = await prodRepo.readArticleFile(prodFiles[0]);
    assert.ok(legacyV1, "Expected readable legacy article.");
    await repo.writeArticle(legacyV1);

    // 2. Prepare Job-1 artifact bundle (raw-articles.json + morph-bundle.json)
    const entry1 = corpus.articles[1];
    const targetGuid = "https://yle.fi/a/rollout-test-v2-prefetched";
    const expectedId = deriveDeterministicArticleId(targetGuid);
    const rawArticle: RawNewsArticle = {
      ...reconstructRawArticle(entry1.sourceArticle),
      guid: targetGuid,
      contentHash: "rollout-hash-v2",
    };

    await fs.writeFile(
      rawBundlePath,
      JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), articles: [rawArticle] }, null, 2),
      "utf8"
    );

    const { sentenceInputs } = buildSentenceInputsForRawArticles([rawArticle]);
    const mockVoikko = createCorpusMockAnalyzer();
    const morphBatch = await mockVoikko.analyzeSentences(sentenceInputs);
    assert.equal(morphBatch.status, "available");

    const bundle: PrecomputedMorphBundle = {
      analyzer: morphBatch.analyzer,
      sentences: Object.fromEntries(morphBatch.analysesBySentenceId.entries()),
    };
    await fs.writeFile(morphBundlePath, JSON.stringify(bundle, null, 2), "utf8");

    // Verify PrecomputedMorphAnalyzer rejects missing files gracefully
    const missingPre = new PrecomputedMorphAnalyzer(path.join(tmpRoot, "does-not-exist.json"));
    assert.equal((await missingPre.checkAvailability()).status, "unavailable");

    // 3. Stub LLM + QA + live RSS for completely offline EditionUpdater run
    const fakeProvider: AiModelProvider = {
      id: "offline-rollout-stub",
      model: "stub-v1",
      preferredMaxBatchSize: 2,
      isConfigured: () => true,
      generateJson: async () => "{}",
    };
    qa.isDisabled = () => true;
    pool.executeJson = (async <T>(
      request: AiJsonRequest,
      parseResult: (jsonText: string, provider: AiModelProvider) => T
    ) => {
      const jsonText = JSON.stringify(toMockLlmSinglePayload(entry1.sourceArticle));
      return { result: parseResult(jsonText, fakeProvider), provider: fakeProvider };
    }) as typeof pool.executeJson;

    let liveRssCalled = 0;
    NewsSourceFactory.fetchNewFromAllSources = async () => {
      liveRssCalled += 1;
      return [
        {
          ...rawArticle,
          guid: "https://yle.fi/a/rollout-test-fallback-rss",
          contentHash: "rollout-hash-fallback",
        },
      ];
    };

    process.env.HYBRID_ANALYSIS_MODE = "selective";
    process.env.FINNISH_ANALYZER_MODE = "precomputed";
    process.env.PRECOMPUTED_MORPH_FILE = morphBundlePath;
    process.env.PREFETCHED_RAW_ARTICLES_FILE = rawBundlePath;

    const updater = new EditionUpdater(repo);
    const logs: string[] = [];
    const { index, summary } = await updater.updateEdition({
      onProgress: (m) => logs.push(m),
    });

    assert.equal(liveRssCalled, 0, "Should read PREFETCHED_RAW_ARTICLES_FILE instead of hitting RSS.");
    assert.equal(summary.newlyAddedCount, 1);
    assert.equal(index.items.length, 2, "Expected both legacy v1 and new v2 articles in index.");

    // Verify coexistence in repository & frontend sanitizer
    const loadedLegacy = await repo.readArticleById(legacyV1.id);
    const loadedV2 = await repo.readArticleById(expectedId);
    assert.ok(loadedLegacy && loadedV2);
    assert.equal(getArticleSchemaVersion(loadedLegacy), 1);
    assert.equal(getArticleSchemaVersion(loadedV2), 2);
    assert.equal(validateArticleAnalysis(loadedV2).valid, true);
    assert.equal(sanitizeArticleDocument(loadedLegacy).warnings.length, 0);
    assert.equal(sanitizeArticleDocument(loadedV2).warnings.length, 0);

    // 4. Verify corrupt prefetch + missing precomputed morph still succeeds via live RSS + LLM fallback
    await fs.writeFile(rawBundlePath, "{ not-valid-json", "utf8");
    process.env.PRECOMPUTED_MORPH_FILE = path.join(tmpRoot, "missing-morph.json");

    const fallbackLogs: string[] = [];
    const fallbackOut = await updater.updateEdition({
      onProgress: (m) => fallbackLogs.push(m),
    });
    assert.equal(liveRssCalled, 1, "Corrupt prefetch JSON must fall back to NewsSourceFactory.");
    assert.equal(fallbackOut.summary.newlyAddedCount, 1);
    const fallbackId = deriveDeterministicArticleId("https://yle.fi/a/rollout-test-fallback-rss");
    const loadedFallback = await repo.readArticleById(fallbackId);
    assert.ok(loadedFallback);
    assert.equal(getArticleSchemaVersion(loadedFallback), 1);
    assert.equal(loadedFallback.analysis, undefined);
  } finally {
    pool.executeJson = originalExecuteJson;
    qa.isDisabled = originalQaIsDisabled;
    NewsSourceFactory.fetchNewFromAllSources = originalFetchNew;

    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }

    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
}

async function verifyWorkflowAndBundleIsolation(): Promise<void> {
  const updateWorkflow = await fs.readFile(
    path.resolve(process.cwd(), ".github/workflows/update-news.yml"),
    "utf8"
  );
  const pagesWorkflow = await fs.readFile(
    path.resolve(process.cwd(), ".github/workflows/deploy-pages.yml"),
    "utf8"
  );

  // Extract morph-grounding job section up to llm-analyze:
  const morphStart = updateWorkflow.indexOf("  morph-grounding:");
  const llmStart = updateWorkflow.indexOf("  llm-analyze:");
  assert.ok(morphStart !== -1 && llmStart > morphStart, "Expected two-job structure in update-news.yml.");
  const morphJobBlock = updateWorkflow.slice(morphStart, llmStart);
  const llmJobBlock = updateWorkflow.slice(llmStart);

  assert.equal(
    morphJobBlock.includes("secrets."),
    false,
    "morph-grounding job must never reference secrets.*"
  );
  assert.equal(
    morphJobBlock.includes("contents: read"),
    true,
    "morph-grounding job must restrict permissions to contents: read"
  );
  assert.equal(
    morphJobBlock.includes("persist-credentials: false"),
    true,
    "morph-grounding checkout must set persist-credentials: false"
  );
  assert.equal(
    morphJobBlock.includes("libvoikko1 voikko-fi libvoikko-dev"),
    true,
    "morph-grounding job must install signed Ubuntu Voikko packages"
  );
  assert.equal(
    morphJobBlock.includes("npm run precompute-morph"),
    true
  );

  // Ensure no direct ${{ inputs.* }} interpolation inside shell run: blocks
  const workflowLines = updateWorkflow.split(/\r?\n/);
  let inRunBlock = false;
  let runIndent = 0;
  for (const line of workflowLines) {
    const runMatch = line.match(/^(\s*)run:\s*(.*)$/);
    if (runMatch) {
      assert.equal(
        /\$\{\{\s*inputs\./.test(runMatch[2]),
        false,
        "Never interpolate workflow inputs directly inside shell run: commands."
      );
      inRunBlock = runMatch[2].trim().startsWith("|") || runMatch[2].trim().startsWith(">");
      runIndent = runMatch[1].length;
      continue;
    }
    if (inRunBlock) {
      if (line.trim().length > 0) {
        const leadingSpaces = line.match(/^(\s*)/)?.[1].length ?? 0;
        if (leadingSpaces <= runIndent) {
          inRunBlock = false;
        } else {
          assert.equal(
            /\$\{\{\s*inputs\./.test(line),
            false,
            "Never interpolate workflow inputs directly inside shell run: blocks."
          );
        }
      }
    }
  }

  assert.equal(llmJobBlock.includes("needs: morph-grounding"), true);
  assert.equal(llmJobBlock.includes("HYBRID_ANALYSIS_MODE: selective"), true);
  assert.equal(llmJobBlock.includes("FINNISH_ANALYZER_MODE: precomputed"), true);
  assert.equal(llmJobBlock.includes("PRECOMPUTED_MORPH_FILE: .cache/ci/morph-bundle.json"), true);
  assert.equal(llmJobBlock.includes("PREFETCHED_RAW_ARTICLES_FILE: .cache/ci/raw-articles.json"), true);
  assert.equal(llmJobBlock.includes("continue-on-error: true"), true);

  // deploy-pages.yml remains strictly static
  assert.equal(pagesWorkflow.includes("voikko"), false);
  assert.equal(pagesWorkflow.includes("apt-get"), false);
  assert.equal(pagesWorkflow.includes("GEMINI_API_KEY"), false);
  assert.equal(pagesWorkflow.includes("HYBRID_ANALYSIS_MODE"), false);
  assert.equal(pagesWorkflow.includes("npm run build"), true);

  // Frontend src/ must never import server/ or child_process or voikko analyzer
  const srcFiles: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else if (/\.(ts|tsx)$/.test(e.name)) srcFiles.push(full);
    }
  }
  await walk(path.resolve(process.cwd(), "src"));
  for (const file of srcFiles) {
    const code = await fs.readFile(file, "utf8");
    assert.equal(
      /voikkoCliAnalyzer|node:child_process|from ["']\.\.\/.*server\//.test(code),
      false,
      `Frontend file ${path.relative(process.cwd(), file)} must not reference server/native modules.`
    );
  }
}

async function main() {
  const corpusPath = path.resolve(
    process.cwd(),
    "server/linguistics/eval/corpus.v1.json"
  );
  const corpus = JSON.parse(
    await fs.readFile(corpusPath, "utf8")
  ) as EvaluationCorpusV1;

  await verifyEnvConfigSwitching();
  await verifyHybridModesAndFallback(corpus);
  await verifyEditionUpdaterArtifactAndMixedArchive(corpus);
  await verifyWorkflowAndBundleIsolation();

  console.log(
    "US-008 selective rollout verification passed: config toggles (off/shadow/selective), pre-LLM grounding + contradiction repair + 2-sentence templates, ENOENT/timeout/corrupt fallbacks, two-job CI secret isolation, mixed v1+v2 EditionRepository round-trip, and static frontend isolation all passed."
  );
}

main().catch((err) => {
  console.error("US-008 rollout verification failed:", err);
  process.exit(1);
});
