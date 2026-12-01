# US-004: Opt-in Finnish analyzer adapter

- **Status:** Done
- **Dependencies:** US-002, US-003
- **Safe while user is away:** Yes (implemented per approved security approach)
- **User attention required:** None (voikkospell -m + secret-scrubbed subprocess + precomputed CI support implemented)

## User story

As a maintainer, I want the approved lightweight Finnish analyzer wrapped behind a server-only adapter interface so sentences receive normalized morphological candidates with ambiguity and provenance, while missing tools degrade safely to the existing pipeline.

## Scope & implementation plan

1. **Define provider-neutral interface (`server/linguistics/analyzers/types.ts`)**:
   - `FinnishMorphAnalyzer`: `id`, `version()`, `isAvailable()`, `analyzeSentence(sentenceText: string): Promise<SentenceMorphAnalysis | unavailable>`.
   - Deterministic tokenization yielding UTF-16 half-open `[start, end)` spans validated against `sentenceText`.
2. **Implement adapter for the US-003 approved tool (`server/linguistics/analyzers/`)**:
   - Invoke the approved CLI/WASM analyzer in server-side Node.js (with clean timeouts and process/resource safety, no shell injection—use `execFile` / `spawn` with argument arrays or direct WASM API).
   - Map tool-specific morphological tags into Kieli & Lehti's normalized internal feature map (`Case`, `Number`, `Person`, `Tense`, `Mood`, `Voice`, `Polarity`, `Possessive`, `PartOfSpeech`).
   - Preserve all competing morphological readings in `candidates[]` without silently picking one as fact.
3. **Add configuration switch (`server/config/env.ts`)**:
   - Add an opt-in setting (defaulting to disabled/shadow-only) so normal ingestion remains unchanged until `US-008`.
   - When disabled, missing, timed out, or returning invalid output, return explicit `unavailable` status so callers fall back cleanly to the existing LLM path.

## Acceptance criteria

- Adapter returns normalized `US-002` `SentenceMorphAnalysis` with exact UTF-16 offsets, analyzer `id`/`version`, and preserved multi-candidate ambiguity.
- Adapter uses argument-safe execution (no shell string interpolation) and is strictly server-only (`src/` bundle imports nothing from `server/linguistics/`).
- Missing CLI binary / disabled config / malformed output returns `unavailable` without failing article ingestion.
- Production `EditionUpdater` output is unchanged while disabled.

## Relevant paths

- `server/config/env.ts` (`FINNISH_ANALYZER_MODE=off|voikko-cli|precomputed`, `VOIKKO_CLI_PATH`, `VOIKKO_CLI_TIMEOUT_MS`, `PRECOMPUTED_MORPH_FILE`)
- `.env.example` (documents `FINNISH_ANALYZER_MODE="off"`)
- `src/types/linguistics.ts`
- `server/linguistics/analyzers/types.ts` (provider-neutral `FinnishMorphAnalyzer` interface)
- `server/linguistics/analyzers/tokenization.ts` (deterministic UTF-16 spans + `AFP:n` colon-abbreviation fallback)
- `server/linguistics/analyzers/voikkoTagMapper.ts` (Voikko attributes -> `MorphCandidate[]` preserving ambiguity & `WordBases`)
- `server/linguistics/analyzers/voikkoCliAnalyzer.ts` (`voikkospell -m` runner with `shell: false`, strict path validation, and `buildSanitizedSubprocessEnv` secret scrubbing)
- `server/linguistics/analyzers/precomputedAnalyzer.ts` (`PrecomputedMorphAnalyzer` for secretless two-job CI artifacts)
- `server/linguistics/analyzers/index.ts` (`createFinnishMorphAnalyzer`, `DisabledMorphAnalyzer`)
- `server/linguistics/eval/verifyAnalyzerAdapter.ts` & `package.json` (`eval:analyzer`)

## Constraints and exclusions

- Do not add grammar rule matching, prompt grounding, or production annotation replacement yet.
- Do not bundle native/WASM analyzer code into Vite client output.

## Verification

- Ran `npm run eval:analyzer` (`server/linguistics/eval/verifyAnalyzerAdapter.ts`):
  - Confirmed default `FINNISH_ANALYZER_MODE=off` returns `DisabledMorphAnalyzer` (`status: "unavailable"`).
  - Verified `buildSanitizedSubprocessEnv` strips `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `GITHUB_TOKEN`, and all non-locale/PATH env vars; verified `isSafeBinarySpecifier` rejects shell metacharacters and `..` traversal.
  - Verified clean `status: "unavailable"` degradation (never throwing) on missing binary (`ENOENT`), simulated timeout (`ETIMEDOUT`), and malformed stdout.
  - Verified mocked `voikkospell -m` output on ambiguous Finnish forms (`käytöksensä`, `kuuden`), colon-inflected abbreviations (`AFP:n`), and unknown proper names (`Tago`), asserting exact UTF-16 `sentenceText.slice(start, end) === token.text` and full `validateArticleAnalysis` pass.
  - Verified `PrecomputedMorphAnalyzer` round-trip and corrupt-span rejection.
- Verified zero new dependencies added to `package.json`, `npm run lint` (`tsc --noEmit`) passes, and `npm run build` produces a clean client `dist/` with no analyzer code bundled.
