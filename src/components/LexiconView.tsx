import { BookOpen, ExternalLink, Layers, List, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  createStarterCoreDeckItems,
  STARTER_CORE_CARD_COUNT,
} from "../data/beginnerStarterData";
import { useI18n } from "../i18n/I18nContext";
import type {
  RecallRating,
  ReviewCardViewModel,
  SavedDeckItem,
} from "../types/flashcards";
import {
  getRevealTargetLanguages,
  getTargetLanguageForLocale,
  getVisibleTargetLanguages,
  toSafeExternalUrl,
  type AnalyzedArticle,
  type ArticleSummary,
  type VocabEntry,
} from "../types/linguistics";
import {
  filterSavedDeckItems,
  filterVocabEntries,
} from "../utils/articleFiltering";
import {
  savedItemToReviewCard,
  vocabEntryToReviewCard,
} from "../utils/flashcardMappers";
import { buildUrlForRoute } from "../utils/urlSync";
import { ArticleSelect } from "./common/ArticleSelect";
import { CopyLinkButton } from "./common/CopyLinkButton";
import { FlashcardReviewSurface } from "./common/FlashcardReviewSurface";
import { TranslationToggle } from "./common/TranslationToggle";
import { ArticleLexiconTable, SavedDeckTable } from "./lexicon/LexiconTables";

interface LexiconViewProps {
  items: ArticleSummary[];
  activeArticle: AnalyzedArticle;
  showTranslations: boolean;
  onChangeShowTranslations: (show: boolean) => void;
  onSelectArticle: (id: string) => void;
  onBackToList: () => void;
  onOpenReader: () => void;
  savedDeckItems: SavedDeckItem[];
  isItemSaved: (id: string) => boolean;
  onToggleSaveVocab: (article: AnalyzedArticle, entry: VocabEntry) => void;
  onToggleMastered: (id: string) => void;
  onRateCard: (id: string, rating: RecallRating) => void;
  onRemoveSavedItem: (id: string) => void;
  onClearSavedDeck: () => void;
  onAddStarterDeck?: (items: SavedDeckItem[]) => void;
}

