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
      "Clear, natural journalistic English matching the exact meaning and syntactic relationships of the Finnish original.",
  },
  ru: {
    code: "ru",
    name: "Russian",
    promptGuidance:
      "Accurate literary/journalistic Russian suited for a post-YKI learner, preserving case/aspect precision and natural Russian word order.",
  },
};

export function getTargetLanguageStrategies(
  languages: ReadonlyArray<TargetLanguage> = TARGET_LANGUAGES
): LanguageStrategy[] {
  return languages.map((code) => STRATEGIES[code]);
}

function buildLanguageStringMapSchema(
  strategies: LanguageStrategy[],
  descriptionTemplate: (lang: LanguageStrategy) => string
) {
  const properties: Record<string, { type: Type; description: string }> = {};
  for (const lang of strategies) {
    properties[lang.code] = {
      type: Type.STRING,
      description: descriptionTemplate(lang),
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
      description: `Ordered ${lang.name} sentence segments whose concatenated .text forms the natural ${lang.name} translation. Every spanId tagged in fiSegments MUST also tag the corresponding grammatical phrase here.`,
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

function buildArticleAnalysisObjectSchema(
  strategies: LanguageStrategy[],
  includeArticleIndex: boolean
) {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  if (includeArticleIndex) {
    properties.articleIndex = {
      type: Type.INTEGER,
      description:
        "Zero-based index matching [Article N] from the input list.",
    };
    required.push("articleIndex");
  }

  Object.assign(properties, {
    titleTranslations: buildLanguageStringMapSchema(
      strategies,
      (lang) => `Accurate journalistic ${lang.name} translation of the Finnish headline.`
    ),
    leadTranslations: buildLanguageStringMapSchema(
      strategies,
      (lang) => `Accurate ${lang.name} translation of the article lead paragraph.`
    ),
    sentences: {
      type: Type.ARRAY,
      description:
        "All sentences from the Finnish paragraphs in exact reading order, each paired with synchronized translations and grammar annotations.",
      items: {
        type: Type.OBJECT,
        properties: {
          paragraphIndex: {
            type: Type.INTEGER,
            description: "Zero-based index of the source paragraph.",
          },
          fiSegments: {
            type: Type.ARRAY,
            description:
              "Ordered segments whose concatenated .text reconstructs the exact original Finnish sentence including spaces and punctuation.",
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
            description: "Clear, learner-friendly notes for every spanId present in this sentence.",
            items: {
              type: Type.OBJECT,
              properties: {
                spanId: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    "Strictly one of: 'case', 'rection', 'clause', 'subject', 'connector'.",
                },
                label: {
                  type: Type.STRING,
                  description:
                    "Short Finnish grammar tag for reference, e.g. 'Partitiivi', 'Elatiivi', 'Passiivi', 'Verbirektio'.",
                },
                lemma: {
                  type: Type.STRING,
                  description: "Dictionary base form(s) of the Finnish expression.",
                },
                finnishFeature: {
                  type: Type.STRING,
                  description: "Exact Finnish phrase shown in this span.",
                },
                mappings: buildLanguageStringMapSchema(
                  strategies,
                  (lang) =>
                    `Matching ${lang.name} phrase from the translation for this span.`
                ),
                explanations: buildLanguageStringMapSchema(
                  strategies,
                  (lang) =>
                    `Exactly two short, plain sentences in ${lang.name} for someone with no linguistics training: Sentence 1 explains what ending or word pattern Finnish uses (putting the official Finnish term in brackets, e.g. '(partitiivi)'); Sentence 2 explains in everyday words why Finnish chooses it here and how ${lang.name} says the same idea.`
                ),
              },
              required: [
                "spanId",
                "category",
                "label",
                "lemma",
                "finnishFeature",
                "mappings",
                "explanations",
              ],
            },
          },
        },
        required: ["paragraphIndex", "fiSegments", "translations", "grammarAnnotations"],
      },
    },
    vocabulary: {
      type: Type.ARRAY,
      description:
        "7 to 9 useful Finnish words and expressions from this article.",
      items: {
        type: Type.OBJECT,
        properties: {
          lemma: {
            type: Type.STRING,
            description: "Dictionary base form (nominative singular or 1st infinitive).",
          },
          formInArticle: {
            type: Type.STRING,
            description: "Exact inflected form appearing in the article.",
          },
          partOfSpeech: {
            type: Type.STRING,
            description: "e.g. 'substantiivi', 'verbi', 'adjektiivi', 'adverbi', 'ilmaus'.",
          },
          morphologyNote: {
            type: Type.STRING,
            description: "Brief plain form hint, e.g. 'gen. -n, part. -a; pairs with -sta/-stä (elatiivi)'.",
          },
          glosses: buildLanguageStringMapSchema(
            strategies,
            (lang) => `Precise ${lang.name} gloss matching the article context.`
          ),
          contextFi: {
            type: Type.STRING,
            description: "Exact Finnish sentence from the article containing this word.",
          },
          contextTranslations: buildLanguageStringMapSchema(
            strategies,
            (lang) => `${lang.name} translation of the context sentence.`
          ),
        },
        required: [
          "lemma",
          "formInArticle",
          "partOfSpeech",
          "morphologyNote",
          "glosses",
          "contextFi",
          "contextTranslations",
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
        description:
          "Ordered list of linguistic analyses corresponding to each [Article N] in the input.",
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
        description:
          "Simplified two-sentence grammar explanations matching every input idx.",
        items: {
          type: Type.OBJECT,
          properties: {
            idx: {
              type: Type.INTEGER,
              description: "Exact numeric idx from the input item.",
            },
            en: {
              type: Type.STRING,
              description:
                "Two short plain English sentences: (1) what form/pattern Finnish uses with the Finnish grammar term in brackets, (2) why Finnish uses it here compared to English.",
            },
            ru: {
              type: Type.STRING,
              description:
                "Two short plain Russian sentences: (1) what form/pattern Finnish uses with the Finnish grammar term in brackets, (2) why Finnish uses it here compared to Russian.",
            },
          },
          required: ["idx", "en", "ru"],
        },
      },
    },
    required: ["items"],
  };
}
