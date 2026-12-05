import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Square,
  Unlock,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import type { BeginnerWordLookup } from "../data/beginnerStarterData";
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
  activeWordLookup?: BeginnerWordLookup | null;
  scopeCssClass?: string;
  showTranslations: boolean;
  isLocked: boolean;
  resonantExamples?: ReadonlyArray<ResonantExampleItem>;
  onJumpToSpan?: (sentenceId: string, spanId: string) => void;
  onClearLock: () => void;
  onDismiss?: () => void;
  isActiveSaved?: boolean;
  onToggleSaveActive?: () => void;
  isSpeechSupported?: boolean;
  speakingKey?: string | null;
  onToggleSpeak?: (key: string, text: string) => void;
}

export function LinguisticMarginRail({
  sentenceId,
  activeAnnotation,
  activeWordLookup = null,
  scopeCssClass,
  showTranslations,
  isLocked,
  resonantExamples = [],
  onJumpToSpan,
  onClearLock,
  onDismiss,
  isActiveSaved = false,
  onToggleSaveActive,
  isSpeechSupported = false,
  speakingKey = null,
  onToggleSpeak,
}: LinguisticMarginRailProps) {
  const { locale, messages, t } = useI18n();
  const [revealInFiMode, setRevealInFiMode] = useState(false);
  const [hoveredRuleId, setHoveredRuleId] =
    useState<CanonicalGrammarRuleId | null>(null);
  const [isMobileNoteExpanded, setIsMobileNoteExpanded] = useState(false);
  const mobileNoteContentId = useId();

  const spanAnimationKey = `${sentenceId ?? ""}::${activeAnnotation?.spanId ?? ""}`;

  const hasAnyActiveContent = Boolean(activeAnnotation || activeWordLookup);

  useEffect(() => {
    setRevealInFiMode(false);
    setHoveredRuleId(null);
  }, [
    sentenceId,
    activeAnnotation?.spanId,
    activeAnnotation?.finnishFeature,
    activeWordLookup?.surface,
    showTranslations,
    locale,
  ]);

  useEffect(() => {
    if (!hasAnyActiveContent) {
      setIsMobileNoteExpanded(false);
    }
  }, [hasAnyActiveContent]);

  useEffect(() => {
    if (!hasAnyActiveContent) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isMobileNoteExpanded) {
        setIsMobileNoteExpanded(false);
      } else if (isLocked || activeWordLookup) {
        (onDismiss ?? onClearLock)();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasAnyActiveContent,
    isMobileNoteExpanded,
    isLocked,
    activeWordLookup,
    onDismiss,
    onClearLock,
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
    <aside
      className={`space-y-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 ${
        hasAnyActiveContent
          ? "fixed inset-x-0 bottom-0 z-40 sm:px-4 lg:static lg:z-auto lg:p-0"
          : "hidden lg:block"
      }`}
    >
      <div className="mx-auto max-w-[800px] overflow-hidden rounded-t-xl border border-b-0 border-[var(--hairline)] bg-[var(--bg-card)] shadow-[0_-8px_24px_rgba(28,25,23,0.12)] lg:max-w-none lg:rounded-lg lg:border-b lg:p-6 lg:shadow-none">
        <div className="hidden items-center justify-between gap-3 border-b border-[var(--hairline)] pb-3 lg:flex">
          <h2 className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            {activeAnnotation || !activeWordLookup
              ? messages.marginRail.title
              : messages.marginRail.wordGuideTitle}
          </h2>
          {(isLocked || (!activeAnnotation && activeWordLookup)) && (
            <button
              type="button"
              onClick={activeAnnotation ? onClearLock : (onDismiss ?? onClearLock)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              {activeAnnotation ? (
                <>
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>{messages.marginRail.unlock}</span>
                </>
              ) : (
                <>
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>{messages.marginRail.closeNoteAria}</span>
                </>
              )}
            </button>
          )}
        </div>

        {(activeAnnotation || activeWordLookup) && (
          <div
            className={`flex items-center gap-2.5 px-4 pt-3 lg:hidden ${
              isMobileNoteExpanded
                ? "border-b border-[var(--hairline)] pb-3"
                : "pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
            }`}
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-[var(--ink-muted)]">
                {activeAnnotation
                  ? activeAnnotation.label
                  : `${messages.marginRail.wordGuideTitle} · ${activeWordLookup!.partOfSpeech}`}
              </p>
              <p className="truncate font-serif-editorial text-[15px] font-semibold leading-snug text-[var(--ink-primary)]">
                {activeAnnotation
                  ? activeAnnotation.finnishFeature
                  : activeWordLookup!.syllables}
                {visibleLangs.length > 0 &&
                  (activeAnnotation
                    ? activeAnnotation.mappings[visibleLangs[0]]
                    : activeWordLookup!.glosses[visibleLangs[0]]) && (
                    <span className="font-normal text-[var(--ink-secondary)]">
                      {" "}
                      —{" "}
                      {activeAnnotation
                        ? activeAnnotation.mappings[visibleLangs[0]]
                        : activeWordLookup!.glosses[visibleLangs[0]]}
                    </span>
                  )}
              </p>
            </div>
            <button
              type="button"
              aria-expanded={isMobileNoteExpanded}
              aria-controls={mobileNoteContentId}
              aria-label={
                isMobileNoteExpanded
                  ? messages.marginRail.collapseNote
                  : messages.marginRail.expandNote
              }
              onClick={() =>
                setIsMobileNoteExpanded((expanded) => !expanded)
              }
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md bg-[var(--accent-lapis)] px-3.5 text-xs font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
            >
              <span>
                {isMobileNoteExpanded
                  ? messages.marginRail.collapseNote
                  : messages.marginRail.expandNote}
              </span>
              {isMobileNoteExpanded ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMobileNoteExpanded(false);
                (onDismiss ?? onClearLock)();
              }}
              aria-label={messages.marginRail.closeNoteAria}
              title={messages.marginRail.closeNoteAria}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeAnnotation ? (
          <div
            id={mobileNoteContentId}
            className={`max-h-[70dvh] space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:mt-4 lg:max-h-none lg:overflow-visible lg:p-0 ${
              isMobileNoteExpanded ? "" : "hidden"
            } lg:block`}
          >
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
                  <button
                    type="button"
                    onClick={() =>
                      onToggleSpeak(
                        `margin::${spanAnimationKey}`,
                        activeAnnotation.finnishFeature
                      )
                    }
                    aria-pressed={speakingKey === `margin::${spanAnimationKey}`}
                    aria-label={messages.reader.listenPhraseAria}
                    title={messages.reader.listenPhraseAria}
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                      speakingKey === `margin::${spanAnimationKey}`
                        ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                        : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {speakingKey === `margin::${spanAnimationKey}` ? (
                      <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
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
        ) : activeWordLookup ? (
          <div
            id={mobileNoteContentId}
            className={`max-h-[70dvh] space-y-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] lg:mt-4 lg:max-h-none lg:overflow-visible lg:p-0 ${
              isMobileNoteExpanded ? "" : "hidden"
            } lg:block`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {activeWordLookup.partOfSpeech}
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

            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)]">
                  {activeWordLookup.surface}
                </div>
                {activeWordLookup.syllables !== activeWordLookup.surface && (
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {messages.marginRail.syllablesPrefix}{" "}
                    <span className="font-mono-code text-[var(--ink-primary)]">
                      {activeWordLookup.syllables}
                    </span>
                  </div>
                )}
              </div>
              {isSpeechSupported && onToggleSpeak && (
                <button
                  type="button"
                  onClick={() =>
                    onToggleSpeak(
                      `word::${activeWordLookup.surface}`,
                      activeWordLookup.surface
                    )
                  }
                  aria-pressed={speakingKey === `word::${activeWordLookup.surface}`}
                  aria-label={messages.reader.listenPhraseAria}
                  title={messages.reader.listenPhraseAria}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                    speakingKey === `word::${activeWordLookup.surface}`
                      ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {speakingKey === `word::${activeWordLookup.surface}` ? (
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>

            <div className="text-xs text-[var(--ink-muted)] space-y-0.5">
              <div>
                {messages.marginRail.lemmaLabel}{" "}
                <span className="font-mono-code text-[var(--ink-primary)]">
                  {activeWordLookup.lemma}
                </span>
              </div>
              {activeWordLookup.morphologyNote && (
                <div className="text-[var(--ink-secondary)]">
                  {activeWordLookup.morphologyNote}
                </div>
              )}
            </div>

            {visibleLangs.length > 0 && (
              <div className="border-t border-[var(--hairline)] pt-3 space-y-2">
                <div className="text-xs font-medium text-[var(--ink-muted)]">
                  {messages.marginRail.parallelCorrespondence}
                </div>
                {visibleLangs.map((lang) => (
                  <div key={lang} className="flex items-baseline gap-2">
                    <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] w-5 shrink-0">
                      {LANGUAGE_LABELS[lang].code}
                    </span>
                    <span className="font-serif-editorial text-[15px] text-[var(--ink-primary)]">
                      {activeWordLookup.glosses[lang]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {isFiOnly && (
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

            {activeWordLookup.tip && (
              <div className="border-t border-[var(--hairline)] pt-3 space-y-1">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {messages.marginRail.wordTipLabel}
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {activeWordLookup.tip[locale]}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            <p>{emptyHint}</p>
            <p className="text-xs text-[var(--ink-muted)]">
              {messages.marginRail.lockHint}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              {messages.marginRail.tapAnyWordHint}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
