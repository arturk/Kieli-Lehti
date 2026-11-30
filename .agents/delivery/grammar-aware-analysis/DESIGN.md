# Design: Grammar-Aware Finnish Analysis

## Purpose and status

This document describes the target architecture and the safe path to reach it. It is a design reference for the ordered stories in [`board/README.md`](board/README.md), US-001 through US-013. It does not select or add an NLP dependency, and it does not authorize implementation of a hosted explanation service.

The design preserves the current article generation and reader flow until corpus evaluation shows that a narrow hybrid slice is ready to roll out.

## Current system boundaries

- `server/utils/finnishSentences.ts` splits source paragraphs into indexed Finnish sentences.
- `server/ai/linguisticAnalyzer.ts` prepares batch prompts, calls the provider pool, sanitizes/materializes generated output, derives phrase strings from `spanId` segments, and validates source reconstruction, coverage, translation, and annotations.
- `server/ai/providerPool.ts` owns model-provider execution and fallback.
- `server/ai/decisionQaValidator.ts` checks generated translation and cross-language span alignment; it is a quality check, not a linguistic parser.
- `server/services/editionUpdater.ts` analyzes new articles and writes article/index JSON to `public/data` through the edition repository.
- `server/services/explanationSimplifier.ts` updates explanations in archived articles as an offline batch operation.
- `src/types/linguistics.ts` defines the persisted `AnalyzedArticle`, sentence, segment, and annotation types. The reader uses sentence IDs and segment `spanId`s to connect highlights; it does not currently use character offsets.
- `.github/workflows/deploy-pages.yml` builds and deploys a static site to GitHub Pages. `server.ts` is an Express app for local/self-hosted use and read-only APIs; the Pages site does not provide a production model endpoint.

## Target architecture

```mermaid
flowchart TD
  A[News article] --> B[Existing deterministic paragraph and sentence split]
  B --> C[Existing LLM analysis path]
  B --> D[Optional Finnish analyzer adapter]
  D --> E[Versioned linguistic facts with ambiguity and provenance]
  E --> F[Versioned rule matcher]
  C --> G[Existing bilingual translations and span alignment]
  F --> H[Static rule-backed labels and explanations]
  G --> I[Backward-compatible article materializer]
  H --> I
  I --> J[Archive JSON and static GitHub Pages reader]
  E --> K[Shadow comparison and evaluation report]
  F --> K
  C --> K
  K --> L[Explicit opt-in rollout gate]
  K --> M[Maintainer-only candidate queue]
  M --> N[Reviewed, versioned rule release]
  N --> F
```

The existing LLM result remains the baseline and fallback. In shadow mode, the optional analyzer and rules produce a separate candidate result for evaluation; they do not overwrite the user-visible article. After the quality gate, an explicitly enabled supported subset may supply rule-backed annotations. Translation remains on the existing path. Low-confidence, ambiguous, unsupported, missing, or failed hybrid results use the established LLM-generated annotation and explanation.

## Module boundaries

The following are logical responsibilities, not a requirement to create every proposed directory or framework:

| Responsibility | Proposed boundary | Responsibility and constraint |
| --- | --- | --- |
| Persisted article contract | `src/types/linguistics.ts` plus server-side validation | Keep legacy article fields and `spanId` behavior. Add optional, versioned data incrementally. |
| Finnish analyzer interface | `server/linguistics/analyzers` (or repository-equivalent) | Accept exact Finnish text; return candidates, features, confidence/ambiguity where available, and analyzer/version provenance. Adapter must be replaceable and testable without model calls. |
| Tool-specific conversion | Adapter-local mapping | Map external tags to a small internal feature vocabulary. Do not expose a chosen tool's raw tagset as the permanent domain contract. |
| Grammar rules | `server/linguistics/grammar` (or repository-equivalent) | Load versioned data rules and evaluate facts. Return rule IDs, matched spans/bindings, status and diagnostics. Do not infer facts from raw string suffixes where structured analysis is required. |
| Explanation composition | Static rule template/service boundary | Render reviewed rule metadata and sentence context into supported display languages at article-generation time. Keep current saved explanation as fallback. No browser-side provider calls. |
| Pipeline orchestration | `LinguisticAnalyzer` / edition-updater boundary | Run existing generation and the optional analyzer/rules according to a feature/rollout mode. Keep deterministic stages separable from provider calls. |
| Evaluation | corpus fixtures and offline evaluation command | Compare baseline and candidate outputs with versions and metrics; do not make a production decision from anecdotal examples. |
| Rule candidate intake | maintainer-only diagnostics and offline coverage report | Collect recurring unsupported/ambiguous outcomes, rule diagnostics, QA failures, and explicit editorial corrections. Never create production rules automatically or collect learner browsing data. |
| Rule maintenance | reviewed contribution and release workflow | Triage the queue on a recurring cadence, require Finnish-linguistic review, validate positive/negative/boundary/ambiguous examples, and version every accepted change. |
| Cross-language alignment | Existing aligned segment representation | Retain LLM-provided `spanId` mapping until evidence supports a dedicated aligner. Any aligner is separately evaluated and must support many-to-many and unaligned spans. |

