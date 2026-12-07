import { GRAMMAR_RULE_EXAMPLES } from "../data/grammarRuleExamples";
import {
  GRAMMAR_SCOPE_FAMILIES,
  STATIC_GRAMMAR_RULE_BY_ID,
} from "../data/grammarScopeRules";
import type { SupportedLocale } from "../i18n/types";
import type {
  ReviewCardViewModel,
  SavedGrammarCard,
  SavedWordCard,
} from "../types/flashcards";
import type { AnalyzedArticle, VocabEntry } from "../types/linguistics";

interface MapperLabels {
  kindVocabulary: string;
  kindSavedGrammar?: string;
  kindCoreRule?: string;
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
    origin: "article-vocab",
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

export function savedWordToReviewCard(
  card: SavedWordCard,
  labels: MapperLabels
): ReviewCardViewModel {
  const subtitleParts: string[] = [];
  if (card.formInArticle && card.formInArticle !== card.lemma) {
    subtitleParts.push(`${labels.inTextLabel} ${card.formInArticle}`);
  }
  if (card.partOfSpeech) {
    subtitleParts.push(card.partOfSpeech);
  }

  return {
    id: card.id,
    kind: "vocabulary",
    origin: "article-vocab",
    articleId: card.articleId,
    articleTitleFi: card.articleTitleFi,
    source: card.source,
    kindLabel: labels.kindVocabulary,
    promptFi: card.lemma,
    subtitleFi: subtitleParts.join(" · "),
    metaNote: card.morphologyNote,
    syllables: card.syllables,
    glosses: card.glosses,
    contextFi: card.contextFi,
    contextTranslations: card.contextTranslations,
    savedAt: card.savedAt,
  };
}

export function savedGrammarToReviewCard(
  card: SavedGrammarCard,
  locale: SupportedLocale,
  labels: MapperLabels
): ReviewCardViewModel {
  const primaryRuleId = card.ruleIds[0];
  const primaryMatch = primaryRuleId
    ? STATIC_GRAMMAR_RULE_BY_ID.get(primaryRuleId)
    : undefined;
  const fallbackLang = locale === "ru" ? "ru" : "en";
  const simpleRule =
    card.simpleExplanations?.[fallbackLang] ||
    primaryMatch?.rule.simpleRule[locale] ||
    undefined;
  const explanation =
    card.explanations[fallbackLang] ||
    primaryMatch?.rule.whenUsed[locale] ||
    "";

  return {
    id: card.id,
    kind: "grammar",
    origin: "article-grammar",
    articleId: card.articleId,
    articleTitleFi: card.articleTitleFi,
    source: card.source,
    kindLabel: labels.kindSavedGrammar ?? card.label,
    promptFi: card.finnishFeature,
    subtitleFi:
      card.label ||
      (primaryMatch
        ? `${primaryMatch.rule.shortName[locale]} · ${primaryMatch.rule.pattern}`
        : ""),
    metaNote: explanation,
    simpleRule,
    howFormed: primaryMatch?.rule.howFormed[locale],
    glosses: card.mappings,
    contextFi: card.contextFi,
    contextTranslations: card.contextTranslations,
    ruleIds: card.ruleIds,
    scopeId: primaryMatch?.scope.id,
    scopeCssClass:
      card.scopeCssClass ??
      (primaryMatch ? `grammar-scope-${primaryMatch.scope.id}` : "grammar-slot-0"),
    savedAt: card.savedAt,
  };
}

export function buildCoreRuleReviewCards(
  locale: SupportedLocale,
  labels: Pick<MapperLabels, "kindCoreRule">
): ReviewCardViewModel[] {
  const cards: ReviewCardViewModel[] = [];

  for (const scope of GRAMMAR_SCOPE_FAMILIES) {
    for (const rule of scope.rules) {
      const examples = GRAMMAR_RULE_EXAMPLES[rule.id] ?? [];
      const primaryExample = examples[0];
      const promptFi = primaryExample?.exampleFi ?? rule.pattern;

      cards.push({
        id: `rule::${rule.id}`,
        kind: "grammar",
        origin: "core-rule",
        articleId: "",
        articleTitleFi: scope.title[locale],
        source: "Yle Uutiset",
        kindLabel: `${labels.kindCoreRule ?? scope.title[locale]} · ${scope.title[locale]}`,
        promptFi,
        subtitleFi: `${rule.shortName[locale]} · ${rule.pattern}`,
        metaNote: rule.whenUsed[locale],
        simpleRule: rule.simpleRule[locale],
        howFormed: rule.howFormed[locale],
        trick: primaryExample?.trick[locale],
        wordSteps: primaryExample?.wordSteps.map((step) => ({
          formFi: step.formFi,
          changeHint: step.changeHint,
          reason: step.reason[locale],
        })),
        glosses: {
          en: primaryExample?.translation.en ?? rule.title.en,
          ru: primaryExample?.translation.ru ?? rule.title.ru,
        },
        contextFi: primaryExample?.exampleFi ?? "",
        contextTranslations: {
          en: primaryExample?.translation.en ?? rule.shortContrast.en,
          ru: primaryExample?.translation.ru ?? rule.shortContrast.ru,
        },
        ruleIds: [rule.id],
        scopeId: scope.id,
        scopeCssClass: `grammar-scope-${scope.id}`,
      });
    }
  }

  return cards;
}
