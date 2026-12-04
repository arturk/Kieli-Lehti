import { Fragment, useMemo } from "react";
import {
  splitGrammarHighlightedText,
  type HighlightLanguage,
} from "../../utils/grammarTextHighlighter";

interface GrammarHighlightedTextProps {
  text: string;
  lang: HighlightLanguage;
}

export function GrammarHighlightedText({
  text,
  lang,
}: GrammarHighlightedTextProps) {
  const segments = useMemo(
    () => splitGrammarHighlightedText(text, lang),
    [text, lang]
  );

  if (segments.length === 0) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.kind === "ending") {
          return (
            <code key={idx} className="grammar-inline-ending">
              {seg.text}
            </code>
          );
        }
        if (seg.kind === "word") {
          return (
            <span key={idx} className="grammar-inline-word">
              {seg.text}
            </span>
          );
        }
        return <Fragment key={idx}>{seg.text}</Fragment>;
      })}
    </>
  );
}
