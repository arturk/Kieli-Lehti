export type NewsSource = "Yle Uutiset" | "Ilta-Sanomat";

export type NewsSourceId = "yle" | "iltasanomat";

export type TargetLanguage = "en" | "ru";

export type TranslationMode = "all" | "en" | "ru" | "none";

export const TARGET_LANGUAGES: ReadonlyArray<TargetLanguage> = ["en", "ru"];

export function getVisibleLanguages(mode: TranslationMode): TargetLanguage[] {
  if (mode === "all") return [...TARGET_LANGUAGES];
  if (mode === "en") return ["en"];
  if (mode === "ru") return ["ru"];
  return [];
}

export const TRANSLATION_MODE_OPTIONS: ReadonlyArray<{
  id: TranslationMode;
  label: string;
}> = [
  { id: "all", label: "FI + EN + RU" },
  { id: "en", label: "FI + EN" },
  { id: "ru", label: "FI + RU" },
  { id: "none", label: "FI Only" },
];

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

export interface TextSegment {
  text: string;
  spanId?: string;
}

export interface GrammarAnnotation {
  spanId: string;
  category: GrammarCategory;
  label: string;
  lemma: string;
  finnishFeature: string;
  mappings: Record<TargetLanguage, string>;
  explanations: Record<TargetLanguage, string>;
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
}

export interface AnalyzedArticle {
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
}

export interface ArticleSummary {
  id: string;
  guid: string;
  file: string;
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

export const GRAMMAR_CATEGORIES: ReadonlyArray<{
  id: GrammarCategory;
  title: string;
  subtitle: string;
  swatchClass: string;
}> = [
  {
    id: "case",
    title: "Noun Cases",
    subtitle: "Partitiivi, paikallissijat & omistus",
    swatchClass: "grammar-span-case",
  },
  {
    id: "rection",
    title: "Verb Rections",
    subtitle: "Rektio, infinitiivit & ketjut",
    swatchClass: "grammar-span-rection",
  },
  {
    id: "clause",
    title: "Clauses & Participles",
    subtitle: "Partisiipit, lauseenvastikkeet & relatiivilauseet",
    swatchClass: "grammar-span-clause",
  },
  {
    id: "subject",
    title: "Subjects & Passive",
    subtitle: "Passiivi, nesessiivi & subjekti",
    swatchClass: "grammar-span-subject",
  },
  {
    id: "connector",
    title: "Discourse & Particles",
    subtitle: "Konjunktiot, liitepartikkelit & sidossanat",
    swatchClass: "grammar-span-connector",
  },
];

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

