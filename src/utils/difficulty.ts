import type { AnalyzedArticle, ArticleSummary, CefrLevel } from "../types/linguistics";

type DifficultyInput = Pick<
  ArticleSummary,
  "cefrLevel" | "titleFi" | "leadFi" | "sentenceCount" | "annotationCount"
> | Pick<
  AnalyzedArticle,
  "cefrLevel" | "titleFi" | "leadFi" | "sentences"
>;

function extractFinnishWords(text: string): string[] {
  return text
    .split(/[\s–—,;:.!?()"'«»/]+/)
    .map((w) => w.trim())
    .filter((w) => /[a-zäöåA-ZÄÖÅ]/.test(w));
}

/**
 * Deterministic Finnish broadsheet difficulty classifier.
 * Uses explicit cefrLevel when provided, otherwise scores lexical compound length
 * and syntactic annotation density to assign B1, B2, or C1 consistently across
 * both summary cards and full article views.
 */
export function getArticleCefrLevel(input: DifficultyInput): CefrLevel {
  if (input.cefrLevel === "B1" || input.cefrLevel === "B2" || input.cefrLevel === "C1") {
    return input.cefrLevel;
  }

  const words = extractFinnishWords(`${input.titleFi} ${input.leadFi}`);
  const avgWordLen =
    words.length > 0
      ? words.reduce((sum, w) => sum + w.length, 0) / words.length
      : 7;
  const longWordRatio =
    words.length > 0
      ? words.filter((w) => w.length >= 11).length / words.length
      : 0.15;

  let sentenceCount = 1;
  let annotationCount = 0;

  if ("sentences" in input && Array.isArray(input.sentences)) {
    sentenceCount = Math.max(1, input.sentences.length);
    annotationCount = input.sentences.reduce(
      (sum, s) => sum + s.grammarAnnotations.length,
      0
    );
  } else if ("sentenceCount" in input) {
    sentenceCount = Math.max(1, input.sentenceCount);
    annotationCount = input.annotationCount;
  }

  const grammarDensity = annotationCount / sentenceCount;

  // Weighted score tailored for Finnish journalistic prose (typically ~6.8–9.5 chars/word)
  const score =
    avgWordLen * 1.15 +
    longWordRatio * 12 +
    grammarDensity * 2.1 +
    (sentenceCount >= 10 ? 0.6 : 0);

  if (score >= 15.0) return "C1";
  if (score >= 12.2) return "B2";
  return "B1";
}
