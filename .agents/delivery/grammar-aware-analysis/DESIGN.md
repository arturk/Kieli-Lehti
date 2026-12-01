# Design: Grammar-Aware Finnish Analysis

## Purpose and status

This document defines the target architecture for the 8-story static delivery roadmap in [`board/README.md`](board/README.md) (`US-001` through `US-008`). It integrates deterministic Finnish finite-state morphology into Kieli & Lehti's ingestion pipeline through **pre-LLM grounding**, **deterministic rule & vocabulary morphology matching**, and **post-LLM verification**—without adding a hosted runtime or breaking GitHub Pages compatibility.

## Current system boundaries

- `server/utils/finnishSentences.ts`: Splits source paragraphs into indexed Finnish sentences (`SplitFinnishSentence`).
- `server/ai/linguisticAnalyzer.ts`: Formats batch/single prompts, invokes `AiProviderPool`, sanitizes/repairs segment spacing, derives `finnishFeature` and `mappings` from `spanId` segments, resolves `VocabEntry` context sentences, and validates source reconstruction and translation coverage.
- `server/ai/providerPool.ts`: Manages `gemini-4-hydrogen` (primary, 15s rate-limit pacing) and `deepseek-flash` (backup) with sticky daily-quota exhaustion handling.
- `server/ai/decisionQaValidator.ts`: Non-blocking `gemini-decision-1` pass checking translation accuracy and `spanId` alignment.
- `server/services/editionUpdater.ts` & `server/repositories/editionRepository.ts`: Fetch RSS feeds, run analysis batches, and persist `public/data/articles/*.json` and `public/data/index.json`.
- `src/types/linguistics.ts`: Canonical frontend/backend data contracts (`AnalyzedArticle`, `AlignedSentence`, `GrammarAnnotation`, `VocabEntry`). Reader highlighting relies on `sentence.id` and `spanId`; `LexiconView` and `SavedDeckModal` rely on `VocabEntry.id` and saved-deck schemas.
- `.github/workflows/update-news.yml` & `.github/workflows/deploy-pages.yml`: Scheduled ingestion on `ubuntu-latest` (Node 24) pushing static JSON to `public/data/`, followed by `vite build` deployment to GitHub Pages.

## Target hybrid architecture

```mermaid
flowchart TD
  A[Pre-split Finnish Sentences] --> B[US-004: Safe FST Analyzer Adapter<br/>Signed Ubuntu apt voikkospell -m CLI or secretless precomputed JSON]
  B --> C[Normalized Token Candidates<br/>lemma, POS, features, ambiguity, offsets]
  C --> D[US-005: Versioned Rule & Vocab Engine<br/>4-state grammar rules + VocabEntry morphology]
  C --> E[US-006: Pre-LLM Grounding Hints<br/>verified lemmas, cases, candidate phrases]
  E --> F[Existing AI Provider Pool<br/>EN/RU translations + trilingual spanId alignment]
  D --> G[US-005/006: Post-LLM Verifier & Template Renderer<br/>catch hallucinations + render 2-sentence templates]
  F --> G
  G --> H[Existing DecisionQaValidator + Materializer]
  H --> I[Additive v2 / v1-compatible Article JSON]
  I --> J[Static GitHub Pages Reader & Lexicon]
```

### Why both pre-LLM grounding and post-LLM verification are required

1. **Deterministic rules cannot translate or align English/Russian spans alone**: Because `spanId` connects a Finnish phrase to its exact English and Russian counterparts in `translations.en` and `translations.ru`, the LLM remains essential for translation and cross-language segmentation.
2. **Pre-LLM grounding prevents upstream misinterpretation**: Injecting deterministic FST token analyses (e.g., `aggressionsa -> aggressio + Noun + Sg + Gen + Px3`, `avaudu -> avautua + Verb + ConNeg`) and candidate rule targets into the prompt stops the LLM from misreading ambiguous suffixes before it writes explanations or selects `spanId` phrases.
3. **Post-LLM verification catches residual hallucinations**: Even with hints, LLMs can drift (e.g., claiming `avaudu` is passive or labeling a plural nominative object as `Partitiivi`). A deterministic verifier compares each returned `GrammarAnnotation` and `VocabEntry` against the sentence's FST analyses, flags contradictions, corrects `VocabEntry` `lemma`/`partOfSpeech`/`morphologyNote` where unambiguous, and substitutes reviewed 2-sentence static templates when a grammar rule matches cleanly.

