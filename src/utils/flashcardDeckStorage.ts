import type { BeginnerWordLookup } from "../data/beginnerStarterData";
import {
  STATIC_GRAMMAR_RULE_BY_ID,
  type CanonicalGrammarRuleId,
} from "../data/grammarScopeRules";
import type {
  CardPracticeStat,
  FlashcardDeckBackupPayload,
  FlashcardDeckStore,
  SavedFlashcard,
  SavedGrammarCard,
  SavedWordCard,
} from "../types/flashcards";
import type {
  AlignedSentence,
  AnalyzedArticle,
  GrammarAnnotation,
  GrammarCategory,
  NewsSource,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import { normalizeLookupToken, syllabifyFinnishWord } from "./finnishSyllables";
import { resolveGrammarScopesForAnnotation } from "./grammarScopeResolver";
import { getVisualSignatureForAnnotation } from "./grammarVisualSignature";

export const FLASHCARD_DECK_STORAGE_KEY = "kieli-lehti-flashcard-deck-v1";
const MAX_IMPORT_CARDS = 2000;
const VALID_CATEGORIES = new Set<GrammarCategory>([
  "case",
  "rection",
  "clause",
  "subject",
  "connector",
]);

function createEmptyStore(): FlashcardDeckStore {
  return {
    version: 1,
    savedCards: [],
    practiceStats: {},
  };
}

function normalizePhraseKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .slice(0, 120);
}

export function buildSavedWordCardId(lemmaOrSurface: string): string {
  const token = normalizeLookupToken(lemmaOrSurface) || normalizePhraseKey(lemmaOrSurface);
  return `word::${token}`;
}

export function buildSavedGrammarCardId(
  annotation: Pick<GrammarAnnotation, "finnishFeature" | "ruleId" | "ruleIds" | "label" | "category">
): string {
  const resolved = resolveGrammarScopesForAnnotation(annotation as GrammarAnnotation);
  const primaryRule = resolved[0]?.rule.id ?? annotation.category ?? "grammar";
  return `grammar::${normalizePhraseKey(annotation.finnishFeature)}::${primaryRule}`;
}

function reconstructSentenceText(segments: ReadonlyArray<{ text: string }>): string {
  return segments.map((s) => s.text).join("").trim();
}

export function createSavedWordCardFromVocab(
  entry: VocabEntry,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">
): SavedWordCard {
  const id = buildSavedWordCardId(entry.lemma || entry.formInArticle);
  return {
    id,
    type: "word",
    lemma: entry.lemma,
    formInArticle: entry.formInArticle,
    partOfSpeech: entry.partOfSpeech,
    morphologyNote: entry.morphologyNote,
    syllables: syllabifyFinnishWord(entry.formInArticle || entry.lemma),
    glosses: {
      en: entry.glosses.en ?? "",
      ru: entry.glosses.ru ?? "",
    },
    contextFi: entry.contextFi,
    contextTranslations: {
      en: entry.contextTranslations.en ?? "",
      ru: entry.contextTranslations.ru ?? "",
    },
    source: article.source,
    articleId: article.id,
    articleTitleFi: article.titleFi,
    savedAt: new Date().toISOString(),
  };
}

export function createSavedWordCardFromLookup(
  lookup: BeginnerWordLookup,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
  sentence?: AlignedSentence | null
): SavedWordCard {
  if (lookup.vocabEntry) {
    return createSavedWordCardFromVocab(lookup.vocabEntry, article);
  }

  const contextFi = sentence
    ? reconstructSentenceText(sentence.fiSegments)
    : lookup.surface;
  const contextTranslations: Record<TargetLanguage, string> = sentence
    ? {
        en: reconstructSentenceText(sentence.translations.en),
        ru: reconstructSentenceText(sentence.translations.ru),
      }
    : {
        en: lookup.glosses.en,
        ru: lookup.glosses.ru,
      };

  return {
    id: buildSavedWordCardId(lookup.lemma || lookup.surface),
    type: "word",
    lemma: lookup.lemma,
    formInArticle: lookup.surface,
    partOfSpeech: lookup.partOfSpeech,
    morphologyNote: lookup.morphologyNote ?? "",
    syllables: lookup.syllables,
    glosses: {
      en: lookup.glosses.en ?? "",
      ru: lookup.glosses.ru ?? "",
    },
    contextFi,
    contextTranslations,
    source: article.source,
    articleId: article.id,
    articleTitleFi: article.titleFi,
    savedAt: new Date().toISOString(),
  };
}

