# US-009: Source/target alignment evaluation

- **Status:** Planned
- **Dependencies:** US-001, US-002, US-007
- **Safe while user is away:** No
- **User attention required:** Review whether current span alignment is a material limitation; approve a model/runtime choice if a candidate is recommended.
- **Context estimate:** 35k tokens

## User story

As a maintainer, I want to know whether a dedicated alignment component improves cross-language highlights, so that alignment is changed only when it measurably helps learners.

## Scope

- Label a small evaluation set with one-to-many, many-to-one, discontinuous, unaligned, and punctuation cases.
- Compare the current LLM span annotations with at least one candidate alignment approach if licensing/runtime permits.
- Preserve many-to-many links, confidence, method provenance, and unaligned spans in the comparison model.
- Recommend keep-current, adopt-with-fallback, or defer; do not replace production alignment in this story.

## Acceptance criteria

- Alignment quality is reported against reviewed labels and grouped by case type.
- Any candidate's license, runtime, latency, and deployment fit are documented.
- No change to current reader highlights occurs in this story.
- A production integration, if warranted, is split into a later story with a rollout gate.

## Relevant paths

- `server/ai/linguisticAnalyzer.ts`
- `server/ai/decisionQaValidator.ts`
- `src/components/reader/SegmentRenderer.tsx`
- `src/types/linguistics.ts`

## Constraints and exclusions

- Do not assume one-to-one token alignment.
- No production alignment model or new online service in this evaluation story.

## Verification

- Reproduce the labeled comparison and report precision/recall or agreed span-level metrics by case type.
- Run `npm run lint` and `npm run build` if local tooling is added; confirm production highlights remain unchanged.

## Bounded implementation brief

Evaluate first; recommend whether to proceed. If the recommendation is positive, create a follow-on implementation story rather than expanding this one.