## Module boundaries

| Responsibility | Proposed boundary | Constraints |
| --- | --- | --- |
| Persisted contracts | `src/types/linguistics.ts`, `server/repositories/editionRepository.ts` | Keep all v1 fields and IDs canonical. Add optional `schemaVersion: 2` and analysis/provenance metadata tolerantly. |
| Finnish NLP evaluation | Isolated scripts/fixtures (e.g., `server/linguistics/eval/`) | Benchmark `voikko-fi` FST accuracy & pure-TS baseline on `US-001` corpus without adding production npm deps. |
| Analyzer adapter | `server/linguistics/analyzers/` | Provider-neutral `FinnishMorphAnalyzer` interface supporting signed `voikkospell -m` CLI (with scrubbed `env`) and `PrecomputedMorphAnalyzer` JSON bundles. Never imported by `src/`. |
| Grammar rules & Vocab morphology | `server/linguistics/grammar/` | Versioned, readable TS/JSON rules returning `matched \| ambiguous \| not_applicable \| unsupported`, deterministic `VocabEntry` morphologyNote builder, and post-LLM contradiction checker. |
| Plain-language templates & grounding | `server/linguistics/templates/`, `server/ai/linguisticAnalyzer.ts` | Static 2-sentence `en`/`ru` templates (official Finnish term in brackets, zero CEFR levels) and compact grounding prompt builder. |
| Shadow evaluation & gating | Offline CLI scripts + `server/config/env.ts` | Compare baseline vs. hybrid offline against labeled fixtures (live LLM runs opt-in). Feature-flag controlled rollout in `EditionUpdater`. |

## Security & supply-chain isolation (future guidance)

Third-party npm packages that wrap WASM or native binaries execute install hooks and JavaScript glue inside the same Node.js process that holds `GEMINI_API_KEY` and `DEEPSEEK_API_KEY`. Even though WebAssembly linear memory is sandboxed, compromised npm wrapper JS or `postinstall` scripts can read `process.env` or exfiltrate secrets over the network.

To eliminate that risk across local runs and GitHub Actions (`update-news.yml`):

