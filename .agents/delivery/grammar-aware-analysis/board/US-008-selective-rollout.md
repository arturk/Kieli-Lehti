# US-008: Selective hybrid rollout

- **Status:** Planned; gated on US-007 go decision
- **Dependencies:** US-007, US-009, US-010
- **Safe while user is away:** No
- **User attention required:** Approve quality thresholds and selective production rollout based on US-007 evidence.
- **Context estimate:** 30k tokens

## User story

As a learner, I want reliable supported notes to use rule-backed analysis while difficult cases retain the familiar fallback so the reader improves without losing coverage.

## Scope

- Add a server-side opt-in switch for selected supported rule IDs/groups after the candidate intake and recurring rule review/release workflow is in place.
- Keep existing Gemini analysis/translation for unsupported, ambiguous, disabled, or failed hybrid cases.
- Persist analyzer/rule-set provenance for new hybrid annotations while keeping article JSON backward compatible.
- Make the switch reversible without destructive archive migration.

## Acceptance criteria

- Default remains existing behavior until approved switch is enabled.
- The rule candidate queue and recurring reviewed release cycle are available before enabling hybrid output.
- Only cases passing US-007 thresholds use hybrid output; all others use current fallback and QA.
- Old/new article records both load and render.
- Disabling restores prior behavior for future generation without deleting data.

## Relevant paths

`server/services/editionUpdater.ts`, `server/ai/linguisticAnalyzer.ts`, `server/config/env.ts`, `server/repositories/editionRepository.ts`, `src/types/linguistics.ts`.

## Constraints and exclusions

No broad default switch, full grammar replacement, alignment-model migration, or archive reprocessing.

## Verification

- Check enabled, disabled, unsupported, ambiguous, analyzer-failure, and rule-failure flows.
- Preserve translation, span coverage, exact source reconstruction, serialization, and legacy reading.
- Confirm static Pages build and article reading.

## Bounded implementation brief

Enable only the reviewed subset behind a reversible server-side flag, retaining the LLM route as fallback.
