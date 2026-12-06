# Kieli & Lehti

A Finnish news reader and grammar study workbench powered by **Yle Uutiset** and **Ilta-Sanomat**, static-verified plain-language grammar notes, beginner word guides, browser-local Finnish speech synthesis, and spaced-repetition flashcards.

---

## Architecture Overview

Kieli & Lehti separates **offline/scheduled AI news analysis** from **fast edge delivery** so learners get instant page loads without live LLM latency on page views:

```text
  [ Yle Uutiset & Ilta-Sanomat RSS / HTML ]
                     │
                     ▼
  [ Ingestion & AI Pipeline (server/) ]
   • Deduplicate GUIDs via Worker internal API
   • Split full articles into sentences & 5-sentence chunks
   • AiProviderPool failover: Gemini -> Gemini Lite -> DeepSeek
   • Materialize aligned segments + static grammar repair/validation
                     │
                     │  POST /internal/publish (Bearer secret)
                     ▼
  [ Cloudflare Edge (worker/ + D1 + Cache) ]
   • D1 metadata + FTS5 full-text index (articles, articles_fts)
   • Gzipped JSON payloads (D1 article_payloads / optional R2 bucket)
   • Cache-Tag invalidation (edition-feed, article-<id>)
                     │
         ┌───────────┴───────────┐
         ▼                       ▼
  [ Cloudflare Worker ]   [ Local Dev / Proxy (server.ts) ]
   • SSR HTML hydration    • Express + Vite SPA middleware
   • /api/edition (ETag)   • TTL-cached proxy to Worker API
   • /api/articles/:id
   • /robots.txt, /sitemap*.xml
         └───────────┬───────────┘
                     ▼
  [ React + TypeScript + Tailwind SPA (src/) ]
   • Edition list (source filter, FTS search, URL state)
   • Parallel Reader + Linguistic Margin Rail + Word Lookup
   • Finnish TTS (Web Speech API) & localStorage SRS Flashcard Deck
```

---

## Core Flows

### 1. News Ingestion, Chunking & Static Grammar Verification (`server/`)

Triggered via `npm run update-news` (or scheduled 3x daily in `.github/workflows/update-news.yml`):

1. **Deduplication & Fetch (`server/services/editionUpdater.ts`, `server/sources/`)**:
   - Loads recent GUIDs from Cloudflare D1 (`/internal/latest-guids` and `/internal/check-guids`).
   - Fetches RSS feeds and extracts full clean body paragraphs from **Yle Uutiset** and **Ilta-Sanomat** HTML (`__NEXT_DATA__`), skipping sidebars, factboxes, blockquotes, and lists.
2. **Batching & Chunking (`server/ai/linguisticAnalyzer.ts`)**:
   - Packs short articles up to sentence/batch budgets (`MAX_SENTENCES_PER_BATCH = 6`).
   - Splits long articles (`> 7` sentences) into `5`-sentence chunks so model outputs stay reliable and complete.
3. **Resilient AI Pool (`server/ai/providerPool.ts`, `server/ai/providers/`)**:
   - Executes JSON-schema requests through a prioritized pool (`gemini-4-hydrogen` → `gemini-3.1-flash-lite` → `deepseek-flash`).
   - Enforces free-tier RPM spacing, transient error cooldowns, group disablement on invalid auth/daily quota, sanitized error logging (redacting query keys/tokens), and optional `GITHUB_STEP_SUMMARY` tables.
4. **Alignment & Static Grammar Repair (`server/ai/articleMaterializer.ts`, `server/ai/staticGrammarValidator.ts`, `src/utils/grammarAnnotationRepair.ts`)**:
   - Re-aligns Finnish spans and translation segments (`en`, `ru`), ensures zero unannotated substantive sentences, strips CEFR/textbook jargon from beginner-facing notes, attaches canonical `ruleIds`, and repairs label/explanation contradictions (e.g. `kieltolause`, `omistusliite`, `ablatiivi`, `elatiivi`, `liitepartikkeli`).
5. **Maintenance & Backfill CLIs**:
   - `npm run reanalyze-sparse` (`server/services/sparseReanalyzer.ts`): re-analyzes archived articles with low span coverage, zero-note substantive sentences, or repaired contradictions.
   - `npm run refresh-incomplete` (`server/services/incompleteRefresher.ts`): checks source URLs and backfills truncated articles.
   - `npm run simplify-explanations` (`server/services/explanationSimplifier.ts`): rewrites archived grammar notes into plain 2-sentence explanations.

