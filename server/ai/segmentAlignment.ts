import type { TextSegment } from "../../src/types/linguistics.ts";
import { normalizeWhitespace } from "../utils/finnishSentences.ts";

export function canonicalizeFinnishForComparison(text: string): string {
  return normalizeWhitespace(
    text
      .replace(/[\u00AD\u200B\uFEFF]/g, "")
      .replace(/…/g, "...")
      .replace(/[”″„«»]/g, '"')
      .replace(/[’‘‚]/g, "'")
      .replace(/[–—]/g, "-")
  );
}

const OUTER_PUNCT_ONLY_RE = /^[.,!?;:–—\-'"’”‘“«»()[\]]+$/;
const LEADING_SPAN_PUNCT_RE = /^[\s.,!?;:–—'"’”‘“«»()[\]]+/;
const TRAILING_SPAN_PUNCT_RE = /[\s.,!?;:–—'"’”‘“«»()[\]]+$/;

function pushPlainSegment(result: TextSegment[], text: string): void {
  if (!text) return;
  const prev = result[result.length - 1];
  if (prev && !prev.spanId) {
    prev.text += text;
  } else {
    result.push({ text });
  }
}

export function splitBoundarySpacesOutsideSpans(
  segments: TextSegment[]
): TextSegment[] {
  const result: TextSegment[] = [];

  for (const seg of segments) {
    if (!seg.text) continue;
    if (!seg.spanId) {
      pushPlainSegment(result, seg.text);
      continue;
    }

    const leadingMatch = seg.text.match(LEADING_SPAN_PUNCT_RE);
    const trailingMatch = seg.text.match(TRAILING_SPAN_PUNCT_RE);
    const leading = leadingMatch ? leadingMatch[0] : "";
    const trailing =
      trailingMatch && trailingMatch[0].length < seg.text.length
        ? trailingMatch[0]
        : "";
    const core = seg.text.slice(leading.length, seg.text.length - trailing.length);

    if (!core || OUTER_PUNCT_ONLY_RE.test(core)) {
      pushPlainSegment(result, seg.text);
      continue;
    }

    if (leading) {
      pushPlainSegment(result, leading);
    }

    const prev = result[result.length - 1];
    if (prev && prev.spanId === seg.spanId) {
      prev.text += core;
    } else {
      result.push({ text: core, spanId: seg.spanId });
    }

    if (trailing) {
      pushPlainSegment(result, trailing);
    }
  }

  return result;
}

export function trimSpuriousTrailingPeriod(
  segments: TextSegment[],
  expectedFi: string
): TextSegment[] {
  const nonEmpty = segments.filter((seg) => seg.text.length > 0);
  if (nonEmpty.length === 0) return nonEmpty;

  const expectedCanon = canonicalizeFinnishForComparison(
    normalizeWhitespace(expectedFi)
  );
  if (!expectedCanon || /[.!?…]$/.test(expectedCanon)) {
    return nonEmpty;
  }

  const joinedCanon = canonicalizeFinnishForComparison(
    normalizeWhitespace(nonEmpty.map((s) => s.text).join(""))
  );
  if (joinedCanon.replace(/\s*\.\s*$/, "") !== expectedCanon) {
    return nonEmpty;
  }

  const trimmed = nonEmpty.map((seg) => ({ ...seg }));
  const last = trimmed[trimmed.length - 1];
  const withoutDot = last.text.replace(/\s*\.\s*$/, "");
  if (withoutDot.length > 0) {
    trimmed[trimmed.length - 1] = { ...last, text: withoutDot };
  } else {
    trimmed.pop();
  }
  return trimmed;
}

export function repairSegmentJoinSpacing(
  segments: TextSegment[],
  expectedFi: string
): TextSegment[] {
  const nonEmpty = trimSpuriousTrailingPeriod(segments, expectedFi);
  const expectedNorm = normalizeWhitespace(expectedFi);
  const expectedCanon = canonicalizeFinnishForComparison(expectedNorm);
  const joinedCanon = canonicalizeFinnishForComparison(
    normalizeWhitespace(nonEmpty.map((s) => s.text).join(""))
  );

  if (joinedCanon === expectedCanon) {
    return splitBoundarySpacesOutsideSpans(nonEmpty);
  }
  if (joinedCanon.replace(/\s+/g, "") !== expectedCanon.replace(/\s+/g, "")) {
    return splitBoundarySpacesOutsideSpans(nonEmpty);
  }

  const repaired: TextSegment[] = [];
  let expPos = 0;

  for (let i = 0; i < nonEmpty.length; i += 1) {
    const seg = nonEmpty[i];
    const segNonSpaceLen = canonicalizeFinnishForComparison(seg.text).replace(
      /\s+/g,
      ""
    ).length;

    let sawWhitespaceBeforeSeg = false;
    while (expPos < expectedNorm.length && /\s/.test(expectedNorm[expPos])) {
      sawWhitespaceBeforeSeg = true;
      expPos += 1;
    }

    if (i > 0 && sawWhitespaceBeforeSeg) {
      const prev = repaired[repaired.length - 1];
      if (prev && !/\s$/.test(prev.text) && !/^\s/.test(seg.text)) {
        repaired.push({ text: " " });
      }
    }

    const sliceStart = expPos;
    let matched = 0;
    while (expPos < expectedNorm.length && matched < segNonSpaceLen) {
      if (!/\s/.test(expectedNorm[expPos])) {
        matched += 1;
      }
      expPos += 1;
    }
    const expectedSlice = expectedNorm.slice(sliceStart, expPos);
    const segTextNorm = normalizeWhitespace(seg.text);
    const needsInternalSpaceFix =
      expectedSlice.length > 0 &&
      canonicalizeFinnishForComparison(segTextNorm) !==
        canonicalizeFinnishForComparison(expectedSlice);

    repaired.push(
      seg.spanId
        ? {
            text: needsInternalSpaceFix ? expectedSlice : seg.text,
            spanId: seg.spanId,
          }
        : { text: needsInternalSpaceFix ? expectedSlice : seg.text }
    );
  }

  return splitBoundarySpacesOutsideSpans(repaired);
}

export function repairTranslationJoinSpacing(
  segments: TextSegment[]
): TextSegment[] {
  const nonEmpty = segments.filter((seg) => seg.text.length > 0);
  const repaired: TextSegment[] = [];

  for (let i = 0; i < nonEmpty.length; i += 1) {
    const seg = nonEmpty[i];
    if (i > 0) {
      const prev = repaired[repaired.length - 1];
      if (
        prev &&
        !/\s$/.test(prev.text) &&
        !/^\s/.test(seg.text) &&
        !/^[,.;:!?%)\]"'’”»\-–—/]/.test(seg.text) &&
        !/[(\["'‘“«\-–—/]$/.test(prev.text)
      ) {
        repaired.push({ text: " " });
      }
    }
    repaired.push(seg);
  }

  return splitBoundarySpacesOutsideSpans(repaired);
}

export function sanitizeSegments(
  segments: TextSegment[],
  validSpanIds: Set<string>
): TextSegment[] {
  const mapped = segments
    .filter((seg) => typeof seg.text === "string" && seg.text.length > 0)
    .map((seg) => {
      if (
        seg.spanId &&
        validSpanIds.has(seg.spanId) &&
        !OUTER_PUNCT_ONLY_RE.test(seg.text.trim())
      ) {
        return { text: seg.text, spanId: seg.spanId };
      }
      return { text: seg.text };
    });

  const nonPunctSpanIds = new Set<string>();
  for (const seg of mapped) {
    if (seg.spanId && !OUTER_PUNCT_ONLY_RE.test(seg.text.trim())) {
      nonPunctSpanIds.add(seg.spanId);
    }
  }

  return splitBoundarySpacesOutsideSpans(
    mapped.map((seg, idx) => {
      if (
        idx === mapped.length - 1 &&
        seg.spanId &&
        /^[.!?]+$/.test(seg.text.trim()) &&
        nonPunctSpanIds.has(seg.spanId)
      ) {
        return { text: seg.text };
      }
      return seg;
    })
  );
}

export function extractSpanPhrase(
  segments: TextSegment[],
  spanId: string
): string {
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
