# US-004: Opt-in Finnish analyzer adapter

- **Status:** Planned; gated on US-003 recommendation and dependency approval
- **Dependencies:** US-002, US-003
- **Safe while user is away:** No
- **User attention required:** Approve the candidate and deployment/data-handling implications documented in US-003.
- **Context estimate:** 30k tokens

## User story

As a learner, I want supported Finnish words to have structured morphology available so later rules can use analyzer output while uncertain cases retain a fallback.

## Scope

- Add a provider-neutral analyzer interface and one adapter for the approved tool.
- Normalize lemma, POS, features, dependencies when supported, candidates/ambiguity, analyzer name, and version.
- Keep analysis opt-in/off by default and callable in local evaluation without changing article publication.
- Return explicit unsupported/error results rather than inventing facts.

## Acceptance criteria

- Adapter output conforms to the normalized model and includes provenance/version.
- Multiple candidates/uncertainty are preserved when available.
- Missing tool/configuration and adapter failure leave the current Gemini path usable.
- Existing generation and archive records remain unchanged with the feature disabled.

## Relevant paths

`server/ai/linguisticAnalyzer.ts`, `server/ai/providerPool.ts`, `src/types/linguistics.ts`, `server/config/env.ts`, new analyzer modules.

## Constraints and exclusions

Use only the candidate approved after US-003. Do not replace translation, alignment, annotations, or explanations. Keep native/runtime dependencies out of the frontend bundle.

## Verification

- Check representative, ambiguous, unsupported, and adapter-failure inputs.
- Confirm disabled behavior matches the current pipeline.
- Confirm build and archive reading work with and without analyzer enabled.

## Bounded implementation brief

Implement one isolated adapter and configuration gate. Do not add a rule engine or enable it in production.
