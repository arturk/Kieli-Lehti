import type {
  AlignedSentence,
  AnalysisProvenance,
  AnalyzedArticle,
  ArticleLinguisticAnalysis,
  ArticleSchemaVersion,
  GrammarAnnotation,
  MorphCandidate,
  TextSpan,
  VerificationStatus,
  VocabEntry,
} from "../types/linguistics.ts";

const VALID_PROVENANCE = new Set<AnalysisProvenance>([
  "llm",
  "hybrid-verified",
  "rule-template",
]);

const VALID_VERIFICATION_STATUS = new Set<VerificationStatus>([
  "verified",
  "ambiguous",
  "contradiction-repaired",
  "unverified",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Legacy articles without `schemaVersion` are treated as schema version `1`.
 */
export function getArticleSchemaVersion(
  article: Pick<AnalyzedArticle, "schemaVersion">
): ArticleSchemaVersion {
  return article.schemaVersion === 2 ? 2 : 1;
}

/**
 * Canonical Finnish sentence text used as the coordinate space for token offsets.
 * Token `TextSpan` offsets are half-open `[start, end)` UTF-16 code-unit indices
 * matching `String.prototype.slice(start, end)`.
 */
export function reconstructFinnishSentenceText(
  sentence: Pick<AlignedSentence, "fiSegments">
): string {
  return sentence.fiSegments.map((segment) => segment.text).join("");
}

export function isValidTokenSpan(
  span: unknown,
  sentenceText: string,
  tokenText: string
): span is TextSpan {
  if (!isPlainRecord(span)) return false;
  const { start, end } = span;
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    !Number.isInteger(start) ||
    !Number.isInteger(end)
  ) {
    return false;
  }
  if (start < 0 || start >= end || end > sentenceText.length) {
    return false;
  }
  return sentenceText.slice(start, end) === tokenText;
}

function validateMorphCandidate(
  candidate: unknown,
  location: string,
  errors: string[]
): candidate is MorphCandidate {
  if (!isPlainRecord(candidate)) {
    errors.push(`${location}: candidate must be an object.`);
    return false;
  }
  if (typeof candidate.lemma !== "string" || candidate.lemma.length === 0) {
    errors.push(`${location}: candidate.lemma must be a non-empty string.`);
  }
  if (
    typeof candidate.partOfSpeech !== "string" ||
    candidate.partOfSpeech.length === 0
  ) {
    errors.push(
      `${location}: candidate.partOfSpeech must be a non-empty string.`
    );
  }
  if (!isPlainRecord(candidate.features)) {
    errors.push(`${location}: candidate.features must be a string map.`);
  } else {
    for (const [key, val] of Object.entries(candidate.features)) {
      if (typeof val !== "string") {
        errors.push(
          `${location}: candidate.features.${key} must be a string.`
        );
      }
    }
  }
  if (
    candidate.confidence !== undefined &&
    (typeof candidate.confidence !== "number" ||
      !Number.isFinite(candidate.confidence) ||
      candidate.confidence < 0 ||
      candidate.confidence > 1)
  ) {
    errors.push(
      `${location}: candidate.confidence must be a finite number in [0, 1].`
    );
  }
  return errors.length === 0;
}

export interface AnalysisValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateArticleAnalysis(
  article: Pick<AnalyzedArticle, "sentences" | "analysis">
): AnalysisValidationResult {
  if (article.analysis === undefined) {
    return { valid: true, errors: [] };
  }

  const errors: string[] = [];
  const analysis: unknown = article.analysis;

  if (!isPlainRecord(analysis)) {
    return {
      valid: false,
      errors: ["analysis: must be an object when present."],
    };
  }

  const analyzer = analysis.analyzer;
  if (
    !isPlainRecord(analyzer) ||
    typeof analyzer.id !== "string" ||
    analyzer.id.trim().length === 0 ||
    typeof analyzer.version !== "string" ||
    analyzer.version.trim().length === 0
  ) {
    errors.push(
      "analysis.analyzer: must include non-empty string id and version."
    );
  }

  if (
    typeof analysis.ruleSetVersion !== "string" ||
    analysis.ruleSetVersion.trim().length === 0
  ) {
    errors.push("analysis.ruleSetVersion: must be a non-empty string.");
  }

  if (!Array.isArray(analysis.sentences)) {
    errors.push("analysis.sentences: must be an array.");
    return { valid: false, errors };
  }

  const sentenceTextById = new Map<string, string>();
  for (const sentence of article.sentences) {
    sentenceTextById.set(
      sentence.id,
      reconstructFinnishSentenceText(sentence)
    );
  }

  const seenSentenceIds = new Set<string>();

  analysis.sentences.forEach((entry: unknown, sIdx: number) => {
    const sLoc = `analysis.sentences[${sIdx}]`;
    if (!isPlainRecord(entry)) {
      errors.push(`${sLoc}: must be an object.`);
      return;
    }
    if (typeof entry.sentenceId !== "string" || !entry.sentenceId) {
      errors.push(`${sLoc}.sentenceId: must be a non-empty string.`);
      return;
    }
    const sentenceText = sentenceTextById.get(entry.sentenceId);
    if (sentenceText === undefined) {
      errors.push(
        `${sLoc}.sentenceId: "${entry.sentenceId}" does not match any sentence in article.sentences.`
      );
      return;
    }
    if (seenSentenceIds.has(entry.sentenceId)) {
      errors.push(
        `${sLoc}.sentenceId: duplicate analysis for "${entry.sentenceId}".`
      );
      return;
    }
    seenSentenceIds.add(entry.sentenceId);

    if (!Array.isArray(entry.tokens)) {
      errors.push(`${sLoc}.tokens: must be an array.`);
      return;
    }

    const seenTokenIds = new Set<string>();
    entry.tokens.forEach((token: unknown, tIdx: number) => {
      const tLoc = `${sLoc}.tokens[${tIdx}]`;
      if (!isPlainRecord(token)) {
        errors.push(`${tLoc}: must be an object.`);
        return;
      }
      if (typeof token.id !== "string" || token.id.trim().length === 0) {
        errors.push(`${tLoc}.id: must be a non-empty string.`);
      } else if (seenTokenIds.has(token.id)) {
        errors.push(`${tLoc}.id: duplicate token id "${token.id}".`);
      } else {
        seenTokenIds.add(token.id);
      }

      if (typeof token.text !== "string" || token.text.length === 0) {
        errors.push(`${tLoc}.text: must be a non-empty string.`);
      } else if (!isValidTokenSpan(token.span, sentenceText, token.text)) {
        errors.push(
          `${tLoc}.span: UTF-16 [start, end) does not match sentenceText.slice(start, end) === "${token.text}".`
        );
      }

      if (!Array.isArray(token.candidates)) {
        errors.push(`${tLoc}.candidates: must be an array.`);
      } else {
        token.candidates.forEach((cand: unknown, cIdx: number) => {
          validateMorphCandidate(cand, `${tLoc}.candidates[${cIdx}]`, errors);
        });
      }
    });
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

function sanitizeOptionalProvenance<
  T extends Pick<
    GrammarAnnotation | VocabEntry,
    "provenance" | "ruleId" | "ruleVersion" | "verificationStatus"
  > & { ruleIds?: unknown },
>(item: T, label: string, warnings: string[]): T {
  let changed = false;
  const copy = { ...item };

  if (
    copy.provenance !== undefined &&
    !VALID_PROVENANCE.has(copy.provenance)
  ) {
    warnings.push(`${label}: stripped invalid provenance "${String(copy.provenance)}".`);
    delete copy.provenance;
    changed = true;
  }

  if (
    copy.verificationStatus !== undefined &&
    !VALID_VERIFICATION_STATUS.has(copy.verificationStatus)
  ) {
    warnings.push(
      `${label}: stripped invalid verificationStatus "${String(copy.verificationStatus)}".`
    );
    delete copy.verificationStatus;
    changed = true;
  }

  if (copy.ruleId !== undefined && typeof copy.ruleId !== "string") {
    warnings.push(`${label}: stripped non-string ruleId.`);
    delete copy.ruleId;
    changed = true;
  }

  if (copy.ruleIds !== undefined) {
    if (
      !Array.isArray(copy.ruleIds) ||
      copy.ruleIds.some((id) => typeof id !== "string" || id.trim().length === 0)
    ) {
      warnings.push(`${label}: stripped malformed ruleIds.`);
      delete copy.ruleIds;
      changed = true;
    }
  }

  if (copy.ruleVersion !== undefined && typeof copy.ruleVersion !== "string") {
    warnings.push(`${label}: stripped non-string ruleVersion.`);
    delete copy.ruleVersion;
    changed = true;
  }

  return changed ? copy : item;
}

export interface SanitizedArticleResult {
  article: AnalyzedArticle;
  warnings: string[];
}

/**
 * Validates additive v2 fields (`schemaVersion`, `analysis`, and optional
 * provenance metadata) and strips any malformed optional `analysis` block
 * without ever failing a valid v1 or v2 article load.
 */
export function sanitizeArticleDocument(
  article: AnalyzedArticle
): SanitizedArticleResult {
  const warnings: string[] = [];
  let mutated = false;

  let nextSchemaVersion = article.schemaVersion;
  if (
    nextSchemaVersion !== undefined &&
    nextSchemaVersion !== 1 &&
    nextSchemaVersion !== 2
  ) {
    warnings.push(
      `schemaVersion: unsupported value "${String(nextSchemaVersion)}", ignoring.`
    );
    nextSchemaVersion = undefined;
    mutated = true;
  }

  let nextAnalysis: ArticleLinguisticAnalysis | undefined = article.analysis;
  if (article.analysis !== undefined) {
    const validation = validateArticleAnalysis(article);
    if (!validation.valid) {
      warnings.push(
        `Stripped malformed optional analysis block (${validation.errors.length} issue(s)): ${validation.errors[0]}`
      );
      nextAnalysis = undefined;
      mutated = true;
    }
  }

  let sentencesChanged = false;
  const nextSentences = article.sentences.map((sentence) => {
    let annsChanged = false;
    const nextAnnotations = sentence.grammarAnnotations.map((ann) => {
      const cleaned = sanitizeOptionalProvenance(
        ann,
        `${sentence.id}:${ann.spanId}`,
        warnings
      );
      if (cleaned !== ann) annsChanged = true;
      return cleaned;
    });
    if (!annsChanged) return sentence;
    sentencesChanged = true;
    return {
      ...sentence,
      grammarAnnotations: nextAnnotations,
    };
  });
  if (sentencesChanged) {
    mutated = true;
  }

  let vocabChanged = false;
  const rawVocab = Array.isArray(article.vocabulary) ? article.vocabulary : [];
  const nextVocabulary = rawVocab.map((entry) => {
    const cleaned = sanitizeOptionalProvenance(
      entry,
      `vocab:${entry.id}`,
      warnings
    );
    if (cleaned !== entry) vocabChanged = true;
    return cleaned;
  });
  if (vocabChanged) {
    mutated = true;
  }

  if (!mutated) {
    return { article, warnings };
  }

  const sanitized: AnalyzedArticle = {
    ...article,
    sentences: sentencesChanged ? nextSentences : article.sentences,
    vocabulary: vocabChanged ? nextVocabulary : article.vocabulary,
  };

  if (nextSchemaVersion === undefined) {
    delete sanitized.schemaVersion;
  } else {
    sanitized.schemaVersion = nextSchemaVersion;
  }

  if (nextAnalysis === undefined) {
    delete sanitized.analysis;
  } else {
    sanitized.analysis = nextAnalysis;
  }

  return { article: sanitized, warnings };
}
