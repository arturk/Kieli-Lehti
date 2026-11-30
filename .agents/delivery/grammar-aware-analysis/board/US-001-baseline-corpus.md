# US-001: Baseline and evaluation corpus

- **Status:** Planned
- **Dependencies:** None
- **Safe while user is away:** Yes
- **User attention required:** None for a representative non-sensitive sample; provider cost/token fields are recorded only when available.
- **Context estimate:** 15k tokens

## User story

As the project team, I want a fixed corpus and baseline for the current pipeline so later changes can be compared against measured quality and operational behavior.

## Scope

- Trace Gemini/provider-pool stages, including analysis, QA, and explanation simplification.
- Create a small versioned corpus covering common sentences, compounds, subordinate clauses, ambiguous forms, names/numbers/abbreviations, repeated words, punctuation, and non-one-to-one translations.
- Record source reconstruction, translation, annotation coverage/alignment, validation failures, fallback behavior, latency, and provider token/cost fields when available.
- Define a repeatable rubric separating automatic structural checks from human linguistic judgments.

## Acceptance criteria

- Fixtures are stable, versioned, representative, and contain no secrets or private data.
- Baseline report identifies sample, versions, methods, results, limitations, and unavailable metrics.
- No production analysis behavior or saved article data changes.

## Relevant paths

`server/ai/linguisticAnalyzer.ts`, `server/ai/providerPool.ts`, `server/ai/decisionQaValidator.ts`, `server/services/explanationSimplifier.ts`, `public/data/articles/`.

## Constraints and exclusions

Preserve production prompts, provider routing, article JSON, and UI. Do not assume a token or cost savings target.

## Verification

- Load the corpus through the evaluation/validation tooling.
- Repeat the procedure and confirm stable structural metrics for fixed inputs/config; document model variability.
- Confirm build and existing article reading are unaffected.

## Bounded implementation brief

Add only corpus/measurement artifacts and minimal reporting support. Do not require the future IR, NLP dependency, or rule engine.