1. **No third-party NLP npm packages in production or CI**: Use Ubuntu's distribution-signed `apt` packages (`libvoikko1`, `voikko-fi`, `libvoikko-dev` providing `voikkospell -m`) rather than third-party npm WASM packages.
2. **Subprocess secret scrubbing (`VoikkoCliAnalyzer`)**: Spawn `voikkospell -m` with `shell: false`, strict path validation, bounded timeout/buffer caps, and a minimal scrubbed `env` (`PATH`, `LANG`, `LC_ALL` only)—never forwarding `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, or `GITHUB_TOKEN`.
3. **Two-job secretless CI isolation (`US-008`)**:
   - **Job 1 (`morph-grounding`, zero `secrets.*`, `permissions: contents: read`)**: Fetches public RSS feeds, runs `voikkospell -m`, and uploads a plain JSON `PrecomputedMorphBundle` artifact (`sentences` + validated UTF-16 `TextSpan`s + `MorphCandidate`s). No API keys or write tokens exist in Job 1's environment.
   - **Job 2 (`llm-analyze`, `GEMINI_API_KEY` / `DEEPSEEK_API_KEY` only)**: Loads that static JSON artifact via `PrecomputedMorphAnalyzer` (`FINNISH_ANALYZER_MODE=precomputed`), runs pure in-repo TypeScript rules/prompts/verifiers, and commits `public/data/`. No external binary or third-party NLP code executes inside the secret-bearing job.

## Data-model evolution (`schemaVersion: 2`)

### Compatibility strategy

- Legacy articles without `schemaVersion` are treated as `schemaVersion: 1` and remain 100% readable without rewriting `public/data/articles/*.json`.
- `article.id`, `sentence.id`, `spanId`, `VocabEntry.id`, URL query parameters, and `SavedDeckItem` `localStorage` records remain unchanged.
- All new fields are optional. Invalid or missing `analysis` metadata must never prevent an article from loading or rendering.

### Additive model shape (conceptual for `US-002`)

```json
{
  "schemaVersion": 2,
  "analysis": {
    "analyzer": { "id": "voikko-cli", "version": "4.3.2" },
    "ruleSetVersion": "fi-rules-1.0.0",
    "sentences": [
      {
        "sentenceId": "0239f2bc0be6-sent-3",
        "tokens": [
          {
            "id": "t0",
            "text": "aggressionsa",
            "span": { "start": 21, "end": 33 },
            "candidates": [
              {
                "lemma": "aggressio",
                "partOfSpeech": "NOUN",
                "features": { "Case": "Gen", "Number": "Sing", "Possessive": "3" }
              },
              {
                "lemma": "aggressio",
                "partOfSpeech": "NOUN",
                "features": { "Case": "Nom", "Number": "Plur", "Possessive": "3" }
              }
            ]
          }
        ]
      }
    ]
  }
}
```

- **Offsets**: Half-open `[start, end)` UTF-16 code-unit indices matching JavaScript `sentenceText.slice(start, end)` against the exact reconstructed Finnish sentence (`fiSegments.map(s => s.text).join("")`).
- **Per-item provenance**: `GrammarAnnotation` and `VocabEntry` gain optional metadata (`provenance?: "llm" | "hybrid-verified" | "rule-template"`, `ruleId?: string`, `ruleVersion?: string`, `verificationStatus?: "verified" | "ambiguous" | "contradiction-repaired" | "unverified"`). Existing LLM records without provenance are never retroactively labeled as rule-verified.

## Processing flow

### 1. Baseline & Shadow Mode (`US-001` – `US-007`)

1. Pre-split sentences deterministically (`splitArticleParagraphs`).
2. Run the opt-in Finnish FST analyzer to produce per-sentence token candidates and ambiguity sets.
3. Evaluate versioned grammar rules and compute expected vocabulary morphology notes.
4. In shadow evaluation (`US-007`), run offline against labeled archived articles (comparing baseline LLM output vs. deterministic rule/verifier findings) and optionally on a small opt-in live sample to verify pre-LLM grounding + post-LLM template replacement without altering published production articles.

### 2. Selective Production Flow (`US-008`)

1. Controlled by a reversible server-side flag (e.g., `HYBRID_ANALYSIS_MODE=off|shadow|selective` in `server/config/env.ts`, defaulting safely and falling back cleanly if the CLI/WASM tool is unavailable).
2. **Pre-LLM Grounding**: Pass compact per-sentence morphological summaries (unambiguous lemmas, cases, verb polarity/voice, and rule-matched phrase candidates) into `LinguisticAnalyzer` prompts so `AiProviderPool` translates and aligns `spanId`s accurately.
3. **Post-LLM Verification & Template Rendering**:
   - Check each `VocabEntry` against FST candidates for `formInArticle` in its sentence; repair deterministic `lemma`, `partOfSpeech`, or `morphologyNote` mismatches when FST evidence is unambiguous.
   - Check each `GrammarAnnotation` against FST facts; flag contradictions (such as passive vs. active connegative, or partitive vs. possessive suffix). Where an approved rule matches unambiguously on the aligned Finnish span, render the reviewed 2-sentence static template (`en`/`ru`); otherwise retain the verified/repaired LLM explanation.
4. **QA & Serialization**: Run existing structural validation and optional `DecisionQaValidator`, then persist JSON compatible with both v1 and v2 readers.

## Static hosting, templates & quota safety

- **No CEFR Levels**: Cache/template signatures use `(ruleId, ruleVersion, targetLanguage, contextSignature?)`—never proficiency or CEFR levels.
- **Plain-Language Contract**: Every static template in `en` and `ru` is authored as exactly two short sentences: Sentence 1 explains the ending/form in everyday language with the Finnish term in brackets; Sentence 2 explains why Finnish uses it compared to English/Russian.
- **Zero Client Secrets or Live Calls**: Templates are materialized into article JSON during ingestion (`update-news.yml`), keeping GitHub Pages 100% static and offline-capable.
- **Quota Discipline**: `US-001` and `US-007` run offline on `public/data/articles/` fixtures by default; live Gemini API comparisons require an explicit opt-in flag and respect existing `AiProviderPool` pacing and daily-quota stop rules.
