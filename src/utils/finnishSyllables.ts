const FINNISH_VOWELS = new Set(["a", "e", "i", "o", "u", "y", "ä", "ö", "å"]);

const ALWAYS_DIPHTHONGS = new Set([
  "ai",
  "ei",
  "oi",
  "ui",
  "yi",
  "äi",
  "öi",
  "au",
  "eu",
  "iu",
  "ou",
  "ey",
  "iy",
  "äy",
  "öy",
]);

const FIRST_SYLLABLE_DIPHTHONGS = new Set(["ie", "uo", "yö"]);

function isFinnishVowel(ch: string): boolean {
  return FINNISH_VOWELS.has(ch.toLowerCase());
}

function isPureFinnishWord(token: string): boolean {
  // Skip acronyms, numbers, or words with digits/colons like NHL:n or 2026
  if (!/^[a-zA-ZäöåÄÖÅ]+$/.test(token)) return false;
  if (token.length < 4) return false;
  // Skip all-caps acronyms (YLE, EU, NATO)
  if (token === token.toUpperCase()) return false;
  return true;
}

/**
 * Deterministic Finnish syllabification (tavutus).
 * Preserves original casing and joins syllables with middle dots (`·`).
 */
export function syllabifyFinnishWord(word: string): string {
  if (word.includes("-")) {
    return word
      .split("-")
      .map((part) => syllabifyFinnishWord(part))
      .join("-");
  }

  if (!isPureFinnishWord(word)) {
    return word;
  }

  const lower = word.toLowerCase();
  const chars = Array.from(word);
  const lowerChars = Array.from(lower);
  const splitPositions = new Set<number>();

  // Step 1: CV rule — split before a single consonant preceding a vowel,
  // provided there is at least one vowel earlier in the word.
  let seenVowel = false;
  for (let i = 0; i < lowerChars.length; i += 1) {
    if (isFinnishVowel(lowerChars[i])) {
      if (seenVowel && i > 0 && !isFinnishVowel(lowerChars[i - 1])) {
        splitPositions.add(i - 1);
      }
      seenVowel = true;
    }
  }

  // Step 2: Vowel-sequence (VV) rule — split adjacent vowels that do not form
  // a long vowel or valid Finnish diphthong.
  let i = 0;
  let seenFirstNucleus = false;
  while (i < lowerChars.length) {
    if (!isFinnishVowel(lowerChars[i])) {
      i += 1;
      continue;
    }

    const isFirstSyllable = !seenFirstNucleus;
    seenFirstNucleus = true;

    let j = i;
    while (j < lowerChars.length && isFinnishVowel(lowerChars[j])) {
      j += 1;
    }

    let k = i;
    while (k < j) {
      if (k + 1 < j) {
        const pair = lowerChars[k] + lowerChars[k + 1];
        const isLongVowel = lowerChars[k] === lowerChars[k + 1];
        const isInflectionalIen =
          pair === "ie" &&
          !isFirstSyllable &&
          k + 2 === lowerChars.length - 1 &&
          lowerChars[k + 2] === "n";
        const isDiphthong =
          ALWAYS_DIPHTHONGS.has(pair) ||
          (!isInflectionalIen && FIRST_SYLLABLE_DIPHTHONGS.has(pair));

        if (isLongVowel || isDiphthong) {
          if (k + 2 < j) {
            splitPositions.add(k + 2);
          }
          k += 2;
          continue;
        }
        splitPositions.add(k + 1);
      }
      k += 1;
    }

    i = j;
  }

  if (splitPositions.size === 0) {
    return word;
  }

  const out: string[] = [];
  for (let idx = 0; idx < chars.length; idx += 1) {
    if (idx > 0 && splitPositions.has(idx)) {
      out.push("·");
    }
    out.push(chars[idx]);
  }
  return out.join("");
}

export function syllabifyFinnishText(text: string): string {
  return text.replace(/[a-zA-ZäöåÄÖÅ-]+/g, (match) =>
    syllabifyFinnishWord(match)
  );
}

const EDGE_PUNCTUATION_REGEX =
  /^[\s.,;:!?()[\]{}"'’”»«–—/]+|[\s.,;:!?()[\]{}"'’”»«–—/]+$/g;

export function stripEdgePunctuation(raw: string): string {
  return raw.replace(EDGE_PUNCTUATION_REGEX, "");
}

export function normalizeLookupToken(raw: string): string {
  const cleaned = stripEdgePunctuation(raw).toLowerCase();
  if (!cleaned) return "";
  // Strip Finnish inflectional colon endings like NHL:n -> nhl
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx > 0) {
    return cleaned.slice(0, colonIdx);
  }
  return cleaned;
}
