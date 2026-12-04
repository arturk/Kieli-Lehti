import { Bookmark, BookmarkCheck, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CanonicalGrammarRuleId } from "../data/grammarScopeRules";
import type { ResonantExampleItem } from "../hooks/useGrammarSelection";
import { useI18n } from "../i18n/I18nContext";
import {
  getRevealTargetLanguages,
  getVisibleTargetLanguages,
  LANGUAGE_LABELS,
  type GrammarAnnotation,
} from "../types/linguistics";
import {
  resolveGrammarScopesForAnnotation,
  type ResolvedGrammarRuleMatch,
} from "../utils/grammarScopeResolver";
import {
  buildRuleSlotMap,
  getVisualSignatureForAnnotation,
  type RuleLinkState,
} from "../utils/grammarVisualSignature";
import {
  splitPhraseIntoMorphemes,
  type MorphemeTokenSplit,
} from "../utils/morphemeSplitter";
import { buildRecallChallenge } from "../utils/recallChallengeBuilder";
import { MorphemePhraseDisplay } from "./common/MorphemePhraseDisplay";
import { RecallChallengeWidget } from "./common/RecallChallengeWidget";
import { GrammarNoteDrawers } from "./margin/GrammarNoteDrawers";

interface LinguisticMarginRailProps {
  sentenceId?: string | null;
  activeAnnotation: GrammarAnnotation | null;
  scopeCssClass?: string;
  showTranslations: boolean;
  isLocked: boolean;
  resonantExamples?: ReadonlyArray<ResonantExampleItem>;
  onJumpToSpan?: (sentenceId: string, spanId: string) => void;
  onClearLock: () => void;
  isActiveSaved?: boolean;
  onToggleSaveActive?: () => void;
}