export function createSavedGrammarCardFromAnnotation(
  annotation: GrammarAnnotation,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
  sentence?: AlignedSentence | null
): SavedGrammarCard {
  const sig = getVisualSignatureForAnnotation(annotation);
  const resolved = resolveGrammarScopesForAnnotation(annotation);
  const ruleIds: CanonicalGrammarRuleId[] = [];
  for (const r of sig.ruleIds) {
    if (!ruleIds.includes(r)) ruleIds.push(r);
  }
  for (const match of resolved) {
    if (!ruleIds.includes(match.rule.id)) ruleIds.push(match.rule.id);
  }

  const contextFi = sentence
    ? reconstructSentenceText(sentence.fiSegments)
    : annotation.finnishFeature;
  const contextTranslations: Record<TargetLanguage, string> = sentence
    ? {
        en: reconstructSentenceText(sentence.translations.en),
        ru: reconstructSentenceText(sentence.translations.ru),
      }
    : {
        en: annotation.mappings.en ?? "",
        ru: annotation.mappings.ru ?? "",
      };

  return {
    id: buildSavedGrammarCardId(annotation),
    type: "grammar",
    finnishFeature: annotation.finnishFeature,
    lemma: annotation.lemma,
    label: annotation.label,
    category: annotation.category,
    ruleIds,
    scopeCssClass: sig.cssClass,
    mappings: {
      en: annotation.mappings.en ?? "",
      ru: annotation.mappings.ru ?? "",
    },
    explanations: {
      en: annotation.explanations.en ?? "",
      ru: annotation.explanations.ru ?? "",
    },
    simpleExplanations: annotation.simpleExplanations
      ? {
          en: annotation.simpleExplanations.en ?? "",
          ru: annotation.simpleExplanations.ru ?? "",
        }
      : undefined,
    contextFi,
    contextTranslations,
    source: article.source,
    articleId: article.id,
    articleTitleFi: article.titleFi,
    savedAt: new Date().toISOString(),
  };
}

function asBoundedString(value: unknown, maxLen = 600): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.slice(0, maxLen);
}

function parseTargetLangRecord(
  value: unknown,
  maxLen = 600
): Record<TargetLanguage, string> | null {
  if (!value || typeof value !== "object") return null;
  const obj = value as Record<string, unknown>;
  const en = asBoundedString(obj.en ?? "", maxLen);
  const ru = asBoundedString(obj.ru ?? "", maxLen);
  if (en === null || ru === null) return null;
  return { en, ru };
}

function parseNewsSource(value: unknown): NewsSource {
  return value === "Ilta-Sanomat" ? "Ilta-Sanomat" : "Yle Uutiset";
}

