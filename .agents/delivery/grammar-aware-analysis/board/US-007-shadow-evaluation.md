# US-007: Offline shadow evaluation and rollout gate

- **Status:** Planned
- **Dependencies:** US-001, US-004, US-005, US-006
- **Safe while user is away:** No
- **User attention required:** Review side-by-side comparison report and approve concrete go/no-go thresholds for US-008.

## User story

As a maintainer, I want the hybrid pipeline compared against the `US-001` baseline on the same labeled corpus so we only enable deterministic grounding, verification, and templates when measured quality improves without hurting translations or `spanId` alignment.

## Scope & implementation plan

1. **Build offline shadow evaluator (`npm run eval:shadow`)**:
   - Run the `US-004` analyzer, `US-005` rule engine + `VocabEntry` morphology + post-LLM verifier, and `US-006` template renderer offline against the `US-001` baseline corpus (`0` live LLM calls by default).
   - Compare baseline LLM output vs. hybrid post-verified/template-substituted output across:
     - Grammar annotation precision/recall and contradiction-fix count (e.g., elimination of false `Partitiivi` / `Passiivi` errors)
     - `VocabEntry` lemma, POS, and `morphologyNote` accuracy
     - 2-sentence plain-language compliance
     - `spanId` structural integrity and source reconstruction
   - Group discrepancies cleanly into `matched`, `ambiguous`, `unsupported`, and `contradiction-repaired`.
2. **Optional opt-in live grounding check (`--live` flag, never in CI)**:
   - Support an explicit manual `--live` run on a tiny bounded sample (e.g., 1–2 articles) to verify pre-LLM grounding impact on translation quality, `spanId` alignment (`DecisionQaValidator`), latency, and prompt/output token counts when provider metadata is available.
3. **Define explicit rollout thresholds & rollback plan**:
   - Require: 0 structural/reconstruction regressions, measurable reduction in grammar & vocab morphology errors on the `US-001` corpus, >=95% precision on enabled `matched` rules, and clean fallback when analyzer is unavailable.

## Acceptance criteria

- Shadow evaluation runs reproducibly offline (`0` API quota consumed) and outputs exact corpus, analyzer, and rule-set versions.
- Report measures both grammar annotations and vocabulary entries alongside structural/span metrics.
- Clear go/no-go thresholds and rollback steps are documented; production behavior remains unchanged in this story.

## Relevant paths

- `server/linguistics/eval/`
- `server/ai/linguisticAnalyzer.ts`
- `server/ai/decisionQaValidator.ts`
- `server/ai/providerPool.ts`

## Constraints and exclusions

- Never run live LLM calls automatically in routine CI or tests.
- Do not enable hybrid mode in `EditionUpdater` defaults in this story.

## Verification

- Run offline baseline and shadow comparison commands and confirm deterministic, reproducible reports.
- Run `npm run lint` and `npm run build`; verify `public/data/` and production behavior are untouched.
