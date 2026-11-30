export interface SplitFinnishSentence {
  sentenceIndex: number;
  paragraphIndex: number;
  text: string;
}

const NON_TERMINAL_ABBREVIATIONS = new Set([
  "ab",
  "alk",
  "ao",
  "dr",
  "eaa",
  "ekr",
  "em",
  "esim",
  "huom",
  "jaa",
  "jkr",
  "jälk",
  "ko",
  "ks",
  "lk",
  "milj",
  "mm",
  "mrd",
  "n",
  "nk",
  "ns",
  "osoit",
  "oy",
  "oyj",
  "p",
  "pl",
  "prof",
  "puh",
  "ry",
  "s",
  "t",
  "tms",
  "tri",
  "ts",
  "v",
  "vrt",
  "ym",
  "yms",
]);

const CLOSING_PUNCT = new Set(["”", '"', "»", "'", ")", "]"]);
const OPENING_PUNCT = new Set(["”", '"', "«", "'", "(", "["]);

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function getPrecedingWordToken(beforePunct: string): string {
  const match = beforePunct.match(/([^\s(”"«'[\]]+)$/);
  return match ? match[1] : "";
}

function isLikelyNonTerminalPeriod(
  beforePunct: string,
  punctuation: string,
  afterSpaces: string
): boolean {
  let firstNextIdx = 0;
  while (
    firstNextIdx < afterSpaces.length &&
    OPENING_PUNCT.has(afterSpaces[firstNextIdx])
  ) {
    firstNextIdx += 1;
  }
  const nextChar = afterSpaces[firstNextIdx] ?? "";

  // Quotes like: ”Mitä tapahtui?” hän kysyi. Or ordinals: 29. marraskuuta
  if (/^[a-zåäöšž]$/.test(nextChar)) {
    return true;
  }

  // Only single periods can be abbreviations, initials, or ordinals
  if (punctuation !== ".") {
    return false;
  }

  const token = getPrecedingWordToken(beforePunct);
  if (!token) {
    return true;
  }

  // Single uppercase initial (e.g. "A. Stubb", "J. R. R. Tolkien")
  if (/^[A-ZÅÄÖŠŽ]$/.test(token)) {
    return true;
  }

  // Multi-period letter abbreviation like "U.S.A." or "e.Kr." (but allow times/dates like "14.30.")
  if (/[A-Za-zÅÄÖŠŽåäöšž]\.[A-Za-zÅÄÖŠŽåäöšž]/.test(token)) {
    return true;
  }

  // Ordinal / day numbers (1-3 digits, e.g. "1.", "29.") vs 4-digit years ("2025.")
  if (/^\d{1,3}$/.test(token)) {
    return true;
  }

  // Known non-terminal Finnish abbreviations (e.g. "esim.", "mm.", "n.", "prof.")
  if (NON_TERMINAL_ABBREVIATIONS.has(token.toLowerCase())) {
    return true;
  }

  return false;
}

export function splitParagraphIntoFinnishSentences(paragraph: string): string[] {
  const normalized = normalizeWhitespace(paragraph);
  if (!normalized) return [];

  const sentences: string[] = [];
  const boundaryRegex = /([.!?]+)([”"»')\]])*\s+/g;
  let lastStart = 0;
  let match: RegExpExecArray | null;

  while ((match = boundaryRegex.exec(normalized)) !== null) {
    const punctStart = match.index;
    const punctuation = match[1];
    const matchEnd = punctStart + match[0].length;
    const beforePunct = normalized.slice(lastStart, punctStart);
    const afterSpaces = normalized.slice(matchEnd);

    if (!afterSpaces) {
      continue;
    }

    if (isLikelyNonTerminalPeriod(beforePunct, punctuation, afterSpaces)) {
      continue;
    }

    const candidate = normalized.slice(lastStart, matchEnd).trim();
    if (candidate) {
      sentences.push(candidate);
      lastStart = matchEnd;
    }
  }

  const tail = normalized.slice(lastStart).trim();
  if (tail) {
    sentences.push(tail);
  }

  return sentences;
}

export function splitArticleParagraphs(
  paragraphs: string[],
  fallbackLead?: string
): SplitFinnishSentence[] {
  const sourceParagraphs =
    paragraphs.some((p) => normalizeWhitespace(p).length > 0)
      ? paragraphs
      : fallbackLead && normalizeWhitespace(fallbackLead).length > 0
        ? [fallbackLead]
        : [];

  const result: SplitFinnishSentence[] = [];
  sourceParagraphs.forEach((paragraph, paragraphIndex) => {
    const parts = splitParagraphIntoFinnishSentences(paragraph);
    for (const text of parts) {
      result.push({
        sentenceIndex: result.length,
        paragraphIndex,
        text,
      });
    }
  });

  // Preserve leading non-empty closing punctuation attachment edge-case check
  return result.filter((item) => item.text.length > 0 && !CLOSING_PUNCT.has(item.text));
}