Avoid a generic, overly expressive grammar DSL at the start. Use the smallest readable rule representation that covers the reviewed initial subset and has executable boundary cases. Change the representation only when real rules require it.

## Data-model evolution

### Compatibility strategy

The current article JSON remains the public archive format while it is extended. New fields are optional; readers must continue to accept existing records with no schema/version metadata. Do not require rewriting all archived JSON before shipping code that can read both forms.

The existing article, sentence, and segment IDs remain the UI identities. `spanId` continues to connect corresponding Finnish, English, and Russian segments. It identifies an aligned grammatical phrase; it is not a character offset or a token-level syntactic structure.

### Additive model shape

The exact TypeScript types and serialized form belong to US-002, but the model should support an optional shape similar to:

```json
{
  "schemaVersion": 2,
  "analysis": {
    "analyzer": { "id": "candidate-id", "version": "candidate-version" },
    "ruleSetVersion": "fi-rules-version",
    "sentences": [{
      "sentenceId": "existing-sentence-id",
      "tokens": [{
        "id": "stable-within-sentence-id",
        "text": "kirjaa",
        "span": { "start": 15, "end": 21 },
        "candidates": [{
          "lemma": "kirja",
          "partOfSpeech": "NOUN",
          "features": { "Case": "Par", "Number": "Sing" },
          "confidence": 0.8
        }],
        "provenance": "candidate-id"
      }]
    }]
  }
}
```

This is conceptual, not a schema contract. US-002 must choose the actual names and migration approach. If offsets are added, use half-open `[start, end)` ranges against the exact preserved source string and document the Unicode offset unit. Conversion to browser APIs belongs at the UI boundary. Validate that offsets are in range and select the intended text; do not reconstruct offsets by searching token text, since repeated words and normalization make that unsafe.

Represent multiple analyses as candidates. An absent confidence value must remain absent; do not invent calibration. Keep analyzer and rule-set versions with the data needed to reproduce an analysis. Keep parser/tool-specific features behind an adapter mapping into the internal feature vocabulary, with original diagnostics available where useful for evaluation.

Grammar annotation evolution should be additive: retain `category`, `label`, `lemma`, `finnishFeature`, `mappings`, `explanations`, and `spanId`; add optional rule ID/version, match status, and provenance only when that annotation is actually produced by a rule. Existing model-produced annotations must not be retroactively mislabeled as deterministic rule matches.

## Processing flow

### Existing flow retained as baseline

1. Fetch and normalize source article paragraphs.
2. Split paragraphs with the existing deterministic Finnish sentence splitter.
3. Generate bilingual translations, selected grammar annotations, alignments, explanations, and vocabulary with the current batch LLM path.
4. Materialize article IDs, phrase mappings, archive data, and perform structural validation.
5. Apply current translation/span QA and persist the article/index.
6. Publish the static build and article JSON; render annotations using existing IDs.

### Hybrid flow added in shadow mode

