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
    backToReader: string;
    selectArticleAria: string;
    quickReview: string;
    closeReview: string;
    copyLink: string;
    copiedLink: string;
    searchPlaceholder: string;
    noMatches: string;
    colNumber: string;
    colLemmaForm: string;
    colMorphology: string;
    colGloss: string;
    colContext: string;
    inTextLabel: string;
    kindVocabulary: string;
    revealGlossAndTranslation: string;
    hideTranslations: string;
    reviewProgress: string;
    reviewFlipToReveal: string;
    reviewFlipToPrompt: string;
    reviewPrev: string;
    reviewNext: string;
    recallClozePrompt: string;
    recallScopePrompt: string;
    recallMeaningPrompt: string;
    recallTryAgain: string;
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
    siteFooterFeedbackPrompt: string;
    siteFooterFeedbackLink: string;
    siteFooterFeedbackAria: string;
  };
  nav: {
    editionLabel: string;
    lexiconLabel: string;
    flashcardsLabel: string;
  };
  flashcards: {
    kicker: string;
    title: string;
    summaryWords: string;
    summaryGrammar: string;
    summaryCoreRules: string;
    sessionScore: string;
    deckTabsAria: string;
    tabAll: string;
    tabWords: string;
    tabGrammar: string;
    tabCoreRules: string;
    scopeFilterAria: string;
    scopeAllOption: string;
    searchPlaceholder: string;
    shuffleOff: string;
    shuffledOn: string;
    studyStageAria: string;
    noFilteredMatchesTitle: string;
    noFilteredMatchesBody: string;
    emptyWordsTitle: string;
    emptyGrammarTitle: string;
    emptySavedHint: string;
    practiceCoreRulesCta: string;
    libraryHeading: string;
    kindSavedGrammar: string;
    kindCoreRule: string;
    saveAction: string;
    savedAction: string;
    saveToDeckAria: string;
    removeFromDeckAria: string;
    removeCard: string;
    removeCardAria: string;
    exportJson: string;
    importJson: string;
    importConfirmLabel: string;
    importReadySummary: string;
    importMerge: string;
    importReplace: string;
    cancelImport: string;
    exportSuccess: string;
    importSuccess: string;
    importInvalidError: string;
    importEmptyError: string;
  };
  workspace: {
    inspectorPositionLabel: string;
    dockRight: string;
    dockLeft: string;
    floating: string;
    focus: string;
    columnWidthLabel: string;
    widthNarrow: string;
    widthStandard: string;
    widthWide: string;
    readingDepthLabel: string;
    dragHandleAria: string;
    snapCornerLabel: string;
    resetPositionAria: string;
    focusPromptHint: string;
    layoutInfoAria: string;
    layoutInfoTitle: string;
    layoutInfoBody: string;
    grammarLegendButton: string;
    grammarLegendAria: string;
    grammarLegendTitle: string;
    grammarLegendIntro: string;
    grammarLegendItems: ReadonlyArray<{
      cssClass: string;
      sampleFi: string;
      label: string;
      strokeNote: string;
    }>;
  };
}
