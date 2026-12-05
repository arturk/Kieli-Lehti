export type SupportedLocale = "en" | "fi" | "ru";

export interface LocaleMeta {
  id: SupportedLocale;
  shortCode: string;
  nativeName: string;
  bcp47: string;
}

export const SUPPORTED_LOCALES: ReadonlyArray<LocaleMeta> = [
  { id: "fi", shortCode: "FI", nativeName: "Suomi", bcp47: "fi-FI" },
  { id: "en", shortCode: "EN", nativeName: "English", bcp47: "en-GB" },
  { id: "ru", shortCode: "RU", nativeName: "Русский", bcp47: "ru-RU" },
];

export interface PluralForms {
  one: string;
  few?: string;
  many: string;
}

export interface TranslationMessages {
  meta: {
    pageTitle: string;
    uiLanguageLabel: string;
    uiLanguageShortLabel: string;
    switchLanguageAria: string;
  };
  translationToggle: {
    label: string;
    groupAria: string;
    onLabel: string;
    fiOnlyLabel: string;
    fiLocaleNotice: string;
  };
  loading: {
    broadsheetKicker: string;
    broadsheetTitle: string;
    broadsheetSubtitle: string;
    articleAnalysis: string;
  };
  errors: {
    archiveTitle: string;
    tryAgain: string;
    loadIndexHttp: string;
    loadIndexFallback: string;
    loadArticleHttp: string;
    loadArticleFallback: string;
    unsafeArticleFile: string;
  };
  empty: {
    noArticlesTitle: string;
    noArticlesHintPrefix: string;
    noArticlesHintMiddle: string;
    noArticlesHintSuffix: string;
  };
  edition: {
    kicker: string;
    title: string;
    summaryStats: string;
    pastDaysSegment: string;
    updatedLabel: string;
    filterBySourceAria: string;
    allSources: string;
    searchPlaceholder: string;
    noMatchingArticles: string;
    clearFilters: string;
    minRead: string;
    sentencesCount: string;
    grammarLinksCount: string;
    lexiconItemsCount: string;
    lexiconButton: string;
    continueReading: string;
    openInReader: string;
    openOriginalAria: string;
    plurals: {
      article: PluralForms;
      sentence: PluralForms;
      grammarLink: PluralForms;
      lexiconItem: PluralForms;
      day: PluralForms;
    };
  };
  reader: {
    allArticles: string;
    chooseArticleAria: string;
    newer: string;
    older: string;
    minRead: string;
    original: string;
    originalUrlLabel: string;
    authorRightsNote: string;
    articleLexiconButton: string;
    copyLink: string;
    copiedLink: string;
    copyLinkAria: string;
    revealTranslations: string;
    hideTranslations: string;
    syllablesLabel: string;
    speechNormalLabel: string;
    speechSlowLabel: string;
    listenSentenceAria: string;
    stopAudioAria: string;
    listenPhraseAria: string;
  };
  marginRail: {
    title: string;
    unlock: string;
    saveToDeck: string;
    savedToDeck: string;
    lemmaLabel: string;
    parallelCorrespondence: string;
    linguisticExplanation: string;
    drawerSimpleTitle: string;
    drawerSimpleSubtitle: string;
    drawerBookTitle: string;
    drawerBookSubtitle: string;
    drawerExamplesTitle: string;
    drawerExamplesSubtitle: string;
    drawerExamplesCount: string;
    bookPhraseRuleLabel: string;
    exampleRecipeStepLabel: string;
    exampleResultLabel: string;
    exampleStepsLabel: string;
    exampleTrickLabel: string;
    exampleRulePatternsLabel: string;
    examplePhraseSectionLabel: string;
    exampleStepCounter: string;
    exampleAllSteps: string;
    examplePrevStepAria: string;
    exampleNextStepAria: string;
    exampleWhyPrefix: string;
    legacyBookFallback: string;
    legacyExamplesFallback: string;
    grammarScopeSection: string;
    usedWhenLabel: string;
    howFormedLabel: string;
    scopeComparisonLabel: string;
    activeRuleTag: string;
    alsoInArticleLabel: string;
    jumpToExampleAria: string;
    revealNote: string;
    hideNote: string;
    expandNote: string;
    collapseNote: string;
    closeNoteAria: string;
    emptyHintTranslated: string;
    emptyHintFiOnly: string;
    lockHint: string;
    wordGuideTitle: string;
    syllablesPrefix: string;
    wordTipLabel: string;
    tapAnyWordHint: string;
  };
  lexicon: {
    kicker: string;
    savedDeckKicker: string;
    savedDeckTitle: string;
    backToReader: string;
    selectArticleAria: string;
    scopeGroupAria: string;
    scopeArticle: string;
    scopeSavedDeck: string;
    quickReview: string;
    closeReview: string;
    copyLink: string;
    copiedLink: string;
    clearSavedDeck: string;
    searchPlaceholder: string;
    noMatches: string;
    savedDeckEmptyTitle: string;
    savedDeckEmptyHint: string;
    backToArticleLexicon: string;
    colNumber: string;
    colLemmaForm: string;
    colMorphology: string;
    colGloss: string;
    colContext: string;
    colDeck: string;
    inTextLabel: string;
    sourceLabel: string;
    kindVocabulary: string;
    kindGrammar: string;
    saveCard: string;
    savedCard: string;
    removeCard: string;
    revealGlossAndTranslation: string;
    hideTranslations: string;
    reviewProgress: string;
    reviewFlipToReveal: string;
    reviewFlipToPrompt: string;
    reviewPrev: string;
    reviewNext: string;
    reviewMarkMastered: string;
    reviewMastered: string;
    recallClozePrompt: string;
    recallScopePrompt: string;
    recallTryAgain: string;
    srsRatePrompt: string;
    srsAgain: string;
    srsGood: string;
    srsEasy: string;
    srsNow: string;
    srsDaysShort: string;
    srsDueLabel: string;
  };
  savedPopup: {
    topBarButton: string;
    topBarButtonAria: string;
    dialogAria: string;
    kicker: string;
    title: string;
    closeAria: string;
    filterGroupAria: string;
    filterDue: string;
    filterAll: string;
    filterMastered: string;
    emptyTitle: string;
    emptyHint: string;
    emptyFilterHint: string;
    showAllCards: string;
    openSourceArticle: string;
    storageNote: string;
    clearDeck: string;
    keyboardHint: string;
    loadStarterDeck: string;
    starterDeckAdded: string;
    starterDeckHint: string;
  };
  pagination: {
    navAria: string;
    previous: string;
    next: string;
    pageAria: string;
    rangeSummary: string;
  };
  guide: {
    helpButton: string;
    helpButtonAria: string;
    dialogAria: string;
    kicker: string;
    title: string;
    closeAria: string;
    dismissButton: string;
    steps: ReadonlyArray<{
      title: string;
      body: string;
    }>;
    beginnerTitle: string;
    beginnerTips: ReadonlyArray<{
      title: string;
      body: string;
    }>;
  };
  support: {
    sectionAria: string;
    dockTitle: string;
    dockButton: string;
    dockImageAlt: string;
    dockMinimizeAria: string;
    dockRestoreLabel: string;
    donateAria: string;
    siteFooterTagline: string;
    siteFooterSupportLink: string;
  };
}
