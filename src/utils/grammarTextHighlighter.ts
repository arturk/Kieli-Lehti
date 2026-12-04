export type GrammarTextSegmentKind = "text" | "ending" | "word";

export interface GrammarTextSegment {
  text: string;
  kind: GrammarTextSegmentKind;
}

export type HighlightLanguage = "fi" | "en" | "ru";

interface MatchSpan {
  start: number;
  end: number;
  kind: Exclude<GrammarTextSegmentKind, "text">;
}

const ENGLISH_FALSE_POSITIVES = new Set([
  "see",
  "been",
  "good",
  "look",
  "took",
  "book",
  "will",
  "all",
  "still",
  "tell",
  "well",
  "call",
  "small",
  "lesson",
  "pass",
  "cross",
  "need",
  "week",
  "keep",
  "feel",
  "seem",
  "soon",
  "too",
  "room",
  "food",
  "door",
  "add",
  "off",
  "less",
  "full",
  "pull",
  "tall",
  "fall",
  "wall",
  "ball",
  "hall",
  "sell",
  "hell",
  "kill",
  "fill",
  "hill",
  "mill",
  "bill",
  "pill",
  "roll",
  "doll",
  "boss",
  "loss",
  "toss",
  "miss",
  "kiss",
  "mess",
  "guess",
  "press",
  "dress",
  "class",
  "glass",
  "grass",
  "mass",
  "common",
  "summer",
  "dinner",
  "butter",
  "better",
  "letter",
  "matter",
  "little",
  "middle",
  "bottle",
  "coffee",
  "happy",
  "sorry",
  "worry",
  "carry",
  "marry",
  "hurry",
  "funny",
  "sunny",
  "penny",
  "running",
  "sitting",
  "getting",
  "putting",
  "stopping",
  "happening",
  "beginning",
  "starting",
  "planning",
  "shipping",
  "cutting",
  "hitting",
  "spelling",
  "telling",
  "calling",
  "falling",
  "keeping",
  "feeling",
  "meeting",
  "reading",
  "waiting",
  "looking",
  "cooking",
  "working",
  "has",
  "had",
  "done",
  "there",
  "the",
  "and",
  "are",
  "for",
  "can",
  "not",
  "but",
  "who",
  "why",
  "how",
]);

const RUSSIAN_LATIN_GLOSS_WORDS = new Set([
  "has",
  "had",
  "done",
  "there",
  "is",
  "are",
  "would",
  "could",
]);

const FINNISH_QUOTED_WORDS = new Set([
  "ei",
  "en",
  "et",
  "emme",
  "ette",
  "eivät",
  "eikä",
  "on",
  "oli",
  "ovat",
  "olivat",
  "olen",
  "olet",
  "olemme",
  "olette",
  "olla",
  "jos",
  "joka",
  "jonka",
  "jossa",
  "joita",
  "mikä",
  "mikäli",
  "ja",
  "mutta",
  "että",
  "koska",
  "kun",
  "vaikka",
  "talo",
  "talon",
  "talossa",
  "talosta",
  "taloon",
  "tulos",
  "tuloksista",
  "lapsi",
  "lapsena",
  "vuosi",
  "vuonna",
  "suomi",
  "suomeksi",
  "maito",
  "maitoa",
  "auto",
  "auton",
  "autoa",
  "hän",
  "minä",
  "sinä",
  "he",
  "me",
  "te",
  "kertoa",
  "kerron",
  "pyytää",
  "pyysi",
  "pyysin",
  "auttaa",
  "palata",
  "palaamassa",
  "tehdä",
  "tehty",
  "tehtyään",
  "tehden",
  "tehneensä",
  "tekevä",
  "voida",
  "voisi",
  "haluta",
  "täytyä",
  "yrittää",
  "pitää",
  "lakata",
  "estää",
  "kieltää",
  "tutustua",
  "vaikuttaa",
  "odottaa",
  "kaivata",
  "rakastaa",
  "sanoa",
  "sanoi",
  "vastata",
  "vastasi",
  "pelata",
  "pelasi",
  "lukea",
  "lukiessa",
  "saada",
  "tulla",
  "tulisi",
  "ratkaista",
  "ratkaisemaan",
  "päätös",
  "päätökset",
  "päätöstä",
  "toimi",
  "toimet",
  "vuoro",
  "vuoroja",
  "kautta",
  "maata",
  "maassaan",
  "asema",
  "asemalta",
  "ranta",
  "rannalle",
  "pöytä",
  "pöydällä",
  "kylä",
  "kylässä",
  "kevät",
  "keväällä",
  "tilanne",
  "tilanteesta",
  "työ",
  "työltä",
  "ihminen",
  "ihmistä",
  "tutkija",
  "tutkijaa",
  "viittä",
  "kahta",
  "kaksi",
  "kolme",
  "viisi",
  "pyrkiä",
  "alkaa",
  "ruveta",
  "mennä",
  "jäädä",
  "oppia",
  "päästä",
  "juosten",
  "maanantai",
  "maanantaina",
  "valmis",
  "valmiiksi",
  "moni",
  "avaudu",
  "tehdään",
  "tehtiin",
  "nähdä",
  "nähneensä",
  "bussia",
  "pysäkillä",
]);

