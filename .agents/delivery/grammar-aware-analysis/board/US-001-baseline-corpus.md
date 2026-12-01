# US-001: Baseline and labeled evaluation corpus

- **Status:** Done
- **Dependencies:** None
- **Safe while user is away:** Yes
- **User attention required:** Optional review of labeled ground-truth examples; zero live LLM calls required for baseline measurement.

## User story

As a maintainer, I want a fixed, non-sensitive evaluation corpus drawn from archived articles with verified grammar and vocabulary ground truth so later deterministic NLP and rule changes can be measured objectively without burning API quota.

## Scope & implementation plan

1. **Curate fixed corpus fixture (`server/linguistics/eval/corpus.v1.json`)**:
   - Select 3–5 representative archived articles (or ~25–35 sentences) from `public/data/articles/` covering: local cases (`elatiivi`, `illatiivi`, `allatiivi`), `partitiivi` vs. total object (`nominatiivi`/`genetiivi`), possessive suffixes (`-nsa`/`-nsä`), `postpositio + genetiivi`, passive vs. active negative connegative (`kieltoverbi`), `perfekti`, conditional clauses (`ehtolause`), compounds, proper nouns/abbreviations (`AFP:n`), repeated words, and split `spanId` spans.
   - Include concrete failure cases observed in archived JSON (such as `aggressionsa` labeled as *Partitiivi*, `kaikki aggressiiviset toimet` labeled as *Partitiivi*, and `avaudu` labeled as *Passiivi*).
2. **Label ground truth for both Grammar and Vocabulary**:
   - For each corpus sentence, record verified expected spans/constructions (true lemma, POS, case/tense/voice, acceptable label set) and expected `VocabEntry` ground truth (`lemma`, `partOfSpeech`, morphological features).
3. **Implement offline baseline evaluator script (e.g., `npm run eval:baseline`)**:
   - Score existing archived LLM outputs on the corpus completely offline (zero Gemini/DeepSeek calls): structural validity, source reconstruction, `spanId` coverage across FI/EN/RU, 2-sentence explanation format compliance, grammar label/lemma error rate, and vocabulary `lemma`/`POS`/`morphologyNote` error rate.
   - Emit a reproducible JSON/markdown report (stored outside `public/` and ignored/excluded from the Vite bundle) recording corpus version, sample size, and baseline error breakdown.
4. **Optional live latency/token probe (strictly opt-in)**:
   - Document an opt-in `--live` mode that can capture provider latency/token usage on a 1-article sample only when explicitly requested by a maintainer.

## Acceptance criteria

- Corpus fixture is fixed, versioned, non-sensitive, and excluded from `dist/` public output.
- Ground truth covers both `GrammarAnnotation` constructions and `VocabEntry` morphology.
- Baseline report runs deterministically offline (`0` LLM requests by default) and quantifies baseline structural and linguistic accuracy.
- No production analysis code, prompts, UI, or `public/data/` files are modified.

## Relevant paths

- `public/data/articles/` (source fixtures)
- `server/ai/linguisticAnalyzer.ts` (structural check reference)
- `server/ai/decisionQaValidator.ts` (reference for QA signals)
- `src/types/linguistics.ts`
- `server/linguistics/eval/corpusTypes.ts` (corpus and report schemas)
- `server/linguistics/eval/groundTruth.v1.json` (labeled ground truth for 4 articles / 28 sentences / 69 annotations / 32 vocab items)
- `server/linguistics/eval/buildCorpus.ts` (corpus freezer script)
- `server/linguistics/eval/corpus.v1.json` (frozen versioned evaluation corpus)
- `server/linguistics/eval/baselineEvaluator.ts` (offline deterministic evaluator + opt-in `--live` probe)
- `package.json` (`eval:baseline` script)

## Constraints and exclusions

- Do not call Gemini or DeepSeek APIs during default baseline evaluation.
- Do not modify `public/data/articles/` or production prompts.
- Do not introduce any external NLP runtime dependency in this story.

## Verification

- Ran `npm run eval:baseline` twice consecutively offline (`0` LLM calls); both runs emitted identical deterministic metrics to `.cache/eval/baseline-report.v1.json`:
  - **Corpus**: `4` articles (`0239f2bc0be6`, `1b1d381023dd`, `8f2ac083ed6c`, `0aeedcd97e61`), `28` sentences (`26` annotated), `69` grammar annotations, `32` vocabulary items.
  - **2-sentence explanation format compliance**: `100.0%` (`69/69`).
  - **Structural findings**: `9` total (`7` legacy `finnishFeature` tag-leaks in `0aeedcd97e61`, `2` split-space `...` span mismatches in `1b1d381023dd` `sent-0:s2` and `sent-4:s2`).
  - **Grammar annotation pass rate**: `66/69 (95.7%)` with `3` contradictions (`0239f2bc0be6-sent-3:s1` `aggressionsa` falsely labeled `Partitiivi`, `0239f2bc0be6-sent-3:s2` `kaikki aggressiiviset toimet ... kohtaan` falsely labeled `Partitiivi`, `8f2ac083ed6c-sent-4:s2` `hurjat tehopisteet 29+37=66` falsely labeled `Partitiivi` with plural lemma `"tehopisteet"`).
  - **Vocabulary pass rate**: `28/32 (87.5%)` with `4` contradictions (`0239f2bc0be6-vocab-3` `avaudu` falsely marked `(passiivi)`, `0239f2bc0be6-vocab-5` `aggressionsa` falsely marked `part.`, `8f2ac083ed6c-vocab-4` `tehopisteet` falsely marked `mon. nominatiivi/partitiivi`, `8f2ac083ed6c-vocab-5` `purkaneensa` falsely marked `(3. infinitiivi)`).
- Known baseline limitation: `AiProviderPool` does not expose prompt/output token counts or USD cost, so opt-in `--live` mode records latency and structural pass only.
- Verified `npm run lint` (`tsc --noEmit`) and `npm run build` pass cleanly and `dist/` contains no evaluation fixtures or reports.
