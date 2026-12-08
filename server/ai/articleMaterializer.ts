import crypto from "node:crypto";
import {
  LANGUAGE_SIGNATURE,
  type AlignedSentence,
  type AnalyzedArticle,
  type GrammarAnnotation,
  type GrammarCategory,
  type GrammarUsageExample,
  type TargetLanguage,
  type TextSegment,
  type VocabEntry,
} from "../../src/types/linguistics.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import {
  normalizeWhitespace,
  type SplitFinnishSentence,
} from "../utils/finnishSentences.ts";
import {
  canonicalizeFinnishForComparison,
  extractSpanPhrase,
  repairSegmentJoinSpacing,
  repairTranslationJoinSpacing,
  sanitizeSegments,
  trimSpuriousTrailingPeriod,
} from "./segmentAlignment.ts";

function normalizeSegmentSpanIds(segments: TextSegment[]): TextSegment[] {
  return segments.map((seg) => {
    const normId = typeof seg.spanId === "string" ? seg.spanId.trim().toLowerCase() : "";
    return normId ? { text: seg.text, spanId: normId } : { text: seg.text };
  });
}

export class ArticleValidationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ArticleValidationError";
  }
}

const VALID_CATEGORIES = new Set<GrammarCategory>([
  "case",
  "rection",
  "clause",
  "subject",
  "connector",
]);

export interface RawWordStepPayload {
  formFi?: string;
  changeHint?: string;
  reason?: Record<TargetLanguage, string>;
}

export interface RawUsageExamplePayload {
  goal?: Record<TargetLanguage, string>;
  steps?: Record<TargetLanguage, string>;
  wordSteps?: RawWordStepPayload[];
  trick?: Record<TargetLanguage, string>;
  exampleFi?: string;
  translation?: Record<TargetLanguage, string>;
}

export interface RawGrammarAnnotationPayload {
  spanId: string;
  category: GrammarCategory;
  label: string;
  ruleIds?: string[];
  lemma: string;
  explanations?: Record<TargetLanguage, string>;
  simpleExplanations?: Record<TargetLanguage, string>;
  grammarBookExplanations?: Record<TargetLanguage, string>;
  usageExamples?: RawUsageExamplePayload[];
}

export interface RawSentencePayload {
  sentenceIndex: number;
  fiSegments: TextSegment[];
  translations: Record<TargetLanguage, TextSegment[]>;
  grammarAnnotations: RawGrammarAnnotationPayload[];
}

export interface RawVocabPayload {
  sentenceIndex: number;
  lemma: string;
  formInArticle: string;
  partOfSpeech: string;
  morphologyNote: string;
  glosses: Record<TargetLanguage, string>;
}

export interface GeminiAnalysisPayload {
  articleIndex?: number;
  titleTranslations: Record<TargetLanguage, string>;
  leadTranslations: Record<TargetLanguage, string>;
  sentences: RawSentencePayload[];
  vocabulary: RawVocabPayload[];
}

export interface GeminiBatchPayload {
  articles: GeminiAnalysisPayload[];
}

export function sanitizeUsageExamplesPayload(
  rawExamples: RawUsageExamplePayload[] | undefined
): GrammarUsageExample[] {
  if (!Array.isArray(rawExamples)) return [];
  return rawExamples
    .map((ex) => {
      const validWordSteps = Array.isArray(ex.wordSteps)
        ? ex.wordSteps
            .slice(0, 6)
            .map((ws) => ({
              formFi: (ws.formFi ?? "").trim(),
              ...(typeof ws.changeHint === "string" && ws.changeHint.trim()
                ? { changeHint: ws.changeHint.trim() }
                : {}),
              reason: {
                en: (ws.reason?.en ?? "").trim(),
                ru: (ws.reason?.ru ?? "").trim(),
              },
            }))
            .filter((ws) => ws.formFi && ws.reason.en && ws.reason.ru)
        : [];
      const trickEn = (ex.trick?.en ?? "").trim();
      const trickRu = (ex.trick?.ru ?? "").trim();

      return {
        goal: {
          en: (ex.goal?.en ?? "").trim(),
          ru: (ex.goal?.ru ?? "").trim(),
        },
        steps: {
          en: (ex.steps?.en ?? "").trim(),
          ru: (ex.steps?.ru ?? "").trim(),
        },
        ...(validWordSteps.length > 0 ? { wordSteps: validWordSteps } : {}),
        ...(trickEn && trickRu ? { trick: { en: trickEn, ru: trickRu } } : {}),
        exampleFi: (ex.exampleFi ?? "").trim(),
        translation: {
          en: (ex.translation?.en ?? "").trim(),
          ru: (ex.translation?.ru ?? "").trim(),
        },
      };
    })
    .filter(
      (ex) =>
        ex.goal.en &&
        ex.goal.ru &&
        ex.steps.en &&
        ex.steps.ru &&
        ex.exampleFi &&
        ex.translation.en &&
        ex.translation.ru
    )
    .slice(0, 3);
}