export function LexiconView({
  items,
  activeArticle,
  showTranslations,
  onChangeShowTranslations,
  onSelectArticle,
  onBackToList,
  onOpenReader,
  savedDeckItems,
  isItemSaved,
  onToggleSaveVocab,
  onToggleMastered,
  onRateCard,
  onRemoveSavedItem,
  onClearSavedDeck,
  onAddStarterDeck,
}: LexiconViewProps) {
  const { locale, messages, t } = useI18n();
  const [scope, setScope] = useState<"article" | "saved">("article");
  const [query, setQuery] = useState("");
  const [revealedRowIds, setRevealedRowIds] = useState<Record<string, boolean>>(
    {}
  );
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const targetLang = getTargetLanguageForLocale(locale);
  const visibleLangs = getVisibleTargetLanguages(locale, showTranslations);
  const revealLangs = getRevealTargetLanguages(locale);
  const isFiOnly = visibleLangs.length === 0;

  useEffect(() => {
    setReviewIndex(0);
    setIsFlipped(false);
  }, [activeArticle.id, scope]);

  const starterItems = useMemo(() => createStarterCoreDeckItems(), []);
  const hasMissingStarterCards = useMemo(() => {
    const savedIds = new Set(savedDeckItems.map((item) => item.id));
    return starterItems.some((item) => !savedIds.has(item.id));
  }, [savedDeckItems, starterItems]);

  const articleRows: VocabEntry[] = useMemo(
    () => filterVocabEntries(activeArticle.vocabulary, query, targetLang),
    [activeArticle.vocabulary, query, targetLang]
  );

  const savedRows: SavedDeckItem[] = useMemo(
    () => filterSavedDeckItems(savedDeckItems, query, targetLang),
    [savedDeckItems, query, targetLang]
  );

  const reviewCards: ReviewCardViewModel[] = useMemo(() => {
    if (scope === "saved") {
      return savedRows.map((item) =>
        savedItemToReviewCard(item, messages.lexicon)
      );
    }
    return articleRows.map((entry) =>
      vocabEntryToReviewCard(entry, activeArticle, messages.lexicon)
    );
  }, [scope, savedRows, articleRows, activeArticle, messages.lexicon]);

  const toggleRowReveal = (rowId: string) => {
    setRevealedRowIds((prev) => ({
      ...prev,
      [rowId]: !prev[rowId],
    }));
  };

  const activeSubtitle = visibleLangs
    .map((lang) => activeArticle.titleTranslations[lang])
    .join(" · ");

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-10">
      <div className="grid grid-cols-1 gap-6 border-b border-[var(--hairline)] pb-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {scope === "saved"
              ? messages.lexicon.savedDeckKicker
              : messages.lexicon.kicker}
          </p>
          <h1 className="mt-2 font-serif-editorial text-3xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
            {scope === "saved"
              ? messages.lexicon.savedDeckTitle
              : activeArticle.titleFi}
          </h1>
          {scope === "article" && activeSubtitle && (
            <p className="mt-1 font-serif-editorial text-sm text-[var(--ink-secondary)]">
              {activeSubtitle}
            </p>
          )}
          {scope === "article" && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span className="font-medium text-[var(--ink-secondary)]">
                {activeArticle.source}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.section}</span>
              {(() => {
                const safeUrl = toSafeExternalUrl(activeArticle.url);
                if (!safeUrl) return null;
                return (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">
                      {messages.reader.originalUrlLabel}
                    </span>
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono-code text-[var(--accent-lapis)] underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-[var(--accent-lapis)] break-all"
                    >
                      <span>{safeUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </>
                );
              })()}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.allArticles}</span>
          </button>

          <CopyLinkButton
            url={buildUrlForRoute({ view: "lexicon", articleId: activeArticle.id })}
            label={messages.lexicon.copyLink}
            copiedLabel={messages.lexicon.copiedLink}
            resetKey={activeArticle.id}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors duration-150 cursor-pointer"
          />

          <button
            type="button"
            onClick={onOpenReader}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--ink-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity duration-150 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.lexicon.backToReader}</span>
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div
              role="group"
              aria-label={messages.lexicon.scopeGroupAria}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 shrink-0"
            >
              <button
                type="button"
                onClick={() => setScope("article")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  scope === "article"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {t(messages.lexicon.scopeArticle, {
                  count: activeArticle.vocabulary.length,
                })}
              </button>
              <button
                type="button"
                onClick={() => setScope("saved")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  scope === "saved"
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {t(messages.lexicon.scopeSavedDeck, {
                  count: savedDeckItems.length,
                })}
              </button>
            </div>

            {scope === "article" && (
              <ArticleSelect
                items={items}
                value={activeArticle.id}
                ariaLabel={messages.lexicon.selectArticleAria}
                onChange={onSelectArticle}
                className="min-w-0 max-w-[340px] w-full sm:w-auto rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              />
            )}
          </div>

          <label className="relative block w-full md:w-72 shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={messages.lexicon.searchPlaceholder}
              className="w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[auto_auto] lg:items-center lg:justify-between">
          <TranslationToggle
            showTranslations={showTranslations}
            onChange={onChangeShowTranslations}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={reviewCards.length === 0}
              onClick={() => {
                setIsReviewOpen((prev) => !prev);
                setIsFlipped(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-40 ${
                isReviewOpen
                  ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isReviewOpen
                  ? messages.lexicon.closeReview
                  : messages.lexicon.quickReview}
              </span>
            </button>

            {scope === "saved" && onAddStarterDeck && hasMissingStarterCards && (
              <button
                type="button"
                onClick={() => onAddStarterDeck(createStarterCoreDeckItems())}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-lapis)]/40 bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--accent-lapis)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t(messages.savedPopup.loadStarterDeck, {
                    count: STARTER_CORE_CARD_COUNT,
                  })}
                </span>
              </button>
            )}

            {scope === "saved" && savedDeckItems.length > 0 && (
              <button
                type="button"
                onClick={onClearSavedDeck}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[#9a3412] transition-colors duration-150 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.lexicon.clearSavedDeck}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {isReviewOpen && reviewCards.length > 0 && (
        <section className="mt-6 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6">
          <FlashcardReviewSurface
            cards={reviewCards}
            currentIndex={reviewIndex}
            isFlipped={isFlipped}
            onChangeIndex={(nextIndex) => {
              setReviewIndex(nextIndex);
              setIsFlipped(false);
            }}
            onToggleFlip={() => setIsFlipped((prev) => !prev)}
            onToggleMastered={scope === "saved" ? onToggleMastered : undefined}
            onRateCard={scope === "saved" ? onRateCard : undefined}
            minCardHeightClass="min-h-[156px]"
          />
        </section>
      )}

      {scope === "saved" ? (
        savedDeckItems.length === 0 ? (
          <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center space-y-3">
            <h2 className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
              {messages.lexicon.savedDeckEmptyTitle}
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-[var(--ink-secondary)]">
              {messages.lexicon.savedDeckEmptyHint}
            </p>
            {onAddStarterDeck && (
              <p className="mx-auto max-w-lg text-xs leading-relaxed text-[var(--ink-muted)]">
                {messages.savedPopup.starterDeckHint}
              </p>
            )}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              {onAddStarterDeck && (
                <button
                  type="button"
                  onClick={() => onAddStarterDeck(createStarterCoreDeckItems())}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {t(messages.savedPopup.loadStarterDeck, {
                      count: STARTER_CORE_CARD_COUNT,
                    })}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setScope("article")}
                className="rounded-md bg-[var(--ink-primary)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                {messages.lexicon.backToArticleLexicon}
              </button>
            </div>
          </div>
        ) : savedRows.length === 0 ? (
          <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
            {t(messages.lexicon.noMatches, { query })}
          </div>
        ) : (
          <SavedDeckTable
            rows={savedRows}
            isFiOnly={isFiOnly}
            visibleLangs={visibleLangs}
            revealLangs={revealLangs}
            revealedRowIds={revealedRowIds}
            onToggleReveal={toggleRowReveal}
            onToggleMastered={onToggleMastered}
            onRemoveItem={onRemoveSavedItem}
          />
        )
      ) : articleRows.length === 0 ? (
        <div className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--ink-secondary)]">
          {t(messages.lexicon.noMatches, { query })}
        </div>
      ) : (
        <ArticleLexiconTable
          rows={articleRows}
          isFiOnly={isFiOnly}
          visibleLangs={visibleLangs}
          revealLangs={revealLangs}
          revealedRowIds={revealedRowIds}
          onToggleReveal={toggleRowReveal}
          isItemSaved={isItemSaved}
          onToggleSave={(entry) => onToggleSaveVocab(activeArticle, entry)}
        />
      )}
    </div>
  );
}
