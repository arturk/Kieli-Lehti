import { Unlock } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  getVisibleLanguages,
  GRAMMAR_CATEGORIES,
  LANGUAGE_LABELS,
  TARGET_LANGUAGES,
  type AnalyzedArticle,
  type GrammarAnnotation,
  type TranslationMode,
} from "../types/linguistics";

interface LinguisticMarginRailProps {
  article: AnalyzedArticle;
  activeAnnotation: GrammarAnnotation | null;
  translationMode: TranslationMode;
  isLocked: boolean;
  onClearLock: () => void;
}

export function LinguisticMarginRail({
  article,
  activeAnnotation,
  translationMode,
  isLocked,
  onClearLock,
}: LinguisticMarginRailProps) {
  const { messages, t, plural } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);

  useEffect(() => {
    setRevealInFiMode(false);
  }, [activeAnnotation?.spanId, activeAnnotation?.finnishFeature, translationMode]);

  const totalStructures = article.sentences.reduce(
    (sum, s) => sum + s.grammarAnnotations.length,
    0
  );

  const visibleLangs =
    translationMode === "none" && revealInFiMode
      ? [...TARGET_LANGUAGES]
      : getVisibleLanguages(translationMode);

  const emptyHint =
    translationMode === "en"
      ? messages.marginRail.emptyHintEn
      : translationMode === "ru"
        ? messages.marginRail.emptyHintRu
        : translationMode === "none"
          ? messages.marginRail.emptyHintNone
          : messages.marginRail.emptyHintAll;

  return (
    <aside className="space-y-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
      <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3">
          <h2 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            {messages.marginRail.title}
          </h2>
          {isLocked && (
            <button
              type="button"
              onClick={onClearLock}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              <Unlock className="h-3 w-3" aria-hidden="true" />
              <span>{messages.marginRail.unlock}</span>
            </button>
          )}
        </div>

        {activeAnnotation ? (
          <div className="mt-4 space-y-4">
            <div>
              <span
                className={`grammar-span grammar-span-${activeAnnotation.category} grammar-swatch inline-block text-xs font-medium`}
              >
                {activeAnnotation.label}
              </span>
              <div className="mt-2.5 font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {activeAnnotation.finnishFeature}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                {messages.marginRail.lemmaLabel}{" "}
                <span className="font-mono-code text-[var(--ink-primary)]">
                  {activeAnnotation.lemma}
                </span>
              </div>
            </div>

            {visibleLangs.length > 0 && (
              <>
                <div className="border-t border-[var(--hairline)] pt-3 space-y-2.5">
                  <div className="text-xs font-medium text-[var(--ink-muted)]">
                    {messages.marginRail.parallelCorrespondence}
                  </div>
                  {visibleLangs.map((lang) => (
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
                    {messages.marginRail.linguisticExplanation}
                  </div>
                  {visibleLangs.map((lang) => (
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
              </>
            )}

            {translationMode === "none" && (
              <div className="border-t border-[var(--hairline)] pt-3">
                <button
                  type="button"
                  onClick={() => setRevealInFiMode((prev) => !prev)}
                  className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
                >
                  {revealInFiMode
                    ? messages.marginRail.hideNote
                    : messages.marginRail.revealNote}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            <p>{emptyHint}</p>
            <p className="text-xs text-[var(--ink-muted)]">
              {messages.marginRail.lockHint}
            </p>
          </div>
        )}
      </div>

      {/* Scholarly grammar color + underline legend */}
      <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-surface)]/70 p-5">
        <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            {messages.marginRail.legendTitle}
          </h3>
          <span className="font-mono-code text-xs text-[var(--ink-muted)]">
            {t(messages.marginRail.pairsCount, {
              count: totalStructures,
              unit: plural(totalStructures, messages.marginRail.pairsPlural),
            })}
          </span>
        </div>

        <ul className="mt-3.5 space-y-3">
          {GRAMMAR_CATEGORIES.map((cat) => {
            const localizedCat = messages.grammarCategories[cat.id];
            return (
              <li key={cat.id} className="space-y-0.5">
                <div className="text-xs font-medium text-[var(--ink-primary)]">
                  <span className={`grammar-span ${cat.swatchClass} grammar-swatch`}>
                    {localizedCat.title}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  {localizedCat.subtitle}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
