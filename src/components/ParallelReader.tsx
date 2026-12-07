import { ExternalLink, Gauge, Layers, TextQuote } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FinnishSpeechRate } from "../hooks/useFinnishSpeech";
import { useI18n } from "../i18n/I18nContext";
import {
  getRevealTargetLanguages,
  getVisibleTargetLanguages,
  toSafeExternalUrl,
  type AlignedSentence,
  type AnalyzedArticle,
  type ArticleSummary,
  type TargetLanguage,
} from "../types/linguistics";
import { syllabifyFinnishText } from "../utils/finnishSyllables";
import { buildUrlForRoute } from "../utils/urlSync";
import type {
  InspectorPosition,
  ReadingWidth,
} from "../utils/userPreferences";
import { CopyLinkButton } from "./common/CopyLinkButton";
import { SpeechButton } from "./common/SpeechButton";
import { TranslationToggle } from "./common/TranslationToggle";
import { ReaderSentenceItem } from "./reader/ReaderSentenceItem";
import { ReaderToolbar } from "./reader/ReaderToolbar";
import { ReaderWorkspaceControls } from "./reader/ReaderWorkspaceControls";

interface ParallelReaderProps {
  items: ArticleSummary[];
  article: AnalyzedArticle;
  onSelectArticle: (id: string) => void;
  onBackToList: () => void;
  showTranslations: boolean;
  onChangeShowTranslations: (show: boolean) => void;
  activeSpanKey: string | null;
  lockedSpanKey: string | null;
  resonantSpanKeys?: ReadonlySet<string>;
  onHoverSpan: (sentenceId: string | null, spanId: string | null) => void;
  onToggleLockSpan: (sentenceId: string, spanId: string) => void;
  onOpenLexicon: () => void;
  onOpenFlashcards: () => void;
  savedCardCount: number;
  showSyllables: boolean;
  onChangeShowSyllables: (show: boolean) => void;
  canInspectWord?: (rawWord: string) => boolean;
  onInspectWord?: (sentenceId: string, rawWord: string) => void;
  activePlainWordKey?: string | null;
  isSpeechSupported: boolean;
  speakingKey: string | null;
  speechRate: FinnishSpeechRate;
  onToggleSpeechRate: () => void;
  onToggleSpeak: (key: string, text: string) => void;
  inspectorPosition: InspectorPosition;
  onChangeInspectorPosition: (pos: InspectorPosition) => void;
  readingWidth: ReadingWidth;
  onChangeReadingWidth: (width: ReadingWidth) => void;
}

const WIDTH_CLASS_MAP: Record<ReadingWidth, string> = {
  narrow: "max-w-[60ch]",
  standard: "max-w-[72ch]",
  wide: "max-w-[82ch]",
};

