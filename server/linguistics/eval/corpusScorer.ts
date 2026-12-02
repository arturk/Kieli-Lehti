import type { TextSegment } from "../../../src/types/linguistics.ts";
import { normalizeWhitespace } from "../../utils/finnishSentences.ts";
import type {
  BaselineArticleScore,
  CorpusArticleEntry,
  LinguisticFinding,
  StructuralFinding,
} from "./corpusTypes.ts";

export const JARGON_BLOCKLIST = [
  "genitive-accusative",
  "morphological realization",
  "syntactic valence",
  "clitic particle",
  "participial modifier",
  "генитив-аккузатив",
  "тотальный объект",
  "препозиционное управление",
];

export function extractSpanPhrase(segments: TextSegment[], spanId: string): string {
  const runs: string[] = [];
  let currentRun = "";
  for (const seg of segments) {
    if (seg.spanId === spanId) {
      currentRun += seg.text;
    } else if (currentRun.trim().length > 0) {
      runs.push(currentRun.trim());
      currentRun = "";
    } else {
      currentRun = "";
    }
  }
  if (currentRun.trim().length > 0) {
    runs.push(currentRun.trim());
  }
  return normalizeWhitespace(runs.join(" ... "));
}

export function countSentencesPlain(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  // Split on terminal punctuation followed by whitespace or end, ignoring abbreviations and ellipses (...)
  const parts = cleaned
    .replace(/\.{2,}|…/g, "⋯")
    .replace(/\b(?:e\.g|i\.e|etc|mon|yks|gen|part|illat|elat|iness|adess|allat|instr|inf)\./gi, (m) =>
      m.replace(".", "·")
    )
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.length;
}

