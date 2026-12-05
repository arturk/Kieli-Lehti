import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import type {
  EditionPageResponse,
  EditionSourceFilter,
} from "../types/archiveApi";
import {
  getVisibleTargetLanguages,
  toSafeExternalUrl,
} from "../types/linguistics";
import { PaginationBar } from "./common/PaginationBar";
import { TranslationToggle } from "./common/TranslationToggle";
import { OnboardingBanner } from "./GuideSection";

interface EditionViewProps {
  edition: EditionPageResponse;
  selectedArticleId: string;
  sourceFilter: EditionSourceFilter;
  searchQuery: string;
  isFetchingEdition: boolean;
  onChangePage: (page: number) => void;
  onChangeSourceFilter: (source: EditionSourceFilter) => void;
  onChangeSearchQuery: (query: string) => void;
  onResetFilters: () => void;
  showTranslations: boolean;
  onChangeShowTranslations: (show: boolean) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenLexicon: (articleId: string) => void;
  showOnboarding: boolean;
  onDismissOnboarding: () => void;
}

export function EditionView({
  edition,
  selectedArticleId,
  sourceFilter,
  searchQuery,
  isFetchingEdition,
  onChangePage,
  onChangeSourceFilter,
  onChangeSearchQuery,
  onResetFilters,
  showTranslations,
  onChangeShowTranslations,
  onOpenArticle,
  onOpenLexicon,
  showOnboarding,
  onDismissOnboarding,
}: EditionViewProps) {
  const { locale, messages, t, plural, formatDate } = useI18n();
  const visibleLangs = getVisibleTargetLanguages(locale, showTranslations);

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

  const pastDaysSegment =
    edition.retentionDays > 0
      ? t(messages.edition.pastDaysSegment, {
          count: edition.retentionDays,
          unit: plural(edition.retentionDays, messages.edition.plurals.day),
        })
      : "";

  const totalArchiveCount = edition.sourceCounts.all;
  const yleCount = edition.sourceCounts["Yle Uutiset"];
  const isCount = edition.sourceCounts["Ilta-Sanomat"];

  const summaryLine = t(messages.edition.summaryStats, {
    count: totalArchiveCount,
    unit: plural(totalArchiveCount, messages.edition.plurals.article),
    pastDays: pastDaysSegment,
    updated: t(messages.edition.updatedLabel, {
      date: formatDate(edition.updatedAt),
    }),
  });

  const startItem =
    edition.totalItems === 0 ? 0 : (edition.page - 1) * edition.limit + 1;
  const endItem =
    edition.totalItems === 0
      ? 0
      : Math.min(startItem + edition.items.length - 1, edition.totalItems);

  const hasActiveFilter =
    sourceFilter !== "all" || searchQuery.trim().length > 0;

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
                onClick={() => onChangeSourceFilter("all")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  sourceFilter === "all"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {t(messages.edition.allSources, { count: totalArchiveCount })}
              </button>
              <button
                type="button"
                onClick={() => onChangeSourceFilter("Yle Uutiset")}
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
                onClick={() => onChangeSourceFilter("Ilta-Sanomat")}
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
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder={messages.edition.searchPlaceholder}
                className="w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <TranslationToggle
              showTranslations={showTranslations}
              onChange={onChangeShowTranslations}
            />
          </div>
        </div>
      </div>

      {showOnboarding && <OnboardingBanner onDismiss={onDismissOnboarding} />}

      {edition.items.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
          <p>{messages.edition.noMatchingArticles}</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-md border border-[var(--hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap hover:bg-[var(--bg-canvas)] transition-colors cursor-pointer"
            >
              {messages.edition.clearFilters}
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            className={`divide-y divide-[var(--hairline)] transition-opacity duration-150 ${
              isFetchingEdition ? "opacity-60" : "opacity-100"
            }`}
          >
            {edition.items.map((item, idx) => {
              const isCurrent = item.id === selectedArticleId;
              const storyNumber =
                (edition.page - 1) * edition.limit + idx + 1;
              const safeUrl = toSafeExternalUrl(item.url);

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
                      {t(messages.edition.minRead, {
                        minutes: item.readingMinutes,
                      })}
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

                  {visibleLangs.map((lang) => (
                    <p
                      key={lang}
                      className="mt-1.5 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed"
                    >
                      {item.titleTranslations[lang]}
                    </p>
                  ))}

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

                    <div className="flex flex-wrap items-center gap-2.5">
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
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={safeUrl}
                          aria-label={t(messages.edition.openOriginalAria, {
                            source: item.source,
                          })}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors duration-150"
                        >
                          <span>{messages.reader.original}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  {safeUrl && (
                    <div className="mt-2.5 flex items-baseline gap-1.5 min-w-0 text-[11px] text-[var(--ink-muted)]">
                      <span className="whitespace-nowrap shrink-0">
                        {messages.reader.originalUrlLabel}
                      </span>
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 truncate font-mono-code text-[var(--ink-secondary)] underline decoration-[var(--hairline)] underline-offset-2 hover:text-[var(--accent-lapis)] hover:decoration-[var(--accent-lapis)] transition-colors duration-150"
                      >
                        {safeUrl}
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <PaginationBar
            currentPage={edition.page}
            totalPages={edition.totalPages}
            totalItems={edition.totalItems}
            startItem={startItem}
            endItem={endItem}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
}
