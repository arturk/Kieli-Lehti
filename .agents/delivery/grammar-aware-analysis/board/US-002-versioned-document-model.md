# US-002: Versioned document model

- **Status:** Planned
- **Dependencies:** US-001
- **Safe while user is away:** Yes
- **User attention required:** None; document one offset convention before implementation.
- **Context estimate:** 20k tokens

## User story

As a maintainer, I want optional, versioned linguistic-analysis fields so specialist analysis can be stored without breaking existing records or the reader.

## Scope

- Define additive fields for token IDs, half-open spans into exact source text, normalized morphology/dependencies where available, analyzer/version provenance, ambiguity/confidence, and rule-set metadata.
- Declare one internal Unicode offset convention and any UI boundary conversion.
- Keep `sentence.id` and segment `spanId` canonical for highlighting; make all new fields optional.

## Acceptance criteria

- Existing article files load and render without migration or rewriting.
- New fields round-trip when supplied; missing fields are safe defaults.
- Invalid/out-of-range offsets do not corrupt legacy rendering.
- No downstream component assumes token analyses or offsets always exist.
- Article generation remains unchanged unless optional fields are supplied.

## Relevant paths

`src/types/linguistics.ts`, `server/repositories/editionRepository.ts`, `server/ai/linguisticAnalyzer.ts`, `src/components/reader/SegmentRenderer.tsx`, `public/data/articles/`.

## Constraints and exclusions

Do not replace the article format, migrate the archive, switch highlighting to offsets, or bind the canonical model to raw parser tags.

## Verification

- Check a legacy article and an article with new fields through read/render/write.
- Check boundaries and conversions for Finnish characters, repeated words, and punctuation.
- Confirm build and archive flow work with and without new fields.

## Bounded implementation brief

Implement only schema extension and compatibility boundaries. No parser dependency, prompt change, or archive rewrite.
