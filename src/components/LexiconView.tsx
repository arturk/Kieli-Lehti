import { BookOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AnalyzedArticle,
  ArticleSummary,
  VocabEntry,
} from "../types/linguistics";

interface LexiconViewProps {
  items: ArticleSummary[];
  activeArticle: AnalyzedArticle;
  loadedArticles: AnalyzedArticle[];
  isLoadingAll: boolean;
  onSelectArticle: (id: string) => void;
  onRequestLoadAll: () => void;
  onOpenReader: () => void;
}

interface ScopedVocabRow extends VocabEntry {
  sourceLabel: string;
}

export function LexiconView({
  items,
  activeArticle,
  loadedArticles,
  isLoadingAll,
  onSelectArticle,
  onRequestLoadAll,
  onOpenReader,
}: LexiconViewProps) {
  const [scope, setScope] = useState<"article" | "edition">("article");
  const [query, setQuery] = useState("");

  const totalVocabCount = items.reduce((s, i) => s + i.vocabularyCount, 0);

  const rows: ScopedVocabRow[] = useMemo(() => {
    const sourceList = scope === "article" ? [activeArticle] : loadedArticles;
    const allRows: ScopedVocabRow[] = [];
    for (const art of sourceList) {
      for (const entry of art.vocabulary) {
        allRows.push({
          ...entry,
          sourceLabel: art.source === "Yle Uutiset" ? "Yle" : "IS",
        });
      }
    }

    const q = query.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.lemma.toLowerCase().includes(q) ||
        r.formInArticle.toLowerCase().includes(q) ||
        r.glosses.en.toLowerCase().includes(q) ||
        r.glosses.ru.toLowerCase().includes(q) ||
        r.partOfSpeech.toLowerCase().includes(q)
    );
  }, [scope, activeArticle, loadedArticles, query]);

  const handleScopeChange = (nextScope: "article" | "edition") => {
    setScope(nextScope);
    if (nextScope === "edition") {
      onRequestLoadAll();
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--hairline)] pb-6">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Contextual Glossary · B1–B2 Vocabulary
          </p>
          <h1 className="mt-2 font-serif-editorial text-3xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
            {scope === "article" ? activeArticle.titleFi : "Full Archive Lexicon"}
          </h1>
          {scope === "article" && (
            <p className="mt-1 font-serif-editorial text-sm text-[var(--ink-secondary)]">
              {activeArticle.titleTranslations.en} · {activeArticle.titleTranslations.ru}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenReader}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--ink-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity duration-150 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Reader</span>
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Lexicon scope"
            className="flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => handleScopeChange("article")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                scope === "article"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              This Article ({activeArticle.vocabulary.length})
            </button>
            <button
              type="button"
              onClick={() => handleScopeChange("edition")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                scope === "edition"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              All Articles ({totalVocabCount})
            </button>
          </div>

          {scope === "article" && (
            <select
              aria-label="Select article"
              value={activeArticle.id}
              onChange={(e) => onSelectArticle(e.target.value)}
              className="max-w-[340px] rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              {items.map((a, idx) => (
                <option key={a.id} value={a.id}>
                  {String(idx + 1).padStart(2, "0")}. {a.source} — {a.titleFi}
                </option>
              ))}
            </select>
          )}
        </div>

        <label className="relative block w-full sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter lemma, English, or Russian gloss..."
            className="w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
          />
        </label>
      </div>

      {isLoadingAll && scope === "edition" && (
        <p className="mt-4 text-xs text-[var(--ink-muted)]">
          Loading vocabulary across remaining prepared article files...
        </p>
      )}

      {rows.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
          No vocabulary entries match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--hairline)] bg-[var(--bg-surface)]/70 text-[11px] font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
                <th className="px-4 py-3 font-mono-code w-12">#</th>
                <th className="px-4 py-3">Lemma &amp; Article Form</th>
                <th className="px-4 py-3">Morphology</th>
                <th className="px-4 py-3">English &amp; Russian Glosses</th>
                <th className="px-4 py-3">Trilingual Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)] text-sm">
              {rows.map((row, idx) => (
                <tr key={row.id} className="align-top hover:bg-[var(--bg-canvas)]/70">
                  <td className="px-4 py-4 font-mono-code text-xs text-[var(--ink-muted)]">
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-4 min-w-[175px]">
                    <div className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
                      {row.lemma}
                    </div>
                    {row.formInArticle !== row.lemma && (
                      <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        In text:{" "}
                        <span className="font-medium text-[var(--ink-primary)]">
                          {row.formInArticle}
                        </span>
                      </div>
                    )}
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {row.partOfSpeech}
                      {scope === "edition" ? ` · ${row.sourceLabel}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-4 min-w-[175px] text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {row.morphologyNote}
                  </td>
                  <td className="px-4 py-4 min-w-[200px] space-y-1">
                    <div className="font-serif-editorial text-base font-medium text-[var(--ink-primary)]">
                      {row.glosses.en}
                    </div>
                    <div className="font-serif-editorial text-sm text-[var(--ink-secondary)]">
                      {row.glosses.ru}
                    </div>
                  </td>
                  <td className="px-4 py-4 min-w-[290px] space-y-1.5">
                    <p className="font-serif-editorial text-sm leading-relaxed text-[var(--ink-primary)]">
                      {row.contextFi}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-primary)]/80">
                      <span className="font-mono-code text-[10px] text-[var(--ink-muted)] mr-1.5">
                        EN
                      </span>
                      {row.contextTranslations.en}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      <span className="font-mono-code text-[10px] text-[var(--ink-muted)] mr-1.5">
                        RU
                      </span>
                      {row.contextTranslations.ru}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
