import type { GrammarCategory, TranslationMode } from "../types/linguistics";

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
    switchLanguageAria: string;
  };
  nav: {
    primarySectionsAria: string;
    readingList: string;
    reader: string;
    lexicon: string;
    readLatest: string;
  };
  translationModes: Record<TranslationMode, string>;
  translationModeGroupAria: string;
  grammarCategories: Record<
    GrammarCategory,
    {
      title: string;
      subtitle: string;
    }
  >;
  loading: {
    broadsheetKicker: string;
    broadsheetTitle: string;
    broadsheetSubtitle: string;
    articleAnalysis: string;
    allVocabulary: string;
  };
  errors: {
    archiveTitle: string;
    tryAgain: string;
    loadIndexHttp: string;
    loadIndexFallback: string;
    loadArticleHttp: string;
    loadArticleFallback: string;
    loadAllFallback: string;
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
    articleLexiconButton: string;
    filterGrammarAria: string;
    allStructures: string;
    revealTranslations: string;
    hideTranslations: string;
  };
  marginRail: {
    title: string;
    unlock: string;
    lemmaLabel: string;
    parallelCorrespondence: string;
    linguisticExplanation: string;
    revealNote: string;
    hideNote: string;
    emptyHintAll: string;
    emptyHintEn: string;
    emptyHintRu: string;
    emptyHintNone: string;
    lockHint: string;
    legendTitle: string;
    pairsCount: string;
    pairsPlural: PluralForms;
  };
  lexicon: {
    kicker: string;
    fullArchiveTitle: string;
    backToReader: string;
    scopeAria: string;
    thisArticle: string;
    allArticles: string;
    selectArticleAria: string;
    searchPlaceholder: string;
    noMatches: string;
    colNumber: string;
    colLemmaForm: string;
    colMorphology: string;
    colGlossEn: string;
    colGlossRu: string;
    colGlossBoth: string;
    colContext: string;
    inTextLabel: string;
    revealGlossAndTranslation: string;
    hideTranslations: string;
  };
  support: {
    sectionAria: string;
    articleKicker: string;
    articleTitle: string;
    articleBody: string;
    articleCta: string;
    articleSubtext: string;
    footerKicker: string;
    footerTitle: string;
    footerBody: string;
    footerCta: string;
    footerSubtext: string;
    donateAria: string;
    siteFooterTagline: string;
    siteFooterSupportLink: string;
  };
}
