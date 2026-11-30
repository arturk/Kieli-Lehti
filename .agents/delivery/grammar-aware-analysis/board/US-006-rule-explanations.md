# US-006: Rule-backed explanations with fallback

- **Status:** Planned
- **Dependencies:** US-005
- **Safe while user is away:** Yes
- **User attention required:** None if explanation text stays static/precomputed and current display-language behavior is preserved.
- **Context estimate:** 20k tokens

## User story

As a Finnish learner, I want supported grammar notes to use versioned rule explanations so equivalent constructions receive consistent explanations.

## Scope

- Produce a static-compatible explanation from approved rule metadata/template and required sentence context.
- Keep generated rule explanations as offline/shadow candidates; do not select them for saved article output or display them in the reader before US-008.
- Keep stored `explanations.en` and `.ru` as fallback when no certain rule explanation is available.
- Preserve current margin rail and cross-language span interaction.
- Define cache identity by rule ID/version, language, proficiency, and context signature only when context affects wording.

## Acceptance criteria

- Legacy annotations continue to display stored explanations.
- Rule-backed explanation candidates are produced only for supported matches and remain separate from user-visible article data until the US-008 rollout gate.
- The reader continues to display existing stored text through this story, including for supported matches.
- Ambiguous, unsupported, or failed template cases produce no candidate and retain the existing fallback.
- GitHub Pages requires neither provider secrets nor a live LLM call.

## Relevant paths

`src/types/linguistics.ts`, `src/components/LinguisticMarginRail.tsx`, `src/hooks/useGrammarSelection.ts`, `server/ai/linguisticAnalyzer.ts`, new explanation module.

## Constraints and exclusions

Do not delete old explanation strings, add a dynamic endpoint, or reuse context-sensitive text across unrelated sentences.

## Verification

- Check supported, ambiguous, unsupported, missing-template, and legacy flows.
- Confirm English/Russian selection and span interactions remain unchanged.
- Confirm static build needs no provider credential/model call.

## Bounded implementation brief

Generate rule-backed candidates offline and keep current stored text as the visible fallback. Defer article/UI selection to US-008; keep generation/caching static-compatible.
