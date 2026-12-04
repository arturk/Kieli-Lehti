import { BookOpen, ChevronDown, Lightbulb, ListChecks } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { getExamplesForCanonicalRule } from "../../data/grammarRuleExamples";
import type { CanonicalGrammarRuleId } from "../../data/grammarScopeRules";
import { useI18n } from "../../i18n/I18nContext";
import {
  LANGUAGE_LABELS,
  type GrammarAnnotation,
  type TargetLanguage,
} from "../../types/linguistics";
import type { ResolvedGrammarRuleMatch } from "../../utils/grammarScopeResolver";
import type { RuleLinkState } from "../../utils/grammarVisualSignature";
import { GrammarHighlightedText } from "../common/GrammarHighlightedText";
import { ExamplesDrawerBody } from "./ExamplesDrawerBody";
import { GrammarScopeCard } from "./GrammarScopeCard";
import { SimpleRuleDrawerBody } from "./SimpleRuleDrawerBody";

export type GrammarDrawerKey = "simple" | "book" | "examples";

interface GrammarNoteDrawersProps {
  activeAnnotation: GrammarAnnotation;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  groupedScopes: ReadonlyArray<{
    scope: ResolvedGrammarRuleMatch["scope"];
    rules: ReadonlyArray<ResolvedGrammarRuleMatch["rule"]>;
  }>;
  matchedRuleIdSet: ReadonlySet<CanonicalGrammarRuleId>;
  spanAnimationKey: string;
  showFiOnlyScopeFallback?: boolean;
  ruleLink?: RuleLinkState;
}

interface DrawerSectionProps {
  drawerKey: GrammarDrawerKey;
  isOpen: boolean;
  onToggle: (key: GrammarDrawerKey) => void;
  icon: ReactNode;
  title: string;
  subtitle: string;
  children: ReactNode;
}

