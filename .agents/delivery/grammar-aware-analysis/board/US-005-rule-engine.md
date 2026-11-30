# US-005: Versioned rules for a supported subset

- **Status:** Planned; requires Finnish-linguistic review
- **Dependencies:** US-004
- **Safe while user is away:** No
- **User attention required:** Finnish-linguistic review of scope, exceptions, and corpus examples before rules are enabled for learners.
- **Context estimate:** 35k tokens

## User story

As a learner, I want supported grammar notes backed by explicit rules so equivalent constructions receive consistent, traceable treatment.

## Scope

- Define a readable versioned rule format with stable namespaced IDs, supported scope, exceptions, explanation metadata, and examples.
- Match normalized analyzer facts rather than raw strings alone.
- Return matched, possible/ambiguous, not-applicable, and unsupported states with spans, bindings, and diagnostics.
- Start with a small high-value set selected from the corpus and approved by a Finnish reviewer.
- Include positive, negative, boundary, exception, and ambiguous examples.

## Acceptance criteria

- Results reproduce for fixed input, analyzer, engine, and rule-set versions.
- Ambiguity is not silently collapsed to fact; unsupported cases remain eligible for LLM fallback.
- Rules state scope and limits; illustrative proposal rules are not treated as universal.
- Matcher works offline and independently of LLM providers.

## Relevant paths

`src/types/linguistics.ts`, new `server/grammar/` modules/rule data, US-001 corpus, US-004 adapter.

## Constraints and exclusions

Do not build complete Finnish coverage or an opaque DSL. Do not enable new rules in published articles before review and shadow evaluation.

## Verification

- Run rule examples offline and check status, bindings, and spans.
- Cover false positives, exceptions, and ambiguity.
- Confirm rule-set changes do not break legacy archive reads.

## Bounded implementation brief

Implement the matcher and small reviewed rule set, isolated from production annotation selection.
