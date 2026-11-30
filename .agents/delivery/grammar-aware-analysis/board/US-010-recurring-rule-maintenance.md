# US-010: Recurring rule review and release cycle

- **Status:** Planned; recurring after initial implementation
- **Dependencies:** US-005, US-007, US-009
- **Safe while user is away:** No
- **User attention required:** Finnish-linguistic review for every proposed rule; maintainer approval for each ruleset release.
- **Context estimate:** 35k tokens

## User story

As a maintainer, I want a repeatable review and release process for grammar rules, so that the initial small rule set can grow as new patterns appear without degrading accuracy or losing reproducibility.

## Scope

- Document and support a recurring triage of the US-009 queue at least monthly and before each ruleset release.
- Record a disposition and rationale for every reviewed candidate: add, defer, reject, duplicate, or resolved by an existing rule.
- Require a proposed rule to state ID, version, supported scope, exceptions, examples, ambiguity behavior, explanation metadata, and evidence for why it is useful.
- Require positive, negative, boundary, exception, and ambiguous examples for each new or changed rule.
- Require Finnish-linguistic review, rule-level and full-corpus regression evaluation, and shadow comparison before a rule can be enabled.
- Preserve older rule-set versions and per-article provenance; append new IDs or create a new rule version instead of silently changing historical meaning.
- Allow reviewed rules to be enabled independently so one new rule can be rolled back without disabling established rules.

## Acceptance criteria

- A contributor can follow a documented checklist to take a candidate from intake through review, tests, shadow evaluation, and a versioned release decision.
- Candidate queue age and disposition are visible, and every reviewed item has a recorded outcome.
- No rule is enabled solely because it appeared frequently; language review and measured precision/recall against positive and negative examples are required.
- New/changed rules that fail the agreed quality gate remain disabled while existing rules and Gemini fallback continue working.
- A ruleset release records reviewer, version, evaluation corpus version, metrics, and enabled rule IDs.
- After initial delivery, the review cycle can repeat without changing the article schema or requiring archive rewrites.

## Relevant paths

- `server/linguistic*` or the implemented grammar module from US-005
- `server/ai/linguisticAnalyzer.ts`
- `server/ai/decisionQaValidator.ts`
- `.agents/delivery/grammar-aware-analysis/board/US-005-rule-engine.md`
- `.agents/delivery/grammar-aware-analysis/board/US-007-shadow-evaluation.md`
- `.agents/delivery/grammar-aware-analysis/board/US-009-rule-candidate-intake.md`

## Constraints and exclusions

- This is a recurring human-reviewed process supported by tooling, not automatic generation of production grammar.
- Keep the existing enabled rules stable when a candidate is rejected or deferred.
- Rule-set history and article provenance must remain inspectable; do not silently relabel archived analyses.

## Verification

- Walk a candidate through each disposition and a full proposed-rule release using fixtures.
- Verify a failing candidate remains disabled, a passing reviewed candidate can be enabled independently, and rollback preserves prior rule behavior.
- Run `npm run lint` and `npm run build`; confirm legacy archive reading and static deployment continue working.

## Bounded implementation brief

Deliver the contributor workflow, release evidence, and safeguards needed for recurring rule additions. Do not expand the initial rule set beyond the reviewed examples needed to prove the process.
