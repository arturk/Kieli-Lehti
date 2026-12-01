# US-002: Versioned document model (`schemaVersion: 2`)

- **Status:** Done
- **Dependencies:** US-001
- **Safe while user is away:** Yes
- **User attention required:** None

## User story

As a maintainer, I want additive, versioned linguistic-analysis and provenance fields on `AnalyzedArticle` so token morphology, rule matches, and verification status can be stored without breaking legacy articles, the reader UI, or saved flashcards.

## Scope & implementation plan

1. **Extend `src/types/linguistics.ts` additively**:
   - Add optional `schemaVersion?: 1 | 2` on `AnalyzedArticle` (missing defaults to legacy `1`).
   - Add optional `analysis?: ArticleLinguisticAnalysis` containing `analyzer` (`id`, `version`), `ruleSetVersion`, and per-sentence token arrays (`id`, `text`, `span: { start, end }`, `candidates: MorphCandidate[]`).
   - Define `MorphCandidate` (`lemma`, `partOfSpeech`, `features: Record<string, string>`, optional `confidence?: number` — never synthesized when absent).
   - Add optional provenance fields on `GrammarAnnotation` and `VocabEntry` (`provenance?: "llm" | "hybrid-verified" | "rule-template"`, `ruleId?: string`, `ruleVersion?: string`, `verificationStatus?: "verified" | "ambiguous" | "contradiction-repaired" | "unverified"`).
2. **Declare and enforce Unicode offset convention**:
   - Standardize on half-open `[start, end)` UTF-16 code-unit indices against the exact reconstructed Finnish sentence (`sentence.fiSegments.map(s => s.text).join("")`), matching JS `String.prototype.slice(start, end)`.
   - Add a validation helper confirming every `token.span` is within bounds and `sentenceText.slice(start, end) === token.text`; reject/strip malformed optional `analysis` blocks rather than failing article loads.
3. **Preserve compatibility in `EditionRepository` & UI**:
   - Ensure `EditionRepository.readArticleFile` and `readIndex` accept both legacy v1 articles and v2 articles seamlessly.
   - Keep `article.id`, `sentence.id`, `spanId`, `VocabEntry.id`, URL parameters, and `SavedDeckItem` `localStorage` schemas untouched.
   - Keep `SegmentRenderer`, `LinguisticMarginRail`, and `LexiconView` reading canonical v1 fields without assuming `analysis` or offsets exist.

## Acceptance criteria

- All existing v1 files in `public/data/articles/` load, validate, and render without migration or rewriting.
- Sample v2 JSON with token candidates, UTF-16 spans, and annotation/vocab provenance round-trips cleanly through `EditionRepository`.
- Out-of-range or mismatched offsets are safely flagged/ignored without crashing or corrupting reader highlighting.
- `npm run lint` and `npm run build` pass cleanly.

## Relevant paths

- `src/types/linguistics.ts` (additive `schemaVersion: 1 | 2`, `ArticleLinguisticAnalysis`, `MorphCandidate`, `TextSpan`, provenance fields)
- `src/utils/articleSchema.ts` (`getArticleSchemaVersion`, `reconstructFinnishSentenceText`, `isValidTokenSpan`, `validateArticleAnalysis`, `sanitizeArticleDocument`)
- `server/repositories/editionRepository.ts` (tolerant v1/v2 `readArticleFile`, `writeArticle`, and `readIndex`)
- `src/hooks/useArticleArchive.ts` (client-side `sanitizeArticleDocument` guard on loaded articles)
- `src/components/reader/SegmentRenderer.tsx` (unchanged `spanId`-based highlighting)
- `server/linguistics/eval/verifySchemaV2.ts` & `package.json` (`eval:schema-v2` verification script)

## Constraints and exclusions

- Do not bulk-rewrite existing `public/data/articles/*.json` files.
- Do not switch reader highlighting from `spanId` to character offsets.
- Do not bind canonical types to a specific external parser's raw tagset.

## Verification

- Ran `npm run eval:schema-v2`:
  - Validated all `36` archived v1 articles in `public/data/articles/` plus `public/data/index.json` via `EditionRepository` with `schemaVersion` defaulting to `1` and zero sanitization warnings.
  - Verified synthetic v2 article round-trip through `EditionRepository` (`writeArticle`, `readArticleFile`, `writeIndex`, `readIndex`, `toArticleSummary`) preserving Finnish characters (`ä/ö/å`), repeated tokens, punctuation boundaries (`AFP:n`, `»päärynää»`, `29+37=66`), optional `confidence`, and `GrammarAnnotation`/`VocabEntry` provenance fields.
  - Asserted exact half-open UTF-16 `sentenceText.slice(start, end) === token.text` across every token and confirmed corrupted offsets/blocks (`end > length`, negative `start`, mismatched `token.text`, unknown `sentenceId`, invalid `confidence`/`provenance`) are flagged by `validateArticleAnalysis` and safely stripped by `sanitizeArticleDocument` / `EditionRepository.readArticleFile` without failing article loads.
- Verified `npm run eval:baseline`, `npm run lint` (`tsc --noEmit`), and `npm run build` pass cleanly with no evaluation artifacts in `dist/`.
