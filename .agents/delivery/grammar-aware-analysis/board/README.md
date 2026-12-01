# Grammar-Aware Finnish Analysis — Delivery Board

This backlog moves Kieli & Lehti incrementally toward mathematically grounded Finnish analysis across **8 core static delivery stories (`US-001` through `US-008`)**. Every story leaves the existing reader, saved-flashcard schema, static GitHub Pages build, and ingestion pipeline intact and buildable before the next story starts.

## Dependency-ordered backlog

| Order | Story | Scope | Depends on | Status | Safe while user is away | User attention |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [US-001 Baseline and evaluation corpus](US-001-baseline-corpus.md) | Curate labeled offline corpus (grammar + vocabulary) and baseline error metrics | — | Done | Yes | Review labeled error taxonomy if desired |
| 2 | [US-002 Versioned document model](US-002-versioned-document-model.md) | Add optional `schemaVersion: 2` morphology/provenance fields while keeping v1 compatibility | US-001 | Done | Yes | None |
| 3 | [US-003 Evaluate lightweight Finnish NLP](US-003-evaluate-nlp.md) | Benchmark Ubuntu CI CLI/WASM FST tools vs. pure-TS baseline | US-001, US-002 | Done | Yes | Approve chosen CLI/WASM candidate after reviewing license & footprint |
| 4 | [US-004 Opt-in Finnish analyzer adapter](US-004-analyzer-adapter.md) | Wrap signed `voikkospell -m` CLI & precomputed JSON behind server-only adapter preserving ambiguity | US-002, US-003 | Done | Yes | Confirmed signed `voikkospell -m` + secret isolation |
| 5 | [US-005 Rules, vocab morphology & post-LLM verifier](US-005-rule-engine.md) | Versioned grammar rules, `VocabEntry` morphology builder, and contradiction verifier | US-004 | Planned | No | Review initial rule scope and sample Finnish cases |
| 6 | [US-006 Static 2-sentence templates & grounding](US-006-rule-explanations.md) | Plain-language `en`/`ru` templates + pre-LLM prompt grounding in shadow mode | US-005 | Planned | Yes | Optional linguistic spot-check of `en`/`ru` templates |
| 7 | [US-007 Offline shadow evaluation & gate](US-007-shadow-evaluation.md) | Compare hybrid grounding + verification against baseline corpus and set thresholds | US-001, US-004, US-005, US-006 | Planned | No | Review evaluation metrics and approve rollout thresholds |
| 8 | [US-008 Selective rollout & CI integration](US-008-selective-rollout.md) | Wire lightweight analyzer into `update-news.yml` and enable verified rules behind flag | US-007 | Planned | No | Approve production flag enablement |

## Dependency graph

```mermaid
flowchart TD
  S1[US-001 Baseline & Corpus] --> S2[US-002 Versioned Model]
  S1 --> S3[US-003 Evaluate Lightweight NLP]
  S2 --> S3
  S2 --> S4[US-004 Analyzer Adapter]
  S3 --> S4
  S4 --> S5[US-005 Rules, Vocab & Verifier]
  S5 --> S6[US-006 Templates & Pre-LLM Grounding]
  S1 --> S7[US-007 Offline Shadow Gate]
  S4 --> S7
  S5 --> S7
  S6 --> S7
  S7 --> S8[US-008 Selective Rollout & CI]
```

## Delivery rules

- Implement and verify **one story at a time** in dependency order (`US-001` → `US-008`).
- Keep schema extensions additive (`schemaVersion: 2`) and readers tolerant of legacy v1 JSON (`public/data/articles/`). Never break `article.id`, `sentence.id`, `spanId`, `VocabEntry.id`, URL parameters, or `localStorage` saved flashcards.
- Keep **both** `GrammarAnnotation`s and `VocabEntry` items (`lemma`, `partOfSpeech`, `morphologyNote`) in scope for deterministic grounding and verification.
- Keep GitHub Pages 100% static: no live LLM endpoints, no browser-side secrets, and no native/CLI NLP imports in `src/`.
- Enforce plain-language 2-sentence rules (`en`/`ru` with official Finnish term in brackets) and **never** introduce CEFR levels.
- Protect Gemini free-tier quotas: `US-001` and `US-007` run offline against archived fixtures by default; live API runs are strictly opt-in.
- Enforce supply-chain & secret isolation: never add third-party npm NLP/WASM wrappers to `package.json`; prefer signed Ubuntu `apt` `voikkospell -m` with scrubbed subprocess `env` and run it in a secretless CI job (`US-008`) separate from `GEMINI_API_KEY`/`DEEPSEEK_API_KEY`.
- After completing each story, update its status and record verification evidence (`npm run lint`, `npm run build`, and story-specific checks) inside the story card.
