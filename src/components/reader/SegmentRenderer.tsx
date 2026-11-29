import type { CSSProperties } from "react";
import type {
  GrammarAnnotation,
  GrammarCategory,
  TextSegment,
} from "../../types/linguistics";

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

interface AnnotatedSegmentsProps {
  sentenceId: string;
  segments: TextSegment[];
  annotationsById: Map<string, GrammarAnnotation>;
  role: "source" | "counterpart";
  activeFilter: GrammarCategory | "all";
  activeSpanKey: string | null;
  lockedSpanKey: string | null;
  onHoverSpan: (sentenceId: string | null, spanId: string | null) => void;
  onToggleLockSpan: (sentenceId: string, spanId: string) => void;
}

export function AnnotatedSegments({
  sentenceId,
  segments,
  annotationsById,
  role,
  activeFilter,
  activeSpanKey,
  lockedSpanKey,
  onHoverSpan,
  onToggleLockSpan,
}: AnnotatedSegmentsProps) {
  return (
    <>
      {segments.map((seg, idx) => {
        if (!seg.spanId) {
          return <span key={idx}>{seg.text}</span>;
        }
        const ann = annotationsById.get(seg.spanId);
        if (!ann) {
          return <span key={idx}>{seg.text}</span>;
        }

        const matchesFilter =
          activeFilter === "all" || ann.category === activeFilter;
        const key = `${sentenceId}::${seg.spanId}`;
        const isHovered = activeSpanKey === key;
        const isLocked = lockedSpanKey === key;
        const shouldWave = role === "source" && isHovered && !isLocked;

        if (!matchesFilter) {
          return (
            <span key={idx} className="grammar-span is-dimmed">
              {seg.text}
            </span>
          );
        }

        const roleClass =
          role === "source" ? "grammar-role-source" : "grammar-role-counterpart";

        return (
          <button
            key={idx}
            type="button"
            onMouseEnter={() => onHoverSpan(sentenceId, seg.spanId!)}
            onMouseLeave={() => onHoverSpan(null, null)}
            onFocus={() => onHoverSpan(sentenceId, seg.spanId!)}
            onBlur={() => onHoverSpan(null, null)}
            onClick={() => onToggleLockSpan(sentenceId, seg.spanId!)}
            aria-pressed={isLocked}
            aria-label={role === "source" ? seg.text : undefined}
            title={`${ann.label}: ${ann.finnishFeature}`}
            className={`grammar-span grammar-span-${ann.category} ${roleClass} inline text-left font-inherit leading-inherit ${
              isHovered ? "is-active" : ""
            } ${isLocked ? "is-locked" : ""} ${shouldWave ? "is-waving" : ""}`}
          >
            {role === "source" ? <WaveText text={seg.text} /> : seg.text}
          </button>
        );
      })}
    </>
  );
}
