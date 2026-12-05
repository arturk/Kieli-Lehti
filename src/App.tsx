import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditionView } from "./components/EditionView";
import { GuideModal } from "./components/GuideSection";
import { LexiconView } from "./components/LexiconView";
import { LinguisticMarginRail } from "./components/LinguisticMarginRail";
import { ParallelReader } from "./components/ParallelReader";
import { SavedDeckModal } from "./components/SavedDeckModal";
import { SiteFooter, SupportFloatingCard } from "./components/SupportSection";
import { TopBar } from "./components/TopBar";
import {
  canLookupBeginnerWord,
  lookupBeginnerWordInArticle,
} from "./data/beginnerStarterData";
import { useAppRoute } from "./hooks/useAppRoute";
import { useArticleArchive } from "./hooks/useArticleArchive";
import { useFinnishSpeech } from "./hooks/useFinnishSpeech";
import { useGrammarSelection } from "./hooks/useGrammarSelection";
import { useSavedDeck } from "./hooks/useSavedDeck";
import { useI18n } from "./i18n/I18nContext";
import type { EditionSourceFilter } from "./types/archiveApi";
import type { AnalyzedArticle, ArticleSummary } from "./types/linguistics";
import { normalizeLookupToken } from "./utils/finnishSyllables";
import { makeGrammarDeckId, makeVocabDeckId } from "./utils/savedDeckStorage";
import {
  readEditionQueryFromLocation,
  syncEditionQueryToHistory,
} from "./utils/urlSync";
import {
  readInitialShowSyllables,
  readInitialShowTranslations,
  readOnboardingDismissed,
  saveOnboardingDismissed,
  saveShowSyllables,
  saveShowTranslations,
} from "./utils/userPreferences";

function toSyntheticSummary(article: AnalyzedArticle): ArticleSummary {
  const annotationCount = article.sentences.reduce(
    (sum, s) => sum + s.grammarAnnotations.length,
    0
  );
  return {
    id: article.id,
    guid: article.guid,
    file: `${article.id}.json`,
    contentHash: article.contentHash,
    languageSignature: article.languageSignature,
    source: article.source,
    section: article.section,
    titleFi: article.titleFi,
    titleTranslations: article.titleTranslations,
    url: article.url,
    publishedAt: article.publishedAt,
    analyzedAt: article.analyzedAt,
    leadFi: article.leadFi,
    readingMinutes: article.readingMinutes,
    sentenceCount: article.sentences.length,
    annotationCount,
    vocabularyCount: article.vocabulary.length,
  };
}

