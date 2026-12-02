import type {
  RecallRating,
  SavedDeckItem,
  SrsSchedule,
} from "../types/flashcards";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import { getVisualSignatureForAnnotation } from "./grammarVisualSignature";

export const SAVED_DECK_STORAGE_KEY = "kieli-lehti-saved-deck-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SavedDeckStorageAdapter {
  load(): SavedDeckItem[];
  save(items: SavedDeckItem[]): void;
  subscribe?(onExternalChange: () => void): () => void;
}

export function makeVocabDeckId(entry: VocabEntry): string {
  return `vocab::${entry.id}`;
}

export function makeGrammarDeckId(sentenceId: string, spanId: string): string {
  return `grammar::${sentenceId}::${spanId}`;
}

export function isSavedItemDue(
  item: Pick<SavedDeckItem, "srs" | "mastered">,
  nowMs = Date.now()
): boolean {
  if (item.srs?.dueAt) {
    const parsed = Date.parse(item.srs.dueAt);
    if (!Number.isNaN(parsed)) {
      return parsed <= nowMs;
    }
  }
  return !item.mastered;
}

export function previewSrsIntervalDays(
  current: SrsSchedule | undefined,
  rating: RecallRating
): number {
  const reps = current?.reps ?? 0;
  const prevInterval = current?.intervalDays ?? 0;

  if (rating === "again") {
    return 0;
  }
  if (rating === "good") {
    if (reps <= 0 || prevInterval < 1) return 1;
    if (reps === 1 || prevInterval < 3) return 3;
    return Math.min(45, Math.max(prevInterval + 2, Math.round(prevInterval * 2.1)));
  }
  if (reps <= 0 || prevInterval < 1) return 3;
  return Math.min(60, Math.max(7, Math.round(prevInterval * 2.6)));
}

export function applySrsRating(
  item: SavedDeckItem,
  rating: RecallRating,
  nowMs = Date.now()
): SavedDeckItem {
  const intervalDays = previewSrsIntervalDays(item.srs, rating);
  const prevReps = item.srs?.reps ?? 0;
  const prevLapses = item.srs?.lapses ?? 0;
  const nextReps = rating === "again" ? 0 : prevReps + 1;
  const nextLapses = rating === "again" ? prevLapses + 1 : prevLapses;
  const dueMs = rating === "again" ? nowMs : nowMs + intervalDays * DAY_MS;

  return {
    ...item,
    mastered: rating === "easy" || intervalDays >= 7,
    srs: {
      intervalDays,
      reps: nextReps,
      lapses: nextLapses,
      dueAt: new Date(dueMs).toISOString(),
      lastReviewedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function applyMasteredToggle(
  item: SavedDeckItem,
  nowMs = Date.now()
): SavedDeckItem {
  const nextMastered = !item.mastered;
  return {
    ...item,
    mastered: nextMastered,
    srs: {
      intervalDays: nextMastered ? 7 : 0,
      reps: nextMastered ? Math.max(2, item.srs?.reps ?? 0) : 0,
      lapses: item.srs?.lapses ?? 0,
      dueAt: new Date(nextMastered ? nowMs + 7 * DAY_MS : nowMs).toISOString(),
      lastReviewedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function readSavedDeckFromStorage(): SavedDeckItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_DECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDeckItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.promptFi === "string"
    );
  } catch {
    return [];
  }
}

export function writeSavedDeckToStorage(items: SavedDeckItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAVED_DECK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export const localSavedDeckAdapter: SavedDeckStorageAdapter = {
  load: readSavedDeckFromStorage,
  save: writeSavedDeckToStorage,
  subscribe(onExternalChange) {
    if (typeof window === "undefined") return () => {};
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SAVED_DECK_STORAGE_KEY) {
        onExternalChange();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  },
};

export function createVocabSavedItem(
  article: AnalyzedArticle,
  entry: VocabEntry
): SavedDeckItem {
  const nowIso = new Date().toISOString();
  return {
    id: makeVocabDeckId(entry),
    kind: "vocabulary",
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    promptFi: entry.lemma,
    subtitleFi:
      entry.formInArticle !== entry.lemma
        ? entry.formInArticle
        : entry.partOfSpeech,
    metaNote: `${entry.partOfSpeech} · ${entry.morphologyNote}`,
    glosses: { ...entry.glosses },
    contextFi: entry.contextFi,
    contextTranslations: { ...entry.contextTranslations },
    savedAt: nowIso,
    mastered: false,
    srs: {
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      dueAt: nowIso,
    },
  };
}

export function createGrammarSavedItem(
  article: AnalyzedArticle,
  sentenceId: string,
  annotation: GrammarAnnotation,
  contextFi: string,
  contextTranslations: Record<TargetLanguage, string>
): SavedDeckItem {
  const nowIso = new Date().toISOString();
  const signature = getVisualSignatureForAnnotation(annotation);

  return {
    id: makeGrammarDeckId(sentenceId, annotation.spanId),
    kind: "grammar",
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    promptFi: annotation.finnishFeature,
    subtitleFi: annotation.label,
    metaNote: annotation.lemma,
    glosses: { ...annotation.mappings },
    contextFi,
    contextTranslations: {
      en: `${contextTranslations.en} (${annotation.explanations.en})`,
      ru: `${contextTranslations.ru} (${annotation.explanations.ru})`,
    },
    savedAt: nowIso,
    mastered: false,
    ...(signature.ruleIds.length > 0 ? { ruleIds: signature.ruleIds } : {}),
    scopeCssClass: signature.cssClass,
    srs: {
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      dueAt: nowIso,
    },
  };
}