### 2. Edge Storage, SSR Hydration & Caching (`worker/`)

All runtime HTTP traffic in production runs through the Cloudflare Worker (`worker/index.ts`) backed by D1 (`migrations/`):

- **Internal Ingestion (`worker/routes/internalApi.ts`)**:
  - Protected endpoints (`/internal/check-guids`, `/internal/latest-guids`, `/internal/latest`, `/internal/publish`) verify the Bearer token using SHA-256 digests and `crypto.subtle.timingSafeEqual` (`worker/auth.ts`).
  - `/internal/publish` sanitizes and validates every article via shared `src/utils/articleSchema.ts`, stores gzipped JSON in `article_payloads` (or R2 if `ARTICLES_BUCKET` is bound), updates `articles` + `articles_fts`, and purges matching `Cache-Tag` entries.
- **Public API (`worker/routes/publicApi.ts`, `worker/editionCache.ts`)**:
  - `GET /api/edition` queries D1 (`LIMIT`, pagination, source filter, FTS5 `MATCH`), computes a deterministic SHA-256 `ETag`, and supports `304 Not Modified` via `If-None-Match`.
  - `GET /api/articles/:id` serves immutable long-lived cache headers when `?v=<revision|contentHash>` matches the current revision.
- **SSR Document Hydration & SEO (`worker/routes/seoRoutes.ts`, `worker/htmlHydrator.ts`, `worker/seo.ts`)**:
  - Requests for `/` or `/index.html` fetch the built SPA shell from `env.ASSETS`, preload the requested edition page and/or article from D1, and inject `__INITIAL_DATA__`, `<title>`, canonical links, and OpenGraph tags via `HTMLRewriter`.
  - Generates `/robots.txt`, `/sitemap.xml`, and paginated `/sitemap-<n>.xml` dynamically from D1.

### 3. Local Development Server (`server.ts`)

Running `npm run dev` starts Express on port `3000` (`server.ts`):
- Mounts `registerCloudflareProxyRoutes` (`server/proxy/cloudflareProxyRoutes.ts`) to proxy `/api/edition`, `/api/articles/:id`, `/sitemap*.xml`, and `/robots.txt` to `CLOUDFLARE_PUBLISH_URL` with rate limiting and a bounded in-memory TTL cache (`server/proxy/ttlCache.ts`).
- Mounts Vite middleware in development (or serves static `dist/` assets in production).

### 4. Frontend Learning Experience (`src/`)

- **Hydration & Read-Time Resilience (`src/hooks/useArticleArchive.ts`, `src/utils/archiveClient.ts`)**:
  - Boots immediately from `__INITIAL_DATA__` when present, silently revalidates stale edition lists on tab focus/view switch, and runs `sanitizeArticleDocument` at read time so older archived records automatically benefit from annotation repair rules.
- **Reader & Beginner Support (`src/components/ParallelReader.tsx`, `src/hooks/usePlainWordLookup.ts`)**:
  - Syncs hovered/locked grammar spans between Finnish text and translations (`en`, `ru`, or `FI Only` / `Suomi` immersion).
  - Supports **Syllables (`ta·vu·tus`)** mode (`src/utils/finnishSyllables.ts`), click-to-inspect **Word Guide** lookups on plain words (`src/data/beginnerStarterData.ts`), and Finnish TTS read-aloud (`src/hooks/useFinnishSpeech.ts` using browser `window.speechSynthesis` with `fi-FI` voice selection and `1x` / `0.75x` toggle).
- **Linguistic Margin Rail (`src/components/LinguisticMarginRail.tsx`, `src/components/margin/`)**:
  - Displays morpheme stem/ending splits (`src/utils/morphemeSplitter.ts`), in-article occurrences (`Also in this article`), interactive Finnish-only recall quizzes (`src/utils/recallChallengeBuilder.ts`), and static scope/rule guides (`src/data/grammarScopeRules.ts`, `9` scopes / `33` trilingual rules).
- **Lexicon & Spaced-Repetition Deck (`src/components/LexiconView.tsx`, `src/hooks/useSavedDeck.ts`)**:
  - Stores bookmarked vocabulary and grammar items in `localStorage` (`src/utils/savedDeckStorage.ts`), includes a **10-card Starter Core Pack** for absolute beginners, and schedules reviews using `Again / Good / Easy` intervals.

---

## Project Structure

