import { Bookmark, BookmarkCheck, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  getVisibleLanguages,
  LANGUAGE_LABELS,
  TARGET_LANGUAGES,
  type GrammarAnnotation,
  type TranslationMode,
} from "../types/linguistics";
import {
  resolveGrammarScopesForAnnotation,
  type ResolvedGrammarRuleMatch,
} from "../utils/grammarScopeResolver";

interface LinguisticMarginRailProps {
  activeAnnotation: GrammarAnnotation | null;
  colorSlot?: number;
  translationMode: TranslationMode;
  isLocked: boolean;
  onClearLock: () => void;
  isActiveSaved?: boolean;
  onToggleSaveActive?: () => void;
}

export function LinguisticMarginRail({
  activeAnnotation,
  colorSlot = 0,
  translationMode,
  isLocked,
  onClearLock,
  isActiveSaved = false,
  onToggleSaveActive,
}: LinguisticMarginRailProps) {
  const { locale, messages } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);

  useEffect(() => {
    setRevealInFiMode(false);
  }, [activeAnnotation?.spanId, activeAnnotation?.finnishFeature, translationMode]);

  const resolvedMatches = useMemo(
    () =>
      activeAnnotation ? resolveGrammarScopesForAnnotation(activeAnnotation) : [],
    [activeAnnotation]
  );

  const groupedScopes = useMemo(() => {
    const groups: Array<{
      scope: ResolvedGrammarRuleMatch["scope"];
      rules: Array<ResolvedGrammarRuleMatch["rule"]>;
    }> = [];
    const byScopeId = new Map<string, number>();

    for (const match of resolvedMatches) {
      const existingIdx = byScopeId.get(match.scope.id);
      if (existingIdx === undefined) {
        byScopeId.set(match.scope.id, groups.length);
        groups.push({
          scope: match.scope,
          rules: [match.rule],
        });
      } else if (
        !groups[existingIdx].rules.some((r) => r.id === match.rule.id)
      ) {
        groups[existingIdx].rules.push(match.rule);
      }
    }

    return groups;
  }, [resolvedMatches]);

  const matchedRuleIdSet = useMemo(
    () => new Set(resolvedMatches.map((m) => m.rule.id)),
    [resolvedMatches]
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
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`grammar-span grammar-slot-${colorSlot} grammar-swatch inline-block text-xs font-medium`}
                >
                  {activeAnnotation.label}
                </span>
                {onToggleSaveActive && (
                  <button
                    type="button"
                    onClick={onToggleSaveActive}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActiveSaved
                        ? "border-[var(--accent-lapis)]/40 bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
                        : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {isActiveSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isActiveSaved
                        ? messages.marginRail.savedToDeck
                        : messages.marginRail.saveToDeck}
                    </span>
                  </button>
                )}
              </div>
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

            {groupedScopes.length > 0 && (
              <section
                aria-label={messages.marginRail.grammarScopeSection}
                className="border-t border-[var(--hairline)] pt-3.5 space-y-5"
              >
                {groupedScopes.map(({ scope, rules }, groupIdx) => (
                  <div
                    key={scope.id}
                    className={
                      groupIdx > 0
                        ? "border-t border-[var(--hairline)] pt-4 space-y-3"
                        : "space-y-3"
                    }
                  >
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold tracking-wide text-[var(--ink-muted)] uppercase">
                        {messages.marginRail.grammarScopeSection} ·{" "}
                        <span className="text-[var(--ink-secondary)]">
                          {scope.title[locale]}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {scope.overview[locale]}
                      </p>
                    </div>

                    {rules.map((rule, ruleIdx) => (
                      <div
                        key={rule.id}
                        className={
                          ruleIdx > 0
                            ? "border-t border-[var(--hairline)] pt-3 space-y-2"
                            : "space-y-2 pt-0.5"
                        }
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-[13px] font-semibold text-[var(--ink-primary)]">
                            {rule.title[locale]}
                          </h3>
                          <span className="font-mono-code text-[11px] font-medium text-[var(--accent-lapis)]">
                            {rule.pattern}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {messages.marginRail.usedWhenLabel}
                          </div>
                          <p className="text-[13px] leading-relaxed text-[var(--ink-primary)]/90">
                            {rule.whenUsed[locale]}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {messages.marginRail.howFormedLabel}
                          </div>
                          <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                            {rule.howFormed[locale]}
                          </p>
                        </div>
                      </div>
                    ))}

                    <div className="pt-1 space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                        {messages.marginRail.scopeComparisonLabel}
                      </div>
                      <ul className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
                        {scope.rules.map((sibling) => {
                          const isMatchedRule = matchedRuleIdSet.has(sibling.id);
                          return (
                            <li
                              key={sibling.id}
                              className={`py-2 text-xs transition-colors ${
                                isMatchedRule
                                  ? "bg-[var(--bg-surface)] px-2.5 rounded"
                                  : "px-1"
                              }`}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span
                                  className={
                                    isMatchedRule
                                      ? "font-semibold text-[var(--accent-lapis)]"
                                      : "font-medium text-[var(--ink-primary)]/90"
                                  }
                                >
                                  {sibling.shortName[locale]}
                                </span>
                                <span className="font-mono-code text-[11px] text-[var(--ink-secondary)] shrink-0">
                                  {sibling.pattern}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[11px]">
                                <span className="text-[var(--ink-secondary)]">
                                  {sibling.shortContrast[locale]}
                                </span>
                                {isMatchedRule && (
                                  <span className="font-medium text-[var(--accent-lapis)] shrink-0">
                                    {messages.marginRail.activeRuleTag}
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                ))}
              </section>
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
    </aside>
  );
}