1. Pass the exact already-split Finnish sentences to the selected adapter. Keep normalization and offsets pinned to the text actually stored.
2. Return analyzer candidates and provenance without forcing a single interpretation. Mark tool errors as unavailable for that item/run and continue the existing pipeline.
3. Map supported features into the internal vocabulary, then run versioned rules. Rules must report match, possible/ambiguous, not applicable, or unsupported, with diagnostics and any candidate bindings.
4. Keep hybrid outputs separate from the current user-visible annotations in shadow mode. Record enough identifiers and versions to compare results without storing secrets or unnecessary source data in logs.
5. Convert repeated unsupported/ambiguous results, rule diagnostics, QA failures, and editorial corrections into maintainer-only candidate records. Include source/article reference, sentence context, component versions, occurrence count, and diagnostic; exclude credentials and learner activity.
6. Evaluate against the fixed corpus and baseline. No rule-backed result reaches production until the agreed gate passes.

### Selective production flow

For a rule explicitly enabled after US-007 and the US-009/010 maintenance gates, use a rule-backed annotation only when its required facts are available, unambiguous to the rule's stated scope, and within the evaluated coverage. Preserve the existing translation and `spanId` alignment path. For every other case, use the existing LLM output. If rule matching or static explanation composition fails, preserve the current saved explanation. The feature must have a runtime/build-time off switch and must not require archive rewriting or a new server to revert.

## Rule growth and review lifecycle

The initial rule set is a starting point, not a closed grammar. US-009 turns relevant shadow and QA signals into a maintainer-only queue. Group repeated patterns, but treat frequency as a prioritization signal rather than evidence that a grammatical generalization is correct. Keep one-off and ambiguous cases visible without forcing a rule.

Review the queue at least monthly and before every ruleset release. Give each candidate a recorded disposition: add, defer, reject, duplicate, or resolved by an existing rule. A proposed rule includes a stable ID, supported scope, exceptions, ambiguity behavior, explanation metadata, and positive, negative, boundary, exception, and ambiguous examples. A Finnish-language reviewer reviews its linguistic scope. Then evaluate it against the fixed and held-out corpus and run it in shadow mode. Only a passing, reviewed rule is added to a new ruleset version; older versions remain available for provenance and reproducibility.

Keep rule releases independent. A failed or rejected candidate leaves enabled rules unchanged. US-008 provides the initial selective rollout gate; subsequent additions use the same review/evaluation evidence and can be enabled or rolled back by rule/version. Preserve the existing LLM fallback for all unsupported, ambiguous, disabled, or failed cases. Do not silently rewrite old article analyses when the ruleset changes.

## Uncertainty and fallback contract

- Analyzer output is evidence with a name/version, not ground truth.
- Preserve competing morphological candidates when available. Do not turn the top candidate into a certain fact unless the candidate tool supplies meaningful calibrated confidence and the consuming rule defines an acceptable threshold.
- A rule declares the structures and feature combinations it supports, its exceptions, and the states it can return. Missing dependencies, conflicting analyses, and out-of-scope constructions are `ambiguous` or `unsupported`, not successful matches.
- Rule priority cannot hide contradictory results unless a reviewed linguistic justification is encoded.
- Unsupported/ambiguous/low-confidence states, timeouts, missing tool installation, bad output, or disabled rollout all use the current LLM path. Failure of an optional hybrid stage cannot cause an otherwise valid article to disappear.
- QA and structural validation remain active. New fields are validated independently; a malformed optional analysis should be reported and omitted/fallback-handled without invalidating the translation and article body.

## Static hosting and explanations

The production reader is static on GitHub Pages. It cannot safely hold provider credentials or call an LLM directly. US-006 therefore implements rule metadata and reviewed static templates (or text generated during the existing server-side article ingestion) as an offline/shadow candidate, without changing saved article explanations or reader output. Only after US-008 approves rollout may selected explanations be materialized in article JSON. The static path must work offline after article data is loaded and must not add a runtime service dependency.

This static-compatible strategy can reduce generation prompt/output only if explanations for unused cases are no longer produced and there is a way to serve a template or cached note without a live model call. Measure this; do not claim token savings merely because the display is lazy. The current article schema stores explanations in each annotation, so UI-lazy display alone will not reduce model tokens or archive transfer.