export function checkTwoSentencePlainFormat(text: string): {
  isTwoSentences: boolean;
  hasBracketTerm: boolean;
  jargonHit: string | null;
} {
  const sentenceCount = countSentencesPlain(text);
  const hasBracketTerm = /\([a-zäöåA-ZÄÖÅа-яёА-ЯЁ0-9.\-+\s]{3,45}\)/.test(text);
  const lower = text.toLowerCase();
  const jargonHit = JARGON_BLOCKLIST.find((term) => lower.includes(term)) ?? null;
  return {
    isTwoSentences: sentenceCount === 2,
    hasBracketTerm,
    jargonHit,
  };
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

export function evaluateCorpusEntry(entry: CorpusArticleEntry): {
  score: BaselineArticleScore;
  structuralFindings: StructuralFinding[];
  linguisticFindings: LinguisticFinding[];
} {
  const article = entry.sourceArticle;
  const structuralFindings: StructuralFinding[] = [];
  const linguisticFindings: LinguisticFinding[] = [];

  if (article.sentences.length !== entry.sentenceGroundTruth.length) {
    structuralFindings.push({
      articleId: article.id,
      code: "sentence_count_mismatch",
      detail: `Expected ${entry.sentenceGroundTruth.length} sentences, found ${article.sentences.length}.`,
    });
  }

  if (!article.titleTranslations.en || !article.titleTranslations.ru) {
    structuralFindings.push({
      articleId: article.id,
      code: "missing_translation",
      detail: "Missing title EN/RU translation.",
    });
  }

  let annotatedSentenceCount = 0;
  let totalAnnotations = 0;
  let twoSentencePasses = 0;
  let grammarCheckedCount = 0;
  let grammarExactPassCount = 0;
  let grammarContradictionCount = 0;

  for (let i = 0; i < entry.sentenceGroundTruth.length; i += 1) {
    const gtSent = entry.sentenceGroundTruth[i];
    const actualSent = article.sentences[i];
    if (!actualSent) continue;

    const reconstructedFi = actualSent.fiSegments.map((s) => s.text).join("");
    if (normalizeWhitespace(reconstructedFi) !== normalizeWhitespace(gtSent.textFi)) {
      structuralFindings.push({
        articleId: article.id,
        sentenceId: actualSent.id,
        code: "text_reconstruction_mismatch",
        detail: `Reconstructed text differs from expected "${gtSent.textFi}".`,
      });
    }

    const enText = normalizeWhitespace(
      actualSent.translations.en.map((s) => s.text).join("")
    );
    const ruText = normalizeWhitespace(
      actualSent.translations.ru.map((s) => s.text).join("")
    );
    if (!enText || !ruText) {
      structuralFindings.push({
        articleId: article.id,
        sentenceId: actualSent.id,
        code: "missing_translation",
        detail: "Missing EN or RU sentence translation.",
      });
    }

    const fiIds = new Set(
      actualSent.fiSegments.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );
    const enIds = new Set(
      actualSent.translations.en.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );
    const ruIds = new Set(
      actualSent.translations.ru.map((s) => s.spanId).filter((v): v is string => Boolean(v))
    );

    if (actualSent.grammarAnnotations.length > 0) {
      annotatedSentenceCount += 1;
    }

    for (const ann of actualSent.grammarAnnotations) {
      totalAnnotations += 1;

      if (!fiIds.has(ann.spanId) || !enIds.has(ann.spanId) || !ruIds.has(ann.spanId)) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "span_alignment_mismatch",
          detail: `spanId "${ann.spanId}" missing in one or more language segment lists.`,
        });
      }

      const derivedFi = extractSpanPhrase(actualSent.fiSegments, ann.spanId);
      if (derivedFi && normalizeWhitespace(ann.finnishFeature) !== derivedFi) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "finnish_feature_mismatch",
          detail: `Annotation ${ann.spanId} finnishFeature "${ann.finnishFeature}" != derived segment phrase "${derivedFi}".`,
        });
      }

      const enFormat = checkTwoSentencePlainFormat(ann.explanations.en);
      const ruFormat = checkTwoSentencePlainFormat(ann.explanations.ru);
      if (enFormat.isTwoSentences && ruFormat.isTwoSentences) {
        twoSentencePasses += 1;
      } else {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "explanation_format_violation",
          detail: `Annotation ${ann.spanId} explanation sentence count EN=${countSentencesPlain(ann.explanations.en)}, RU=${countSentencesPlain(ann.explanations.ru)} (expected 2).`,
        });
      }

      if (enFormat.jargonHit || ruFormat.jargonHit) {
        structuralFindings.push({
          articleId: article.id,
          sentenceId: actualSent.id,
          code: "explanation_jargon_violation",
          detail: `Annotation ${ann.spanId} contains jargon "${enFormat.jargonHit || ruFormat.jargonHit}".`,
        });
      }

      const gtTarget = gtSent.expectedAnnotations.find((g) => g.spanId === ann.spanId);
      if (!gtTarget) continue;

      grammarCheckedCount += 1;
      let itemPassed = true;
      let hadContradiction = false;

      const labelLower = normalizeToken(ann.label);
      const forbiddenLabel = (gtTarget.forbiddenLabels ?? []).find(
        (fl) => normalizeToken(fl) === labelLower
      );
      if (forbiddenLabel) {
        itemPassed = false;
        hadContradiction = true;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "grammar",
          targetId: `${actualSent.id}:${ann.spanId}`,
          surface: ann.finnishFeature,
          kind: "grammar_contradiction_label",
          actual: ann.label,
          expected: `NOT ${forbiddenLabel} (acceptable: ${gtTarget.acceptableLabels.join(" | ")})`,
        });
      } else {
        const acceptable = gtTarget.acceptableLabels.some(
          (ok) =>
            normalizeToken(ok) === labelLower ||
            labelLower.includes(normalizeToken(ok))
        );
        if (!acceptable) {
          itemPassed = false;
          linguisticFindings.push({
            articleId: article.id,
            targetType: "grammar",
            targetId: `${actualSent.id}:${ann.spanId}`,
            surface: ann.finnishFeature,
            kind: "grammar_label_mismatch",
            actual: ann.label,
            expected: gtTarget.acceptableLabels.join(" | "),
          });
        }
      }

      const combinedExpl = `${ann.explanations.en}\n${ann.explanations.ru}`.toLowerCase();
      for (const badTerm of gtTarget.forbiddenExplanationTerms ?? []) {
        if (combinedExpl.includes(badTerm.toLowerCase())) {
          itemPassed = false;
          hadContradiction = true;
          linguisticFindings.push({
            articleId: article.id,
            targetType: "grammar",
            targetId: `${actualSent.id}:${ann.spanId}`,
            surface: ann.finnishFeature,
            kind: "grammar_contradiction_explanation",
            actual: badTerm,
            expected: "Accurate morphological explanation without false case/voice claim",
          });
        }
      }

      const lemmaLower = normalizeToken(ann.lemma);
      const lemmaOk = gtTarget.expectedLemmas.some(
        (l) => normalizeToken(l) === lemmaLower
      );
      if (!lemmaOk) {
        itemPassed = false;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "grammar",
          targetId: `${actualSent.id}:${ann.spanId}`,
          surface: ann.finnishFeature,
          kind: "grammar_lemma_mismatch",
          actual: ann.lemma,
          expected: gtTarget.expectedLemmas.join(" | "),
        });
      }

      if (hadContradiction) {
        grammarContradictionCount += 1;
      }
      if (itemPassed) {
        grammarExactPassCount += 1;
      }
    }
  }

  const coverageRatio =
    article.sentences.length > 0
      ? annotatedSentenceCount / article.sentences.length
      : 0;
  if (coverageRatio < 0.6) {
    structuralFindings.push({
      articleId: article.id,
      code: "low_annotation_coverage",
      detail: `Only ${annotatedSentenceCount}/${article.sentences.length} (${(coverageRatio * 100).toFixed(0)}%) sentences annotated (< 60%).`,
    });
  }

  let vocabCheckedCount = 0;
  let vocabExactPassCount = 0;
  let vocabContradictionCount = 0;

  for (const gtVocab of entry.vocabGroundTruth) {
    const actualVocab = article.vocabulary.find((v) => v.id === gtVocab.vocabId);
    if (!actualVocab) continue;

    vocabCheckedCount += 1;
    let vocabPassed = true;
    let hadVocabContradiction = false;

    const lemmaOk = gtVocab.expectedLemmas.some(
      (l) => normalizeToken(l) === normalizeToken(actualVocab.lemma)
    );
    if (!lemmaOk) {
      vocabPassed = false;
      linguisticFindings.push({
        articleId: article.id,
        targetType: "vocab",
        targetId: actualVocab.id,
        surface: actualVocab.formInArticle,
        kind: "vocab_lemma_mismatch",
        actual: actualVocab.lemma,
        expected: gtVocab.expectedLemmas.join(" | "),
      });
    }

    const posOk = gtVocab.expectedPos.some(
      (p) => normalizeToken(p) === normalizeToken(actualVocab.partOfSpeech)
    );
    if (!posOk) {
      vocabPassed = false;
      linguisticFindings.push({
        articleId: article.id,
        targetType: "vocab",
        targetId: actualVocab.id,
        surface: actualVocab.formInArticle,
        kind: "vocab_pos_mismatch",
        actual: actualVocab.partOfSpeech,
        expected: gtVocab.expectedPos.join(" | "),
      });
    }

    const noteLower = actualVocab.morphologyNote.toLowerCase();
    for (const forbidden of gtVocab.forbiddenNoteTokens ?? []) {
      if (noteLower.includes(forbidden.toLowerCase())) {
        vocabPassed = false;
        hadVocabContradiction = true;
        linguisticFindings.push({
          articleId: article.id,
          targetType: "vocab",
          targetId: actualVocab.id,
          surface: actualVocab.formInArticle,
          kind: "vocab_note_contradiction",
          actual: actualVocab.morphologyNote,
          expected: `Must not contain "${forbidden}"`,
        });
      }
    }

    if (hadVocabContradiction) {
      vocabContradictionCount += 1;
    }
    if (vocabPassed) {
      vocabExactPassCount += 1;
    }
  }

  return {
    score: {
      articleId: article.id,
      source: article.source,
      titleFi: article.titleFi,
      sentenceCount: article.sentences.length,
      annotatedSentenceCount,
      annotationCount: totalAnnotations,
      vocabCount: article.vocabulary.length,
      structuralValid: structuralFindings.length === 0,
      structuralFindingCount: structuralFindings.length,
      explanationTwoSentencePassRate:
        totalAnnotations > 0 ? twoSentencePasses / totalAnnotations : 1,
      grammarCheckedCount,
      grammarExactPassCount,
      grammarContradictionCount,
      vocabCheckedCount,
      vocabExactPassCount,
      vocabContradictionCount,
    },
    structuralFindings,
    linguisticFindings,
  };
}

