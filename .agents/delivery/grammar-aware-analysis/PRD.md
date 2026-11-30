# PRD: Grammar-Aware Finnish Analysis

## Goal

Move Kieli & Lehti toward a hybrid Finnish text-analysis pipeline that uses deterministic code and specialist Finnish NLP for repeatable linguistic facts, while retaining LLMs for translation, contextual judgment, and natural-language generation. Improve consistency and reduce avoidable LLM work without regressing the published reading experience.

Delivery must be incremental. Every story is independently mergeable, preserves existing article data and visible behavior unless its acceptance criteria say otherwise, and leaves the application buildable and usable before the next story starts.

## Context and current state

- News articles are analyzed in batches by `LinguisticAnalyzer`; Gemini/provider-pool output includes English and Russian translations, aligned segments, grammar annotations and explanations, and vocabulary.
- Finnish source text is split into sentences before analysis. The materialization path checks source reconstruction, sentence coverage, translations, and that annotation span IDs are present across Finnish, English, and Russian.
- The persisted `AnalyzedArticle` model has stable article and sentence IDs and segment-level `spanId` identity. It does not have token-level morphology, character offsets, parser provenance, or rule-set versions.
- The reader highlights spans by IDs. It does not need to reconstruct character offsets from text today.
- Decision-based QA reviews translations and span alignment. Explanation simplification is a separate offline archive operation.
- The website is deployed to GitHub Pages as a static build. The Express server provides read-only article/index APIs; it is not deployed with the Pages site as an interactive LLM service.
- Article JSON files are published in `public/data`. Compatibility with existing archived JSON is required.

## Users and primary flow

Finnish learners read a Finnish news article alongside English and Russian translations, inspect linked grammar annotations, and consult explanations and vocabulary. The system should make those notes more consistent and easier to validate without making ordinary article reading dependent on a newly hosted service.

## In scope

1. Establish a reproducible baseline for current analysis quality, LLM usage, latency/cost where provider data makes them available, and failure/fallback rates.
2. Evolve the current article representation additively toward a versioned annotated-document model with explicit provenance and optional linguistic analysis.
3. Evaluate Finnish morphology/parsing tools on representative project data before adopting dependencies.
4. Add a narrow analyzer adapter and deterministic, versioned rule matching for a supported subset of Finnish.
5. Preserve uncertainty and provenance. Unsupported, ambiguous, or low-confidence cases continue through the existing LLM path.
6. Surface recurring unsupported, ambiguous, conflicting, QA-flagged, and editorially corrected cases in a maintainer-only rule-candidate queue.
7. Establish a recurring, Finnish-reviewed rule-maintenance cycle that evaluates each proposed addition, versions accepted rules, and rechecks the ruleset before release.
8. Compare the hybrid pipeline with the existing pipeline and enable it gradually only when it meets agreed quality and operational criteria.
9. Keep deployment compatible with the static GitHub Pages archive.

## Out of scope

- Replacing the translation provider or translation workflow.
- Rewriting the reader or removing the existing annotation schema in one migration.
- Building a complete Finnish grammar formalism or claiming full Finnish coverage.
- Treating parser output or heuristic matches as certain grammatical facts.
- Adding a production-hosted interactive LLM endpoint, moving away from GitHub Pages, or exposing provider credentials in the client without a separate approved architecture decision.
- Expanding to other source languages before the Finnish model and interfaces are validated.
- Introducing a dedicated alignment model before measurements show the current alignment flow is a material limitation.

## Product and engineering requirements

