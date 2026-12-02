import type { ReviewCardViewModel, SavedDeckItem } from "../types/flashcards";
import type { AnalyzedArticle, VocabEntry } from "../types/linguistics";
import { resolveGrammarScopesForAnnotation } from "./grammarScopeResolver";
import { getScopeCssClass } from "./grammarVisualSignature";
import { isSavedItemDue, makeVocabDeckId } from "./savedDeckStorage";

interface MapperLabels {
  kindVocabulary: string;
  kindGrammar: string;
  inTextLabel: string;
}

export function savedItemToReviewCard(
  item: SavedDeckItem,
  labels: Pick<MapperLabels, "kindVocabulary" | "kindGrammar">
): ReviewCardViewModel {
  let ruleIds = item.ruleIds;
  let scopeCssClass = item.scopeCssClass;

  if (item.kind === "grammar" && (!ruleIds || ruleIds.length === 0)) {
    const resolved = resolveGrammarScopesForAnnotation({
      category: "case",
      label: item.subtitleFi,
      finnishFeature: item.promptFi,
      explanations: item.contextTranslations,
      ruleIds: item.ruleIds,
    });
    if (resolved.length > 0) {
      ruleIds = resolved.map((m) => m.rule.id);
      scopeCssClass = getScopeCssClass(resolved[0].scope.id, "case");
    }
  }

  return {
    id: item.id,
    kind: item.kind,
    articleId: item.articleId,
    articleTitleFi: item.articleTitleFi,
    source: item.source,
    kindLabel:
      item.kind === "grammar" ? labels.kindGrammar : labels.kindVocabulary,
    promptFi: item.promptFi,
    subtitleFi: item.subtitleFi,
    metaNote: item.metaNote,
    glosses: item.glosses,
    contextFi: item.contextFi,
    contextTranslations: item.contextTranslations,
    canMarkMastered: true,
    mastered: item.mastered,
    ruleIds,
    scopeCssClass,
    srs: item.srs,
    isDue: isSavedItemDue(item),
  };
}

export function vocabEntryToReviewCard(
  entry: VocabEntry,
  article: Pick<AnalyzedArticle, "id" | "titleFi" | "source">,
  labels: Pick<MapperLabels, "kindVocabulary" | "inTextLabel">
): ReviewCardViewModel {
  return {
    id: makeVocabDeckId(entry),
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
    canMarkMastered: false,
    mastered: false,
    isDue: true,
  };
}
