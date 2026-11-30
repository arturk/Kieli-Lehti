# US-003: Evaluate Finnish NLP candidates

- **Status:** Planned
- **Dependencies:** US-001, US-002
- **Safe while user is away:** Yes for evaluation; runtime adoption is out of scope.
- **User attention required:** Approve any package/model adoption after reviewing license, maintenance, deployment, and data-handling implications.
- **Context estimate:** 25k tokens

## User story

As a maintainer, I want Finnish morphology/parser candidates compared on project examples so tool choice is based on evidence.

## Scope

- Evaluate candidates from the proposal or repository research, such as Omorfi/HFST and Turku Neural Parser Pipeline.
- Compare output against the US-001 corpus and map candidate facts to the normalized model without changing production behavior.
- Record coverage/accuracy, ambiguity, tagset mapping effort, maintenance, license, runtime footprint, performance, data handling, and static build/deployment fit.
- Recommend one candidate, a limited combination, or none.

## Acceptance criteria

- A repeatable report compares at least one feasible candidate or explains why none could be evaluated.
- Recommendation covers listed criteria, tool versions, limitations, and need for expert review.
- No runtime dependency or production analyzer path is added.

## Relevant paths

`.agents/delivery/grammar-aware-analysis/PRD.md`, US-001 corpus, `server/utils/finnishSentences.ts`, `src/types/linguistics.ts`.

## Constraints and exclusions

Treat parser output as uncertain evidence. Do not use external services on private article data without a data-handling review. Do not adopt a candidate in this story.

## Verification

- Reproduce output on a fixed sample with recorded tool version.
- Review license and footprint from primary project documentation.
- Confirm application and archive remain unchanged.

## Bounded implementation brief

Produce an isolated evaluation harness/report, not an application dependency.
