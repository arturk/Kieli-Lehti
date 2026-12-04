export type NewsSource = "Yle Uutiset" | "Ilta-Sanomat";

export type NewsSourceId = "yle" | "iltasanomat";

export type TargetLanguage = "en" | "ru";

export type SiteLocale = "fi" | "en" | "ru";

export const TARGET_LANGUAGES: ReadonlyArray<TargetLanguage> = ["en", "ru"];

export function getTargetLanguageForLocale(
  locale: SiteLocale
): TargetLanguage | null {
  if (locale === "en") return "en";
  if (locale === "ru") return "ru";
  return null;
}

export function getVisibleTargetLanguages(
  locale: SiteLocale,
  showTranslations: boolean
): TargetLanguage[] {
  if (!showTranslations) return [];
  const target = getTargetLanguageForLocale(locale);
  return target ? [target] : [];
}

export function getRevealTargetLanguages(locale: SiteLocale): TargetLanguage[] {
  const target = getTargetLanguageForLocale(locale);
  return target ? [target] : [...TARGET_LANGUAGES];
}

export const LANGUAGE_SIGNATURE = TARGET_LANGUAGES.join(",");

export const LANGUAGE_LABELS: Record<
  TargetLanguage,
  { code: string; name: string; nativeName: string }
> = {
  en: { code: "EN", name: "English", nativeName: "English" },
  ru: { code: "RU", name: "Russian", nativeName: "Русский" },
};

export type GrammarCategory =
  | "case"
  | "rection"
  | "clause"
  | "subject"
  | "connector";

export type ArticleSchemaVersion = 1 | 2;

export type AnalysisProvenance =
  | "llm"
  | "hybrid-verified"
  | "rule-template";

export type VerificationStatus =
  | "verified"
  | "ambiguous"
  | "contradiction-repaired"
  | "unverified";

export interface TextSpan {
  /** Half-open [start, end) UTF-16 code-unit start offset into reconstructed Finnish sentence */
  start: number;
  /** Half-open [start, end) UTF-16 code-unit end offset into reconstructed Finnish sentence */
  end: number;
}

export interface MorphCandidate {
  lemma: string;
  partOfSpeech: string;
  features: Record<string, string>;
  confidence?: number;
}

export interface AnalyzedToken {
  id: string;
  text: string;
  span: TextSpan;
  candidates: MorphCandidate[];
}

export interface SentenceLinguisticAnalysis {
  sentenceId: string;
  tokens: AnalyzedToken[];
}

export interface AnalyzerMetadata {
  id: string;
  version: string;
}

export interface ArticleLinguisticAnalysis {
  analyzer: AnalyzerMetadata;
  ruleSetVersion: string;
  sentences: SentenceLinguisticAnalysis[];
}

export interface TextSegment {
  text: string;
  spanId?: string;
}

export interface GrammarWordStep {
  formFi: string;
  changeHint?: string;
  reason: Record<TargetLanguage, string>;
}

export interface GrammarUsageExample {
  goal: Record<TargetLanguage, string>;
  steps: Record<TargetLanguage, string>;
  wordSteps?: GrammarWordStep[];
  trick?: Record<TargetLanguage, string>;
  exampleFi: string;
  translation: Record<TargetLanguage, string>;
}

export interface GrammarAnnotation {
  spanId: string;
  category: GrammarCategory;
  label: string;
  lemma: string;
  finnishFeature: string;
  mappings: Record<TargetLanguage, string>;
  explanations: Record<TargetLanguage, string>;
  simpleExplanations?: Record<TargetLanguage, string>;
  grammarBookExplanations?: Record<TargetLanguage, string>;
  usageExamples?: GrammarUsageExample[];
  provenance?: AnalysisProvenance;
  ruleId?: string;
  ruleIds?: string[];
  ruleVersion?: string;
  verificationStatus?: VerificationStatus;
}

export interface AlignedSentence {
  id: string;
  paragraphIndex: number;
  fiSegments: TextSegment[];
  translations: Record<TargetLanguage, TextSegment[]>;
  grammarAnnotations: GrammarAnnotation[];
}

export interface VocabEntry {
  id: string;
  lemma: string;
  formInArticle: string;
  partOfSpeech: string;
  morphologyNote: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  provenance?: AnalysisProvenance;
  ruleId?: string;
  ruleVersion?: string;
  verificationStatus?: VerificationStatus;
}

export interface AnalyzedArticle {
  schemaVersion?: ArticleSchemaVersion;
  id: string;
  guid: string;
  contentHash: string;
  languageSignature: string;
  source: NewsSource;
  section: string;
  titleFi: string;
  titleTranslations: Record<TargetLanguage, string>;
  url: string;
  publishedAt: string;
  analyzedAt?: string;
  leadFi: string;
  leadTranslations: Record<TargetLanguage, string>;
  readingMinutes: number;
  sentences: AlignedSentence[];
  vocabulary: VocabEntry[];
  analysis?: ArticleLinguisticAnalysis;
}

export interface ArticleSummary {
  id: string;
  guid: string;
  file: string;
  contentHash?: string;
  revision?: string;
  languageSignature: string;
  source: NewsSource;
  section: string;
  titleFi: string;
  titleTranslations: Record<TargetLanguage, string>;
  url: string;
  publishedAt: string;
  analyzedAt?: string;
  leadFi: string;
  readingMinutes: number;
  sentenceCount: number;
  annotationCount: number;
  vocabularyCount: number;
}

export interface EditionIndex {
  updatedAt: string;
  retentionDays: number;
  languageSignature: string;
  items: ArticleSummary[];
}

export function toSafeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