const UNQUOTED_FINNISH_VERBS_AND_WORDS = new Set([
  "odottaa",
  "pyytää",
  "pyysi",
  "pyysin",
  "kertoa",
  "kerron",
  "kertomaan",
  "pyrkiä",
  "alkaa",
  "ruveta",
  "mennä",
  "jäädä",
  "oppia",
  "päästä",
  "auttaa",
  "lakata",
  "estää",
  "kieltää",
  "tutustua",
  "vaikuttaa",
  "kaivata",
  "rakastaa",
  "pitää",
  "ratkaista",
  "ratkaisemaan",
  "palata",
  "palaamassa",
  "haluta",
  "voida",
  "täytyä",
  "yrittää",
  "sanoa",
  "sanoi",
  "vastata",
  "vastasi",
  "pelata",
  "pelasi",
  "lukea",
  "lukiessa",
  "saada",
  "tulla",
  "tulisi",
  "voisi",
  "olla",
  "ovat",
  "olivat",
  "eivät",
  "eikä",
  "emme",
  "ette",
  "avaudu",
  "tehdään",
  "tehtiin",
  "tehty",
  "tutkijaa",
  "viittä",
  "tuloksista",
  "talossa",
  "taloon",
  "kylässä",
  "pöydällä",
  "keväällä",
  "tilanteesta",
  "asemalta",
  "rannalle",
  "maassaan",
  "suomeksi",
  "opettajana",
  "maanantaina",
  "mikäli",
  "vaikka",
  "koska",
  "että",
  "mutta",
  "joka",
  "jonka",
  "jossa",
  "joita",
  "mikä",
]);

function hasFinnishMarkers(word: string): boolean {
  const lower = word.toLowerCase();
  if (ENGLISH_FALSE_POSITIVES.has(lower)) return false;
  if (/[äöå]/i.test(lower)) return true;
  if (FINNISH_QUOTED_WORDS.has(lower)) return true;
  if (
    /(?:aa|ee|ii|oo|uu|yy|kk|pp|tt|ss|ll|nn|mm)/.test(lower) &&
    !/^[a-z]{1,4}$/.test(lower)
  ) {
    return true;
  }
  return /(?:ssa|ssä|sta|stä|lla|llä|lta|ltä|maan|mään|massa|mässä|masta|mästä|taan|tään|daan|dään|ttiin|neen|neet|ksen|ksi)$/i.test(
    lower
  );
}

