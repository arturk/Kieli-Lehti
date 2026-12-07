import { useMemo, useState } from "react";
import type { CanonicalGrammarRuleId } from "../../data/grammarScopeRules";
import type { ResonantExampleItem } from "../../hooks/useGrammarSelection";
import { useI18n } from "../../i18n/I18nContext";
import {
  LANGUAGE_LABELS,
  type GrammarAnnotation,
  type TargetLanguage,
} from "../../types/linguistics";
import {
  resolveGrammarScopesForAnnotation,
  type ResolvedGrammarRuleMatch,
} from "../../utils/grammarScopeResolver";
import {
  buildRuleSlotMap,
  getVisualSignatureForAnnotation,
  type RuleLinkState,
} from "../../utils/grammarVisualSignature";
import {
  splitPhraseIntoMorphemes,
  type MorphemeTokenSplit,
} from "../../utils/morphemeSplitter";
import { buildRecallChallenge } from "../../utils/recallChallengeBuilder";
import { MorphemePhraseDisplay } from "../common/MorphemePhraseDisplay";
import { RecallChallengeWidget } from "../common/RecallChallengeWidget";
import { SaveFlashcardButton } from "../common/SaveFlashcardButton";
import { SpeechButton } from "../common/SpeechButton";
import { GrammarNoteDrawers } from "./GrammarNoteDrawers";

interface GrammarMarginPanelProps {
  sentenceId?: string | null;
  activeAnnotation: GrammarAnnotation;
  scopeCssClass?: string;
  showTranslations: boolean;
  isFiOnly: boolean;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  revealInFiMode: boolean;
  onToggleRevealInFiMode: () => void;
  onRevealInFiMode: () => void;
  resonantExamples: ReadonlyArray<ResonantExampleItem>;
  onJumpToSpan?: (sentenceId: string, spanId: string) => void;
  isSpeechSupported: boolean;
  speakingKey: string | null;
  onToggleSpeak?: (key: string, text: string) => void;
  isSaved?: boolean;
  onToggleSave?: () => void;
}

export function GrammarMarginPanel({
  sentenceId,
  activeAnnotation,
  scopeCssClass,
  showTranslations,
  isFiOnly,
  visibleLangs,
  revealInFiMode,
  onToggleRevealInFiMode,
  onRevealInFiMode,
  resonantExamples,
  onJumpToSpan,
  isSpeechSupported,
  speakingKey,
  onToggleSpeak,
  isSaved = false,
  onToggleSave,
}: GrammarMarginPanelProps) {
  const { locale, messages, t } = useI18n();
  const [hoveredRuleId, setHoveredRuleId] =
    useState<CanonicalGrammarRuleId | null>(null);

  const spanAnimationKey = `${sentenceId ?? ""}::${activeAnnotation.spanId}`;
  const resolvedMatches = useMemo(
    () => resolveGrammarScopesForAnnotation(activeAnnotation),
    [activeAnnotation]
  );
  const visualSignature = useMemo(
    () => getVisualSignatureForAnnotation(activeAnnotation),
    [activeAnnotation]
  );
  const effectiveScopeClass =
    scopeCssClass ?? visualSignature.cssClass ?? "grammar-slot-0";

  const morphemeTokens = useMemo(
    () =>
      splitPhraseIntoMorphemes(
        activeAnnotation.finnishFeature,
        visualSignature.ruleIds
      ),
    [activeAnnotation, visualSignature]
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
        groups.push({ scope: match.scope, rules: [match.rule] });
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
    () => buildRuleSlotMap(visualSignature.ruleIds),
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

  const fiRecallChallenge = useMemo(() => {
    if (!isFiOnly || revealInFiMode) return null;
    return buildRecallChallenge(
      {
        promptFi: activeAnnotation.finnishFeature,
        ruleIds: visualSignature.ruleIds,
      },
      locale
    );
  }, [isFiOnly, revealInFiMode, activeAnnotation, visualSignature, locale]);

  const speechKey = `margin::${spanAnimationKey}`;

  return (
    <>
      <div className={effectiveScopeClass}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`grammar-span ${effectiveScopeClass} grammar-swatch inline-block text-xs font-medium min-w-0`}
          >
            {activeAnnotation.label}
          </span>
          {onToggleSave && (
            <SaveFlashcardButton
              isSaved={isSaved}
              onToggle={onToggleSave}
              variant="compact"
            />
          )}
        </div>

        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div
            key={spanAnimationKey}
            className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]"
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
          {isSpeechSupported && onToggleSpeak && (
            <SpeechButton
              isPlaying={speakingKey === speechKey}
              onClick={() =>
                onToggleSpeak(speechKey, activeAnnotation.finnishFeature)
              }
              ariaLabel={messages.reader.listenPhraseAria}
            />
          )}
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
              onSolved={onRevealInFiMode}
            />
          )}

          <button
            type="button"
            onClick={onToggleRevealInFiMode}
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
    </>
  );
}
