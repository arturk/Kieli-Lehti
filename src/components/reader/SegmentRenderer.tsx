import { Fragment, useRef, type CSSProperties } from "react";
import type { GrammarAnnotation, TextSegment } from "../../types/linguistics";
import {
  normalizeLookupToken,
  syllabifyFinnishText,
  syllabifyFinnishWord,
} from "../../utils/finnishSyllables";
import { getVisualSignatureForAnnotation } from "../../utils/grammarVisualSignature";

interface WaveTextProps {
  text: string;
}

function WaveText({ text }: WaveTextProps) {
  const tokens = text.split(/(\s+)/);
  const totalChars = Array.from(text.replace(/\s+/g, "")).length;
  const stepMs = totalChars <= 1 ? 0 : Math.min(28, 320 / (totalChars - 1));
  let charIndex = 0;

  return (
    <span aria-hidden="true">
      {tokens.map((token, tIdx) => {
        if (!token) return null;
        if (/^\s+$/.test(token)) {
          return token;
        }
        const chars = Array.from(token);
        return (
          <span key={tIdx} className="grammar-wave-word">
            {chars.map((ch, cIdx) => {
              const delay = Math.round(charIndex * stepMs);
              charIndex += 1;
              return (
                <span
                  key={cIdx}
                  className="grammar-wave-char"
                  style={{ "--char-delay": `${delay}ms` } as CSSProperties}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
}

function needsFallbackSpaceBetween(prevText: string, nextText: string): boolean {
  if (!prevText || !nextText) return false;
  if (/\s$/.test(prevText) || /^\s/.test(nextText)) return false;
  if (/^[,.;:!?%)\]"'’”»\-–—/]/.test(nextText)) return false;
  if (/[(\["'‘“«\-–—/]$/.test(prevText)) return false;
  return true;
}

function splitTokenEdges(token: string): {
  lead: string;
  core: string;
  trail: string;
} {
  const match = token.match(
    /^([^a-zA-ZäöåÄÖÅ0-9]*)(.*?)([^a-zA-ZäöåÄÖÅ0-9]*)$/
  );
  if (!match) {
    return { lead: "", core: token, trail: "" };
  }
  return {
    lead: match[1] ?? "",
    core: match[2] ?? "",
    trail: match[3] ?? "",
  };
}

interface PlainSourceTextProps {
  sentenceId: string;
  text: string;
  showSyllables: boolean;
  canInspectWord?: (rawWord: string) => boolean;
  onInspectWord?: (sentenceId: string, rawWord: string) => void;
  activePlainWordKey?: string | null;
}

function PlainSourceText({
  sentenceId,
  text,
  showSyllables,
  canInspectWord,
  onInspectWord,
  activePlainWordKey,
}: PlainSourceTextProps) {
  if (!showSyllables && (!canInspectWord || !onInspectWord)) {
    return <span>{text}</span>;
  }

  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^\s+$/.test(part)) {
          return <Fragment key={idx}>{part}</Fragment>;
        }
        const { lead, core, trail } = splitTokenEdges(part);
        if (!core) {
          return <Fragment key={idx}>{part}</Fragment>;
        }

        const displayCore = showSyllables ? syllabifyFinnishWord(core) : core;
        const inspectable = Boolean(
          onInspectWord && canInspectWord && canInspectWord(core)
        );
        if (!inspectable) {
          return (
            <Fragment key={idx}>
              {lead}
              {displayCore}
              {trail}
            </Fragment>
          );
        }

        const wordKey = `${sentenceId}::word::${normalizeLookupToken(core)}`;
        const isActiveWord = activePlainWordKey === wordKey;

        return (
          <Fragment key={idx}>
            {lead}
            <button
              type="button"
              onClick={() => onInspectWord?.(sentenceId, core)}
              aria-pressed={isActiveWord}
              className={`inline font-inherit leading-inherit border-b border-dotted transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
                isActiveWord
                  ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)] text-[var(--accent-lapis)] rounded-[2px]"
                  : "border-[var(--ink-muted)]/55 hover:border-[var(--accent-lapis)] hover:text-[var(--accent-lapis)]"
              }`}
            >
              {displayCore}
            </button>
            {trail}
          </Fragment>
        );
      })}
    </>
  );
}

interface AnnotatedSegmentsProps {
  sentenceId: string;
  segments: TextSegment[];
  annotationsById: Map<string, GrammarAnnotation>;
  role: "source" | "counterpart";
  activeSpanKey: string | null;
  lockedSpanKey: string | null;
  resonantSpanKeys?: ReadonlySet<string>;
  onHoverSpan: (sentenceId: string | null, spanId: string | null) => void;
  onToggleLockSpan: (sentenceId: string, spanId: string) => void;
  showSyllables?: boolean;
  canInspectWord?: (rawWord: string) => boolean;
  onInspectWord?: (sentenceId: string, rawWord: string) => void;
  activePlainWordKey?: string | null;
}

export function AnnotatedSegments({
  sentenceId,
  segments,
  annotationsById,
  role,
  activeSpanKey,
  lockedSpanKey,
  resonantSpanKeys,
  onHoverSpan,
  onToggleLockSpan,
  showSyllables = false,
  canInspectWord,
  onInspectWord,
  activePlainWordKey,
}: AnnotatedSegmentsProps) {
  const lastPointerTypeRef = useRef<string>("");
  const scopeClassBySpanId = new Map<string, string>();
  for (const [spanId, ann] of annotationsById.entries()) {
    scopeClassBySpanId.set(
      spanId,
      getVisualSignatureForAnnotation(ann).cssClass
    );
  }

  return (
    <>
      {segments.map((seg, idx) => {
        const prevSeg = idx > 0 ? segments[idx - 1] : undefined;
        const interSegmentSpace =
          prevSeg &&
          (Boolean(prevSeg.spanId) || Boolean(seg.spanId)) &&
          needsFallbackSpaceBetween(prevSeg.text, seg.text)
            ? " "
            : "";

        if (!seg.spanId) {
          return (
            <Fragment key={idx}>
              {interSegmentSpace}
              {role === "source" ? (
                <PlainSourceText
                  sentenceId={sentenceId}
                  text={seg.text}
                  showSyllables={showSyllables}
                  canInspectWord={canInspectWord}
                  onInspectWord={onInspectWord}
                  activePlainWordKey={activePlainWordKey}
                />
              ) : (
                <span>{seg.text}</span>
              )}
            </Fragment>
          );
        }

        const ann = annotationsById.get(seg.spanId);
        if (!ann) {
          return (
            <Fragment key={idx}>
              {interSegmentSpace}
              {role === "source" ? (
                <PlainSourceText
                  sentenceId={sentenceId}
                  text={seg.text}
                  showSyllables={showSyllables}
                  canInspectWord={canInspectWord}
                  onInspectWord={onInspectWord}
                  activePlainWordKey={activePlainWordKey}
                />
              ) : (
                <span>{seg.text}</span>
              )}
            </Fragment>
          );
        }

        const leadingMatch = seg.text.match(/^\s+/);
        const trailingMatch = seg.text.match(/\s+$/);
        const leadingSpace = leadingMatch ? leadingMatch[0] : "";
        const trailingSpace =
          trailingMatch && trailingMatch[0].length < seg.text.length
            ? trailingMatch[0]
            : "";
        const coreText = seg.text.slice(
          leadingSpace.length,
          seg.text.length - trailingSpace.length
        );

        if (!coreText) {
          return (
            <Fragment key={idx}>
              {interSegmentSpace}
              <span>{seg.text}</span>
            </Fragment>
          );
        }

        const displayCoreText =
          role === "source" && showSyllables
            ? syllabifyFinnishText(coreText)
            : coreText;

        const key = `${sentenceId}::${seg.spanId}`;
        const isHovered = activeSpanKey === key;
        const isLocked = lockedSpanKey === key;
        const isResonant =
          role === "source" &&
          !isHovered &&
          !isLocked &&
          Boolean(resonantSpanKeys?.has(key));
        const isResonantLocked = isResonant && Boolean(lockedSpanKey);
        const shouldWave = role === "source" && isHovered && !isLocked;
        const scopeClass = scopeClassBySpanId.get(seg.spanId) ?? "grammar-slot-0";

        const roleClass =
          role === "source" ? "grammar-role-source" : "grammar-role-counterpart";

        return (
          <Fragment key={idx}>
            {interSegmentSpace}
            {leadingSpace}
            <button
              type="button"
              data-span-key={role === "source" ? key : undefined}
              onPointerDown={(e) => {
                lastPointerTypeRef.current = e.pointerType;
              }}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") {
                  onHoverSpan(sentenceId, seg.spanId!);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "touch") {
                  onHoverSpan(null, null);
                }
              }}
              onFocus={() => {
                if (lastPointerTypeRef.current !== "touch") {
                  onHoverSpan(sentenceId, seg.spanId!);
                }
              }}
              onBlur={() => {
                lastPointerTypeRef.current = "";
                onHoverSpan(null, null);
              }}
              onClick={() => {
                onToggleLockSpan(sentenceId, seg.spanId!);
                lastPointerTypeRef.current = "";
              }}
              aria-pressed={isLocked}
              aria-label={role === "source" ? coreText : undefined}
              title={`${ann.label}: ${ann.finnishFeature}`}
              className={`grammar-span ${scopeClass} ${roleClass} inline text-left font-inherit leading-inherit ${
                isHovered ? "is-active" : ""
              } ${isLocked ? "is-locked" : ""} ${
                isResonant ? "is-resonant" : ""
              } ${isResonantLocked ? "is-resonant-locked" : ""} ${
                shouldWave ? "is-waving" : ""
              }`}
            >
              {role === "source" ? (
                <WaveText text={displayCoreText} />
              ) : (
                coreText
              )}
            </button>
            {trailingSpace}
          </Fragment>
        );
      })}
    </>
  );
}
