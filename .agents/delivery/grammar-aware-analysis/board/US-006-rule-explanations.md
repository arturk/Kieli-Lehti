# US-006: Plain-language static templates and pre-LLM grounding

- **Status:** Planned
- **Dependencies:** US-005
- **Safe while user is away:** Yes (shadow-only; optional linguistic spot-check of template wording)
- **User attention required:** Optional review of English and Russian 2-sentence explanation templates.

## User story

As a Finnish learner, I want unambiguous grammar matches rendered in consistent, plain-language two-sentence notes and pre-LLM morphological grounding hints passed to the translator so explanations and alignments are accurate and free of jargon.

## Scope & implementation plan

1. **Author reviewed 2-sentence static templates (`server/linguistics/templates/`)**:
   - Create static template renderers for every approved `US-005` rule in both `en` and `ru`, strictly honoring Project Rule #3:
     - **Sentence 1 (What happens)**: Describe the ending, word order, or verb pattern in everyday words and put the official Finnish grammar term in brackets, e.g., `(elatiivi)`, `(partitiivi)`, `(passiivi)`, `(postpositio + genetiivi)`.
     - **Sentence 2 (Why & comparison)**: Explain in everyday words why Finnish uses this form here compared to English or Russian, with zero academic jargon.
     - **Zero CEFR levels**: Template/cache keys use `(ruleId, ruleVersion, targetLanguage, contextSignature?)` only—never proficiency or CEFR levels.
   - Include a structural validator ensuring every rendered template has 2 concise sentences in `en` and `ru` and omits empty placeholders.
2. **Implement pre-LLM grounding prompt builder (`server/linguistics/groundingPrompt.ts`)**:
   - Format a compact per-sentence morphological brief from `US-004` + `US-005` results (unambiguous token lemmas, POS, case/number/polarity/voice tags, and deterministic candidate phrases) to inject into `LinguisticAnalyzer` prompts.
   - Keep grounding compact so it stays well within Gemini/DeepSeek prompt budgets and preserves `STATIC_ANALYSIS_SYSTEM_INSTRUCTION` cacheability.
3. **Keep shadow-isolated before US-007/008**:
   - Wire template rendering and grounding preparation as callable offline/shadow functions without changing default `EditionUpdater` output or `LinguisticMarginRail` rendering.
   - Retain LLM-generated `explanations.{en,ru}` whenever a rule is `ambiguous`, `not_applicable`, or `unsupported`.

## Acceptance criteria

- Every `US-005` matched rule produces valid 2-sentence `en` and `ru` explanations with the official Finnish term in brackets and zero CEFR metadata.
- Ambiguous, unsupported, or missing-template cases produce no override and cleanly retain the LLM fallback string.
- Pre-LLM grounding payload formats deterministic token and candidate-phrase hints cleanly without breaking `STATIC_ANALYSIS_SYSTEM_INSTRUCTION` or requiring any browser-side calls.
- Production article output, `LinguisticMarginRail`, and `LexiconView` remain unchanged in this story.

## Relevant paths

- `server/linguistics/templates/` (new)
- `server/linguistics/groundingPrompt.ts` (new)
- `server/ai/linguisticAnalyzer.ts`
- `src/components/LinguisticMarginRail.tsx` (unchanged display contract)

## Constraints and exclusions

- Never introduce CEFR levels (`B1`/`B2`/`C1`) in templates, types, or cache keys.
- Never make live LLM calls from the browser or require a hosted explanation endpoint.

## Verification

- Test template rendering across supported, ambiguous, unsupported, and missing-template cases in both `en` and `ru`, validating the 2-sentence plain-language rule.
- Snapshot-test pre-LLM grounding prompt output on `US-001` sentences.
- Run `npm run lint` and `npm run build`.
