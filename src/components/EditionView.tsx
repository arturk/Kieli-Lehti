import { Layers, Search } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import type {
  EditionPageResponse,
  EditionSourceFilter,
} from "../types/archiveApi";
import { getVisibleTargetLanguages } from "../types/linguistics";
import { PaginationBar } from "./common/PaginationBar";
import { TranslationToggle } from "./common/TranslationToggle";
import { EditionArticleCard } from "./edition/EditionArticleCard";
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
  onOpenFlashcards: () => void;
  savedCardCount: number;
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
  onOpenFlashcards,
  savedCardCount,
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
              {(
                [
                  {
                    value: "all" as const,
                    label: t(messages.edition.allSources, {
                      count: totalArchiveCount,
                    }),
                  },
                  {
                    value: "Yle Uutiset" as const,
                    label: `Yle Uutiset (${yleCount})`,
                  },
                  {
                    value: "Ilta-Sanomat" as const,
                    label: `Ilta-Sanomat (${isCount})`,
                  },
                ]
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onChangeSourceFilter(option.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    sourceFilter === option.value
                      ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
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

            <button
              type="button"
              onClick={onOpenFlashcards}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
              <span>{messages.nav.flashcardsLabel}</span>
              <span className="font-mono-code text-[11px] text-[var(--ink-muted)] tabular-nums">
                · {savedCardCount} + 33
              </span>
            </button>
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
              const isLeadStory =
                edition.page === 1 && !hasActiveFilter && idx === 0;
              return (
                <EditionArticleCard
                  key={item.id}
                  item={item}
                  storyNumber={(edition.page - 1) * edition.limit + idx + 1}
                  isLead={isLeadStory}
                  isCurrent={item.id === selectedArticleId}
                  visibleLangs={visibleLangs}
                  onOpenArticle={onOpenArticle}
                  onOpenLexicon={onOpenLexicon}
                />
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
