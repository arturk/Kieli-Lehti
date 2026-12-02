import type { TargetLanguage } from "../../../src/types/linguistics.ts";
import type { RuleEvaluationResult } from "../grammar/types.ts";

export interface TemplateRenderKey {
  ruleId: string;
  ruleVersion: string;
  targetLanguage: TargetLanguage;
  contextSignature?: string;
}

export interface TemplateRenderInput {
  ruleResult: RuleEvaluationResult;
  sentenceText: string;
  fallbackExplanations?: Record<TargetLanguage, string>;
}

export interface RenderedTemplateResult {
  rendered: boolean;
  explanations: Record<TargetLanguage, string>;
  usedRuleId?: string;
  usedRuleVersion?: string;
  cacheSignatures?: Record<TargetLanguage, string>;
  reason: string;
}

export interface TemplateStructureCheck {
  valid: boolean;
  enSentenceCount: number;
  ruSentenceCount: number;
  hasEnBracketTerm: boolean;
  hasRuBracketTerm: boolean;
  issues: string[];
}

export type RuleTemplateAuthor = (
  result: RuleEvaluationResult,
  sentenceText: string
) => Record<TargetLanguage, string> | null;
