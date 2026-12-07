import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveErrorBanner,
  ArticleLoadingSkeleton,
  EmptyArchiveNotice,
  InitialArchiveSkeleton,
} from "./components/ArchiveStatusViews";
import { EditionView } from "./components/EditionView";
import { FlashcardsView } from "./components/FlashcardsView";
import { GuideModal } from "./components/GuideSection";
import { LexiconView } from "./components/LexiconView";
import { LinguisticMarginRail } from "./components/LinguisticMarginRail";
import { ParallelReader } from "./components/ParallelReader";
import { SiteFooter, SupportFloatingCard } from "./components/SupportSection";
import { TopBar } from "./components/TopBar";
import { useAppRoute } from "./hooks/useAppRoute";
import { useArticleArchive } from "./hooks/useArticleArchive";
import { useEditionFilters } from "./hooks/useEditionFilters";
import { useFinnishSpeech } from "./hooks/useFinnishSpeech";
import { useFlashcardDeck } from "./hooks/useFlashcardDeck";
import { useGrammarSelection } from "./hooks/useGrammarSelection";
import { usePlainWordLookup } from "./hooks/usePlainWordLookup";
import { useI18n } from "./i18n/I18nContext";
import { toSyntheticArticleSummary } from "./utils/archiveClient";
import {
  readInitialFloatingCorner,
  readInitialInspectorPosition,
  readInitialReadingWidth,
  readInitialShowSyllables,
  readInitialShowTranslations,
  readOnboardingDismissed,
  saveFloatingCorner,
  saveInspectorPosition,
  saveOnboardingDismissed,
  saveReadingWidth,
  saveShowSyllables,
  saveShowTranslations,
  type FloatingCorner,
  type InspectorPosition,
  type ReadingWidth,
} from "./utils/userPreferences";