US-012 is a decision gate after static templates and shadow results are understood. Only explicit approval can add a hosted, on-demand LLM service. If approved, it needs a server-only secret, minimal selected-sentence/rule context, input validation, rate and abuse controls, cache keys that include rule version/language/level and context where relevant, outage fallback, privacy/retention policy, cost ownership, and a deployment that actually serves the endpoint. US-013 remains conditional and may not alter the GitHub Pages client to call provider APIs directly. If the gate defers hosting, static explanations remain the complete supported path.

## Evaluation gates and story mapping

Each story is mergeable against the prior story and preserves the existing production path. The table ties design decisions to the canonical board; the board's story acceptance criteria remain authoritative for implementation.

| Story | Design contribution | Gate before dependent behavior |
| --- | --- | --- |
| US-001 | Non-sensitive, versioned corpus; baseline quality/usage measurement and report format. | Baseline data exists before optimizing or choosing a tool. |
| US-002 | Optional article schema/version and provenance; legacy JSON remains readable and highlights unchanged. | Old and new data both load before any analyzer output is stored. |
| US-003 | Offline candidate comparison and deployment/license/tagset/performance evaluation. | No candidate adopted until findings and product attention are recorded. |
| US-004 | One selected adapter behind an opt-in boundary; no production behavior change. | Tool can be absent or fail while article generation still succeeds through fallback. |
| US-005 | Small versioned Finnish rule subset, explicit state/diagnostic semantics, boundary corpus. | Linguistic review of scope and examples before rule use. |
| US-006 | Static-compatible rule explanations, with legacy explanation fallback. | No live service required; measure any claimed model/token savings. |
| US-007 | Shadow run and side-by-side evaluation; define thresholds from baseline. | Explicit evidence review before a user-visible switch. |
| US-009 | Collect and group candidate gaps from analyzer, rules, QA, and editorial corrections. | Candidate report stays maintainer-only and does not create rules automatically. |
| US-010 | Recurring rule review and versioned release process. | Finnish review, regression corpus, and shadow evidence for each update. |
| US-008 | Selectively enable only passing rules; keep kill switch and LLM fallback. | Candidate intake and recurring rule-release workflow are available before rollout. |
| US-011 | Separate evaluation of dedicated many-to-many alignment options. | Adopt an aligner only after measured value and deployment fit. |
| US-012 | Product/operations decision for an optional live explanation endpoint. | Hosting, ownership, secrets, privacy, rate/cost, and UX are explicitly decided. |
| US-013 | Conditional hosted explanation request/cache with static saved-note fallback. | Cannot start until US-012 explicitly approves a real deployment target and controls. |

## Migration and rollback

- **Article schema:** add optional fields and tolerant readers first. Preserve existing required fields and serialized article body. Keep legacy article fixtures in compatibility checks. If a new schema version is introduced, default missing version metadata to the legacy interpretation.
- **Analyzer integration:** keep the analyzer feature disabled by default until the adapter has completed corpus comparison. Failure or absence of the tool returns to the current analyzer path.
- **Rule rollout:** store rule-set version and source provenance. Selective rollout must be controlled so it can be disabled without losing the underlying LLM result or needing a destructive archive rewrite.
- **Archive operation:** do not bulk-mutate published article files as a prerequisite. Any later rebuild/backfill must be repeatable, use a reviewed backup/restore procedure, and retain the prior data until new output validates.
- **Hosted service:** if US-012/013 are approved in the future, make the call optional; static deployments continue to read stored explanations and function if the endpoint is unavailable or removed.

## Decisions deliberately left open

- Which Finnish analyzer/parser, if any, passes US-003 evaluation and dependency review.
- The exact internal feature/tag mapping, offset convention, schema names, and corpus format (decide in US-001/002/003 based on the selected tool's outputs and UI constraints).
- Initial rules and confidence thresholds (require Finnish-linguistic review and labeled corpus evidence; do not copy the proposal's schematic examples as production facts).
- Whether a static explanation template is sufficient for each supported rule and whether reducing generated explanation output has a measured quality/cost benefit.
- Whether a separate aligner provides enough value to justify its runtime and deployment footprint.
- Candidate queue retention and where maintainer reports are stored (must not be published with the static site; define in US-009).
- Whether interactive LLM explanations merit hosted infrastructure; decide only in US-012.
