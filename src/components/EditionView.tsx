import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";
import {
  toSafeExternalUrl,
  type EditionIndex,
  type NewsSource,
} from "../types/linguistics";

interface EditionViewProps {
  index: EditionIndex;
  selectedArticleId: string;
  onOpenArticle: (articleId: string) => void;
  onOpenLexicon: (articleId: string) => void;
}

function formatDateFi(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function EditionView({
  index,
  selectedArticleId,
  onOpenArticle,
  onOpenLexicon,
}: EditionViewProps) {
  const [sourceFilter, setSourceFilter] = useState<"all" | NewsSource>("all");
  const [query, setQuery] = useState("");

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return index.items.filter((item) => {
      if (sourceFilter !== "all" && item.source !== sourceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.titleFi.toLowerCase().includes(q) ||
        item.titleTranslations.en.toLowerCase().includes(q) ||
        item.titleTranslations.ru.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
      );
    });
  }, [index.items, sourceFilter, query]);

  const yleCount = index.items.filter((a) => a.source === "Yle Uutiset").length;
  const isCount = index.items.filter((a) => a.source === "Ilta-Sanomat").length;

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-10">
      <div className="border-b border-[var(--hairline)] pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Trilingual Reading Archive · Finnish → English → Russian
            </p>
            <h1 className="mt-2 font-serif-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
              Prepared Finnish Articles
            </h1>
          </div>
          <div className="text-xs text-[var(--ink-muted)] font-mono-code">
            {index.items.length} articles ·{" "}
            {index.retentionDays > 0 ? `past ${index.retentionDays} days · ` : ""}updated{" "}
            {formatDateFi(index.updatedAt)}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div
            role="group"
            aria-label="Filter articles by source"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setSourceFilter("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sourceFilter === "all"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              All Sources ({index.items.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter("Yle Uutiset")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sourceFilter === "Yle Uutiset"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Yle Uutiset ({yleCount})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter("Ilta-Sanomat")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sourceFilter === "Ilta-Sanomat"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              Ilta-Sanomat ({isCount})
            </button>
          </div>

          <label className="relative block w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter headlines or section..."
              className="w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
            />
          </label>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
          No prepared articles match your filter.
        </div>
      ) : (
        <div className="divide-y divide-[var(--hairline)]">
          {filteredItems.map((item, idx) => {
            const isCurrent = item.id === selectedArticleId;

            return (
              <article key={item.id} className="py-7">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="font-mono-code">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--ink-secondary)]">
                    {item.source}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.section}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-code">
                    {formatDateFi(item.publishedAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-code">
                    {item.readingMinutes} min read
                  </span>
                </div>

                <h2 className="mt-2 font-serif-editorial text-2xl font-semibold leading-snug text-[var(--ink-primary)] [text-wrap:balance]">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(item.id)}
                    className="text-left hover:text-[var(--accent-lapis)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
                  >
                    {item.titleFi}
                  </button>
                </h2>

                <p className="mt-1.5 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed">
                  {item.titleTranslations.en}
                </p>
                <p className="mt-0.5 font-serif-editorial text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                  {item.titleTranslations.ru}
                </p>

                <p className="mt-3 max-w-[75ch] text-sm text-[var(--ink-secondary)] leading-relaxed line-clamp-2">
                  {item.leadFi}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-code">
                    <span>{item.sentenceCount} sentences</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.annotationCount} grammar links</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.vocabularyCount} lexicon items</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenLexicon(item.id)}
                      className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
                    >
                      Lexicon
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenArticle(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                        isCurrent
                          ? "bg-[var(--ink-primary)] text-white"
                          : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-white"
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isCurrent ? "Continue Reading" : "Open in Reader"}</span>
                    </button>
                    {(() => {
                      const safeUrl = toSafeExternalUrl(item.url);
                      if (!safeUrl) return null;
                      return (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open original article on ${item.source}`}
                          className="inline-flex items-center text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      );
                    })()}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