export function aggregateCorpusScores(
  perArticle: ReadonlyArray<BaselineArticleScore>,
  structuralFindingCount: number
) {
  const sentences = perArticle.reduce((s, a) => s + a.sentenceCount, 0);
  const annotatedSentences = perArticle.reduce(
    (s, a) => s + a.annotatedSentenceCount,
    0
  );
  const annotations = perArticle.reduce((s, a) => s + a.annotationCount, 0);
  const vocabEntries = perArticle.reduce((s, a) => s + a.vocabCount, 0);
  const grammarChecked = perArticle.reduce((s, a) => s + a.grammarCheckedCount, 0);
  const grammarPassCount = perArticle.reduce(
    (s, a) => s + a.grammarExactPassCount,
    0
  );
  const grammarContradictionCount = perArticle.reduce(
    (s, a) => s + a.grammarContradictionCount,
    0
  );
  const vocabChecked = perArticle.reduce((s, a) => s + a.vocabCheckedCount, 0);
  const vocabPassCount = perArticle.reduce((s, a) => s + a.vocabExactPassCount, 0);
  const vocabContradictionCount = perArticle.reduce(
    (s, a) => s + a.vocabContradictionCount,
    0
  );
  const twoSentencePasses = perArticle.reduce(
    (s, a) => s + Math.round(a.explanationTwoSentencePassRate * a.annotationCount),
    0
  );

  return {
    totals: {
      articles: perArticle.length,
      sentences,
      annotatedSentences,
      annotations,
      vocabEntries,
      structuralFindings: structuralFindingCount,
      explanationTwoSentencePassRate:
        annotations > 0 ? twoSentencePasses / annotations : 1,
      grammarChecked,
      grammarExactPassRate:
        grammarChecked > 0 ? grammarPassCount / grammarChecked : 1,
      grammarContradictionCount,
      vocabChecked,
      vocabExactPassRate: vocabChecked > 0 ? vocabPassCount / vocabChecked : 1,
      vocabContradictionCount,
    },
    counts: {
      grammarPassCount,
      vocabPassCount,
      twoSentencePasses,
    },
  };
}