function DrawerSection({
  drawerKey,
  isOpen,
  onToggle,
  icon,
  title,
  subtitle,
  children,
}: DrawerSectionProps) {
  const reactId = useId();
  const triggerId = `${reactId}-${drawerKey}-trigger`;
  const panelId = `${reactId}-${drawerKey}-panel`;

  return (
    <div
      className={`overflow-hidden rounded-lg border transition-colors duration-150 ${
        isOpen
          ? "border-[var(--accent-lapis)]/35 bg-[var(--bg-card)]"
          : "border-[var(--hairline)] bg-[var(--bg-card)]"
      }`}
    >
      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => onToggle(drawerKey)}
        className={`flex min-h-[46px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-lapis)] ${
          isOpen
            ? "bg-[var(--bg-surface)]/85 text-[var(--ink-primary)]"
            : "bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]/60"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${
              isOpen
                ? "border-[var(--accent-lapis)]/25 bg-[var(--accent-lapis)] text-white"
                : "border-[var(--hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
            }`}
          >
            {icon}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-semibold leading-tight text-[var(--ink-primary)]">
              {title}
            </span>
            <span className="truncate text-[11px] leading-tight text-[var(--ink-muted)] mt-0.5">
              {subtitle}
            </span>
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[var(--ink-secondary)] transition-transform duration-150 ease-out ${
            isOpen ? "rotate-180 text-[var(--accent-lapis)]" : "rotate-0"
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          className="border-t border-[var(--hairline)] bg-[var(--bg-card)] px-4 py-3.5"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function GrammarNoteDrawers({
  activeAnnotation,
  visibleLangs,
  groupedScopes,
  matchedRuleIdSet,
  spanAnimationKey,
  showFiOnlyScopeFallback = false,
  ruleLink,
}: GrammarNoteDrawersProps) {
  const { messages, t } = useI18n();
  const [openSections, setOpenSections] = useState<
    Record<GrammarDrawerKey, boolean>
  >({
    simple: true,
    book: false,
    examples: false,
  });

  const handleToggle = (key: GrammarDrawerKey) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const hasVisibleLangs = visibleLangs.length > 0;
  const matchedRules = groupedScopes.flatMap((group) => group.rules);
  const canShowFiSimpleFallback = showFiOnlyScopeFallback && matchedRules.length > 0;
  const showSimpleDrawer = hasVisibleLangs || canShowFiSimpleFallback;

  const useStaticSimpleForLegacy =
    !activeAnnotation.simpleExplanations && matchedRules.length > 0;
  const effectiveBookTextByLang =
    activeAnnotation.grammarBookExplanations ??
    (useStaticSimpleForLegacy ? activeAnnotation.explanations : undefined);
  const usageExamples = activeAnnotation.usageExamples ?? [];
  const ruleExampleCount = matchedRules.reduce(
    (sum, rule) => sum + getExamplesForCanonicalRule(rule.id).length,
    0
  );
  const totalExamplesCount =
    (hasVisibleLangs ? usageExamples.length : 0) + ruleExampleCount;
  const showExamplesDrawer =
    hasVisibleLangs || (showFiOnlyScopeFallback && ruleExampleCount > 0);

  if (!showSimpleDrawer && !(showFiOnlyScopeFallback && groupedScopes.length > 0)) {
    return null;
  }

  return (
    <div className="space-y-2.5 border-t border-[var(--hairline)] pt-3.5">
      {showSimpleDrawer && (
        <DrawerSection
          drawerKey="simple"
          isOpen={openSections.simple}
          onToggle={handleToggle}
          icon={<Lightbulb className="h-3.5 w-3.5" />}
          title={messages.marginRail.drawerSimpleTitle}
          subtitle={messages.marginRail.drawerSimpleSubtitle}
        >
          <SimpleRuleDrawerBody
            activeAnnotation={activeAnnotation}
            visibleLangs={visibleLangs}
            matchedRules={matchedRules}
            ruleLink={ruleLink}
          />
        </DrawerSection>
      )}

      {(hasVisibleLangs || (showFiOnlyScopeFallback && groupedScopes.length > 0)) && (
        <DrawerSection
          drawerKey="book"
          isOpen={openSections.book}
          onToggle={handleToggle}
          icon={<BookOpen className="h-3.5 w-3.5" />}
          title={messages.marginRail.drawerBookTitle}
          subtitle={messages.marginRail.drawerBookSubtitle}
        >
          <div className="space-y-4">
            {hasVisibleLangs && effectiveBookTextByLang && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {messages.marginRail.bookPhraseRuleLabel}
                </div>
                {visibleLangs.map((lang) => (
                  <div key={lang} className="space-y-1">
                    {visibleLangs.length > 1 && (
                      <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)]">
                        {LANGUAGE_LABELS[lang].code}
                      </span>
                    )}
                    <p
                      className={`text-[13px] leading-relaxed ${
                        lang === "en"
                          ? "text-[var(--ink-primary)]/90"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      <GrammarHighlightedText
                        text={effectiveBookTextByLang[lang]}
                        lang={lang}
                      />
                    </p>
                  </div>
                ))}
              </div>
            )}

            {groupedScopes.length > 0 ? (
              <section
                aria-label={messages.marginRail.grammarScopeSection}
                className={
                  hasVisibleLangs && effectiveBookTextByLang
                    ? "border-t border-[var(--hairline)] pt-3.5 space-y-5"
                    : "space-y-5"
                }
              >
                {groupedScopes.map(({ scope, rules }, groupIdx) => (
                  <GrammarScopeCard
                    key={scope.id}
                    scope={scope}
                    rules={rules}
                    matchedRuleIdSet={matchedRuleIdSet}
                    spanAnimationKey={spanAnimationKey}
                    showDivider={groupIdx > 0}
                    ruleLink={ruleLink}
                  />
                ))}
              </section>
            ) : (
              (!hasVisibleLangs || !effectiveBookTextByLang) && (
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {messages.marginRail.legacyBookFallback}
                </p>
              )
            )}
          </div>
        </DrawerSection>
      )}

      {showExamplesDrawer && (
        <DrawerSection
          drawerKey="examples"
          isOpen={openSections.examples}
          onToggle={handleToggle}
          icon={<ListChecks className="h-3.5 w-3.5" />}
          title={messages.marginRail.drawerExamplesTitle}
          subtitle={
            totalExamplesCount > 0
              ? t(messages.marginRail.drawerExamplesCount, {
                  count: totalExamplesCount,
                })
              : messages.marginRail.drawerExamplesSubtitle
          }
        >
          <ExamplesDrawerBody
            usageExamples={usageExamples}
            matchedRules={matchedRules}
            visibleLangs={visibleLangs}
            showFiOnlyScopeFallback={showFiOnlyScopeFallback}
            ruleLink={ruleLink}
            spanAnimationKey={spanAnimationKey}
          />
        </DrawerSection>
      )}
    </div>
  );
}
