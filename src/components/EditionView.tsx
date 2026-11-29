import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  CEFR_LEVELS,
  getVisibleLanguages,
  toSafeExternalUrl,
  type CefrLevel,
  type EditionIndex,
  type NewsSource,
  type TranslationMode,
} from "../types/linguistics";
import { getArticleCefrLevel } from "../utils/difficulty";
import { paginateItems } from "../utils/pagination";
import { PaginationBar } from "./common/PaginationBar";
import { TranslationModeToggle } from "./common/TranslationModeToggle";

const STORIES_PER_PAGE = 10;

interface EditionViewProps {
  index: EditionIndex;
  selectedArticleId: string;
  currentPage: number;
  onChangePage: (page: number) => void;
  translationMode: TranslationMode;
  onChangeTranslationMode: (mode: TranslationMode) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenLexicon: (articleId: string) => void;
}

export function EditionView({
  index,
  selectedArticleId,
  currentPage,
  onChangePage,
  translationMode,
  onChangeTranslationMode,
  onOpenArticle,
  onOpenLexicon,
}: EditionViewProps) {
  const { messages, t, plural, formatDate } = useI18n();
  const [sourceFilter, setSourceFilter] = useState<"all" | NewsSource>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | CefrLevel>("all");
  const [query, setQuery] = useState("");
  const visibleLangs = getVisibleLanguages(translationMode);

  const handleSourceFilterChange = (next: "all" | NewsSource) => {
    setSourceFilter(next);
    onChangePage(1);
  };

  const handleDifficultyFilterChange = (next: "all" | CefrLevel) => {
    setDifficultyFilter(next);
    onChangePage(1);
  };

  const handleQueryChange = (next: string) => {
    setQuery(next);
    onChangePage(1);
  };

  const handlePageChange = (nextPage: number) => {
    onChangePage(nextPage);
    if (typeof window !== "undefined") {
      const reducedMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  };

  const cefrById = useMemo(() => {
    const map = new Map<string, CefrLevel>();
    for (const item of index.items) {
      map.set(item.id, getArticleCefrLevel(item));
    }
    return map;
  }, [index.items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return index.items.filter((item) => {
      if (sourceFilter !== "all" && item.source !== sourceFilter) {
        return false;
      }
      if (difficultyFilter !== "all" && cefrById.get(item.id) !== difficultyFilter) {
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
  }, [index.items, sourceFilter, difficultyFilter, cefrById, query]);

  const pagination = useMemo(
    () => paginateItems(filteredItems, currentPage, STORIES_PER_PAGE),
    [filteredItems, currentPage]
  );

  const { yleCount, isCount } = useMemo(() => {
    let yle = 0;
    let is = 0;
    for (const item of index.items) {
      if (item.source === "Yle Uutiset") yle += 1;
      else if (item.source === "Ilta-Sanomat") is += 1;
    }
    return { yleCount: yle, isCount: is };
  }, [index.items]);

  const pastDaysSegment =
    index.retentionDays > 0
      ? t(messages.edition.pastDaysSegment, {
          count: index.retentionDays,
          unit: plural(index.retentionDays, messages.edition.plurals.day),
        })
      : "";

  const summaryLine = t(messages.edition.summaryStats, {
    count: index.items.length,
    unit: plural(index.items.length, messages.edition.plurals.article),
    pastDays: pastDaysSegment,
    updated: t(messages.edition.updatedLabel, {
      date: formatDate(index.updatedAt),
    }),
  });

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-10">
      <div className="border-b border-[var(--hairline)] pb-6">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {messages.edition.kicker}
            </p>
            <h1 className="mt-2 font-serif-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
              {messages.edition.title}
            </h1>
          </div>
          <div className="text-xs text-[var(--ink-muted)] font-mono-code shrink-0 md:text-right">
            {summaryLine}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div
              role="group"
              aria-label={messages.edition.filterBySourceAria}
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 w-fit max-w-full"
            >
              <button
                type="button"
                onClick={() => handleSourceFilterChange("all")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  sourceFilter === "all"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {t(messages.edition.allSources, { count: index.items.length })}
              </button>
              <button
                type="button"
                onClick={() => handleSourceFilterChange("Yle Uutiset")}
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
                onClick={() => handleSourceFilterChange("Ilta-Sanomat")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  sourceFilter === "Ilta-Sanomat"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Ilta-Sanomat ({isCount})
              </button>
            </div>

            <label className="relative block w-full md:w-64 shrink-0">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder={messages.edition.searchPlaceholder}
                className="w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-[auto_auto] md:items-center md:justify-between">
            <TranslationModeToggle
              value={translationMode}
              onChange={onChangeTranslationMode}
            />

            <div
              role="group"
              aria-label={messages.edition.filterByDifficultyAria}
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 w-fit max-w-full"
            >
              <button
                type="button"
                onClick={() => handleDifficultyFilterChange("all")}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  difficultyFilter === "all"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {messages.edition.allLevels}
              </button>
              {CEFR_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  title={messages.edition.cefrTitles[level]}
                  onClick={() => handleDifficultyFilterChange(level)}
                  className={`rounded-md px-2.5 py-1.5 font-mono-code text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    difficultyFilter === level
                      ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
          {messages.edition.noMatchingArticles}
        </div>
      ) : (
        <>
          <div className="divide-y divide-[var(--hairline)]">
            {pagination.items.map((item, idx) => {
              const isCurrent = item.id === selectedArticleId;
              const cefr = cefrById.get(item.id) ?? "B2";
              const storyNumber =
                (pagination.currentPage - 1) * STORIES_PER_PAGE + idx + 1;

              return (
                <article key={item.id} className="py-7">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="font-mono-code tabular-nums">
                      {String(storyNumber).padStart(2, "0")}
                    </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--ink-secondary)]">
                    {item.source}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.section}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-code">
                    {formatDate(item.publishedAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-code">
                    {t(messages.edition.minRead, { minutes: item.readingMinutes })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className="font-mono-code font-medium text-[var(--ink-secondary)]"
                    title={messages.edition.cefrTitles[cefr]}
                  >
                    {cefr}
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

                {visibleLangs.includes("en") && (
                  <p className="mt-1.5 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed">
                    {item.titleTranslations.en}
                  </p>
                )}
                {visibleLangs.includes("ru") && (
                  <p className="mt-0.5 font-serif-editorial text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                    {item.titleTranslations.ru}
                  </p>
                )}

                <p className="mt-3 max-w-[75ch] text-sm text-[var(--ink-secondary)] leading-relaxed line-clamp-2">
                  {item.leadFi}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-code">
                    <span>
                      {t(messages.edition.sentencesCount, {
                        count: item.sentenceCount,
                        unit: plural(
                          item.sentenceCount,
                          messages.edition.plurals.sentence
                        ),
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t(messages.edition.grammarLinksCount, {
                        count: item.annotationCount,
                        unit: plural(
                          item.annotationCount,
                          messages.edition.plurals.grammarLink
                        ),
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t(messages.edition.lexiconItemsCount, {
                        count: item.vocabularyCount,
                        unit: plural(
                          item.vocabularyCount,
                          messages.edition.plurals.lexiconItem
                        ),
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenLexicon(item.id)}
                      className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
                    >
                      {messages.edition.lexiconButton}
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
                      <span>
                        {isCurrent
                          ? messages.edition.continueReading
                          : messages.edition.openInReader}
                      </span>
                    </button>
                    {(() => {
                      const safeUrl = toSafeExternalUrl(item.url);
                      if (!safeUrl) return null;
                      return (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t(messages.edition.openOriginalAria, {
                            source: item.source,
                          })}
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

          <PaginationBar
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startItem={pagination.startItem}
            endItem={pagination.endItem}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
}
