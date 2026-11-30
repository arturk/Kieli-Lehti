# US-007: Hybrid shadow evaluation and rollout gate

- **Status:** Planned
- **Dependencies:** US-001, US-004, US-005, US-006
- **Safe while user is away:** No
- **User attention required:** Review results and approve explicit quality thresholds before any visible rollout.
- **Context estimate:** 40k tokens

## User story

As a maintainer, I want hybrid analysis compared with the current Gemini path on the same corpus, so that user-visible changes are enabled only when quality and operational evidence support them.

## Scope

- Run both paths on the same fixed corpus without changing published output.
- Compare morphology where labeled, rule precision/recall, explanation correctness, span/highlight correctness, translation quality, latency, cost/token data where available, fallback rate, and failures.
- Produce a report with errors grouped by supported, ambiguous, and unsupported cases.
- Propose explicit rollout thresholds and a rollback plan; do not enable by default in this story.

## Acceptance criteria

- Results are reproducible and report corpus/version/provider/model/analyzer/rule-set versions.
- Quality is reported alongside savings; missing provider metrics are called out.
- Material regressions are actionable and block rollout.
- No production response or user-visible article changes as a result of shadow analysis.

## Relevant paths

- `.agents/delivery/grammar-aware-analysis/board/US-001-baseline-corpus.md`
- `server/ai/providerPool.ts`
- `server/ai/decisionQaValidator.ts`
- `server/ai/linguisticAnalyzer.ts`

## Constraints and exclusions

- No assumed cost savings or quality improvement.
- No paid-provider calls in routine CI.
- Do not quietly lower quality thresholds to force rollout.

## Verification

- Re-run baseline and hybrid comparisons from documented commands.
- Run `npm run lint` and `npm run build`; confirm the production selection remains unchanged.

## Bounded implementation brief

Produce a comparison and go/no-go proposal. The maintainer's explicit review is a dependency for US-008.
