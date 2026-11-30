# US-012: On-demand hosting decision

- **Status:** Optional decision gate
- **Dependencies:** US-006, US-007
- **Safe while user is away:** No
- **User attention required:** Choose whether to add a hosted runtime for selected LLM explanations; approve hosting, secrets, privacy, rate limits, and operating cost if proceeding.
- **Context estimate:** 12k tokens

## User story

As the product owner, I want an explicit decision about interactive LLM explanations so the static Pages architecture is not accidentally coupled to an unavailable or insecure service.

## Scope

- Compare static templates/precomputed explanations with a hosted Express/API service.
- Document deployment ownership, secret storage, data minimization, rate limits, cache retention, expected cost, outage behavior, and UX.
- Record defer/approve decision and identify host/operational owner if approved.

## Acceptance criteria

- Decision and rationale are recorded in the PRD/board.
- If deferred, static explanations remain supported and US-013 is marked deferred.
- If approved, host, secret plan, privacy behavior, and owner are identified before US-013 starts.

## Relevant paths

- `server.ts`
- `.github/workflows/deploy-pages.yml`
- `server/config/env.ts`
- `src/components/LinguisticMarginRail.tsx`
- `server/services/explanationSimplifier.ts`

## Constraints and exclusions

This is a decision record only. Do not deploy infrastructure, make client model calls, or send data to a new service.

## Verification

- Review the proposal against current static Pages deployment.
- Confirm current site continues to work for either decision.

## Bounded implementation brief

Record one recommended path. Do not implement US-013 unless all approval details are explicit.