- Existing article JSON remains readable. New fields are optional or migrated with a backward-compatible reader; legacy records retain their current display.
- Stable IDs and the existing segment-level `spanId` remain the reader's identity mechanism until an additive replacement is demonstrated. Any new offsets use documented half-open ranges against the exact preserved text and a single declared Unicode offset convention.
- Linguistic analyses include analyzer name/version, available confidence or ambiguity, and provenance. Multiple candidate analyses must not be silently collapsed into a fact.
- Grammar rules have stable namespaced IDs, explicit supported scope, exceptions/unsupported cases, version, explanation metadata, and executable positive, negative, boundary, and ambiguous examples.
- Rule results distinguish at least matched, possible/ambiguous, not applicable, and unsupported states.
- Analyzer/rule diagnostics and QA failures feed a private maintainer review queue; no rule is authored or promoted automatically.
- Review the queue at least monthly and before each ruleset release. Give every candidate a recorded disposition and rationale.
- Every new or changed rule receives Finnish-linguistic review, positive/negative/boundary/exception/ambiguous examples, corpus evaluation, shadow comparison, and a versioned release record before enablement.
- Rule updates preserve earlier ruleset versions and annotation provenance; a rejected or failing candidate cannot change already enabled rules.
- The LLM route remains available as fallback during evaluation and rollout.
- Translation, span coverage, exact source reconstruction, article serialization, and rendering behavior remain guarded by existing validations and new compatibility checks.
- No production rule is introduced from the illustrative examples in the proposal without Finnish-linguistic review and corpus evidence.
- Runtime or dependency decisions must record license, maintenance, language/tagset coverage, deployment footprint, performance, and data-handling implications.

## User-visible behavior

During early milestones, current article display remains unchanged. Later, where a deterministic rule is enabled and sufficiently supported, the user may see a rule-backed annotation/explanation with the same cross-language highlighting affordances. Ambiguous or unsupported items retain the current fallback behavior. No user-visible feature may rely on a live model call from the static Pages client.

## Acceptance criteria for the overall initiative

- A fixed, versioned evaluation corpus represents common and difficult project sentences, including compounds, long/subordinate clauses, ambiguous forms, names/numbers/abbreviations, repeated words, punctuation, and non-one-to-one translations.
- Baseline and hybrid reports compare translation and annotation quality, rule precision/recall on labeled cases, span/highlight correctness, LLM usage/cost where available, latency, fallback rate, and failure rate. No savings percentage is assumed in advance.
- Every accepted new article and legacy article remains serializable, loadable, and renderable with unchanged source text and working span selection.
- Supported rule matches are reproducible for a fixed analyzer version, rule-set version, and input; ambiguity and unsupported cases are retained and routed to fallback.
- The hybrid path is opt-in until evaluation criteria pass; it can be disabled without data loss.
- Before hybrid rollout, the project has a working candidate-intake report and recurring rule review/release workflow. After rollout, those tasks continue so new rules can be added through the same quality gate.
- Every reviewed candidate is marked add, defer, reject, duplicate, or resolved; rule additions are reproducible against a recorded analyzer, corpus, and ruleset version.
- Each delivery story defines its own observable acceptance criteria and merge-safe verification. The final state is not achieved by a big-bang migration.

## Rollout and delivery constraints

- Ship the planning/evaluation foundation first, then additive data-model work, then isolated tooling, then narrow behavior changes.
- Each milestone leaves `npm run build` and the existing article-reading flow intact. Where data formats change, the change must read both old and new records before merge.
- Keep generated corpus fixtures non-sensitive and representative; do not store API keys or private article data in tests/fixtures.
- Evaluate external NLP candidates separately before adding a runtime dependency.
- Generate candidate diagnostics from public article analysis and QA results; do not collect learner browsing data or private user text as part of rule maintenance.
- Keep rule-set updates append-only or explicitly versioned. Do not silently change historical rule meaning or require archive rewrites to add a rule.
- Any stage that needs a hosted runtime, provider credential, license decision, or language-expert judgment must identify that user attention explicitly and keep dependent work gated.

## Decisions recorded

- Finnish is the first and only language in this initiative.
- Existing Gemini translation and analysis remain the production fallback until comparative evidence supports a change.
- GitHub Pages remains the production delivery target during the initiative.
- Existing IDs and segments remain canonical for rendering at the start; introduce offsets and token IDs only additively.
- On-demand explanations are a future capability, not a premise for the first implementation steps. Because the deployed site is static, a live on-demand LLM explanation service requires a separate hosting/security decision. Explore a static-compatible design or request that decision when the work reaches that gate.
- No specific NLP package, grammar DSL syntax, or token-savings target is selected before evaluation.
