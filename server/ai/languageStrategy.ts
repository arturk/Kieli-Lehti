import { Type } from "@google/genai";
import { TARGET_LANGUAGES, type TargetLanguage } from "../../src/types/linguistics.ts";

export interface LanguageStrategy {
  readonly code: TargetLanguage;
  readonly name: string;
  readonly promptGuidance: string;
}

const STRATEGIES: Record<TargetLanguage, LanguageStrategy> = {
  en: {
    code: "en",
    name: "English",
    promptGuidance:
      "Clear, natural journalistic English matching the exact meaning of the Finnish original—use natural English word order and punctuation (never copy Finnish commas before 'that', and match quotation marks cleanly).",
  },
  ru: {
    code: "ru",
    name: "Russian",
    promptGuidance:
      "Accurate literary/journalistic Russian suited for a post-YKI learner, preserving case/aspect precision, natural Russian word order, and consistent Cyrillic transliteration of all foreign personal names, clubs, and leagues throughout the article.",
  },
};

export function getTargetLanguageStrategies(
  languages: ReadonlyArray<TargetLanguage> = TARGET_LANGUAGES
): LanguageStrategy[] {
  return languages.map((code) => STRATEGIES[code]);
}

function buildLanguageStringMapSchema(strategies: LanguageStrategy[]) {
  const properties: Record<string, { type: Type }> = {};
  for (const lang of strategies) {
    properties[lang.code] = {
      type: Type.STRING,
    };
  }
  return {
    type: Type.OBJECT,
    properties,
    required: strategies.map((l) => l.code),
  };
}

function buildSegmentedTranslationsSchema(strategies: LanguageStrategy[]) {
  const properties: Record<string, unknown> = {};
  for (const lang of strategies) {
    properties[lang.code] = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          spanId: { type: Type.STRING },
        },
        required: ["text"],
      },
    };
  }
  return {
    type: Type.OBJECT,
    properties,
    required: strategies.map((l) => l.code),
  };
}

function buildUsageExamplesSchema(strategies: LanguageStrategy[]) {
  return {
    type: Type.ARRAY,
    description:
      "1 concise conversational recipe with wordSteps and a playful teacher trick.",
    items: {
      type: Type.OBJECT,
      properties: {
        goal: buildLanguageStringMapSchema(strategies),
        steps: buildLanguageStringMapSchema(strategies),
        wordSteps: {
          type: Type.ARRAY,
          description:
            "Required 2-4 step word transformation chain (base -> stem -> ending) showing why each letter shifts.",
          items: {
            type: Type.OBJECT,
            properties: {
              formFi: { type: Type.STRING },
              changeHint: { type: Type.STRING },
              reason: buildLanguageStringMapSchema(strategies),
            },
            required: ["formFi", "reason"],
          },
        },
        trick: buildLanguageStringMapSchema(strategies),
        exampleFi: { type: Type.STRING },
        translation: buildLanguageStringMapSchema(strategies),
      },
      required: [
        "goal",
        "steps",
        "wordSteps",
        "trick",
        "exampleFi",
        "translation",
      ],
    },
  };
}

function buildArticleAnalysisObjectSchema(
  strategies: LanguageStrategy[],
  includeArticleIndex: boolean
) {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  if (includeArticleIndex) {
    properties.articleIndex = {
      type: Type.INTEGER,
      description: "0-based [Article N] index.",
    };
    required.push("articleIndex");
  }

  Object.assign(properties, {
    titleTranslations: buildLanguageStringMapSchema(strategies),
    leadTranslations: buildLanguageStringMapSchema(strategies),
    sentences: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sentenceIndex: {
            type: Type.INTEGER,
            description: "0-based [S{N}] index.",
          },
          fiSegments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                spanId: { type: Type.STRING },
              },
              required: ["text"],
            },
          },
          translations: buildSegmentedTranslationsSchema(strategies),
          grammarAnnotations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                spanId: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ["case", "rection", "clause", "subject", "connector"],
                },
                label: { type: Type.STRING },
                ruleIds: {
                  type: Type.ARRAY,
                  description: "1-3 canonical rule IDs from allowed list.",
                  items: { type: Type.STRING },
                },
                lemma: { type: Type.STRING },
                simpleExplanations: buildLanguageStringMapSchema(strategies),
                grammarBookExplanations: buildLanguageStringMapSchema(strategies),
                usageExamples: buildUsageExamplesSchema(strategies),
              },
              required: [
                "spanId",
                "category",
                "label",
                "ruleIds",
                "lemma",
                "simpleExplanations",
                "grammarBookExplanations",
                "usageExamples",
              ],
            },
          },
        },
        required: ["sentenceIndex", "fiSegments", "translations", "grammarAnnotations"],
      },
    },
    vocabulary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sentenceIndex: {
            type: Type.INTEGER,
            description: "0-based [S{N}] index containing formInArticle.",
          },
          lemma: { type: Type.STRING },
          formInArticle: { type: Type.STRING },
          partOfSpeech: { type: Type.STRING },
          morphologyNote: { type: Type.STRING },
          glosses: buildLanguageStringMapSchema(strategies),
        },
        required: [
          "sentenceIndex",
          "lemma",
          "formInArticle",
          "partOfSpeech",
          "morphologyNote",
          "glosses",
        ],
      },
    },
  });

  required.push("titleTranslations", "leadTranslations", "sentences", "vocabulary");

  return {
    type: Type.OBJECT,
    properties,
    required,
  };
}

export function buildLinguisticResponseSchema(
  strategies: LanguageStrategy[] = getTargetLanguageStrategies()
) {
  return buildArticleAnalysisObjectSchema(strategies, false);
}

export function buildBatchLinguisticResponseSchema(
  strategies: LanguageStrategy[] = getTargetLanguageStrategies()
) {
  return {
    type: Type.OBJECT,
    properties: {
      articles: {
        type: Type.ARRAY,
        items: buildArticleAnalysisObjectSchema(strategies, true),
      },
    },
    required: ["articles"],
  };
}

export function buildSimplifyExplanationsSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            idx: { type: Type.INTEGER },
            en: { type: Type.STRING },
            ru: { type: Type.STRING },
          },
          required: ["idx", "en", "ru"],
        },
      },
    },
    required: ["items"],
  };
}

export function buildRepairUsageExamplesSchema(
  strategies: LanguageStrategy[] = getTargetLanguageStrategies()
) {
  return {
    type: Type.OBJECT,
    properties: {
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            idx: { type: Type.INTEGER },
            usageExamples: buildUsageExamplesSchema(strategies),
          },
          required: ["idx", "usageExamples"],
        },
      },
    },
    required: ["items"],
  };
}
