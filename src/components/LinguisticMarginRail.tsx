import { Unlock } from "lucide-react";
import {
  GRAMMAR_CATEGORIES,
  LANGUAGE_LABELS,
  TARGET_LANGUAGES,
  type AnalyzedArticle,
  type GrammarAnnotation,
} from "../types/linguistics";

interface LinguisticMarginRailProps {
  article: AnalyzedArticle;
  activeAnnotation: GrammarAnnotation | null;
  isLocked: boolean;
  onClearLock: () => void;
}

export function LinguisticMarginRail({
  article,
  activeAnnotation,
  isLocked,
  onClearLock,
}: LinguisticMarginRailProps) {
  const totalStructures = article.sentences.reduce(
    (sum, s) => sum + s.grammarAnnotations.length,
    0
  );

  return (
    <aside className="space-y-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
      <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3">
          <h2 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            Grammatical Margin Note
          </h2>
          {isLocked && (
            <button
              type="button"
              onClick={onClearLock}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <Unlock className="h-3 w-3" aria-hidden="true" />
              <span>Unlock</span>
            </button>
          )}
        </div>

        {activeAnnotation ? (
          <div className="mt-4 space-y-4">
            <div>
              <span
                className={`grammar-span grammar-span-${activeAnnotation.category} inline-block text-xs font-medium`}
              >
                {activeAnnotation.label}
              </span>
              <div className="mt-2.5 font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {activeAnnotation.finnishFeature}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                Lemma:{" "}
                <span className="font-mono-code text-[var(--ink-primary)]">
                  {activeAnnotation.lemma}
                </span>
              </div>
            </div>

            <div className="border-t border-[var(--hairline)] pt-3 space-y-2.5">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Parallel Correspondence
              </div>
              {TARGET_LANGUAGES.map((lang) => (
                <div key={lang} className="flex items-baseline gap-2">
                  <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] w-5 shrink-0">
                    {LANGUAGE_LABELS[lang].code}
                  </span>
                  <span className="font-serif-editorial text-[15px] text-[var(--ink-primary)]">
                    {activeAnnotation.mappings[lang]}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--hairline)] pt-3 space-y-2.5">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Linguistic Explanation
              </div>
              {TARGET_LANGUAGES.map((lang) => (
                <p
                  key={lang}
                  className={`text-sm leading-relaxed ${
                    lang === "en"
                      ? "text-[var(--ink-primary)]/90"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  {activeAnnotation.explanations[lang]}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            <p>
              Hover any highlighted Finnish, English, or Russian phrase to illuminate its
              matching counterparts across all three lines.
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Click a phrase to lock this margin note while you study the grammatical
              structure.
            </p>
          </div>
        )}
      </div>

      {/* Scholarly grammar color + underline legend */}
      <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-surface)]/70 p-5">
        <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            Syntax &amp; Case Legend
          </h3>
          <span className="font-mono-code text-xs text-[var(--ink-muted)]">
            {totalStructures} pairs
          </span>
        </div>

        <ul className="mt-3.5 space-y-3">
          {GRAMMAR_CATEGORIES.map((cat) => (
            <li key={cat.id} className="space-y-0.5">
              <div className="text-xs font-medium text-[var(--ink-primary)]">
                <span className={`grammar-span ${cat.swatchClass}`}>{cat.title}</span>
              </div>
              <div className="text-xs text-[var(--ink-muted)]">{cat.subtitle}</div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