export function LinguisticMarginRail({
  sentenceId,
  activeAnnotation,
  scopeCssClass,
  showTranslations,
  isLocked,
  resonantExamples = [],
  onJumpToSpan,
  onClearLock,
  isActiveSaved = false,
  onToggleSaveActive,
}: LinguisticMarginRailProps) {
  const { locale, messages, t } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);
  const [hoveredRuleId, setHoveredRuleId] =
    useState<CanonicalGrammarRuleId | null>(null);

  const spanAnimationKey = `${sentenceId ?? ""}::${activeAnnotation?.spanId ?? ""}`;

  useEffect(() => {
    setRevealInFiMode(false);
    setHoveredRuleId(null);
  }, [
    sentenceId,
    activeAnnotation?.spanId,
    activeAnnotation?.finnishFeature,
    showTranslations,
    locale,
  ]);

  const resolvedMatches = useMemo(
    () =>
      activeAnnotation ? resolveGrammarScopesForAnnotation(activeAnnotation) : [],
    [activeAnnotation]
  );

  const visualSignature = useMemo(
    () =>
      activeAnnotation
        ? getVisualSignatureForAnnotation(activeAnnotation)
        : null,
    [activeAnnotation]
  );

  const effectiveScopeClass =
    scopeCssClass ?? visualSignature?.cssClass ?? "grammar-slot-0";

  const morphemeTokens = useMemo(() => {
    if (!activeAnnotation) return [];
    return splitPhraseIntoMorphemes(
      activeAnnotation.finnishFeature,
      visualSignature?.ruleIds ?? []
    );
  }, [activeAnnotation, visualSignature]);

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

  const ruleSlotMap = useMemo(
    () => buildRuleSlotMap(visualSignature?.ruleIds ?? []),
    [visualSignature]
  );

  const tokensByRuleId = useMemo(() => {
    const map = new Map<CanonicalGrammarRuleId, MorphemeTokenSplit[]>();
    for (const tok of morphemeTokens) {
      if (tok.isWhitespace || !tok.matchedRuleId) continue;
      const list = map.get(tok.matchedRuleId) ?? [];
      list.push(tok);
      map.set(tok.matchedRuleId, list);
    }
    return map;
  }, [morphemeTokens]);

  const ruleLink = useMemo<RuleLinkState>(
    () => ({
      ruleSlotMap,
      tokensByRuleId,
      hoveredRuleId,
      onHoverRuleId: setHoveredRuleId,
    }),
    [ruleSlotMap, tokensByRuleId, hoveredRuleId]
  );

  const baseLangs = getVisibleTargetLanguages(locale, showTranslations);
  const isFiOnly = baseLangs.length === 0;

  const fiRecallChallenge = useMemo(() => {
    if (!isFiOnly || revealInFiMode || !activeAnnotation || !visualSignature) {
      return null;
    }
    return buildRecallChallenge(
      {
        promptFi: activeAnnotation.finnishFeature,
        ruleIds: visualSignature.ruleIds,
      },
      locale
    );
  }, [isFiOnly, revealInFiMode, activeAnnotation, visualSignature, locale]);

  const visibleLangs = isFiOnly
    ? revealInFiMode
      ? getRevealTargetLanguages(locale)
      : []
    : baseLangs;

  const emptyHint = isFiOnly
    ? messages.marginRail.emptyHintFiOnly
    : messages.marginRail.emptyHintTranslated;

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
            <div className={effectiveScopeClass}>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`grammar-span ${effectiveScopeClass} grammar-swatch inline-block text-xs font-medium`}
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

              <div
                key={spanAnimationKey}
                className="mt-2.5 font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]"
              >
                <MorphemePhraseDisplay
                  tokens={morphemeTokens}
                  fallback={activeAnnotation.finnishFeature}
                  ruleSlotMap={ruleSlotMap}
                  highlightedRuleId={hoveredRuleId}
                  onHoverRuleId={setHoveredRuleId}
                  showSplitDot
                />
              </div>

              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                {messages.marginRail.lemmaLabel}{" "}
                <span className="font-mono-code text-[var(--ink-primary)]">
                  {activeAnnotation.lemma}
                </span>
              </div>
            </div>

            {resonantExamples.length > 0 && (
              <div className="border-t border-[var(--hairline)] pt-3 space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {t(messages.marginRail.alsoInArticleLabel, {
                    count: resonantExamples.length,
                  })}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                  {resonantExamples.slice(0, 6).map((ex) => (
                    <button
                      key={ex.key}
                      type="button"
                      onClick={() => onJumpToSpan?.(ex.sentenceId, ex.spanId)}
                      aria-label={t(messages.marginRail.jumpToExampleAria, {
                        phrase: ex.finnishFeature,
                      })}
                      className={`inline-flex items-baseline gap-1 text-xs text-left underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-[var(--accent-lapis)] hover:text-[var(--accent-lapis)] transition-colors cursor-pointer ${effectiveScopeClass}`}
                    >
                      <span className="font-serif-editorial text-[var(--ink-primary)]">
                        {ex.finnishFeature}
                      </span>
                      <span className="font-mono-code text-[10px] text-[var(--ink-muted)] tabular-nums">
                        {ex.sentenceLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {visibleLangs.length > 0 && (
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
            )}

            {isFiOnly && (
              <div className="border-t border-[var(--hairline)] pt-3 space-y-3">
                {fiRecallChallenge && (
                  <RecallChallengeWidget
                    challenge={fiRecallChallenge}
                    resetKey={`${spanAnimationKey}::${locale}::${String(showTranslations)}`}
                    variant="compact"
                    onSolved={() => setRevealInFiMode(true)}
                  />
                )}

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

            <GrammarNoteDrawers
              activeAnnotation={activeAnnotation}
              visibleLangs={visibleLangs}
              groupedScopes={groupedScopes}
              matchedRuleIdSet={matchedRuleIdSet}
              spanAnimationKey={spanAnimationKey}
              showFiOnlyScopeFallback={locale === "fi" && groupedScopes.length > 0}
              ruleLink={ruleLink}
            />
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
