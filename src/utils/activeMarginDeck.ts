import type { BeginnerWordLookup } from "../data/beginnerStarterData";
import type { ActiveGrammarContext } from "../hooks/useGrammarSelection";
import type { SavedDeckItem } from "../types/flashcards";
import type {
  AnalyzedArticle,
  GrammarAnnotation,
  TargetLanguage,
  VocabEntry,
} from "../types/linguistics";
import { makeGrammarDeckId, makeVocabDeckId } from "./savedDeckStorage";

export interface ActiveMarginDeckActions {
  isSaved: boolean;
  onToggleSave?: () => void;
}

export interface DeckToggleOps {
  isSaved: (id: string) => boolean;
  toggleGrammarAnnotation: (
    article: AnalyzedArticle,
    sentenceId: string,
    annotation: GrammarAnnotation,
    contextFi: string,
    contextTranslations: Record<TargetLanguage, string>
  ) => void;
  toggleVocabEntry: (article: AnalyzedArticle, entry: VocabEntry) => void;
  toggleCustomItem: (item: SavedDeckItem) => void;
}

export function resolveActiveMarginDeckActions(
  activeArticle: AnalyzedArticle | null,
  activeGrammarContext: ActiveGrammarContext | null,
  activeWordLookup: BeginnerWordLookup | null,
  deck: DeckToggleOps
): ActiveMarginDeckActions {
  if (activeGrammarContext && activeArticle) {
    const id = makeGrammarDeckId(
      activeGrammarContext.sentenceId,
      activeGrammarContext.annotation.spanId
    );
    return {
      isSaved: deck.isSaved(id),
      onToggleSave: () =>
        deck.toggleGrammarAnnotation(
          activeArticle,
          activeGrammarContext.sentenceId,
          activeGrammarContext.annotation,
          activeGrammarContext.contextFi,
          activeGrammarContext.contextTranslations
        ),
    };
  }

  if (activeWordLookup?.vocabEntry && activeArticle) {
    const vocabEntry = activeWordLookup.vocabEntry;
    return {
      isSaved: deck.isSaved(makeVocabDeckId(vocabEntry)),
      onToggleSave: () => deck.toggleVocabEntry(activeArticle, vocabEntry),
    };
  }

  if (activeWordLookup?.starterCard) {
    const starterCard = activeWordLookup.starterCard;
    return {
      isSaved: deck.isSaved(starterCard.id),
      onToggleSave: () => {
        const nowIso = new Date().toISOString();
        deck.toggleCustomItem({
          ...starterCard,
          savedAt: nowIso,
          mastered: false,
          srs: {
            intervalDays: 0,
            reps: 0,
            lapses: 0,
            dueAt: nowIso,
          },
        });
      },
    };
  }

  return { isSaved: false, onToggleSave: undefined };
}
