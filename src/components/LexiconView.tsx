import { BookOpen, Layers, List, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
  type AnalyzedArticle,
  type ArticleSummary,
  type VocabEntry,
} from "../types/linguistics";
import {
  savedItemToReviewCard,
  vocabEntryToReviewCard,
} from "../utils/flashcardMappers";
import { buildUrlForRoute } from "../utils/urlSync";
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

  const articleRows: VocabEntry[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeArticle.vocabulary;
    return activeArticle.vocabulary.filter((r) => {
      const glossMatch = targetLang
        ? r.glosses[targetLang].toLowerCase().includes(q)
        : r.glosses.en.toLowerCase().includes(q) ||
          r.glosses.ru.toLowerCase().includes(q);
      return (
        r.lemma.toLowerCase().includes(q) ||
        r.formInArticle.toLowerCase().includes(q) ||
        glossMatch ||
        r.partOfSpeech.toLowerCase().includes(q)
      );
    });
  }, [activeArticle, query, targetLang]);

  const savedRows: SavedDeckItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedDeckItems;
    return savedDeckItems.filter((r) => {
      const glossMatch = targetLang
        ? r.glosses[targetLang].toLowerCase().includes(q)
        : r.glosses.en.toLowerCase().includes(q) ||
          r.glosses.ru.toLowerCase().includes(q);
      return (
        r.promptFi.toLowerCase().includes(q) ||
        r.subtitleFi.toLowerCase().includes(q) ||
        glossMatch ||
        r.articleTitleFi.toLowerCase().includes(q)
      );
    });
  }, [savedDeckItems, query, targetLang]);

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
              <select
                aria-label={messages.lexicon.selectArticleAria}
                value={activeArticle.id}
                onChange={(e) => onSelectArticle(e.target.value)}
                className="min-w-0 max-w-[340px] w-full sm:w-auto rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              >
                {items.map((a, idx) => (
                  <option key={a.id} value={a.id}>
                    {String(idx + 1).padStart(2, "0")}. {a.source} — {a.titleFi}
                  </option>
                ))}
              </select>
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
            <div className="pt-2">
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