export default function App() {
  const { locale, messages, t } = useI18n();
  const [showTranslations, setShowTranslations] = useState<boolean>(() =>
    readInitialShowTranslations()
  );
  const [showSyllables, setShowSyllables] = useState<boolean>(() =>
    readInitialShowSyllables()
  );
  const [selectedPlainWord, setSelectedPlainWord] = useState<{
    sentenceId: string;
    rawWord: string;
  } | null>(null);
  const [initialEditionQuery] = useState(() => readEditionQueryFromLocation());
  const [editionPage, setEditionPage] = useState(initialEditionQuery.page);
  const [sourceFilter, setSourceFilter] = useState<EditionSourceFilter>(
    initialEditionQuery.source
  );
  const [searchQuery, setSearchQuery] = useState(initialEditionQuery.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initialEditionQuery.q);

  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !readOnboardingDismissed()
  );

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [searchQuery]);

  const handleChangeSourceFilter = (nextSource: EditionSourceFilter) => {
    setSourceFilter(nextSource);
    setEditionPage(1);
  };

  const handleChangeSearchQuery = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    setEditionPage(1);
  };

  const handleResetFilters = () => {
    setSourceFilter("all");
    setSearchQuery("");
    setDebouncedQuery("");
    setEditionPage(1);
  };

  const handleChangeShowTranslations = (show: boolean) => {
    setShowTranslations(show);
    saveShowTranslations(show);
  };

  const handleChangeShowSyllables = (show: boolean) => {
    setShowSyllables(show);
    saveShowSyllables(show);
  };

  const handleDismissOnboarding = () => {
    setShowOnboarding(false);
    saveOnboardingDismissed(true);
  };

  const resetGrammarSelectionRef = useRef<() => void>(() => {});
  const stopSpeechRef = useRef<() => void>(() => {});
  const route = useAppRoute(() => {
    resetGrammarSelectionRef.current();
    setSelectedPlainWord(null);
    stopSpeechRef.current();
  });
  const archive = useArticleArchive({
    selectedArticleId: route.selectedArticleId,
    page: editionPage,
    sourceFilter,
    query: debouncedQuery,
  });
  const grammar = useGrammarSelection(archive.activeArticle);
  const speech = useFinnishSpeech();
  resetGrammarSelectionRef.current = grammar.resetSelection;
  stopSpeechRef.current = speech.stop;

  const savedDeck = useSavedDeck();

  const canInspectPlainWord = useCallback(
    (rawWord: string) =>
      canLookupBeginnerWord(rawWord, archive.activeArticle?.vocabulary ?? []),
    [archive.activeArticle?.vocabulary]
  );

  const activeWordLookup = useMemo(() => {
    if (!selectedPlainWord || !archive.activeArticle) return null;
    return lookupBeginnerWordInArticle(
      selectedPlainWord.rawWord,
      archive.activeArticle.vocabulary,
      locale
    );
  }, [selectedPlainWord, archive.activeArticle, locale]);

  const activePlainWordKey = selectedPlainWord
    ? `${selectedPlainWord.sentenceId}::word::${normalizeLookupToken(selectedPlainWord.rawWord)}`
    : null;

  const handleInspectPlainWord = useCallback(
    (sentenceId: string, rawWord: string) => {
      const nextKey = `${sentenceId}::word::${normalizeLookupToken(rawWord)}`;
      grammar.resetSelection();
      setSelectedPlainWord((prev) => {
        if (
          prev &&
          `${prev.sentenceId}::word::${normalizeLookupToken(prev.rawWord)}` ===
            nextKey
        ) {
          return null;
        }
        return { sentenceId, rawWord };
      });
    },
    [grammar]
  );

  const handleToggleLockGrammarSpan = useCallback(
    (sentenceId: string, spanId: string) => {
      setSelectedPlainWord(null);
      grammar.handleToggleLockSpan(sentenceId, spanId);
    },
    [grammar]
  );

  useEffect(() => {
    if (route.activeView === "edition") {
      syncEditionQueryToHistory({
        page: editionPage,
        source: sourceFilter,
        q: debouncedQuery,
      });
    }
  }, [route.activeView, editionPage, sourceFilter, debouncedQuery]);

  const previousViewRef = useRef(route.activeView);
  useEffect(() => {
    const prevView = previousViewRef.current;
    previousViewRef.current = route.activeView;
    if (prevView !== "edition" && route.activeView === "edition") {
      void archive.revalidateEdition({ minIntervalMs: 2_000 });
    }
  }, [route.activeView, archive.revalidateEdition]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void archive.revalidateEdition({ minIntervalMs: 20_000 });
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [archive.revalidateEdition]);

  const availableArticleIds = useMemo(() => {
    if (!archive.edition) return undefined;
    if (archive.edition.totalItems > archive.edition.items.length) {
      return undefined;
    }
    return new Set(archive.edition.items.map((item) => item.id));
  }, [archive.edition]);

  const readerItems = useMemo(() => {
    const baseItems = archive.edition?.items ?? [];
    if (
      archive.activeArticle &&
      !baseItems.some((item) => item.id === archive.activeArticle!.id)
    ) {
      return [toSyntheticSummary(archive.activeArticle), ...baseItems];
    }
    return baseItems;
  }, [archive.edition, archive.activeArticle]);

  useEffect(() => {
    if (archive.edition) {
      route.reconcileWithArchive(
        archive.edition.items,
        archive.articleNotFound
      );
    }
  }, [archive.edition, archive.articleNotFound, route.reconcileWithArchive]);

  const hasEmptyArchive =
    archive.edition &&
    archive.edition.sourceCounts.all === 0 &&
    !archive.isLoadingIndex &&
    !archive.isFetchingEdition;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <TopBar
        onGoHome={() => route.navigateTo("edition", route.selectedArticleId)}
        savedCount={savedDeck.items.length}
        onOpenSavedModal={() => setIsSavedModalOpen(true)}
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
      />

      <main className="flex-1">
        {archive.isLoadingIndex && !archive.edition && (
          <div className="mx-auto max-w-[1040px] px-6 py-16">
            <div className="max-w-2xl space-y-4">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {messages.loading.broadsheetKicker}
              </p>
              <h1 className="font-serif-editorial text-3xl font-semibold text-[var(--ink-primary)]">
                {messages.loading.broadsheetTitle}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                {messages.loading.broadsheetSubtitle}
              </p>
            </div>

            <div className="mt-10 space-y-5">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="space-y-4 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6"
                >
                  <div className="h-4 w-1/4 animate-pulse rounded bg-[var(--bg-surface)]" />
                  <div className="h-6 w-3/4 animate-pulse rounded bg-[var(--bg-surface)]" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--bg-surface)]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {archive.error && (
          <div className="mx-auto max-w-[1040px] px-6 pt-8">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#9A3412]/30 bg-[#FFEDD5]/60 px-5 py-4 text-sm text-[#7C2D12]"
            >
              <div>
                <p className="font-medium">{messages.errors.archiveTitle}</p>
                <p className="mt-0.5 text-xs">
                  {"raw" in archive.error
                    ? archive.error.raw
                    : t(messages.errors[archive.error.key], archive.error.vars)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void archive.reloadIndex()}
                className="rounded-md bg-[#7C2D12] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
              >
                {messages.errors.tryAgain}
              </button>
            </div>
          </div>
        )}

        {hasEmptyArchive && (
          <div className="mx-auto max-w-[1040px] px-6 py-16">
            <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center">
              <h2 className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                {messages.empty.noArticlesTitle}
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {messages.empty.noArticlesHintPrefix}{" "}
                <code className="font-mono-code text-xs">
                  npm run update-news
                </code>{" "}
                {messages.empty.noArticlesHintMiddle}{" "}
                <span className="font-medium">Cloudflare D1</span>
                {messages.empty.noArticlesHintSuffix}.
              </p>
            </div>
          </div>
        )}

        {archive.edition && archive.edition.sourceCounts.all > 0 && (
          <>
            {route.activeView === "edition" && (
              <EditionView
                edition={archive.edition}
                selectedArticleId={route.selectedArticleId}
                sourceFilter={sourceFilter}
                searchQuery={searchQuery}
                isFetchingEdition={archive.isFetchingEdition}
                onChangePage={setEditionPage}
                onChangeSourceFilter={handleChangeSourceFilter}
                onChangeSearchQuery={handleChangeSearchQuery}
                onResetFilters={handleResetFilters}
                showTranslations={showTranslations}
                onChangeShowTranslations={handleChangeShowTranslations}
                onOpenArticle={(id) => route.navigateTo("reader", id)}
                onOpenLexicon={(id) => route.navigateTo("lexicon", id)}
                showOnboarding={showOnboarding}
                onDismissOnboarding={handleDismissOnboarding}
              />
            )}

            {route.activeView === "reader" && (
              <div
                className={`mx-auto max-w-[1360px] px-6 pt-10 ${
                  grammar.activeGrammarContext || activeWordLookup
                    ? "pb-[calc(8rem+env(safe-area-inset-bottom))] lg:pb-10"
                    : "pb-10"
                }`}
              >
                {archive.activeArticle ? (
                  <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
                    <div className="lg:col-span-8">
                      <ParallelReader
                        items={readerItems}
                        article={archive.activeArticle}
                        onSelectArticle={route.selectArticle}
                        onBackToList={() =>
                          route.navigateTo("edition", archive.activeArticle!.id)
                        }
                        showTranslations={showTranslations}
                        onChangeShowTranslations={handleChangeShowTranslations}
                        activeSpanKey={grammar.hoveredSpanKey}
                        lockedSpanKey={grammar.lockedSpanKey}
                        resonantSpanKeys={grammar.resonantSpanKeys}
                        onHoverSpan={grammar.handleHoverSpan}
                        onToggleLockSpan={handleToggleLockGrammarSpan}
                        onOpenLexicon={() =>
                          route.navigateTo("lexicon", archive.activeArticle!.id)
                        }
                        showSyllables={showSyllables}
                        onChangeShowSyllables={handleChangeShowSyllables}
                        canInspectWord={canInspectPlainWord}
                        onInspectWord={handleInspectPlainWord}
                        activePlainWordKey={activePlainWordKey}
                        isSpeechSupported={speech.isSupported}
                        speakingKey={speech.speakingKey}
                        speechRate={speech.speechRate}
                        onToggleSpeechRate={speech.toggleSpeechRate}
                        onToggleSpeak={speech.toggleSpeak}
                      />
                    </div>
                    <div
                      className={`lg:col-span-4 lg:sticky lg:top-24 lg:self-start ${
                        grammar.activeGrammarContext || activeWordLookup
                          ? ""
                          : "hidden lg:block"
                      }`}
                    >
                      <LinguisticMarginRail
                        sentenceId={grammar.activeGrammarContext?.sentenceId}
                        activeAnnotation={
                          grammar.activeGrammarContext?.annotation ?? null
                        }
                        activeWordLookup={activeWordLookup}
                        scopeCssClass={grammar.activeGrammarContext?.scopeCssClass}
                        showTranslations={showTranslations}
                        isLocked={Boolean(grammar.lockedSpanKey)}
                        resonantExamples={grammar.resonantExamples}
                        onJumpToSpan={grammar.jumpToSpan}
                        onClearLock={grammar.clearLock}
                        onDismiss={() => {
                          grammar.resetSelection();
                          setSelectedPlainWord(null);
                        }}
                        isSpeechSupported={speech.isSupported}
                        speakingKey={speech.speakingKey}
                        onToggleSpeak={speech.toggleSpeak}
                        isActiveSaved={
                          grammar.activeGrammarContext
                            ? savedDeck.isSaved(
                                makeGrammarDeckId(
                                  grammar.activeGrammarContext.sentenceId,
                                  grammar.activeGrammarContext.annotation.spanId
                                )
                              )
                            : activeWordLookup?.vocabEntry
                              ? savedDeck.isSaved(
                                  makeVocabDeckId(activeWordLookup.vocabEntry)
                                )
                              : activeWordLookup?.starterCard
                                ? savedDeck.isSaved(activeWordLookup.starterCard.id)
                                : false
                        }
                        onToggleSaveActive={
                          grammar.activeGrammarContext && archive.activeArticle
                            ? () =>
                                savedDeck.toggleGrammarAnnotation(
                                  archive.activeArticle!,
                                  grammar.activeGrammarContext!.sentenceId,
                                  grammar.activeGrammarContext!.annotation,
                                  grammar.activeGrammarContext!.contextFi,
                                  grammar.activeGrammarContext!
                                    .contextTranslations
                                )
                            : activeWordLookup?.vocabEntry && archive.activeArticle
                              ? () =>
                                  savedDeck.toggleVocabEntry(
                                    archive.activeArticle!,
                                    activeWordLookup.vocabEntry!
                                  )
                              : activeWordLookup?.starterCard
                                ? () => {
                                    const nowIso = new Date().toISOString();
                                    savedDeck.toggleCustomItem({
                                      ...activeWordLookup.starterCard!,
                                      savedAt: nowIso,
                                      mastered: false,
                                      srs: {
                                        intervalDays: 0,
                                        reps: 0,
                                        lapses: 0,
                                        dueAt: nowIso,
                                      },
                                    });
                                  }
                                : undefined
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="max-w-2xl space-y-4 py-8">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-8 w-4/5 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
                    {archive.isLoadingArticle && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        {messages.loading.articleAnalysis}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {route.activeView === "lexicon" &&
              (archive.activeArticle ? (
                <LexiconView
                  items={readerItems}
                  activeArticle={archive.activeArticle}
                  showTranslations={showTranslations}
                  onChangeShowTranslations={handleChangeShowTranslations}
                  onSelectArticle={route.selectArticle}
                  onBackToList={() =>
                    route.navigateTo("edition", archive.activeArticle!.id)
                  }
                  onOpenReader={() =>
                    route.navigateTo("reader", archive.activeArticle!.id)
                  }
                  savedDeckItems={savedDeck.items}
                  isItemSaved={savedDeck.isSaved}
                  onToggleSaveVocab={savedDeck.toggleVocabEntry}
                  onToggleMastered={savedDeck.toggleMastered}
                  onRateCard={savedDeck.rateCard}
                  onRemoveSavedItem={savedDeck.removeItem}
                  onClearSavedDeck={savedDeck.clearDeck}
                  onAddStarterDeck={savedDeck.addMissingItems}
                />
              ) : (
                <div className="mx-auto max-w-[1360px] px-6 py-10">
                  <div className="max-w-2xl space-y-4 py-8">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-8 w-4/5 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
                  </div>
                </div>
              ))}
          </>
        )}
      </main>

      <SiteFooter />
      <SupportFloatingCard />
      <SavedDeckModal
        isOpen={isSavedModalOpen}
        onClose={() => setIsSavedModalOpen(false)}
        items={savedDeck.items}
        onToggleMastered={savedDeck.toggleMastered}
        onRateCard={savedDeck.rateCard}
        onRemoveItem={savedDeck.removeItem}
        onClearDeck={savedDeck.clearDeck}
        onAddStarterDeck={savedDeck.addMissingItems}
        onOpenArticle={(articleId) => {
          setIsSavedModalOpen(false);
          route.navigateTo("reader", articleId);
        }}
        availableArticleIds={availableArticleIds}
      />
      <GuideModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />
    </div>
  );
}