function sanitizeSavedCard(raw: unknown): SavedFlashcard | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = asBoundedString(obj.id, 180);
  if (!id) return null;

  const source = parseNewsSource(obj.source);
  const articleId = asBoundedString(obj.articleId ?? "", 120) ?? "imported";
  const articleTitleFi = asBoundedString(obj.articleTitleFi ?? "", 240) ?? "";
  const contextFi = asBoundedString(obj.contextFi ?? "", 600) ?? "";
  const contextTranslations = parseTargetLangRecord(obj.contextTranslations) ?? {
    en: "",
    ru: "",
  };
  const savedAt =
    asBoundedString(obj.savedAt, 64) ?? new Date().toISOString();

  if (obj.type === "word") {
    const lemma = asBoundedString(obj.lemma, 120);
    const glosses = parseTargetLangRecord(obj.glosses, 300);
    if (!lemma || !glosses || (!glosses.en && !glosses.ru)) return null;

    const formInArticle = asBoundedString(obj.formInArticle ?? lemma, 120) || lemma;
    const partOfSpeech = asBoundedString(obj.partOfSpeech ?? "", 80) ?? "";
    const morphologyNote = asBoundedString(obj.morphologyNote ?? "", 300) ?? "";
    const syllables = asBoundedString(obj.syllables, 140) ?? undefined;

    return {
      id,
      type: "word",
      lemma,
      formInArticle,
      partOfSpeech,
      morphologyNote,
      syllables,
      glosses,
      contextFi: contextFi || formInArticle,
      contextTranslations,
      source,
      articleId,
      articleTitleFi,
      savedAt,
    };
  }

  if (obj.type === "grammar") {
    const finnishFeature = asBoundedString(obj.finnishFeature, 200);
    const mappings = parseTargetLangRecord(obj.mappings, 300);
    if (!finnishFeature || !mappings) return null;

    const lemma = asBoundedString(obj.lemma ?? finnishFeature, 120) || finnishFeature;
    const label = asBoundedString(obj.label ?? "", 140) ?? "";
    const category: GrammarCategory = VALID_CATEGORIES.has(
      obj.category as GrammarCategory
    )
      ? (obj.category as GrammarCategory)
      : "case";
    const explanations = parseTargetLangRecord(obj.explanations, 600) ?? {
      en: "",
      ru: "",
    };
    const simpleExplanations = obj.simpleExplanations
      ? parseTargetLangRecord(obj.simpleExplanations, 600) ?? undefined
      : undefined;

    const rawRuleIds = Array.isArray(obj.ruleIds) ? obj.ruleIds : [];
    const ruleIds: CanonicalGrammarRuleId[] = [];
    for (const candidate of rawRuleIds) {
      if (
        typeof candidate === "string" &&
        STATIC_GRAMMAR_RULE_BY_ID.has(candidate as CanonicalGrammarRuleId) &&
        !ruleIds.includes(candidate as CanonicalGrammarRuleId)
      ) {
        ruleIds.push(candidate as CanonicalGrammarRuleId);
      }
    }

    const scopeCssClass = asBoundedString(obj.scopeCssClass, 80) ?? undefined;

    return {
      id,
      type: "grammar",
      finnishFeature,
      lemma,
      label,
      category,
      ruleIds,
      scopeCssClass,
      mappings,
      explanations,
      simpleExplanations,
      contextFi: contextFi || finnishFeature,
      contextTranslations,
      source,
      articleId,
      articleTitleFi,
      savedAt,
    };
  }

  return null;
}

function sanitizePracticeStats(
  raw: unknown
): Record<string, CardPracticeStat> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, CardPracticeStat> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(
    0,
    MAX_IMPORT_CARDS * 2
  );
  for (const [key, val] of entries) {
    if (!key || key.length > 180 || !val || typeof val !== "object") continue;
    const stat = val as Record<string, unknown>;
    const attempts =
      typeof stat.attempts === "number" &&
      Number.isFinite(stat.attempts) &&
      stat.attempts >= 0
        ? Math.min(100000, Math.floor(stat.attempts))
        : 0;
    const correctCount =
      typeof stat.correctCount === "number" &&
      Number.isFinite(stat.correctCount) &&
      stat.correctCount >= 0
        ? Math.min(attempts, Math.floor(stat.correctCount))
        : 0;
    const lastPracticedAt =
      asBoundedString(stat.lastPracticedAt, 64) ?? new Date().toISOString();
    if (attempts > 0) {
      result[key] = { attempts, correctCount, lastPracticedAt };
    }
  }
  return result;
}

