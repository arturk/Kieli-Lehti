# PRD: Grammar-Aware Finnish Analysis

## Goal

Move Kieli & Lehti toward a hybrid Finnish text-analysis pipeline that pairs lightweight deterministic Finnish NLP (finite-state morphology and versioned rules) with the existing LLM translation and alignment workflow. Use deterministic analysis for repeatable linguistic facts—covering both **sentence grammar annotations** and **vocabulary entries**—while retaining LLMs for English/Russian translation, trilingual `spanId` alignment, and fallback explanations for ambiguous or uncovered constructions.

Delivery is strictly incremental across eight core static delivery stories (`US-001` through `US-008`). Every story is independently mergeable, preserves existing archived JSON and reader behavior unless its acceptance criteria state otherwise, and keeps the application static-deployable on GitHub Pages.

## Context and current state

- News articles are ingested 3x daily by `.github/workflows/update-news.yml` on `ubuntu-latest` (Node 24) and analyzed in batches by `LinguisticAnalyzer` via `AiProviderPool` (Gemini primary, DeepSeek backup).
- Finnish source text is split deterministically into indexed sentences by `server/utils/finnishSentences.ts`. The materialization layer reconstructs `finnishFeature` and `mappings.{en,ru}` directly from `spanId` segments and validates source reconstruction, sentence coverage, and translations.
- `DecisionQaValidator` (`gemini-decision-1`) performs non-blocking translation and `spanId` alignment checks; `ExplanationSimplifier` (`server/services/explanationSimplifier.ts`) rewrites archived notes in offline batches.
- Audits of existing archived JSON (for example `public/data/articles/0239f2bc0be6.json`) show concrete LLM morphological errors that deterministic morphology can catch or prevent: mislabeling a `-nsa` possessive suffix on a genitive singular noun (`aggressionsa`) as *Partitiivi*, mislabeling a plural nominative object (`kaikki aggressiiviset toimet`) as *Partitiivi*, and mislabeling an active negative connegative verb (`avaudu`) as *Passiivi*.
- `VocabEntry` (`lemma`, `formInArticle`, `partOfSpeech`, `morphologyNote`, `glosses`) powers `LexiconView` and saved flashcards, and currently relies entirely on LLM guessing without morphological verification.
- The frontend is a static Vite build deployed to GitHub Pages; `server.ts` serves read-only article/index APIs locally without hosting a live LLM endpoint.

## Users and primary flow

Finnish learners read Finnish news articles alongside English and Russian translations, click highlighted `spanId` phrases to inspect 2-sentence plain-language grammar notes in `LinguisticMarginRail`, and study extracted vocabulary in `LexiconView` and `SavedDeckModal`. Hybrid analysis improves the linguistic accuracy and consistency of both grammar notes and vocabulary morphology notes while preserving the exact static reading experience and saved-deck compatibility.

## In scope

1. **Offline Baseline & Labeled Corpus (`US-001`)**: Establish a reproducible, non-sensitive corpus from archived articles labeled with verified grammar and vocabulary ground truth, plus baseline error rates without burning live Gemini daily quota.
2. **Additive Versioned Document Model (`US-002`)**: Extend `AnalyzedArticle`, `AlignedSentence`, `GrammarAnnotation`, and `VocabEntry` additively (`schemaVersion: 2`, optional token analyses, UTF-16 half-open offsets, provenance, verification status) while keeping all v1 fields and IDs canonical.
3. **Lightweight NLP Candidate Evaluation (`US-003`)**: Benchmark lightweight Finnish morphological analyzers viable in Ubuntu 24 CI via CLI or WASM (`libvoikko`, `hfst-ospell`/`omorfi`) against a pure-TypeScript baseline before adopting any runtime dependency.
4. **Opt-In Analyzer Adapter (`US-004`)**: Wrap the chosen analyzer behind a server-only interface that preserves competing morphological candidates (ambiguity), attaches provenance, and falls back gracefully when disabled or unavailable.
5. **Deterministic Rules, Vocab Morphology & Post-LLM Verifier (`US-005`)**: Implement versioned grammar rules (4-state output), deterministic `VocabEntry` lemma/POS/`morphologyNote` formatting, and post-LLM contradiction checks against FST facts.
6. **Plain-Language Templates & Pre-LLM Grounding (`US-006`)**: Author reviewed 2-sentence plain-language `en`/`ru` templates (official Finnish term in brackets, zero CEFR levels) and pre-LLM grounding hints for prompt injection, kept in shadow mode prior to rollout.
7. **Offline Shadow Evaluation & Quality Gate (`US-007`)**: Compare the hybrid grounding + verification + template flow against the `US-001` baseline offline (live API runs opt-in only) and set explicit go/no-go thresholds.
8. **Selective Rollout & CI Integration (`US-008`)**: Wire the lightweight CLI/WASM dependency into `.github/workflows/update-news.yml`, enable verified rules and vocabulary grounding behind a reversible config switch, and verify static GitHub Pages builds.

