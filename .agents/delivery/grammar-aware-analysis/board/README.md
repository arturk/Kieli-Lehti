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
| 8 | [US-009 Candidate intake and coverage report](US-009-rule-candidate-intake.md) | Surface repeated unsupported/ambiguous/QA-flagged cases for review | US-001, US-004, US-005, US-007 | Planned | Yes | None to generate; human review required to promote |
| 9 | [US-010 Recurring rule review and release](US-010-recurring-rule-maintenance.md) | Repeat a monthly and per-release cycle for vetted rule additions | US-005, US-007, US-009 | Planned; recurring | No | Finnish-linguistic review and maintainer approval for every release |
| 10 | [US-008 Selective hybrid rollout](US-008-selective-rollout.md) | Enable only the approved initial subset, with rollback | US-007, US-009, US-010 | Planned | No | Approve rollout after the evidence and maintenance gates |
| 11 | [US-011 Alignment evaluation](US-011-alignment-evaluation.md) | Measure whether a dedicated alignment component is worthwhile | US-001, US-002, US-007 | Planned | No | Review recommendation; approve a model/runtime if warranted |
| 12 | [US-012 On-demand hosting decision](US-012-on-demand-decision.md) | Decide whether to add a hosted explanation service | US-006, US-007 | Optional decision gate | No | Hosting, secrets, privacy, rate limits, cost, and operational owner |
| 13 | [US-013 Live explanations if approved](US-013-live-explanations.md) | Conditional extension for contextual LLM explanations | US-012 approval | Conditional | No | Approve and provide hosting/provider configuration |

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
  S1 --> S9[US-009 Candidate intake]
  S4 --> S9
  S5 --> S9
  S7 --> S9
  S9 --> S10[US-010 Recurring rule maintenance]
  S7 --> S10
  S10 --> S8[US-008 Selective rollout]
  S7 --> S8
  S1 --> S11[US-011 Alignment evaluation]
  S2 --> S11
  S7 --> S11
  S6 --> S12[US-012 Hosting decision]
  S7 --> S12
  S12 -->|approved only| S13[US-013 Live explanations]
```

## Ongoing rule evolution

US-009 makes gaps visible from analyzer ambiguity/unsupported results, rule diagnostics, QA failures, and explicit editorial corrections. US-010 turns that queue into a recurring review and release cycle. Generate the queue as analysis runs; review it at least monthly and before each ruleset release. Every candidate receives a disposition, and every new or changed rule requires Finnish-linguistic review, positive/negative/boundary/ambiguous examples, corpus evaluation, shadow comparison, and a versioned release record. Frequency helps prioritize candidates; it does not establish a grammar fact.

## Delivery rules

- Merge one implementation story at a time in dependency order. A dependent story starts from the merged main branch, not an unmerged stack.
- Keep schema additions optional and readers tolerant of old article JSON. Do not require a destructive archive rewrite.
- Keep Gemini translation/analysis as fallback until shadow comparison passes. Ambiguous, unsupported, low-confidence, disabled, or failed hybrid cases retain the fallback.
- Keep GitHub Pages static. US-006 must work without an online model call. US-012/013 are optional and cannot begin implementation until a separate hosting/security decision is approved.
- Keep production behavior unchanged through evaluation, candidate intake, and shadow stories. User-visible hybrid selection is limited to US-008.
- Story status is `Planned` until implemented and reviewed. This board records future work, not completed implementation.

## Completion tracking

For every implemented story, record its merged change, criterion-by-criterion result, verification evidence, known limitations, and remaining user attention in that story file. Do not mark a story done based only on plan completion. US-010 remains a recurring maintenance operation after its workflow and tooling are delivered; record each cycle's dispositions and release evidence.