function isLikelyFinnishQuotedPhrase(phrase: string): boolean {
  const trimmed = phrase.trim();
  if (!trimmed || trimmed.length > 48) return false;
  if (trimmed.startsWith("-")) return false;
  if (/https?:\/\//i.test(trimmed)) return false;

  const words = trimmed
    .replace(/[.,!?;:…]+$/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0 || words.length > 4) return false;

  if (words.length === 1) {
    return hasFinnishMarkers(words[0]);
  }

  let finnishHits = 0;
  for (const w of words) {
    const clean = w.replace(/[.,!?;:…()]+/g, "").toLowerCase();
    if (!clean) continue;
    if (
      FINNISH_QUOTED_WORDS.has(clean) ||
      hasFinnishMarkers(clean) ||
      clean === "on" ||
      clean === "ei"
    ) {
      finnishHits += 1;
    } else if (ENGLISH_FALSE_POSITIVES.has(clean)) {
      return false;
    }
  }
  return finnishHits === words.length;
}

function addSpanIfNonOverlapping(spans: MatchSpan[], next: MatchSpan): void {
  if (next.start >= next.end) return;
  for (const existing of spans) {
    if (next.start < existing.end && next.end > existing.start) {
      return;
    }
  }
  spans.push(next);
}

/**
 * Splits grammar prose into plain text and subtle inline highlights for Finnish
 * endings/suffixes (e.g. `-n`, `-ssa`, `-maan`, `-isi-`) and cited Finnish words,
 * so grammar tokens stand out cleanly in English, Russian, and Finnish copy.
 */
export function splitGrammarHighlightedText(
  text: string,
  lang: HighlightLanguage
): GrammarTextSegment[] {
  if (!text) return [];

  const spans: MatchSpan[] = [];

  // 1. Standalone Finnish/Cyrillic grammar endings & infixes (e.g. -n, -ssa, -ssa/-ssä, -isi-, -a)
  // Guard: must follow whitespace, start, bracket, quote, slash, or `+`; must not devour Finnish compound glue like `-lopun`.
  const endingRe =
    /(?:^|(?<=[\s([{'«"“/+]))(-(?:[a-zäöåA-ZÄÖÅ]{1,10}|[ая]{1,2})-?(?:\/-(?:[a-zäöåA-ZÄÖÅ]{1,10}|[ая]{1,2})-?)*)(?=$|[\s.,!?;:)'"»”/]|-(?:lop|päät|muo|sana|vartal))/g;
  for (const m of text.matchAll(endingRe)) {
    const start = m.index ?? -1;
    if (start >= 0) {
      addSpanIfNonOverlapping(spans, {
        start,
        end: start + m[1].length,
        kind: "ending",
      });
    }
  }

  // 2. Arrow morphology transformations: (talo → talossa, ratkaista → ratkaise- → ratkaisemaan)
  const arrowRe = /([a-zäöåA-ZÄÖÅ-]+(?:\s*→\s*[a-zäöåA-ZÄÖÅ-]+)+)/g;
  for (const m of text.matchAll(arrowRe)) {
    const blockStart = m.index ?? -1;
    if (blockStart < 0) continue;
    const tokenRe = /[a-zäöåA-ZÄÖÅ-]+/g;
    for (const tok of m[0].matchAll(tokenRe)) {
      const tokStart = blockStart + (tok.index ?? 0);
      addSpanIfNonOverlapping(spans, {
        start: tokStart,
        end: tokStart + tok[0].length,
        kind: "word",
      });
    }
  }

  // 3. Quoted Finnish words/phrases ('talossa', «odottaa»)
  if (lang === "ru") {
    const ruQuoteRe = /[«']([a-zäöåA-ZÄÖÅ][a-zäöåA-ZÄÖÅ\s/+-]{0,44})[»']/g;
    for (const m of text.matchAll(ruQuoteRe)) {
      const fullStart = m.index ?? -1;
      if (fullStart < 0) continue;
      const inner = m[1];
      const innerWords = inner
        .toLowerCase()
        .split(/[\s/+]+/)
        .filter(Boolean);
      const isEnglishGloss =
        innerWords.length > 0 &&
        innerWords.every((w) => RUSSIAN_LATIN_GLOSS_WORDS.has(w));
      if (isEnglishGloss || inner.trim().startsWith("-")) continue;
      addSpanIfNonOverlapping(spans, {
        start: fullStart + 1,
        end: fullStart + 1 + inner.length,
        kind: "word",
      });
    }
  } else {
    const quoteRe = /'([^'\n]{1,48})'/g;
    for (const m of text.matchAll(quoteRe)) {
      const fullStart = m.index ?? -1;
      if (fullStart < 0) continue;
      const inner = m[1];
      if (!isLikelyFinnishQuotedPhrase(inner)) continue;
      addSpanIfNonOverlapping(spans, {
        start: fullStart + 1,
        end: fullStart + 1 + inner.length,
        kind: "word",
      });
    }
  }

  // 4. Parenthesized Finnish helper sets like (en, et, ei, eivät) or (on / ovat / olen) or (minulla on)
  const parenListRe =
    /\(((?:en|et|ei|eikä|emme|ette|eivät|on|oli|ovat|olivat|olen|olet|minulla on|tehdään|tehtiin|ei avaudu|on tehty)(?:\s*[,/]\s*(?:en|et|ei|eikä|emme|ette|eivät|on|oli|ovat|olivat|olen|olet))*)\)/g;
  for (const m of text.matchAll(parenListRe)) {
    const start = (m.index ?? -1) + 1;
    if (start <= 0) continue;
    const itemRe = /[a-zäöåA-ZÄÖÅ]+(?:\s+[a-zäöåA-ZÄÖÅ]+)*/g;
    for (const item of m[1].matchAll(itemRe)) {
      const itemStart = start + (item.index ?? 0);
      addSpanIfNonOverlapping(spans, {
        start: itemStart,
        end: itemStart + item[0].length,
        kind: "word",
      });
    }
  }

  // 5. Unquoted unmistakable Finnish words inside English or Russian prose
  if (lang === "ru") {
    // In Russian prose, standalone Latin Finnish words stand out cleanly
    const latinWordRe = /(?:^|(?<=[\s(/+]))([a-zäöåA-ZÄÖÅ]{2,24})(?=$|[\s.,!?;:)/+])/g;
    for (const m of text.matchAll(latinWordRe)) {
      const start = m.index ?? -1;
      if (start < 0) continue;
      const word = m[1];
      const lower = word.toLowerCase();
      if (
        RUSSIAN_LATIN_GLOSS_WORDS.has(lower) ||
        /^(?:en|ru|fi|cefr|a1|a2|b1|b2|c1|c2)$/i.test(lower)
      ) {
        continue;
      }
      if (
        FINNISH_QUOTED_WORDS.has(lower) ||
        UNQUOTED_FINNISH_VERBS_AND_WORDS.has(lower) ||
        hasFinnishMarkers(word)
      ) {
        addSpanIfNonOverlapping(spans, {
          start,
          end: start + word.length,
          kind: "word",
        });
      }
    }
  } else if (lang === "en") {
    const enFinnishWordRe =
      /(?:^|(?<=[\s(/+]))([a-zäöåA-ZÄÖÅ]{3,24})(?=$|[\s.,!?;:)/+])/g;
    for (const m of text.matchAll(enFinnishWordRe)) {
      const start = m.index ?? -1;
      if (start < 0) continue;
      const lower = m[1].toLowerCase();
      if (UNQUOTED_FINNISH_VERBS_AND_WORDS.has(lower)) {
        addSpanIfNonOverlapping(spans, {
          start,
          end: start + m[1].length,
          kind: "word",
        });
      }
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: GrammarTextSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start), kind: "text" });
    }
    segments.push({ text: text.slice(span.start, span.end), kind: span.kind });
    cursor = span.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), kind: "text" });
  }
  return segments;
}
