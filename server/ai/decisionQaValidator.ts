import { GoogleGenAI } from "@google/genai";
import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import { serverConfig } from "../config/env.ts";

export interface QaArticleCheckResult {
  articleId: string;
  passed: boolean;
  averageScore: number;
  flaggedSentenceIndices: number[];
  issues: string[];
}

interface CompactQaArticle {
  articleIndex: number;
  titleFi: string;
  sentences: Array<{
    sentenceIndex: number;
    fi: string;
    en: string;
    ru: string;
    annotations: Array<{
      spanId: string;
      label: string;
      fi: string;
      en: string;
      ru: string;
    }>;
  }>;
}

const MAX_QUESTIONS_PER_CALL = 900;
const CLEAR_ERROR_THRESHOLD = 0.2;

function isDisableWorthyDecisionError(msg: string): boolean {
  return (
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("403") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("API_KEY_INVALID") ||
    msg.includes("not configured")
  );
}

export class DecisionQaValidator {
  private static instance: DecisionQaValidator | null = null;
  private client: GoogleGenAI | null = null;
  private cachedApiKey = "";
  private disabledForRun = false;

  private constructor() {}

  public static getInstance(): DecisionQaValidator {
    if (!DecisionQaValidator.instance) {
      DecisionQaValidator.instance = new DecisionQaValidator();
    }
    return DecisionQaValidator.instance;
  }

  public isDisabled(): boolean {
    return this.disabledForRun;
  }

  private getClient(): GoogleGenAI {
    const apiKey = serverConfig.geminiApiKey;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    if (!this.client || this.cachedApiKey !== apiKey) {
      this.client = new GoogleGenAI({
        apiKey,
        apiVersion: "v1beta",
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
      this.cachedApiKey = apiKey;
    }

    return this.client;
  }

  public async evaluateArticles(
    articles: AnalyzedArticle[],
    onLog?: (msg: string) => void
  ): Promise<Map<string, QaArticleCheckResult>> {
    const results = new Map<string, QaArticleCheckResult>();
    if (articles.length === 0 || this.disabledForRun) {
      return results;
    }

    const compactArticles: CompactQaArticle[] = articles.map((article, articleIndex) => ({
      articleIndex,
      titleFi: article.titleFi,
      sentences: article.sentences.map((sent, sentenceIndex) => ({
        sentenceIndex,
        fi: sent.fiSegments.map((s) => s.text).join(""),
        en: sent.translations.en.map((s) => s.text).join(""),
        ru: sent.translations.ru.map((s) => s.text).join(""),
        annotations: sent.grammarAnnotations.map((ann) => ({
          spanId: ann.spanId,
          label: ann.label,
          fi: ann.finnishFeature,
          en: ann.mappings.en,
          ru: ann.mappings.ru,
        })),
      })),
    }));

    type QuestionMeta = {
      articleIndex: number;
      sentenceIndex: number;
      kind: "translation" | "span";
    };

    const questions: Record<
      string,
      {
        type: "noul";
        instructions: string;
        criteria: { true_description: string; false_description: string };
      }
    > = {};
    const questionMeta = new Map<string, QuestionMeta>();

    for (const art of compactArticles) {
      for (const sent of art.sentences) {
        if (Object.keys(questions).length + 2 > MAX_QUESTIONS_PER_CALL) {
          break;
        }

        const transKey = `t_${art.articleIndex}_${sent.sentenceIndex}`;
        questions[transKey] = {
          type: "noul",
          instructions: `In article ${art.articleIndex}, sentence ${sent.sentenceIndex}, do BOTH 'en' and 'ru' accurately translate the Finnish sentence 'fi' without reversing direction/location cases (like 'to' vs 'in') or mistranslating key facts?`,
          criteria: {
            true_description:
              "Both English and Russian translations faithfully convey the meaning, tense, and case/direction relationships of 'fi'.",
            false_description:
              "Either 'en' or 'ru' reverses key case/direction meaning, mistranslates important words, or drops major clauses.",
          },
        };
        questionMeta.set(transKey, {
          articleIndex: art.articleIndex,
          sentenceIndex: sent.sentenceIndex,
          kind: "translation",
        });

        if (sent.annotations.length > 0) {
          const spanKey = `g_${art.articleIndex}_${sent.sentenceIndex}`;
          questions[spanKey] = {
            type: "noul",
            instructions: `In article ${art.articleIndex}, sentence ${sent.sentenceIndex}, do the items in 'annotations' align the matching functional/idiomatic phrases across 'fi', 'en', and 'ru' (allowing natural translation differences and '...' for split words)?`,
            criteria: {
              true_description:
                "Each annotation pairs the Finnish phrase with its natural English and Russian equivalent in that sentence (including idiomatic phrasing or '...' for non-adjacent words).",
              false_description:
                "An annotation clearly pairs unrelated parts of the sentence across languages, contains broken/garbled fragments, or points to the wrong clause.",
            },
          };
          questionMeta.set(spanKey, {
            articleIndex: art.articleIndex,
            sentenceIndex: sent.sentenceIndex,
            kind: "span",
          });
        }
      }
    }

    if (Object.keys(questions).length === 0) {
      return results;
    }

    try {
      const ai = this.getClient();
      const response = await ai.decisions.create({
        model: "gemini-decision-1",
        input: [
          {
            type: "text",
            text: JSON.stringify({ articles: compactArticles }),
          },
        ],
        questions,
      });

      const answers = response.answers;
      if (!answers) {
        onLog?.(
          "Decisions API QA returned no answers; keeping structurally validated articles."
        );
        return results;
      }

      const perArticleScores = articles.map(() => [] as number[]);
      const perArticleFlagged = articles.map(() => new Set<number>());
      const perArticleIssues = articles.map(() => [] as string[]);

      for (const [key, meta] of questionMeta.entries()) {
        const answer = answers[key];
        if (!answer || answer.type !== "noul") continue;

        perArticleScores[meta.articleIndex].push(answer.noul);
        if (answer.noul < CLEAR_ERROR_THRESHOLD) {
          perArticleFlagged[meta.articleIndex].add(meta.sentenceIndex);
          const checkLabel =
            meta.kind === "translation"
              ? "translation accuracy"
              : "spanId grammatical alignment";
          perArticleIssues[meta.articleIndex].push(
            `S${meta.sentenceIndex} ${checkLabel} (P=${answer.noul.toFixed(2)})`
          );
        }
      }

      articles.forEach((article, idx) => {
        const scores = perArticleScores[idx];
        const averageScore =
          scores.length > 0
            ? scores.reduce((sum, val) => sum + val, 0) / scores.length
            : 1;
        const flaggedSentenceIndices = Array.from(perArticleFlagged[idx]).sort(
          (a, b) => a - b
        );
        const issues = perArticleIssues[idx];

        results.set(article.id, {
          articleId: article.id,
          passed: issues.length === 0,
          averageScore,
          flaggedSentenceIndices,
          issues,
        });
      });

      return results;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isDisableWorthyDecisionError(msg)) {
        this.disabledForRun = true;
        onLog?.(
          `Decisions API QA hit quota/availability limit (${msg}); disabling QA for rest of run and publishing validated articles.`
        );
      } else {
        onLog?.(
          `Decisions API QA skipped due to transient error (${msg}); publishing validated articles.`
        );
      }
      return results;
    }
  }
}