export function readFlashcardDeckStore(): FlashcardDeckStore {
  if (typeof window === "undefined") return createEmptyStore();
  try {
    const raw = window.localStorage.getItem(FLASHCARD_DECK_STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) {
      return createEmptyStore();
    }
    const rawCards = Array.isArray(parsed.savedCards) ? parsed.savedCards : [];
    const savedCards: SavedFlashcard[] = [];
    const seen = new Set<string>();
    for (const item of rawCards.slice(0, MAX_IMPORT_CARDS)) {
      const clean = sanitizeSavedCard(item);
      if (clean && !seen.has(clean.id)) {
        seen.add(clean.id);
        savedCards.push(clean);
      }
    }
    return {
      version: 1,
      savedCards,
      practiceStats: sanitizePracticeStats(parsed.practiceStats),
    };
  } catch {
    return createEmptyStore();
  }
}

export function writeFlashcardDeckStore(store: FlashcardDeckStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FLASHCARD_DECK_STORAGE_KEY,
      JSON.stringify(store)
    );
  } catch {
    // Ignore localStorage quota or private mode restrictions
  }
}

export function serializeFlashcardDeckBackup(store: FlashcardDeckStore): string {
  const payload: FlashcardDeckBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    savedCards: store.savedCards,
    practiceStats: store.practiceStats,
  };
  return JSON.stringify(payload, null, 2);
}

export type ParseImportResult =
  | { ok: true; data: FlashcardDeckStore }
  | { ok: false; errorCode: "invalid_json" | "invalid_schema" | "empty_deck" };

export function parseAndValidateFlashcardImport(
  rawText: string
): ParseImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, errorCode: "invalid_json" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, errorCode: "invalid_schema" };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1 || !Array.isArray(obj.savedCards)) {
    return { ok: false, errorCode: "invalid_schema" };
  }

  const savedCards: SavedFlashcard[] = [];
  const seen = new Set<string>();
  for (const item of obj.savedCards.slice(0, MAX_IMPORT_CARDS)) {
    const clean = sanitizeSavedCard(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      savedCards.push(clean);
    }
  }

  const practiceStats = sanitizePracticeStats(obj.practiceStats);
  if (
    savedCards.length === 0 &&
    Object.keys(practiceStats).length === 0 &&
    obj.savedCards.length > 0
  ) {
    return { ok: false, errorCode: "invalid_schema" };
  }

  if (savedCards.length === 0 && Object.keys(practiceStats).length === 0) {
    return { ok: false, errorCode: "empty_deck" };
  }

  return {
    ok: true,
    data: {
      version: 1,
      savedCards,
      practiceStats,
    },
  };
}

export function mergeFlashcardDecks(
  current: FlashcardDeckStore,
  incoming: FlashcardDeckStore
): FlashcardDeckStore {
  const byId = new Map<string, SavedFlashcard>();
  for (const card of current.savedCards) {
    byId.set(card.id, card);
  }
  for (const card of incoming.savedCards) {
    if (!byId.has(card.id)) {
      byId.set(card.id, card);
    }
  }

  const mergedStats: Record<string, CardPracticeStat> = {
    ...current.practiceStats,
  };
  for (const [cardId, stat] of Object.entries(incoming.practiceStats)) {
    const existing = mergedStats[cardId];
    if (!existing) {
      mergedStats[cardId] = stat;
    } else {
      mergedStats[cardId] = {
        attempts: Math.max(existing.attempts, stat.attempts),
        correctCount: Math.max(existing.correctCount, stat.correctCount),
        lastPracticedAt:
          stat.lastPracticedAt > existing.lastPracticedAt
            ? stat.lastPracticedAt
            : existing.lastPracticedAt,
      };
    }
  }

  return {
    version: 1,
    savedCards: Array.from(byId.values()),
    practiceStats: mergedStats,
  };
}
