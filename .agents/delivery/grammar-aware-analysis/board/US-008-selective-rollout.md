# US-008: Selective production rollout and Ubuntu CI integration

- **Status:** Planned; gated on US-007 go decision
- **Dependencies:** US-007
- **Safe while user is away:** No
- **User attention required:** Approve US-007 threshold results and enabling hybrid mode in the ingestion workflow.

## User story

As a learner, I want new Finnish news articles to benefit from verified morphology, accurate vocabulary notes, and consistent plain-language grammar explanations while keeping the existing static reader and LLM fallback intact.

## Scope & implementation plan

1. **Wire hybrid mode into `LinguisticAnalyzer` & `EditionUpdater`**:
   - Add a reversible config switch in `server/config/env.ts` (e.g., `HYBRID_ANALYSIS_MODE=off|shadow|selective`, reading from env with safe default/fallback).
   - When enabled:
     1. Run `US-004` Finnish analyzer on pre-split sentences (`splitArticleParagraphs`).
     2. Inject compact `US-006` pre-LLM grounding hints into `LinguisticAnalyzer` prompts while keeping translation and `spanId` alignment on `AiProviderPool`.
     3. Run `US-005` post-LLM verifier on `GrammarAnnotation`s and `VocabEntry` items: repair unambiguous `VocabEntry` morphology/POS/lemmas, substitute reviewed `US-006` 2-sentence templates on unambiguous `matched` rules, and fall back to LLM output for `ambiguous`, `not_applicable`, or `unsupported` cases.
     4. Persist optional `schemaVersion: 2` metadata and provenance while keeping all v1 fields canonical.
2. **Integrate lightweight analyzer into `.github/workflows/update-news.yml` with secretless CI isolation**:
   - Prefer a **two-job isolation pattern** so third-party binaries never share an environment with `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, or repository write tokens:
     - **Job 1 (`morph-grounding`, zero `secrets.*`, `permissions: contents: read`)**: Installs signed Ubuntu packages (`sudo apt-get update && sudo apt-get install -y libvoikko1 voikko-fi libvoikko-dev`), fetches public RSS items, runs `voikkospell -m` via `VoikkoCliAnalyzer` (which also scrubs subprocess `env`), and uploads a plain JSON `PrecomputedMorphBundle` workflow artifact.
     - **Job 2 (`llm-analyze`, `secrets.*` + `contents: write`)**: Downloads the static JSON artifact (no code execution from Job 1), runs `FINNISH_ANALYZER_MODE=precomputed` (`PrecomputedMorphAnalyzer`) + pure in-repo TypeScript rules/prompts/verifiers, and commits `public/data/`.
   - Fallback gracefully to LLM-only analysis if the precomputed artifact or `voikkospell` binary is unavailable.
   - Keep `.github/workflows/deploy-pages.yml` strictly static (`npm run build`) with zero native/NLP dependencies in `dist/`.
3. **Verify backward compatibility & rollback**:
   - Confirm turning `HYBRID_ANALYSIS_MODE=off` immediately restores pure LLM generation for future articles with zero archive rewrite required.
   - Confirm legacy v1 articles in `public/data/articles/` and new v2 articles both load and render identically in `ParallelReader`, `LinguisticMarginRail`, `LexiconView`, and `SavedDeckModal`.

## Acceptance criteria

- `HYBRID_ANALYSIS_MODE` cleanly toggles between `off`, `shadow`, and `selective` without breaking ingestion or requiring archive migration.
- Missing/failing analyzer binary degrades safely to LLM-only analysis with warning logs, never dropping valid articles.
- `.github/workflows/update-news.yml` installs and runs the lightweight analyzer cleanly within Ubuntu CI; `deploy-pages.yml` builds a 100% static bundle.
- Both v1 and v2 articles load, validate, serialize, and render in the frontend; `npm run lint` and `npm run build` pass.

## Relevant paths

- `server/config/env.ts`
- `server/ai/linguisticAnalyzer.ts`
- `server/services/editionUpdater.ts`
- `server/repositories/editionRepository.ts`
- `src/types/linguistics.ts`
- `.github/workflows/update-news.yml`
- `.github/workflows/deploy-pages.yml`

## Constraints and exclusions

- Do not bulk-rewrite existing `public/data/articles/*.json` files as part of rollout.
- Do not add client-side API calls, provider secrets, or native/WASM analyzer code to the Vite client bundle.

## Verification

- Test `HYBRID_ANALYSIS_MODE=off`, `selective` with analyzer available, and `selective` with simulated analyzer failure/timeout.
- Verify both legacy v1 and new v2 article JSON in `EditionRepository` and frontend build (`npm run lint` and `npm run build`).
