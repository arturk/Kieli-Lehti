# Grammar-Aware Finnish Analysis — Delivery Board

This backlog moves the project toward the PRD in small, independently mergeable parts. Every implementation story must leave the existing reader, archive, static GitHub Pages build, and current Gemini route usable before the next story starts.

## Dependency-ordered backlog

| Order | Story | Part | Depends on | Status | Safe while user is away | User attention |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [US-001 Baseline and evaluation corpus](US-001-baseline-corpus.md) | Establish reproducible quality and operational baseline | — | Planned | Yes | None for a representative non-sensitive sample |
| 2 | [US-002 Versioned document model](US-002-versioned-document-model.md) | Add optional schema/provenance while retaining legacy compatibility | US-001 | Planned | Yes | None |
| 3 | [US-003 Evaluate Finnish NLP candidates](US-003-evaluate-nlp.md) | Compare tools without production adoption | US-001, US-002 | Planned | Yes for evaluation | Approve any package/model adoption after reviewing findings |
| 4 | [US-004 Opt-in analyzer adapter](US-004-analyzer-adapter.md) | Add one approved analyzer behind an opt-in adapter | US-002, US-003 | Planned | No | Approve the candidate and deployment/data handling |
| 5 | [US-005 Versioned rules](US-005-rule-engine.md) | Match a small, reviewed rule subset while preserving uncertainty | US-004 | Planned | No | Finnish-linguistic review |
| 6 | [US-006 Rule-backed explanations](US-006-rule-explanations.md) | Add static-compatible templates with existing explanation fallback | US-005 | Planned | Yes after rule review | None |
| 7 | [US-007 Shadow evaluation and gate](US-007-shadow-evaluation.md) | Compare hybrid with Gemini before any user-visible change | US-001, US-004, US-005, US-006 | Planned | No | Review results and approve thresholds |
| 8 | [US-008 Selective hybrid rollout](US-008-selective-rollout.md) | Enable only the approved subset, with rollback | US-007 | Planned | No | Approve rollout after the evidence gate |
| 9 | [US-009 Alignment evaluation](US-009-alignment-evaluation.md) | Measure whether a dedicated alignment component is worthwhile | US-001, US-002, US-007 | Planned | No | Review recommendation; approve a model/runtime if warranted |
| 10 | [US-010 On-demand hosting decision](US-010-on-demand-decision.md) | Decide whether to add a hosted explanation service | US-006, US-007 | Optional decision gate | No | Hosting, secrets, privacy, rate limits, cost, and operational owner |
| 11 | [US-011 Live explanations if approved](US-011-live-explanations.md) | Conditional extension for contextual LLM explanations | US-010 approval | Conditional | No | Approve and provide hosting/provider configuration |

## Dependency graph

```mermaid
flowchart TD
  S1[US-001 Baseline] --> S2[US-002 Versioned model]
  S1 --> S3[US-003 NLP evaluation]
  S2 --> S3
  S2 --> S4[US-004 Analyzer adapter]
  S3 --> S4
  S4 --> S5[US-005 Rule engine]
  S5 --> S6[US-006 Static explanations]
  S1 --> S7[US-007 Shadow gate]
  S4 --> S7
  S5 --> S7
  S6 --> S7
  S7 --> S8[US-008 Selective rollout]
  S1 --> S9[US-009 Alignment evaluation]
  S2 --> S9
  S7 --> S9
  S6 --> S10[US-010 Hosting decision]
  S7 --> S10
  S10 -->|approved only| S11[US-011 Live explanations]
```

## Delivery rules

- Merge one implementation story at a time in dependency order. A dependent story starts from the merged main branch, not an unmerged stack.
- Keep schema additions optional and readers tolerant of old article JSON. Do not require a destructive archive rewrite.
- Keep Gemini translation/analysis as fallback until shadow comparison passes. Ambiguous, unsupported, low-confidence, disabled, or failed hybrid cases retain the fallback.
- Keep GitHub Pages static. US-006 must work without an online model call. US-010/011 are optional and cannot begin implementation until a separate hosting/security decision is approved.
- Keep production behavior unchanged through the evaluation and shadow stories. User-visible hybrid selection is limited to US-008.
- Story status is `Planned` until implemented and reviewed. This board records future work, not completed implementation.

## Completion tracking

For every implemented story, record its merged change, criterion-by-criterion result, verification evidence, known limitations, and remaining user attention in that story file. Do not mark a story done based only on plan completion.
