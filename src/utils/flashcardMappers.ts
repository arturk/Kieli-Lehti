import type { ReviewCardViewModel, SavedDeckItem } from "../types/flashcards";
import type { AnalyzedArticle, CefrLevel, VocabEntry } from "../types/linguistics";
import { makeVocabDeckId } from "./savedDeckStorage";

interface MapperLabels {
  kindVocabulary: string;
  kindGrammar: string;
  inTextLabel: string;
}

export function savedItemToReviewCard(
  item: SavedDeckItem,
  labels: Pick<MapperLabels, "kindVocabulary" | "kindGrammar">
): ReviewCardViewModel {
  return {
    id: item.id,
    articleId: item.articleId,
    articleTitleFi: item.articleTitleFi,
    source: item.source,
    kindLabel:
      item.kind === "grammar" ? labels.kindGrammar : labels.kindVocabulary,
    cefrLevel: item.cefrLevel,
    promptFi: item.promptFi,
    subtitleFi: item.subtitleFi,
    metaNote: item.metaNote,
    glosses: item.glosses,
    contextFi: item.contextFi,
    contextTranslations: item.contextTranslations,
    canMarkMastered: true,
    mastered: item.mastered,
  };
}

export function vocabEntryToReviewCard(
  entry: VocabEntry,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
  cefrLevel: CefrLevel,
  labels: Pick<MapperLabels, "kindVocabulary" | "inTextLabel">
): ReviewCardViewModel {
  return {
    id: makeVocabDeckId(entry),
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    kindLabel: labels.kindVocabulary,
    cefrLevel,
    promptFi: entry.lemma,
    subtitleFi:
      entry.formInArticle !== entry.lemma
        ? `${labels.inTextLabel} ${entry.formInArticle} · ${entry.partOfSpeech}`
        : entry.partOfSpeech,
    metaNote: entry.morphologyNote,
    glosses: entry.glosses,
    contextFi: entry.contextFi,
    contextTranslations: entry.contextTranslations,
    canMarkMastered: false,
    mastered: false,
  };
}