```text
├── server.ts                          # Express bootstrap + Vite/static middleware
├── wrangler.jsonc                     # Cloudflare Workers, D1, cache & asset config
├── migrations/                        # Cloudflare D1 SQL schema & FTS5 setup
├── server/
│   ├── ai/                            # Prompts, schemas, alignment, validation & provider pool
│   │   └── providers/                 # Gemini, DeepSeek, error classification & diagnostics
│   ├── cli/                           # CLI entry points (update, simplify, reanalyze, refresh, backfill)
│   ├── config/                        # Server runtime config from environment variables
│   ├── eval/                          # Static schema, highlighter, pipeline & archive checks
│   │   └── suites/                    # Focused evaluation test suites
│   ├── proxy/                         # TTL cache and Cloudflare proxy route handlers
│   ├── repositories/                  # Local FS repo, archive pool & Cloudflare publisher client
│   ├── services/                      # Edition updater, sparse reanalyzer, incomplete refresher, simplifier
│   └── sources/                       # Yle Uutiset & Ilta-Sanomat RSS/HTML extractors
├── worker/
│   ├── index.ts                       # Worker HTTP fetch router
│   ├── auth.ts                        # Constant-time Bearer verification
│   ├── d1Archive.ts                   # D1 / FTS5 queries, R2/D1 payload storage & publish batching
│   ├── editionCache.ts                # Edition Cache-Control, ETag & If-None-Match helpers
│   ├── htmlHydrator.ts                # HTMLRewriter SSR metadata & __INITIAL_DATA__ injection
│   ├── payloadStore.ts                # Gzipped JSON storage abstraction (R2 / D1 fallback)
│   ├── seo.ts                         # robots.txt & sitemap XML builders
│   └── routes/                        # Public API, internal ingestion & SEO/SSR handlers
├── src/
│   ├── App.tsx                        # Top-level view & modal composer
│   ├── components/                    # UI views & subcomponents (common/, edition/, lexicon/, margin/, reader/)
│   ├── data/                          # Static grammar scopes/examples, beginner starter data, highlighter lexicon
│   ├── hooks/                         # Route, archive, filter, grammar selection, word lookup, TTS, saved deck
│   ├── i18n/                          # Finnish, English & Russian interface localization
│   ├── types/                         # Shared linguistic, API, flashcard & navigation types
│   └── utils/                         # Schema validation/repair, morpheme split, highlighter, SRS, URL sync
└── .github/workflows/                 # CI/CD workflows (deploy-cloudflare.yml, update-news.yml)
```

---

## Configuration & Secrets

Secrets and deployment values are read from environment variables or CI/platform secret stores—never commit credentials, API keys, or tokens into source control. See `.env.example` for local templates.

| Variable / Secret Name | Where Used | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | `server/` AI pipeline | Primary Gemini provider key (`gemini-4-hydrogen` / `gemini-3.1-flash-lite`) |
| `DEEPSEEK_API_KEY` | `server/` AI pipeline | Optional backup failover key (`deepseek-flash`) |
| `CLOUDFLARE_PUBLISH_URL` | `server.ts`, `server/` CLIs | Base URL of the deployed Worker for proxy reads and `/internal/*` publishing |
| `CLOUDFLARE_PUBLISH_SECRET` | `server/` CLIs | Bearer secret sent to Worker `/internal/*` endpoints |
| `PUBLISH_SECRET` | Cloudflare Worker secret | Worker-side secret configured via `wrangler secret put PUBLISH_SECRET` |
| `ARCHIVE_TARGET` | `server/` CLIs | Persistence mode: `cloudflare` (default), `fs`, or `both` |
| `CLOUDFLARE_API_TOKEN` | GitHub Actions (`deploy-cloudflare.yml`) | Wrangler permission to apply D1 migrations and deploy Worker assets |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions (`deploy-cloudflare.yml`) | Target Cloudflare account for Wrangler deployments |

---

## Development & Verification

```bash
npm install
npm run dev                  # Local Express + Vite server on port 3000
npm run lint                 # TypeScript checks for app, server, and Cloudflare Worker
npm run build                # Production Vite SPA build -> dist/
npm run eval:schema          # Static grammar rules, highlighter, pipeline & archive validation
npm run update-news          # Fetch new Yle/IS stories, analyze & publish
npm run reanalyze-sparse     # Re-analyze archived articles with sparse/repaired annotations
npm run refresh-incomplete   # Re-fetch and backfill truncated articles from source URLs
npm run cf:migrate:remote    # Apply D1 migrations remotely
npm run cf:deploy            # Build frontend and deploy Worker + Static Assets
```
