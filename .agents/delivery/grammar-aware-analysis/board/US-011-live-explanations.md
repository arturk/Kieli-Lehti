# US-011: Live on-demand explanations if approved

- **Status:** Conditional; blocked until US-010 explicitly approves a hosted runtime
- **Dependencies:** US-010 approval
- **Safe while user is away:** No
- **User attention required:** Approve US-010 host/security plan and provide required provider configuration before implementation/deployment.
- **Context estimate:** 30k tokens

## User story

As a learner, I want to request a detailed explanation for one selected annotation so I can explore a difficult construction without generating detailed prose for every annotation in advance.

## Scope

- Only after approval, add a server endpoint taking selected annotation/minimal context, validating rule metadata, and requesting one explanation in the selected language.
- Cache by rule ID/version, language, proficiency, and context signature when context materially affects the result.
- Apply approved abuse controls, input validation, rate limits, and provider-secret isolation.
- Keep the stored explanation as immediate fallback on network/service failure.

## Acceptance criteria

- Provider secret is never shipped to the browser.
- Request sends only needed sentence/span/rule context, not unrelated article text.
- Equivalent requests use approved cache without leaking context-specific results.
- Outage/refusal leaves the reader usable and displays stored explanation.
- Static deployments without this service work unchanged.

## Relevant paths

- `server.ts`
- `server/config/env.ts`
- `server/ai/providerPool.ts`
- `src/components/LinguisticMarginRail.tsx`
- `src/hooks/useGrammarSelection.ts`

## Constraints and exclusions

Do not start without approved hosting and privacy/security decisions. Do not call models or expose keys from GitHub Pages client code. Keep static fallback.

## Verification

- Check success, cache hit, invalid input, rate limit, unavailable provider, and static-only flows.
- Verify secrets stay server-side and requests carry only minimal context.
- Verify static site works without the endpoint.

## Bounded implementation brief

Implement only after US-010 approval. Keep the service optional and preserve current article schema/fallback display.