export default function App() {
  const { locale } = useI18n();
  const [showTranslations, setShowTranslations] = useState<boolean>(() =>
    readInitialShowTranslations()
  );
  const [showSyllables, setShowSyllables] = useState<boolean>(() =>
    readInitialShowSyllables()
  );
  const [inspectorPosition, setInspectorPosition] =
    useState<InspectorPosition>(() => readInitialInspectorPosition());
  const [readingWidth, setReadingWidth] = useState<ReadingWidth>(() =>
    readInitialReadingWidth()
  );
  const [floatingCorner, setFloatingCorner] = useState<FloatingCorner>(() =>
    readInitialFloatingCorner()
  );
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
  const flashcardDeck = useFlashcardDeck();
  const wordLookup = usePlainWordLookup(
    archive.activeArticle,
    locale,
    grammar.resetSelection
  );

  resetGrammarSelectionRef.current = grammar.resetSelection;
  clearPlainWordRef.current = wordLookup.clearPlainWord;
  stopSpeechRef.current = speech.stop;

  // Ergonomic keyboard shortcuts for inspector screen positioning in Reader
  useEffect(() => {
    if (route.activeView !== "reader") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === "l") {
        event.preventDefault();
        handleChangeInspectorPosition("left");
      } else if (key === "r") {
        event.preventDefault();
        handleChangeInspectorPosition("right");
      } else if (key === "f") {
        event.preventDefault();
        handleChangeInspectorPosition("floating");
      } else if (key === "z") {
        event.preventDefault();
        handleChangeInspectorPosition("focus");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [route.activeView]);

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

  const handleChangeInspectorPosition = (pos: InspectorPosition) => {
    setInspectorPosition(pos);
    saveInspectorPosition(pos);
  };

  const handleChangeReadingWidth = (width: ReadingWidth) => {
    setReadingWidth(width);
    saveReadingWidth(width);
  };

  const handleChangeFloatingCorner = (corner: FloatingCorner) => {
    setFloatingCorner(corner);
    saveFloatingCorner(corner);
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

  const hasEmptyArchive = Boolean(
    archive.edition &&
      archive.edition.sourceCounts.all === 0 &&
      !archive.isLoadingIndex &&
      !archive.isFetchingEdition
  );
  const hasMarginContent = Boolean(
    grammar.activeGrammarContext || wordLookup.activeWordLookup
  );

  const activeGrammarSentence = useMemo(() => {
    if (!archive.activeArticle || !grammar.activeGrammarContext) return null;
    return (
      archive.activeArticle.sentences.find(
        (s) => s.id === grammar.activeGrammarContext!.sentenceId
      ) ?? null
    );
  }, [archive.activeArticle, grammar.activeGrammarContext]);

  const activeWordSentence = useMemo(() => {
    if (!archive.activeArticle || !wordLookup.activePlainWordSentenceId) {
      return null;
    }
    return (
      archive.activeArticle.sentences.find(
        (s) => s.id === wordLookup.activePlainWordSentenceId
      ) ?? null
    );
  }, [archive.activeArticle, wordLookup.activePlainWordSentenceId]);

  const isActiveAnnotationSaved = Boolean(
    grammar.activeGrammarContext &&
      flashcardDeck.isGrammarAnnotationSaved(
        grammar.activeGrammarContext.annotation
      )
  );

  const isActiveWordLookupSaved = Boolean(
    wordLookup.activeWordLookup &&
      flashcardDeck.isVocabSaved(
        wordLookup.activeWordLookup.lemma || wordLookup.activeWordLookup.surface
      )
  );

  const isDockedLayout =
    inspectorPosition === "right" || inspectorPosition === "left";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <TopBar
        activeView={route.activeView}
        canOpenLexicon={Boolean(archive.activeArticle || route.selectedArticleId)}
        savedCardCount={flashcardDeck.savedCards.length}
        onGoHome={() => route.navigateTo("edition", route.selectedArticleId)}
        onOpenLexicon={() =>
          route.navigateTo(
            "lexicon",
            archive.activeArticle?.id ?? route.selectedArticleId
          )
        }
        onOpenFlashcards={() =>
          route.navigateTo(
            "flashcards",
            archive.activeArticle?.id ?? route.selectedArticleId
          )
        }
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
      />

      <main className="flex-1">
        {route.activeView === "flashcards" ? (
          <FlashcardsView
            savedCards={flashcardDeck.savedCards}
            practiceStats={flashcardDeck.practiceStats}
            activeArticleId={archive.activeArticle?.id ?? route.selectedArticleId}
            showTranslations={showTranslations}
            onChangeShowTranslations={handleChangeShowTranslations}
            onBackToEdition={() =>
              route.navigateTo("edition", route.selectedArticleId)
            }
            onBackToReader={() =>
              route.navigateTo(
                "reader",
                archive.activeArticle?.id ?? route.selectedArticleId
              )
            }
            onRecordAttempt={flashcardDeck.recordCardAttempt}
            onRemoveSavedCard={flashcardDeck.removeSavedCard}
            onExportJson={flashcardDeck.exportDeckJson}
            onImportJson={flashcardDeck.importDeckJson}
          />
        ) : (
          <>
            {archive.isLoadingIndex && !archive.edition && (
              <InitialArchiveSkeleton />
            )}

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
                    onOpenFlashcards={() =>
                      route.navigateTo("flashcards", route.selectedArticleId)
                    }
                    savedCardCount={flashcardDeck.savedCards.length}
                    showOnboarding={showOnboarding}
                    onDismissOnboarding={handleDismissOnboarding}
                  />
                )}

            {route.activeView === "reader" && (
              <div
                className={`mx-auto px-6 pt-8 ${
                  isDockedLayout ? "max-w-[1360px]" : "max-w-[960px]"
                } ${
                  hasMarginContent
                    ? "pb-[calc(8rem+env(safe-area-inset-bottom))] lg:pb-12"
                    : "pb-12"
                }`}
              >
                {archive.activeArticle ? (
                  <div
                    className={
                      isDockedLayout
                        ? "grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start"
                        : "block"
                    }
                  >
                    <div
                      className={
                        isDockedLayout
                          ? inspectorPosition === "left"
                            ? "lg:col-span-8 lg:order-2"
                            : "lg:col-span-8 lg:order-1"
                          : ""
                      }
                    >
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
                        onOpenFlashcards={() =>
                          route.navigateTo(
                            "flashcards",
                            archive.activeArticle!.id
                          )
                        }
                        savedCardCount={flashcardDeck.savedCards.length}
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
                        inspectorPosition={inspectorPosition}
                        onChangeInspectorPosition={handleChangeInspectorPosition}
                        readingWidth={readingWidth}
                        onChangeReadingWidth={handleChangeReadingWidth}
                      />
                    </div>

                    <div
                      className={
                        isDockedLayout
                          ? `lg:col-span-4 lg:sticky lg:top-24 lg:self-start ${
                              inspectorPosition === "left"
                                ? "lg:order-1"
                                : "lg:order-2"
                            } ${hasMarginContent ? "" : "hidden lg:block"}`
                          : ""
                      }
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
                        positionMode={inspectorPosition}
                        floatingCorner={floatingCorner}
                        onChangeFloatingCorner={handleChangeFloatingCorner}
                        isAnnotationSaved={isActiveAnnotationSaved}
                        onToggleSaveAnnotation={() => {
                          if (!archive.activeArticle || !grammar.activeGrammarContext) {
                            return;
                          }
                          flashcardDeck.toggleSaveGrammarAnnotation(
                            grammar.activeGrammarContext.annotation,
                            archive.activeArticle,
                            activeGrammarSentence
                          );
                        }}
                        isWordLookupSaved={isActiveWordLookupSaved}
                        onToggleSaveWordLookup={() => {
                          if (!archive.activeArticle || !wordLookup.activeWordLookup) {
                            return;
                          }
                          flashcardDeck.toggleSaveWordLookup(
                            wordLookup.activeWordLookup,
                            archive.activeArticle,
                            activeWordSentence
                          );
                        }}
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
                  onOpenFlashcards={() =>
                    route.navigateTo("flashcards", archive.activeArticle!.id)
                  }
                  savedCardCount={flashcardDeck.savedCards.length}
                  isWordSaved={flashcardDeck.isVocabSaved}
                  onToggleSaveWord={(entry) =>
                    flashcardDeck.toggleSaveVocabEntry(
                      entry,
                      archive.activeArticle!
                    )
                  }
                />
              ) : (
                <ArticleLoadingSkeleton withContainerPadding />
              ))}
              </>
            )}
          </>
        )}
      </main>

      <SiteFooter />
      {route.activeView !== "reader" && <SupportFloatingCard />}
      <GuideModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />
    </div>
  );
}
