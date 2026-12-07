import {
  BookOpen,
  Layers,
  List,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  GRAMMAR_SCOPE_FAMILIES,
  type GrammarScopeId,
} from "../data/grammarScopeRules";
import { useI18n } from "../i18n/I18nContext";
import type {
  CardPracticeStat,
  ReviewCardViewModel,
  SavedFlashcard,
} from "../types/flashcards";
import { getTargetLanguageForLocale } from "../types/linguistics";
import {
  buildCoreRuleReviewCards,
  savedGrammarToReviewCard,
  savedWordToReviewCard,
} from "../utils/flashcardMappers";
import { buildUrlForRoute } from "../utils/urlSync";
import { CopyLinkButton } from "./common/CopyLinkButton";
import { FlashcardReviewSurface } from "./common/FlashcardReviewSurface";
import { TranslationToggle } from "./common/TranslationToggle";
import { DeckBackupControls } from "./flashcards/DeckBackupControls";

type DeckFilterTab = "all" | "words" | "grammar" | "rules";

interface FlashcardsViewProps {
  savedCards: ReadonlyArray<SavedFlashcard>;
  practiceStats: Readonly<Record<string, CardPracticeStat>>;
  activeArticleId: string;
  showTranslations: boolean;
  onChangeShowTranslations: (show: boolean) => void;
  onBackToEdition: () => void;
  onBackToReader: () => void;
  onRecordAttempt: (cardId: string, isCorrect: boolean) => void;
  onRemoveSavedCard: (cardId: string) => void;
  onExportJson: () => string;
  onImportJson: (
    rawText: string,
    mode: "merge" | "replace"
  ) => {
    ok: boolean;
    errorCode?: "invalid_json" | "invalid_schema" | "empty_deck";
    importedCount?: number;
  };
}

