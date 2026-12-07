import type { ReviewCardViewModel } from "../types/flashcards";
import type { AnalyzedArticle, VocabEntry } from "../types/linguistics";

interface MapperLabels {
  kindVocabulary: string;
  inTextLabel: string;
}

export function vocabEntryToReviewCard(
  entry: VocabEntry,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
  labels: MapperLabels
): ReviewCardViewModel {
  return {
    id: entry.id,
    kind: "vocabulary",
    articleId: article.id,
    articleTitleFi: article.titleFi,
    source: article.source,
    kindLabel: labels.kindVocabulary,
    promptFi: entry.lemma,
    subtitleFi:
      entry.formInArticle !== entry.lemma
        ? `${labels.inTextLabel} ${entry.formInArticle} · ${entry.partOfSpeech}`
        : entry.partOfSpeech,
    metaNote: entry.morphologyNote,
    glosses: entry.glosses,
    contextFi: entry.contextFi,
    contextTranslations: entry.contextTranslations,
  };
}
