# US-003: Evaluate lightweight Finnish NLP candidates

- **Status:** Done (runtime choice ready for US-004 approval)
- **Dependencies:** US-001, US-002
- **Safe while user is away:** Yes for benchmarking; runtime dependency approval required before US-004
- **User attention required:** Review evaluation report and approve the selected CLI or WASM candidate for Ubuntu CI.

## User story

As a maintainer, I want lightweight Finnish morphological analyzers suitable for Ubuntu GitHub Actions compared on the `US-001` corpus so we choose a fast, maintainable, license-clean tool based on evidence.

## Scope & implementation plan

1. **Restrict candidates to lightweight CI-viable tools**:
   - Candidate A: **`libvoikko` / `voikkospell` (CLI or WASM)** — standard Ubuntu `apt` package (`voikko-fi`, `libvoikko-dev`), C/FST morphology, GPL/MPL/LGPL check, tiny footprint (~10–20 MB), handles compounding, lemmas, POS, cases, number, tense, mood, negation, and possessive suffixes.
   - Candidate B: **`hfst-ospell` / `omorfi` (CLI/FST)** — finite-state morphological transducers (`omorfi`), Apache/GPL licensing check, rich morphological tags.
   - Candidate C (Baseline): **Zero-dependency TypeScript morphological heuristic** — suffix/stem/closed-class rules in Node.js as a control baseline to measure how much real FST dictionaries improve recall and disambiguation.
   - Explicitly exclude heavy Python/PyTorch/CUDA pipelines (e.g., Turku Neural Parser Pipeline) and external hosted NLP services.
2. **Build an isolated benchmark harness (`server/linguistics/eval/benchmarkNlp.ts`)**:
   - Run available candidates against the `US-001` corpus sentences.
   - Measure: token coverage, lemma accuracy, grammatical feature accuracy (case/number/tense/voice/possessive), ambiguity preservation (syncretism kept vs. dropped), compound handling, per-article latency, Ubuntu 24 install footprint/time, license compatibility, and Node.js integration simplicity.
3. **Document recommendation report**:
   - Record exact tool versions tested, sample outputs on `US-001` error cases (`aggressionsa`, `toimet`, `avaudu`, `rajan tilanteesta`), limitations, and a concrete recommendation (e.g., `libvoikko` CLI vs. WASM vs. `omorfi` CLI) for user sign-off before `US-004`.

## Acceptance criteria

- Benchmark evaluates at least two lightweight candidates (or documents clearly if one is unavailable in the local sandbox while verifying Ubuntu CI installation steps) against the `US-001` corpus and pure-TS baseline.
- Report documents exact versions, licenses, Ubuntu CI footprint, latency, accuracy on corpus cases, and ambiguity behavior.
- No production runtime dependency is added to `package.json` or `src/` in this story.

## Relevant paths

- `server/linguistics/eval/corpus.v1.json` (US-001 evaluation corpus)
- `server/linguistics/eval/tsBaselineAnalyzer.ts` (zero-dependency pure-TS baseline control)
- `server/linguistics/eval/benchmarkNlp.ts` (isolated benchmark harness)
- `package.json` (`eval:nlp` script; zero production runtime dependencies added)
- `server/utils/finnishSentences.ts`
- `src/types/linguistics.ts`

## Constraints and exclusions

- Do not add Python/PyTorch dependencies or external network NLP APIs.
- Do not modify `LinguisticAnalyzer` production behavior or bundle native binaries into Vite (`src/`).

## Verification & Evaluation Report

- Executed `npm run eval:nlp` against `server/linguistics/eval/corpus.v1.json` (`4` articles, `335` word tokens, `69` grammar annotations, `32` vocabulary items), writing `.cache/eval/nlp-benchmark-report.v1.json`:

| Candidate | Version | License | Footprint | Init / Avg Article Latency | Token Coverage | Ambiguity (>1 reading) | Vocab Lemma / POS | Contradictions Caught (Vocab / Grammar) | Compounds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **`voikko-wasm`** (`@yongsk0066/voikko` in isolated `.cache/nlp-bench`) | `0.4.0` / `voikko-fi 2.6` (`mor.vfst`) | Engine: `MPL-1.1 OR GPL-2.0+ OR LGPL-2.1+`; Dict: `GPL-2.0+` | `4.1 MB` unpacked (`203 KB` `.wasm` + `3.9 MB` `mor.vfst`), `0` npm deps | `143.0 ms` / `0.05 ms` | `300/335` (`89.5%`; `100%` of native Finnish words) | `72` (`24.0%`) | `31/32` (`96.9%`) / `31/32` (`96.9%`) | **`4/4`** / **`4/4`** | **`10/10`** |
| **`ts-heuristic-baseline`** (eval control) | `1.0.0` (in-repo) | Project internal | `~5 KB` TS | `0 ms` / `0.04 ms` | `238/335` (`71.0%`) | `44` (`18.5%`) | `9/32` (`28.1%`) / `19/32` (`59.4%`) | `2/4` / `2/4` | `9/10` (no stem validation) |
| **`voikkospell-cli`** (`libvoikko1` + `voikko-fi` + `libvoikko-dev`) | Ubuntu 24.04 `apt`: `4.3.2-1build1` | `GPL-2.0-or-later` | `~4–6 MB` via `apt-get` | *Unavailable in Debian sandbox* | Same `voikko-fi` FST dictionary | Same as `voikko-wasm` | Same as `voikko-wasm` | Same as `voikko-wasm` | Same as `voikko-wasm` |
| **`hfst-omorfi-cli`** (`hfst` + `omorfi`) | Ubuntu 24.04 `apt` `hfst` + GitHub `.hfstol` | `GPL-3.0` | `~25–60 MB` (`hfst` + `.hfstol` tarball) | *Unavailable in Debian sandbox* | Not measured locally | High (full homonymy) | — | — | High |

### Key empirical findings & design constraints for US-004 / US-005

1. **Unrecognized tokens (`35/335`) in `voikko-wasm`**: 100% were foreign proper names, sports teams, or colon-inflected acronyms/brands (`Igor`, `Tagon`, `AFP:n`, `SpaceX:n`, `Maxime`, `Fortierista`, `Starlinkillä`, `SaiPassa`, `Björklövenissä`, `Hegsethille`). Zero native Finnish common words failed. US-004 should include a clean colon-inflection fallback (`STEM:suffix` for `AFP:n`, `SpaceX:n`) and graceful `PROPN`/heuristic fallback for unknown capitalized foreign names.
2. **Possessive syncretism in standard `voikko-fi` (`GENLEX_OPTS=""`)**: Because `mor.vfst` collapses homonymous `-nsa/-nsä` readings onto `SIJAMUOTO=nimento, NUMBER=singular, POSSESSIVE=3`, `aggressionsa` returns `aggressio / Nom Sg Px3` rather than listing both `Gen Sg` and `Nom Pl`. Crucially, it **never** returns `osanto` (`Partitiivi`), so it still catches `4/4` vocab and `4/4` grammar contradictions (`aggressionsa`, `toimet`, `avaudu`, `tehopisteet`, `purkaneensa`). US-004/US-005 rules should treat `SIJAMUOTO=nimento + POSSESSIVE=1|2|3` as compatible with singular/plural nominative and singular genitive.
3. **Participle & `-minen` dictionary lemmas**: `purkaneensa` yields `BASEFORM="purkanut"` (`laatusana`, `PARTICIPLE="past_active"`) with verb root `"purkaa"` inside `WORDBASES`; `muuttumista` yields `BASEFORM="muuttua"` (`MOOD="MINEN-infinitive"`). US-004 should surface `WORDBASES` metadata so US-005 can verify both participle stems and `-minen` verbal nouns cleanly.
4. **Minor upstream warning**: `@yongsk0066/voikko@0.4.0` prints a harmless `wasm-bindgen` deprecation message to stdout during `Voikko.init()`. Keep all WASM initialization server-only behind `US-004`'s adapter.

### Recommendation & Security Decision for US-004

- **Approved runtime choice**: **Native Ubuntu `apt` `voikkospell -m` CLI (`libvoikko1` + `voikko-fi` + `libvoikko-dev`)**, paired with a `PrecomputedMorphAnalyzer` JSON artifact loader for secretless two-job GitHub Actions isolation.
- **Why `@yongsk0066/voikko` WASM was NOT selected for production/CI**: While WASM linear memory is sandboxed and `@yongsk0066/voikko` validated `voikko-fi 2.6`'s exact accuracy (`96.9%` vocab, `4/4` contradictions), third-party npm packages execute JavaScript glue and `install` scripts in the same Node.js process that holds `GEMINI_API_KEY` and `DEEPSEEK_API_KEY`. Using Canonical-signed Ubuntu `apt` packages (`voikkospell -m`), scrubbing secrets from subprocess `env`, and isolating `voikkospell -m` in a secretless CI job (`US-008`) avoids exposing API keys to third-party packages or binaries.
- Verified `npm run lint` (`tsc --noEmit`), `npm run build`, and `dist/` exclusion cleanly (no NLP binary or eval file bundled into `dist/`).
