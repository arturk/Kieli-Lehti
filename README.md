# Kieli & Lehti

A Finnish news reader and grammar study workbench powered by live **Yle Uutiset** and **Ilta-Sanomat** feeds, static-verified plain-language grammar notes, and browser-local spaced-repetition flashcards.

## How to Use the Site

1. **Unified Site & Translation Language**
   - Use the language switcher in the top bar (**Suomi**, **English**, **Русский**) to choose one language for both the interface and news translations.
   - Selecting **English** shows English UI and English translations; selecting **Русский** shows Russian UI and Russian translations; selecting **Suomi** puts the interface in Finnish for pure Finnish immersion.

2. **Toggle Translations On or Read Finnish Only (`FI Only`)**
   - In **English** or **Russian** mode, use the **Translation** toggle (**On** / **FI Only**) in the Edition list, Reader, or Lexicon to hide translations and read pure Finnish.
   - While in `FI Only` (or `Suomi`) mode, you can still click **Reveal translation** under any individual sentence, **Reveal translation & note** in the Grammar Note margin, or **Reveal gloss & translation** on any lexicon row.

3. **Inspect Grammar Patterns in Context**
   - **Hover** any underlined Finnish phrase (color- and underline-coded by grammar scope) to highlight its matching counterpart in the translation.
   - **Click** a phrase to lock the **Grammar Note** in the margin rail, view animated stem/ending splits, inspect plain-language scope rules (`When used`, `How it is formed`, and contrasting forms), and jump to matching patterns across the same article (`Also in this article`).

4. **Save Cards & Practice Active Recall**
   - Bookmark vocabulary entries from the **Article Lexicon** or grammar phrases from the **Grammar Note** margin rail into your browser-local deck (`localStorage`).
   - Open **Saved** in the top bar (or switch to **Saved Deck** inside the Lexicon) to drill active-recall ending/pattern prompts and schedule reviews with **Again / Good / Easy** intervals and **Due / All / Mastered** filters.

## Project Structure

- `src/` — React + TypeScript + Tailwind CSS frontend (Edition list, Parallel Reader, Linguistic Margin Rail, Lexicon & Saved Flashcard Deck)
- `server/` — News RSS ingestion (`yle`, `iltasanomat`), linguistic alignment & Gemini analysis pipeline, static grammar rule checks, and schema evaluation
- `public/data/` — Static JSON archive (`index.json` and `articles/*.json`) containing Finnish text, aligned English and Russian translations, and grammar/vocabulary annotations
- `.github/workflows/` — Scheduled news archive updates (`update-news.yml`) and static deployment (`deploy-pages.yml`)

## Development & Verification

```bash
npm install
npm run dev          # Local server with Vite on port 3000
npm run lint         # TypeScript check (tsc --noEmit)
npm run build        # Production bundle (vite build)
npm run eval:schema  # Static grammar catalog, morpheme, recall & archive validation
```