export function resolveSentenceForVocab(
  vocabItem: RawVocabPayload,
  sentences: AlignedSentence[],
  sentenceTextCache: string[]
): AlignedSentence | undefined {
  if (
    Number.isInteger(vocabItem.sentenceIndex) &&
    vocabItem.sentenceIndex >= 0 &&
    vocabItem.sentenceIndex < sentences.length
  ) {
    return sentences[vocabItem.sentenceIndex];
  }

  const formNeedle = (vocabItem.formInArticle ?? "").trim().toLowerCase();
  if (formNeedle) {
    const matchedIdx = sentenceTextCache.findIndex((text) =>
      text.toLowerCase().includes(formNeedle)
    );
    if (matchedIdx >= 0) {
      return sentences[matchedIdx];
    }
  }

  const lemmaNeedle = (vocabItem.lemma ?? "").trim().toLowerCase();
  if (lemmaNeedle.length >= 4) {
    const stem = lemmaNeedle.slice(0, Math.min(lemmaNeedle.length, 5));
    const matchedIdx = sentenceTextCache.findIndex((text) =>
      text.toLowerCase().includes(stem)
    );
    if (matchedIdx >= 0) {
      return sentences[matchedIdx];
    }
  }

  return sentences[0];
}

export function materializeArticle(
  raw: RawNewsArticle,
  payload: GeminiAnalysisPayload,
  expectedSentences: SplitFinnishSentence[]
): AnalyzedArticle {
  const articleId = crypto
    .createHash("md5")
    .update(raw.guid)
    .digest("hex")
    .slice(0, 12);

  const rawSentencesByIndex = new Map<number, RawSentencePayload>();
  (payload.sentences ?? []).forEach((sent, fallbackIdx) => {
    const idx =
      typeof sent.sentenceIndex === "number" && Number.isInteger(sent.sentenceIndex)
        ? sent.sentenceIndex
        : fallbackIdx;
    if (!rawSentencesByIndex.has(idx)) {
      rawSentencesByIndex.set(idx, sent);
    }
  });

  const orderedPayloads: Array<{
    expected: SplitFinnishSentence;
    sent: RawSentencePayload;
  }> = [];

  for (const expected of expectedSentences) {
    const matched = rawSentencesByIndex.get(expected.sentenceIndex);
    if (matched) {
      orderedPayloads.push({ expected, sent: matched });
    }
  }

  const sentences: AlignedSentence[] = orderedPayloads.map(({ expected, sent }) => {
    const fiSegmentsRaw = trimSpuriousTrailingPeriod(
      normalizeSegmentSpanIds(sent.fiSegments ?? []),
      expected.text
    );
    const enSegmentsRaw = normalizeSegmentSpanIds(sent.translations?.en ?? []);
    const ruSegmentsRaw = normalizeSegmentSpanIds(sent.translations?.ru ?? []);

    const fiSpanIds = new Set(
      fiSegmentsRaw.map((s) => s.spanId).filter((id): id is string => Boolean(id))
    );

    const candidateSpanIds = new Set<string>();
    for (const ann of sent.grammarAnnotations ?? []) {
      const normSpanId =
        typeof ann.spanId === "string" ? ann.spanId.trim().toLowerCase() : "";
      if (normSpanId && fiSpanIds.has(normSpanId)) {
        candidateSpanIds.add(normSpanId);
      }
    }

    const sanitizedFi = sanitizeSegments(fiSegmentsRaw, candidateSpanIds);
    const sanitizedEn = sanitizeSegments(enSegmentsRaw, candidateSpanIds);
    const sanitizedRu = sanitizeSegments(ruSegmentsRaw, candidateSpanIds);

    const fullEnSentence = normalizeWhitespace(
      enSegmentsRaw.map((s) => s.text).join("")
    );
    const fullRuSentence = normalizeWhitespace(
      ruSegmentsRaw.map((s) => s.text).join("")
    );

    const annotationsMap = new Map<string, GrammarAnnotation>();
    for (const ann of sent.grammarAnnotations ?? []) {
      const normSpanId =
        typeof ann.spanId === "string" ? ann.spanId.trim().toLowerCase() : "";
      if (!normSpanId || !candidateSpanIds.has(normSpanId)) continue;

      const finnishFeature = extractSpanPhrase(sanitizedFi, normSpanId);
      const enMapping = extractSpanPhrase(sanitizedEn, normSpanId) || fullEnSentence;
      const ruMapping = extractSpanPhrase(sanitizedRu, normSpanId) || fullRuSentence;
      if (!finnishFeature || !enMapping || !ruMapping) continue;

      const category: GrammarCategory = VALID_CATEGORIES.has(ann.category)
        ? ann.category
        : "case";

      const simpleEn = (ann.simpleExplanations?.en ?? ann.explanations?.en ?? "").trim();
      const simpleRu = (ann.simpleExplanations?.ru ?? ann.explanations?.ru ?? "").trim();
      const bookEn = (ann.grammarBookExplanations?.en ?? "").trim();
      const bookRu = (ann.grammarBookExplanations?.ru ?? "").trim();
      const validExamples = sanitizeUsageExamplesPayload(ann.usageExamples);

      annotationsMap.set(normSpanId, {
        spanId: normSpanId,
        category,
        label: (ann.label ?? "").trim(),
        ...(Array.isArray(ann.ruleIds) ? { ruleIds: ann.ruleIds } : {}),
        lemma: (ann.lemma ?? "").trim(),
        finnishFeature,
        mappings: {
          en: enMapping,
          ru: ruMapping,
        },
        explanations: {
          en: simpleEn,
          ru: simpleRu,
        },
        ...(simpleEn && simpleRu
          ? { simpleExplanations: { en: simpleEn, ru: simpleRu } }
          : {}),
        ...(bookEn && bookRu
          ? { grammarBookExplanations: { en: bookEn, ru: bookRu } }
          : {}),
        ...(validExamples.length > 0 ? { usageExamples: validExamples } : {}),
      });
    }

    const validSpanIds = new Set(annotationsMap.keys());
    const finalFiSegments = repairSegmentJoinSpacing(
      sanitizeSegments(sanitizedFi, validSpanIds),
      expected.text
    );
    const finalEnSegments = repairTranslationJoinSpacing(
      sanitizeSegments(sanitizedEn, validSpanIds)
    );
    const finalRuSegments = repairTranslationJoinSpacing(
      sanitizeSegments(sanitizedRu, validSpanIds)
    );
    return {
      id: `${articleId}-sent-${expected.sentenceIndex}`,
      paragraphIndex: expected.paragraphIndex,
      fiSegments: finalFiSegments,
      translations: {
        en: finalEnSegments,
        ru: finalRuSegments,
      },
      grammarAnnotations: Array.from(annotationsMap.values()),
    };
  });

  const sentenceFiTexts = sentences.map((s) =>
    s.fiSegments.map((seg) => seg.text).join("")
  );

  const vocabulary: VocabEntry[] = (payload.vocabulary ?? []).map((item, idx) => {
    const contextSent = resolveSentenceForVocab(item, sentences, sentenceFiTexts);
    const contextFi = contextSent
      ? contextSent.fiSegments.map((seg) => seg.text).join("").trim()
      : "";
    const contextEn = contextSent
      ? contextSent.translations.en.map((seg) => seg.text).join("").trim()
      : "";
    const contextRu = contextSent
      ? contextSent.translations.ru.map((seg) => seg.text).join("").trim()
      : "";

    return {
      id: `${articleId}-vocab-${idx}`,
      lemma: (item.lemma ?? "").trim(),
      formInArticle: (item.formInArticle ?? "").trim(),
      partOfSpeech: (item.partOfSpeech ?? "").trim(),
      morphologyNote: (item.morphologyNote ?? "").trim(),
      glosses: {
        en: (item.glosses?.en ?? "").trim(),
        ru: (item.glosses?.ru ?? "").trim(),
      },
      contextFi,
      contextTranslations: {
        en: contextEn,
        ru: contextRu,
      },
    };
  });

  const wordCount = raw.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(2, Math.round(wordCount / 95));

  return {
    id: articleId,
    guid: raw.guid,
    contentHash: raw.contentHash,
    languageSignature: LANGUAGE_SIGNATURE,
    source: raw.source,
    section: raw.section,
    titleFi: raw.titleFi,
    titleTranslations: {
      en: (payload.titleTranslations?.en ?? "").trim(),
      ru: (payload.titleTranslations?.ru ?? "").trim(),
    },
    url: raw.url,
    publishedAt: raw.publishedAt,
    analyzedAt: new Date().toISOString(),
    leadFi: raw.leadFi,
    leadTranslations: {
      en: (payload.leadTranslations?.en ?? "").trim(),
      ru: (payload.leadTranslations?.ru ?? "").trim(),
    },
    readingMinutes,
    sentences,
    vocabulary,
  };
}