function shuffleWithSeed<T>(items: ReadonlyArray<T>, seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function FlashcardsView({
  savedCards,
  practiceStats,
  activeArticleId,
  showTranslations,
  onChangeShowTranslations,
  onBackToEdition,
  onBackToReader,
  onRecordAttempt,
  onRemoveSavedCard,
  onExportJson,
  onImportJson,
}: FlashcardsViewProps) {
  const { locale, messages, t } = useI18n();
  const stageRef = useRef<HTMLElement | null>(null);

  const [activeTab, setActiveTab] = useState<DeckFilterTab>(() =>
    savedCards.length > 0 ? "all" : "rules"
  );
  const [scopeFilter, setScopeFilter] = useState<GrammarScopeId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [shuffleSeed, setShuffleSeed] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionAttempts, setSessionAttempts] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  const mapperLabels = useMemo(
    () => ({
      kindVocabulary: messages.lexicon.kindVocabulary,
      kindSavedGrammar: messages.flashcards.kindSavedGrammar,
      kindCoreRule: messages.flashcards.kindCoreRule,
      inTextLabel: messages.lexicon.inTextLabel,
    }),
    [
      messages.lexicon.kindVocabulary,
      messages.lexicon.inTextLabel,
      messages.flashcards.kindSavedGrammar,
      messages.flashcards.kindCoreRule,
    ]
  );

  const savedWordCards = useMemo<ReviewCardViewModel[]>(
    () =>
      savedCards
        .filter((c) => c.type === "word")
        .map((c) => savedWordToReviewCard(c, mapperLabels)),
    [savedCards, mapperLabels]
  );

  const savedGrammarCards = useMemo<ReviewCardViewModel[]>(
    () =>
      savedCards
        .filter((c) => c.type === "grammar")
        .map((c) => savedGrammarToReviewCard(c, locale, mapperLabels)),
    [savedCards, locale, mapperLabels]
  );

  const coreRuleCards = useMemo<ReviewCardViewModel[]>(
    () => buildCoreRuleReviewCards(locale, mapperLabels),
    [locale, mapperLabels]
  );

  const allCombinedCards = useMemo<ReviewCardViewModel[]>(
    () => [...savedWordCards, ...savedGrammarCards, ...coreRuleCards],
    [savedWordCards, savedGrammarCards, coreRuleCards]
  );

  const baseDeckCards = useMemo(() => {
    switch (activeTab) {
      case "words":
        return savedWordCards;
      case "grammar":
        return savedGrammarCards;
      case "rules":
        return coreRuleCards;
      default:
        return allCombinedCards;
    }
  }, [
    activeTab,
    savedWordCards,
    savedGrammarCards,
    coreRuleCards,
    allCombinedCards,
  ]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetLang = getTargetLanguageForLocale(locale);

    const list = baseDeckCards.filter((card) => {
      if (scopeFilter !== "all") {
        if (card.kind === "vocabulary") return false;
        if (card.scopeId !== scopeFilter) return false;
      }
      if (!q) return true;

      const haystack = [
        card.promptFi,
        card.subtitleFi,
        card.metaNote,
        card.simpleRule ?? "",
        targetLang ? card.glosses[targetLang] : `${card.glosses.en} ${card.glosses.ru}`,
        card.contextFi,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    return shuffleSeed !== null ? shuffleWithSeed(list, shuffleSeed) : list;
  }, [baseDeckCards, scopeFilter, searchQuery, locale, shuffleSeed]);

  useEffect(() => {
    setCurrentIndex((prev) =>
      filteredCards.length === 0 ? 0 : Math.min(prev, filteredCards.length - 1)
    );
  }, [filteredCards.length]);

  const handleSelectTab = (tab: DeckFilterTab) => {
    setActiveTab(tab);
    if (tab === "words") {
      setScopeFilter("all");
    }
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleRecordAttempt = (cardId: string, isCorrect: boolean) => {
    setSessionAttempts((prev) => prev + 1);
    if (isCorrect) {
      setSessionCorrect((prev) => prev + 1);
    }
    onRecordAttempt(cardId, isCorrect);
  };

  const handleJumpToCard = (idx: number) => {
    setCurrentIndex(idx);
    setIsFlipped(false);
    stageRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const showScopeFilter = activeTab === "rules" || activeTab === "grammar" || activeTab === "all";
  const hasActiveFilter = scopeFilter !== "all" || searchQuery.trim().length > 0;

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-8 sm:py-10">
      <div className="grid grid-cols-1 gap-6 border-b border-[var(--hairline)] pb-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {messages.flashcards.kicker}
          </p>
          <h1 className="mt-2 font-serif-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
            {messages.flashcards.title}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)] font-mono-code tabular-nums">
            <span>
              {t(messages.flashcards.summaryWords, {
                count: savedWordCards.length,
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t(messages.flashcards.summaryGrammar, {
                count: savedGrammarCards.length,
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t(messages.flashcards.summaryCoreRules, {
                count: coreRuleCards.length,
              })}
            </span>
            {sessionAttempts > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--accent-lapis)] font-medium">
                  {t(messages.flashcards.sessionScore, {
                    correct: sessionCorrect,
                    attempts: sessionAttempts,
                  })}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToEdition}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.allArticles}</span>
          </button>

          {activeArticleId && (
            <button
              type="button"
              onClick={onBackToReader}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[var(--ink-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.lexicon.backToReader}</span>
            </button>
          )}

          <CopyLinkButton
            url={buildUrlForRoute({
              view: "flashcards",
              articleId: activeArticleId,
            })}
            label={messages.lexicon.copyLink}
            copiedLabel={messages.lexicon.copiedLink}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
          />
        </div>
      </div>

      {/* Deck Tabs & Filtering */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label={messages.flashcards.deckTabsAria}
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 w-fit max-w-full"
          >
            {(
              [
                {
                  id: "all" as const,
                  label: t(messages.flashcards.tabAll, {
                    count: allCombinedCards.length,
                  }),
                },
                {
                  id: "words" as const,
                  label: t(messages.flashcards.tabWords, {
                    count: savedWordCards.length,
                  }),
                },
                {
                  id: "grammar" as const,
                  label: t(messages.flashcards.tabGrammar, {
                    count: savedGrammarCards.length,
                  }),
                },
                {
                  id: "rules" as const,
                  label: t(messages.flashcards.tabCoreRules, {
                    count: coreRuleCards.length,
                  }),
                },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <TranslationToggle
            showTranslations={showTranslations}
            onChange={onChangeShowTranslations}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            {showScopeFilter && (
              <select
                value={scopeFilter}
                aria-label={messages.flashcards.scopeFilterAria}
                onChange={(e) => {
                  setScopeFilter(e.target.value as GrammarScopeId | "all");
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                className="min-h-10 w-full sm:w-auto max-w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              >
                <option value="all">
                  {messages.flashcards.scopeAllOption}
                </option>
                {GRAMMAR_SCOPE_FAMILIES.map((scope) => (
                  <option key={scope.id} value={scope.id}>
                    {scope.title[locale]}
                  </option>
                ))}
              </select>
            )}

            <label className="relative block w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentIndex(0);
                  setIsFlipped(false);
                }}
                placeholder={messages.flashcards.searchPlaceholder}
                className="min-h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] py-1.5 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setShuffleSeed((prev) =>
                  prev === null ? Date.now() : null
                );
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              aria-pressed={shuffleSeed !== null}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                shuffleSeed !== null
                  ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {shuffleSeed !== null
                  ? messages.flashcards.shuffledOn
                  : messages.flashcards.shuffleOff}
              </span>
            </button>
          </div>

          <DeckBackupControls
            savedCardCount={savedCards.length}
            onExportJson={onExportJson}
            onImportJson={onImportJson}
          />
        </div>
      </div>

      {/* Focal Anchor: Quiz-First Study Stage */}
      <section
        ref={stageRef}
        aria-label={messages.flashcards.studyStageAria}
        className="mt-6 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-5 sm:p-8 studio-corner-frame"
      >
        {filteredCards.length === 0 ? (
          <div className="py-8 text-center space-y-4 max-w-md mx-auto">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--accent-lapis)]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {hasActiveFilter
                  ? messages.flashcards.noFilteredMatchesTitle
                  : activeTab === "words"
                    ? messages.flashcards.emptyWordsTitle
                    : messages.flashcards.emptyGrammarTitle}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {hasActiveFilter
                  ? messages.flashcards.noFilteredMatchesBody
                  : messages.flashcards.emptySavedHint}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setScopeFilter("all");
                    setSearchQuery("");
                  }}
                  className="min-h-10 rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  {messages.edition.clearFilters}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleSelectTab("rules")}
                    className="min-h-10 rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    {messages.flashcards.practiceCoreRulesCta}
                  </button>
                  <button
                    type="button"
                    onClick={onBackToEdition}
                    className="min-h-10 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    {messages.reader.allArticles}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <FlashcardReviewSurface
            cards={filteredCards}
            quizDeckCards={allCombinedCards}
            currentIndex={currentIndex}
            isFlipped={isFlipped}
            onChangeIndex={(nextIdx) => {
              setCurrentIndex(nextIdx);
              setIsFlipped(false);
            }}
            onToggleFlip={() => setIsFlipped((prev) => !prev)}
            onRecordAttempt={handleRecordAttempt}
            onRemoveCard={onRemoveSavedCard}
            showSourceMeta
            minCardHeightClass="min-h-[210px]"
            keyboardShortcutsEnabled
          />
        )}
      </section>

      {/* Deck Library List */}
      {filteredCards.length > 0 && (
        <section
          aria-label={messages.flashcards.libraryHeading}
          className="mt-10 space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[var(--hairline)] pb-2.5">
            <h2 className="font-serif-editorial text-lg font-semibold text-[var(--ink-primary)]">
              {messages.flashcards.libraryHeading}
            </h2>
            <span className="font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
              {filteredCards.length}
            </span>
          </div>

          <div className="divide-y divide-[var(--hairline)] rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]">
            {filteredCards.map((card, idx) => {
              const isCurrent = idx === currentIndex;
              const stat = practiceStats[card.id];
              const langKey = locale === "ru" ? "ru" : "en";
              const glossPreview =
                card.glosses[langKey] || card.glosses.en || card.glosses.ru;

              return (
                <div
                  key={card.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    isCurrent ? "bg-[var(--bg-surface)]/75" : "hover:bg-[var(--bg-canvas)]/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleJumpToCard(idx)}
                    className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
                        {card.promptFi}
                      </span>
                      {card.subtitleFi && (
                        <span className="text-xs text-[var(--ink-secondary)]">
                          · {card.subtitleFi}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                      <span>{card.kindLabel}</span>
                      {glossPreview && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--ink-secondary)] truncate max-w-xl">
                            {glossPreview}
                          </span>
                        </>
                      )}
                      {stat && stat.attempts > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-code tabular-nums">
                            {stat.correctCount}/{stat.attempts}
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  {card.origin !== "core-rule" && (
                    <button
                      type="button"
                      onClick={() => onRemoveSavedCard(card.id)}
                      aria-label={messages.flashcards.removeCardAria}
                      title={messages.flashcards.removeCardAria}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
