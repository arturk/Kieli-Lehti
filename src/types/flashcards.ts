import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules";
import type { NewsSource, TargetLanguage } from "./linguistics";

export interface ReviewCardViewModel {
  id: string;
  kind: "vocabulary" | "grammar";
  articleId: string;
  articleTitleFi: string;
  source: NewsSource;
  kindLabel: string;
  promptFi: string;
  subtitleFi: string;
  metaNote: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  ruleIds?: CanonicalGrammarRuleId[];
  scopeCssClass?: string;
}
