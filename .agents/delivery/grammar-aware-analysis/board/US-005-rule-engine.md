# US-005: Versioned rules, vocabulary morphology, and post-LLM verifier

- **Status:** Planned; requires Finnish-linguistic scope review
- **Dependencies:** US-004
- **Safe while user is away:** No
- **User attention required:** Review initial supported rule scope and test examples (positive, negative, boundary, ambiguous).

## User story

As a learner, I want grammar annotations and vocabulary morphology notes backed by deterministic Finnish rules and contradiction verification so common grammatical patterns and word inflections are accurate and consistent.

## Scope & implementation plan

1. **Define readable versioned rule format (`server/linguistics/grammar/rules.ts`)**:
   - Each rule specifies: namespaced `id` (e.g., `fi.case.elatiivi.v1`), `version`, `category` (`"case" | "rection" | "clause" | "subject" | "connector"`), Finnish `label`, supported scope & explicit exceptions, and executable test fixtures (`positive`, `negative`, `boundary`, `ambiguous`).
   - Initial high-value subset grounded in `US-001`:
     - Unambiguous local cases (`elatiivi`, `illatiivi`, `inessiivi`, `allatiivi`, `adessiivi`, `ablatiivi`)
     - `postpositio + genetiivi` (e.g., `mukaan`, `aikana`, `vuoksi`, `kanssa`)
     - `partitiivi` vs. total object (`nominatiivi`/`genetiivi`) under negation (`ei ...`) and clear partitive endings (excluding possessive-suffix false positives like `aggressionsa`)
     - `passiivi` vs. active negative connegative (`ei` + `avaudu`)
     - `perfekti` (`olla` finite + past participle `-nut/-nyt/-neet`)
     - Conditional `ehtolause` (`jos` + conditional/present)
   - Evaluate normalized `US-004` token candidates and return one of four explicit states: `matched`, `ambiguous`, `not_applicable`, or `unsupported`—with matched token spans, bindings, and diagnostics.
2. **Deterministic `VocabEntry` morphology builder (`server/linguistics/grammar/vocabMorphology.ts`)**:
   - Given a sentence's `US-004` token candidates and a target `formInArticle`, verify/resolve `lemma`, normalized Finnish `partOfSpeech` (`substantiivi`, `verbi`, `adjektiivi`, `adverbi`, etc.), and a clean, accurate `morphologyNote` (e.g., `yks. genetiivi + possessiivisuffiksi -nsa`, `kieltomuoto, aktiivin preesens (avaudu)`).
   - When token analysis is ambiguous across multiple readings, preserve uncertainty or limit repair to shared unambiguous facts (e.g., shared `lemma` and `partOfSpeech`).
3. **Post-LLM contradiction verifier (`server/linguistics/grammar/postVerifier.ts`)**:
   - Inspect LLM-generated `GrammarAnnotation`s and `VocabEntry` items against FST candidates in the same sentence.
   - Flag concrete contradictions: e.g., LLM claims `label: "Partitiivi"` when FST proves no partitive reading exists for the target token(s); LLM claims `(passiivi)` when FST shows active connegative; or LLM `VocabEntry.lemma` / `partOfSpeech` disagrees with unambiguous FST analysis.
   - Output structured verification diagnostics (`verified`, `ambiguous`, `contradiction-repaired`, `unverified`) without touching production output yet.

## Acceptance criteria

- Rule evaluation is 100% deterministic and offline for fixed input, analyzer version, and rule-set version.
- Ambiguity is preserved (`ambiguous` state, never silently forced into `matched`).
- Both `GrammarAnnotation` verification and `VocabEntry` morphology generation/verification work on the `US-001` corpus and catch the baseline errors (`aggressionsa`, `toimet`, `avaudu`).
- Every rule includes positive, negative, boundary, and ambiguous unit tests.

## Relevant paths

- `src/types/linguistics.ts`
- `server/linguistics/analyzers/`
- `server/linguistics/grammar/` (new)
- `server/linguistics/eval/` (US-001 corpus)

## Constraints and exclusions

- Do not aim for complete Finnish grammar coverage; keep the rule format simple, typed, and inspectable without an opaque DSL.
- Do not enable rule overrides in published articles until `US-007` passes.

## Verification

- Run all rule and verifier tests offline against positive, negative, boundary, ambiguous, and `US-001` baseline error fixtures.
- Run `npm run lint` and `npm run build`.