export function validateMaterializedArticle(
  raw: RawNewsArticle,
  article: AnalyzedArticle,
  expectedSentences: SplitFinnishSentence[],
  options: { minVocabOverride?: number } = {}
): void {
  if (!article.titleTranslations.en || !article.titleTranslations.ru) {
    throw new ArticleValidationError("Missing headline translation(s).");
  }

  if (
    raw.leadFi.trim().length > 0 &&
    (!article.leadTranslations.en || !article.leadTranslations.ru)
  ) {
    throw new ArticleValidationError("Missing lead translation(s).");
  }

  if (expectedSentences.length === 0) {
    throw new ArticleValidationError("Article has no split input sentences.");
  }

  if (article.sentences.length !== expectedSentences.length) {
    throw new ArticleValidationError(
      `Sentence count mismatch: expected ${expectedSentences.length}, got ${article.sentences.length}.`
    );
  }

  let annotatedSentenceCount = 0;
  let substantiveSentenceCount = 0;

  for (let i = 0; i < article.sentences.length; i += 1) {
    const sent = article.sentences[i];
    const expected = expectedSentences[i];

    const fiJoined = sent.fiSegments.map((s) => s.text).join("");
    const reconstructedCanon = canonicalizeFinnishForComparison(fiJoined);
    const expectedCanon = canonicalizeFinnishForComparison(expected.text);

    if (
      reconstructedCanon !== expectedCanon &&
      reconstructedCanon.replace(/\s+/g, "") !== expectedCanon.replace(/\s+/g, "")
    ) {
      throw new ArticleValidationError(
        `Sentence S${expected.sentenceIndex} Finnish text mismatch (expected="${expectedCanon.slice(0, 120)}" vs got="${reconstructedCanon.slice(0, 120)}").`
      );
    }

    const enText = normalizeWhitespace(
      sent.translations.en.map((s) => s.text).join("")
    );
    const ruText = normalizeWhitespace(
      sent.translations.ru.map((s) => s.text).join("")
    );
    if (!enText || !ruText) {
      throw new ArticleValidationError(
        `Sentence S${expected.sentenceIndex} missing English or Russian translation.`
      );
    }

    const wordCount = expected.text
      .trim()
      .split(/\s+/)
      .filter((tok) => /[a-zäöåA-ZÄÖÅ]{2,}/.test(tok)).length;

    for (const ann of sent.grammarAnnotations) {
      if (
        !ann.label ||
        !ann.lemma ||
        !ann.finnishFeature ||
        !ann.mappings.en ||
        !ann.mappings.ru ||
        !ann.explanations.en ||
        !ann.explanations.ru
      ) {
        throw new ArticleValidationError(
          `Sentence S${expected.sentenceIndex} has incomplete grammar annotation (${ann.spanId}).`
        );
      }

      if (wordCount >= 5 || sent.grammarAnnotations.length >= 2) {
        const enAligned = extractSpanPhrase(sent.translations.en, ann.spanId);
        const ruAligned = extractSpanPhrase(sent.translations.ru, ann.spanId);
        if (!enAligned || !ruAligned) {
          throw new ArticleValidationError(
            `Sentence S${expected.sentenceIndex} missing aligned translation span (${ann.spanId}).`
          );
        }
      }

      if (!ann.usageExamples || ann.usageExamples.length === 0) {
        throw new ArticleValidationError(
          `Sentence S${expected.sentenceIndex} missing usageExamples (${ann.spanId}).`
        );
      }
      for (const ex of ann.usageExamples) {
        if (
          !ex.wordSteps ||
          ex.wordSteps.length < 2 ||
          !ex.trick?.en ||
          !ex.trick?.ru
        ) {
          throw new ArticleValidationError(
            `Sentence S${expected.sentenceIndex} missing required wordSteps or trick (${ann.spanId}).`
          );
        }
      }
    }

    if (wordCount >= 4) {
      substantiveSentenceCount += 1;
    }
    if (wordCount >= 5 && sent.grammarAnnotations.length === 0) {
      throw new ArticleValidationError(
        `Sentence S${expected.sentenceIndex} has ${wordCount} words with 0 grammar annotations.`
      );
    }

    if (sent.grammarAnnotations.length > 0) {
      annotatedSentenceCount += 1;
    }
  }

  const targetSentenceBase =
    substantiveSentenceCount > 0
      ? substantiveSentenceCount
      : article.sentences.length;
  const minAnnotatedSentences = Math.max(
    1,
    Math.ceil(targetSentenceBase * 0.75)
  );
  if (annotatedSentenceCount < minAnnotatedSentences) {
    throw new ArticleValidationError(
      `Insufficient aligned grammar annotations: ${annotatedSentenceCount}/${article.sentences.length} sentences annotated.`
    );
  }

  const minVocab =
    options.minVocabOverride ?? Math.min(5, Math.max(3, article.sentences.length));
  if (article.vocabulary.length < minVocab) {
    throw new ArticleValidationError(
      `Too few vocabulary items: ${article.vocabulary.length} < ${minVocab}.`
    );
  }

  for (const vocab of article.vocabulary) {
    if (
      !vocab.lemma ||
      !vocab.formInArticle ||
      !vocab.glosses.en ||
      !vocab.glosses.ru ||
      !vocab.contextFi ||
      !vocab.contextTranslations.en ||
      !vocab.contextTranslations.ru
    ) {
      throw new ArticleValidationError(
        `Incomplete vocabulary entry (${vocab.lemma || "unknown"}).`
      );
    }
  }
}