## Out of scope

- Heavy Python/PyTorch/CUDA parser stacks (such as Turku Neural Parser Pipeline) or external self-hosted NLP microservices.
- Replacing the LLM translation provider or removing LLM-based `spanId` alignment.
- Rewriting the frontend reader, altering `spanId` highlight mechanics, or breaking `localStorage` saved-flashcard schemas.
- Reintroducing CEFR proficiency levels (`B1`/`B2`/`C1`) in UI, prompts, or cache keys.
- Adding a production-hosted interactive LLM endpoint, moving away from GitHub Pages, or shipping API keys to the browser.
- Separate monthly governance committees or standalone alignment-model pipelines before core static delivery proves value.

## Product and engineering requirements

- **Backward Compatibility**: Legacy v1 article JSON files (without `schemaVersion`) must load, validate, and render identically with zero archive migration. Stable `article.id`, `sentence.id`, `spanId`, `VocabEntry.id`, and URL params must never change.
- **Unicode Offset Convention**: Any character offsets added in `schemaVersion: 2` use half-open `[start, end)` UTF-16 code-unit indices (JavaScript `string.slice(start, end)`) pinned to the exact sentence string `fiSegments.map(s => s.text).join("")`, validated in-range on read/write.
- **Uncertainty Preservation**: Morphological analyzers must preserve all competing candidates (e.g., syncretic forms such as `nominatiivi` vs. `genetiivi` + possessive suffix) without collapsing ambiguity into false certainty.
- **Rule Semantics & Plain-Language Notes**:
  - Grammar rules have namespaced IDs, version tags, explicit scope/exceptions, and executable positive, negative, boundary, and ambiguous test cases.
  - Rule evaluation distinguishes `matched`, `ambiguous`, `not_applicable`, and `unsupported`.
  - Every rule template and LLM-fallback grammar explanation strictly follows the 2-sentence plain-language format in `en` and `ru`: Sentence 1 describes the ending/pattern in everyday words with the official Finnish term in brackets (e.g., `(partitiivi)`), and Sentence 2 explains why Finnish uses it here compared to English/Russian without academic jargon.
- **Dual Grounding & Verification**:
  - Pre-LLM grounding supplies verified token lemmas, morphological tags, and candidate rule spans into the analyzer prompt so translations and `spanId` boundaries start from accurate Finnish facts.
  - Post-LLM verification checks LLM `GrammarAnnotation` (`label`, `lemma`, `category`) and `VocabEntry` (`lemma`, `partOfSpeech`, `morphologyNote`) against FST output, flagging or repairing contradictions and substituting verified static templates when unambiguous.
- **Free-Tier Quota Safety**: Evaluation scripts (`US-001`, `US-007`) operate offline against archived fixtures by default. Live LLM calls remain strictly opt-in and never multiply requests on `503`/`5xx` or continue after daily `429 RESOURCE_EXHAUSTED`.
- **Static Deployment**: Client bundles (`dist/`) must never import native/CLI NLP bindings or server secrets. `npm run lint` and `npm run build` must pass after every story.

## Acceptance criteria for the overall initiative

- Fixed `US-001` corpus captures representative Finnish news constructions and verified grammar + vocabulary ground truth without containing secrets or private data.
- `US-007` shadow comparison demonstrates measurable reduction in morphological errors (false case/voice/lemma labels) and accurate `VocabEntry` morphology notes while preserving span alignment and translation quality.
- Every legacy v1 and hybrid v2 article loads, serializes, and renders cleanly on static GitHub Pages.
- Hybrid grounding, verification, and template substitution are controlled by a reversible server-side flag; disabling it restores pure LLM behavior for future runs with zero data loss.

## Decisions recorded

- Finnish is the only source language; English and Russian are the target languages (`TARGET_LANGUAGES = ["en", "ru"]`).
- No CEFR levels are used anywhere in explanations, templates, or cache keys.
- Lightweight Ubuntu CI tools (CLI or WASM) are preferred over Python/GPU containers or external services.
- Both `GrammarAnnotation`s and `VocabEntry` records are in scope for deterministic analysis and verification.
- Backlog is trimmed to `US-001`–`US-008` for focused static delivery.