export function ParallelReader({
  items,
  article,
  onSelectArticle,
  onBackToList,
  showTranslations,
  onChangeShowTranslations,
  activeSpanKey,
  lockedSpanKey,
  resonantSpanKeys,
  onHoverSpan,
  onToggleLockSpan,
  onOpenLexicon,
  onOpenFlashcards,
  savedCardCount,
  showSyllables,
  onChangeShowSyllables,
  canInspectWord,
  onInspectWord,
  activePlainWordKey,
  isSpeechSupported,
  speakingKey,
  speechRate,
  onToggleSpeechRate,
  onToggleSpeak,
  inspectorPosition,
  onChangeInspectorPosition,
  readingWidth,
  onChangeReadingWidth,
}: ParallelReaderProps) {
  const { locale, messages, t } = useI18n();
  const [revealedSentenceIds, setRevealedSentenceIds] = useState<
    Record<string, boolean>
  >({});
  const [readingDepth, setReadingDepth] = useState(0);
  const proseContainerRef = useRef<HTMLDivElement | null>(null);

  const headerLangs = getVisibleTargetLanguages(locale, showTranslations);
  const revealLangs = getRevealTargetLanguages(locale);
  const isFiOnlyActive = headerLangs.length === 0;
  const safeArticleUrl = toSafeExternalUrl(article.url);
  const widthClass = WIDTH_CLASS_MAP[readingWidth];

  useEffect(() => {
    const updateDepth = () => {
      const el = proseContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.55);
      const passed = Math.max(0, -rect.top + 120);
      const ratio = Math.min(100, Math.round((passed / totalScrollable) * 100));
      setReadingDepth(ratio);
    };

    updateDepth();
    window.addEventListener("scroll", updateDepth, { passive: true });
    window.addEventListener("resize", updateDepth, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateDepth);
      window.removeEventListener("resize", updateDepth);
    };
  }, [article.id]);

  const toggleSentenceReveal = (sentenceId: string) => {
    setRevealedSentenceIds((prev) => ({
      ...prev,
      [sentenceId]: !prev[sentenceId],
    }));
  };

  const paragraphGroups = useMemo(() => {
    const groups: Array<{
      paragraphIndex: number;
      sentences: AlignedSentence[];
    }> = [];
    for (const sent of article.sentences) {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.paragraphIndex === sent.paragraphIndex) {
        lastGroup.sentences.push(sent);
      } else {
        groups.push({
          paragraphIndex: sent.paragraphIndex,
          sentences: [sent],
        });
      }
    }
    return groups;
  }, [article.sentences]);

  const visibleLanguagesForSentence = (sentenceId: string): TargetLanguage[] => {
    if (!isFiOnlyActive) return headerLangs;
    return revealedSentenceIds[sentenceId] ? revealLangs : [];
  };

  return (
    <div className="min-w-0">
      {/* Hairline reading-depth indicator */}
      <div
        className="sticky top-[57px] z-20 mb-4 -mx-1 px-1 pt-1 bg-[var(--bg-canvas)]/90 backdrop-blur-xs"
        aria-label={messages.workspace.readingDepthLabel}
      >
        <div className="flex items-center justify-between gap-2 pb-1 text-[10px] font-mono-code text-[var(--ink-muted)] tabular-nums">
          <span>{messages.workspace.readingDepthLabel}</span>
          <span>{readingDepth}%</span>
        </div>
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
          <div
            className="h-full bg-[var(--accent-lapis)] transition-[width] duration-150 ease-out"
            style={{ width: `${readingDepth}%` }}
          />
        </div>
      </div>

      <ReaderToolbar
        items={items}
        activeArticleId={article.id}
        onSelectArticle={onSelectArticle}
        onBackToList={onBackToList}
      />

      <div className="mb-6">
        <ReaderWorkspaceControls
          inspectorPosition={inspectorPosition}
          onChangeInspectorPosition={onChangeInspectorPosition}
          readingWidth={readingWidth}
          onChangeReadingWidth={onChangeReadingWidth}
        />
      </div>

      {inspectorPosition === "focus" && (
        <p className={`${widthClass} mb-5 text-xs text-[var(--ink-muted)]`}>
          {messages.workspace.focusPromptHint}
        </p>
      )}

      <header className={`${widthClass} border-b border-[var(--hairline)] pb-6`}>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink-secondary)]">
            {article.source}
          </span>
          <span aria-hidden="true">·</span>
          <span>{article.section}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-code tabular-nums">
            {t(messages.reader.minRead, { minutes: article.readingMinutes })}
          </span>
        </div>

        <h1 className="mt-3 font-serif-editorial text-3xl sm:text-[2.25rem] font-semibold leading-[1.2] tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
          {showSyllables
            ? syllabifyFinnishText(article.titleFi)
            : article.titleFi}
        </h1>
        {headerLangs.map((lang) => (
          <p
            key={lang}
            className="mt-2 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed"
          >
            {article.titleTranslations[lang]}
          </p>
        ))}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenLexicon}
            className="min-h-9 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            {t(messages.reader.articleLexiconButton, {
              count: article.vocabulary.length,
            })}
          </button>

          <button
            type="button"
            onClick={onOpenFlashcards}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[var(--accent-lapis)]" aria-hidden="true" />
            <span>{messages.nav.flashcardsLabel}</span>
            {savedCardCount > 0 && (
              <span className="font-mono-code text-[11px] text-[var(--ink-muted)] tabular-nums">
                ({savedCardCount})
              </span>
            )}
          </button>

          <CopyLinkButton
            url={buildUrlForRoute({ view: "reader", articleId: article.id })}
            label={messages.reader.copyLink}
            copiedLabel={messages.reader.copiedLink}
            ariaLabel={messages.reader.copyLinkAria}
            resetKey={article.id}
          />

          {isSpeechSupported && (
            <SpeechButton
              size="pill"
              isPlaying={speakingKey === `headline::${article.id}`}
              onClick={() => onToggleSpeak(`headline::${article.id}`, article.titleFi)}
              ariaLabel={messages.reader.listenPhraseAria}
              label={messages.reader.listenPhraseAria}
            />
          )}
        </div>
      </header>

      <div
        className={`${widthClass} mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hairline)] pb-4`}
      >
        <TranslationToggle
          showTranslations={showTranslations}
          onChange={onChangeShowTranslations}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={showSyllables}
            onClick={() => onChangeShowSyllables(!showSyllables)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              showSyllables
                ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
                : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <TextQuote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.syllablesLabel}</span>
          </button>

          {isSpeechSupported && (
            <button
              type="button"
              aria-pressed={speechRate === 0.75}
              onClick={onToggleSpeechRate}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium font-mono-code whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                speechRate === 0.75
                  ? "border-[var(--accent-lapis)] bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
                  : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {speechRate === 0.75
                  ? messages.reader.speechSlowLabel
                  : messages.reader.speechNormalLabel}
              </span>
            </button>
          )}
        </div>
      </div>

      <div ref={proseContainerRef} className={`mt-8 ${widthClass} space-y-10`}>
        {paragraphGroups.map((group, pIdx) => (
          <section key={group.paragraphIndex} className="space-y-7">
            {group.sentences.map((sent, sIdx) => (
              <ReaderSentenceItem
                key={sent.id}
                sentence={sent}
                sentenceNumberLabel={`${String(pIdx + 1).padStart(2, "0")}.${sIdx + 1}`}
                visibleLangs={visibleLanguagesForSentence(sent.id)}
                isFiOnlyActive={isFiOnlyActive}
                isRevealed={Boolean(revealedSentenceIds[sent.id])}
                onToggleReveal={toggleSentenceReveal}
                activeSpanKey={activeSpanKey}
                lockedSpanKey={lockedSpanKey}
                resonantSpanKeys={resonantSpanKeys}
                onHoverSpan={onHoverSpan}
                onToggleLockSpan={onToggleLockSpan}
                showSyllables={showSyllables}
                canInspectWord={canInspectWord}
                onInspectWord={onInspectWord}
                activePlainWordKey={activePlainWordKey}
                isSpeechSupported={isSpeechSupported}
                isSpeaking={speakingKey === `sentence::${sent.id}`}
                onToggleSpeakSentence={(sid, textFi) =>
                  onToggleSpeak(`sentence::${sid}`, textFi)
                }
              />
            ))}
          </section>
        ))}
      </div>

      <footer
        className={`mt-12 ${widthClass} border-t border-[var(--hairline)] pt-5 space-y-2 text-xs text-[var(--ink-muted)]`}
      >
        <p className="leading-relaxed text-[var(--ink-secondary)]">
          {t(messages.reader.authorRightsNote, { source: article.source })}
        </p>
        {safeArticleUrl && (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-medium text-[var(--ink-secondary)] whitespace-nowrap">
              {messages.reader.originalUrlLabel}
            </span>
            <a
              href={safeArticleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono-code text-[var(--accent-lapis)] underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-[var(--accent-lapis)] break-all"
            >
              <span>{safeArticleUrl}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          </div>
        )}
      </footer>
    </div>
  );
}
