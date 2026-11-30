# US-009: Rule candidate intake and coverage report

- **Status:** Planned
- **Dependencies:** US-001, US-004, US-005, US-007
- **Safe while user is away:** Yes
- **User attention required:** None for generating the report; interpretation and rule promotion remain human-reviewed.
- **Context estimate:** 30k tokens

## User story

As a maintainer, I want repeated unsupported, ambiguous, conflicting, or QA-flagged cases collected into a review queue, so that gaps in the current rule set are visible and can be prioritized.

## Scope

- Capture candidate signals from analyzer unsupported/ambiguous results, rule no-match/possible/conflict diagnostics, validation or QA flags, and explicitly recorded editorial corrections.
- Group repeated cases by relevant linguistic signature and retain the evidence needed to inspect each example, including sentence context, source, analyzer/rule-set versions, and occurrence count.
- Generate an offline maintainer report with candidate status: new, duplicate, accepted for research, deferred, rejected, or resolved.
- Keep the candidate queue out of the public GitHub Pages bundle and do not collect learner browsing or personal data.
- Do not create or enable grammar rules automatically.

## Acceptance criteria

- Candidate records are reproducible and include provenance and enough context for linguistic review.
- Repeated patterns can be prioritized by occurrence and impact; one-off cases remain visible without automatically becoming rules.
- Every candidate can be marked duplicate, deferred, rejected, or resolved with a short rationale.
- Reports contain no provider credentials and are not published as article data.
- Existing article generation and reader behavior remain unchanged.

## Relevant paths

- `server/ai/linguisticAnalyzer.ts`
- `server/ai/decisionQaValidator.ts`
- `server/ai/providerPool.ts`
- `server/services/editionUpdater.ts`
- `src/types/linguistics.ts`

## Constraints and exclusions

- No automatic rule authoring or production promotion.
- No collection of private learner text or client-side analytics.
- Keep this as an offline/server-side maintainer workflow compatible with static hosting.

## Verification

- Feed fixtures representing no-match, ambiguity, conflict, QA failure, repeated cases, and manual correction into the report.
- Confirm repeated cases group correctly and provenance remains attached.
- Run `npm run lint` and `npm run build`; confirm candidate data is excluded from the public build.

## Bounded implementation brief

Add the smallest candidate-record and offline-report path needed to reveal rule gaps. Keep all candidates advisory; require the US-010 review process before adding rules.
