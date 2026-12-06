import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveErrorBanner,
  ArticleLoadingSkeleton,
  EmptyArchiveNotice,
  InitialArchiveSkeleton,
} from "./components/ArchiveStatusViews";
import { EditionView } from "./components/EditionView";
import { GuideModal } from "./components/GuideSection";
import { LexiconView } from "./components/LexiconView";
import { LinguisticMarginRail } from "./components/LinguisticMarginRail";
import { ParallelReader } from "./components/ParallelReader";
import { SavedDeckModal } from "./components/SavedDeckModal";
import { SiteFooter, SupportFloatingCard } from "./components/SupportSection";
import { TopBar } from "./components/TopBar";
import { useAppRoute } from "./hooks/useAppRoute";
import { useArticleArchive } from "./hooks/useArticleArchive";
import { useEditionFilters } from "./hooks/useEditionFilters";
import { useFinnishSpeech } from "./hooks/useFinnishSpeech";
import { useGrammarSelection } from "./hooks/useGrammarSelection";
import { usePlainWordLookup } from "./hooks/usePlainWordLookup";
import { useSavedDeck } from "./hooks/useSavedDeck";
import { useI18n } from "./i18n/I18nContext";
import { resolveActiveMarginDeckActions } from "./utils/activeMarginDeck";
import { toSyntheticArticleSummary } from "./utils/archiveClient";
import {
  readInitialShowSyllables,
  readInitialShowTranslations,
  readOnboardingDismissed,
  saveOnboardingDismissed,
  saveShowSyllables,
  saveShowTranslations,
} from "./utils/userPreferences";

export default function App() {
  const { locale } = useI18n();
  const [showTranslations, setShowTranslations] = useState<boolean>(() =>
    readInitialShowTranslations()
  );
  const [showSyllables, setShowSyllables] = useState<boolean>(() =>
    readInitialShowSyllables()
  );
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !readOnboardingDismissed()
  );

  const resetGrammarSelectionRef = useRef<() => void>(() => {});
  const clearPlainWordRef = useRef<() => void>(() => {});
  const stopSpeechRef = useRef<() => void>(() => {});

  const route = useAppRoute(() => {
    resetGrammarSelectionRef.current();
    clearPlainWordRef.current();
    stopSpeechRef.current();
  });

  const filters = useEditionFilters(route.activeView);
  const archive = useArticleArchive({
    selectedArticleId: route.selectedArticleId,
    page: filters.editionPage,
    sourceFilter: filters.sourceFilter,
    query: filters.debouncedQuery,
  });

  const grammar = useGrammarSelection(archive.activeArticle);
  const speech = useFinnishSpeech();
  const savedDeck = useSavedDeck();
  const wordLookup = usePlainWordLookup(
    archive.activeArticle,
    locale,
    grammar.resetSelection
  );

  resetGrammarSelectionRef.current = grammar.resetSelection;
  clearPlainWordRef.current = wordLookup.clearPlainWord;
  stopSpeechRef.current = speech.stop;

  const handleToggleLockGrammarSpan = useCallback(
    (sentenceId: string, spanId: string) => {
      wordLookup.clearPlainWord();
      grammar.handleToggleLockSpan(sentenceId, spanId);
    },
    [wordLookup.clearPlainWord, grammar.handleToggleLockSpan]
  );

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

  useEffect(() => {
    if (archive.edition) {
      route.reconcileWithArchive(
        archive.edition.items,
        archive.articleNotFound
      );
    }
  }, [archive.edition, archive.articleNotFound, route.reconcileWithArchive]);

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
      return [toSyntheticArticleSummary(archive.activeArticle), ...baseItems];
    }
    return baseItems;
  }, [archive.edition, archive.activeArticle]);

  const activeDeckActions = useMemo(
    () =>
      resolveActiveMarginDeckActions(
        archive.activeArticle,
        grammar.activeGrammarContext,
        wordLookup.activeWordLookup,
        savedDeck
      ),
    [
      archive.activeArticle,
      grammar.activeGrammarContext,
      wordLookup.activeWordLookup,
      savedDeck,
    ]
  );

  const hasEmptyArchive = Boolean(
    archive.edition &&
      archive.edition.sourceCounts.all === 0 &&
      !archive.isLoadingIndex &&
      !archive.isFetchingEdition
  );
  const hasMarginContent = Boolean(
    grammar.activeGrammarContext || wordLookup.activeWordLookup
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <TopBar
        onGoHome={() => route.navigateTo("edition", route.selectedArticleId)}
        savedCount={savedDeck.items.length}
        onOpenSavedModal={() => setIsSavedModalOpen(true)}
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
      />

      <main className="flex-1">
        {archive.isLoadingIndex && !archive.edition && <InitialArchiveSkeleton />}

        {archive.error && (
          <ArchiveErrorBanner
            error={archive.error}
            onRetry={() => void archive.reloadIndex()}
          />
        )}

        {hasEmptyArchive && <EmptyArchiveNotice />}

        {archive.edition && archive.edition.sourceCounts.all > 0 && (
          <>
            {route.activeView === "edition" && (
              <EditionView
                edition={archive.edition}
                selectedArticleId={route.selectedArticleId}
                sourceFilter={filters.sourceFilter}
                searchQuery={filters.searchQuery}
                isFetchingEdition={archive.isFetchingEdition}
                onChangePage={filters.setEditionPage}
                onChangeSourceFilter={filters.changeSourceFilter}
                onChangeSearchQuery={filters.changeSearchQuery}
                onResetFilters={filters.resetFilters}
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
                  hasMarginContent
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
                        canInspectWord={wordLookup.canInspectPlainWord}
                        onInspectWord={wordLookup.handleInspectPlainWord}
                        activePlainWordKey={wordLookup.activePlainWordKey}
                        isSpeechSupported={speech.isSupported}
                        speakingKey={speech.speakingKey}
                        speechRate={speech.speechRate}
                        onToggleSpeechRate={speech.toggleSpeechRate}
                        onToggleSpeak={speech.toggleSpeak}
                      />
                    </div>
                    <div
                      className={`lg:col-span-4 lg:sticky lg:top-24 lg:self-start ${
                        hasMarginContent ? "" : "hidden lg:block"
                      }`}
                    >
                      <LinguisticMarginRail
                        sentenceId={grammar.activeGrammarContext?.sentenceId}
                        activeAnnotation={
                          grammar.activeGrammarContext?.annotation ?? null
                        }
                        activeWordLookup={wordLookup.activeWordLookup}
                        scopeCssClass={grammar.activeGrammarContext?.scopeCssClass}
                        showTranslations={showTranslations}
                        isLocked={Boolean(grammar.lockedSpanKey)}
                        resonantExamples={grammar.resonantExamples}
                        onJumpToSpan={grammar.jumpToSpan}
                        onClearLock={grammar.clearLock}
                        onDismiss={() => {
                          grammar.resetSelection();
                          wordLookup.clearPlainWord();
                        }}
                        isSpeechSupported={speech.isSupported}
                        speakingKey={speech.speakingKey}
                        onToggleSpeak={speech.toggleSpeak}
                        isActiveSaved={activeDeckActions.isSaved}
                        onToggleSaveActive={activeDeckActions.onToggleSave}
                      />
                    </div>
                  </div>
                ) : (
                  <ArticleLoadingSkeleton showStatusText={archive.isLoadingArticle} />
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
                <ArticleLoadingSkeleton withContainerPadding />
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