export interface UsageExampleRepairTarget {
  sentenceIdx: number;
  annotationIdx: number;
  reason: string;
}

export interface SliceRecoverabilityReport {
  fatalErrors: string[];
  repairableSentenceIndices: number[];
  repairableSentenceReasons: string[];
  missingUsageExampleTargets: UsageExampleRepairTarget[];
}

export function hasCompleteUsageExamples(ann: GrammarAnnotation): boolean {
  if (!ann.usageExamples || ann.usageExamples.length === 0) return false;
  return ann.usageExamples.every(
    (ex) =>
      Boolean(ex.wordSteps && ex.wordSteps.length >= 2) &&
      Boolean(ex.trick?.en) &&
      Boolean(ex.trick?.ru)
  );
}

export function inspectSliceRecoverability(
  raw: RawNewsArticle,
  article: AnalyzedArticle,
  expectedSentences: SplitFinnishSentence[],
  options: { minVocabOverride?: number } = {}
): SliceRecoverabilityReport {
  const fatalErrors: string[] = [];
  const repairableSentenceIndices: number[] = [];
  const repairableSentenceReasons: string[] = [];
  const missingUsageExampleTargets: UsageExampleRepairTarget[] = [];

  if (!article.titleTranslations.en || !article.titleTranslations.ru) {
    fatalErrors.push("Missing headline translation(s).");
  }

  if (
    raw.leadFi.trim().length > 0 &&
    (!article.leadTranslations.en || !article.leadTranslations.ru)
  ) {
    fatalErrors.push("Missing lead translation(s).");
  }

  if (expectedSentences.length === 0) {
    fatalErrors.push("Article has no split input sentences.");
  }

  if (article.sentences.length !== expectedSentences.length) {
    fatalErrors.push(
      `Sentence count mismatch: expected ${expectedSentences.length}, got ${article.sentences.length}.`
    );
  }

  if (fatalErrors.length > 0) {
    return {
      fatalErrors,
      repairableSentenceIndices,
      repairableSentenceReasons,
      missingUsageExampleTargets,
    };
  }

  let validAnnotatedSentenceCount = 0;
  let substantiveSentenceCount = 0;

  for (let i = 0; i < article.sentences.length; i += 1) {
    const sent = article.sentences[i];
    const expected = expectedSentences[i];

    const fiJoined = sent.fiSegments.map((s) => s.text).join("");
    const reconstructedCanon = canonicalizeFinnishForComparison(fiJoined);
    const expectedCanon = canonicalizeFinnishForComparison(expected.text);

    if (
      reconstructedCanon !== expectedCanon &&
      reconstructedCanon.replace(/\s+/g, "") !== expectedCanon.replace(/\s+/g, "")
    ) {
      fatalErrors.push(
        `Sentence S${expected.sentenceIndex} Finnish text mismatch (expected="${expectedCanon.slice(0, 120)}" vs got="${reconstructedCanon.slice(0, 120)}").`
      );
      continue;
    }

    const enText = normalizeWhitespace(
      sent.translations.en.map((s) => s.text).join("")
    );
    const ruText = normalizeWhitespace(
      sent.translations.ru.map((s) => s.text).join("")
    );
    if (!enText || !ruText) {
      fatalErrors.push(
        `Sentence S${expected.sentenceIndex} missing English or Russian translation.`
      );
      continue;
    }

    const wordCount = expected.text
      .trim()
      .split(/\s+/)
      .filter((tok) => /[a-zäöåA-ZÄÖÅ]{2,}/.test(tok)).length;

    if (wordCount >= 4) {
      substantiveSentenceCount += 1;
    }

    let sentenceReason: string | null = null;
    const sentUsageTargets: UsageExampleRepairTarget[] = [];

    if (wordCount >= 5 && sent.grammarAnnotations.length === 0) {
      sentenceReason = `Sentence S${expected.sentenceIndex} has ${wordCount} words with 0 grammar annotations.`;
    } else {
      for (let aIdx = 0; aIdx < sent.grammarAnnotations.length; aIdx += 1) {
        const ann = sent.grammarAnnotations[aIdx];
        if (
          !ann.label ||
          !ann.lemma ||
          !ann.finnishFeature ||
          !ann.mappings.en ||
          !ann.mappings.ru ||
          !ann.explanations.en ||
          !ann.explanations.ru
        ) {
          sentenceReason = `Sentence S${expected.sentenceIndex} has incomplete grammar annotation (${ann.spanId}).`;
          break;
        }

        if (wordCount >= 5 || sent.grammarAnnotations.length >= 2) {
          const enAligned = extractSpanPhrase(sent.translations.en, ann.spanId);
          const ruAligned = extractSpanPhrase(sent.translations.ru, ann.spanId);
          if (!enAligned || !ruAligned) {
            sentenceReason = `Sentence S${expected.sentenceIndex} missing aligned translation span (${ann.spanId}).`;
            break;
          }
        }

        if (!hasCompleteUsageExamples(ann)) {
          sentUsageTargets.push({
            sentenceIdx: i,
            annotationIdx: aIdx,
            reason:
              !ann.usageExamples || ann.usageExamples.length === 0
                ? `Sentence S${expected.sentenceIndex} missing usageExamples (${ann.spanId}).`
                : `Sentence S${expected.sentenceIndex} missing required wordSteps or trick (${ann.spanId}).`,
          });
        }
      }
    }

    if (sentenceReason) {
      repairableSentenceIndices.push(i);
      repairableSentenceReasons.push(sentenceReason);
    } else {
      if (sent.grammarAnnotations.length > 0) {
        validAnnotatedSentenceCount += 1;
      }
      missingUsageExampleTargets.push(...sentUsageTargets);
    }
  }

  const maxRecoverableSentences =
    expectedSentences.length <= 2
      ? 0
      : Math.min(2, Math.floor(expectedSentences.length / 2));

  if (repairableSentenceIndices.length > maxRecoverableSentences) {
    fatalErrors.push(
      repairableSentenceReasons[0] ??
        "Too many sentences failed annotation alignment."
    );
  }

  const targetSentenceBase =
    substantiveSentenceCount > 0
      ? substantiveSentenceCount
      : article.sentences.length;
  const minAnnotatedAfterRecovery = Math.max(
    1,
    Math.ceil(targetSentenceBase * 0.75)
  );
  if (
    validAnnotatedSentenceCount + repairableSentenceIndices.length <
    minAnnotatedAfterRecovery
  ) {
    fatalErrors.push(
      `Insufficient aligned grammar annotations: ${validAnnotatedSentenceCount}/${article.sentences.length} sentences annotated.`
    );
  }

  const minVocab =
    options.minVocabOverride ?? Math.min(5, Math.max(3, article.sentences.length));
  if (article.vocabulary.length < minVocab) {
    fatalErrors.push(
      `Too few vocabulary items: ${article.vocabulary.length} < ${minVocab}.`
    );
  }

  for (const vocab of article.vocabulary) {
    if (
      !vocab.lemma ||
      !vocab.formInArticle ||
      !vocab.glosses.en ||
      !vocab.glosses.ru ||
      !vocab.contextFi ||
      !vocab.contextTranslations.en ||
      !vocab.contextTranslations.ru
    ) {
      fatalErrors.push(
        `Incomplete vocabulary entry (${vocab.lemma || "unknown"}).`
      );
      break;
    }
  }

  return {
    fatalErrors,
    repairableSentenceIndices,
    repairableSentenceReasons,
    missingUsageExampleTargets,
  };
}
