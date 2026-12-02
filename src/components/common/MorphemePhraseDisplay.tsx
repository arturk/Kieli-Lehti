import { Fragment } from "react";
import type { MorphemeTokenSplit } from "../../utils/morphemeSplitter";

interface MorphemePhraseDisplayProps {
  tokens: ReadonlyArray<MorphemeTokenSplit>;
  fallback: string;
}

export function MorphemePhraseDisplay({
  tokens,
  fallback,
}: MorphemePhraseDisplayProps) {
  if (tokens.length === 0) {
    return <>{fallback}</>;
  }

  return (
    <>
      {tokens.map((tok, idx) =>
        tok.isWhitespace ? (
          <Fragment key={idx}>{tok.rawToken}</Fragment>
        ) : tok.ending ? (
          <span key={idx} className="inline-block whitespace-nowrap">
            <span>{tok.stem}</span>
            <span className="morpheme-ending">{tok.ending}</span>
          </span>
        ) : (
          <Fragment key={idx}>{tok.rawToken}</Fragment>
        )
      )}
    </>
  );
}
