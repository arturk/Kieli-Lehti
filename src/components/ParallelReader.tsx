import { ChevronLeft, ChevronRight, ExternalLink, List } from "lucide-react";
import { useMemo, useState } from "react";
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
import { buildUrlForRoute } from "../utils/urlSync";
import { ArticleSelect } from "./common/ArticleSelect";
import { CopyLinkButton } from "./common/CopyLinkButton";
import { TranslationToggle } from "./common/TranslationToggle";
import { ReaderSentenceItem } from "./reader/ReaderSentenceItem";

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
}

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
}: ParallelReaderProps) {
  const { locale, messages, t } = useI18n();
  const [revealedSentenceIds, setRevealedSentenceIds] = useState<
    Record<string, boolean>
  >({});
  const headerLangs = getVisibleTargetLanguages(locale, showTranslations);
  const revealLangs = getRevealTargetLanguages(locale);
  const isFiOnlyActive = headerLangs.length === 0;

  const currentIndex = items.findIndex((a) => a.id === article.id);
  const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < items.length - 1
      ? items[currentIndex + 1]
      : null;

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
      <div className="mb-8 grid grid-cols-1 gap-3 border-b border-[var(--hairline)] pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.allArticles}</span>
          </button>

          <ArticleSelect
            items={items}
            value={article.id}
            ariaLabel={messages.reader.chooseArticleAria}
            onChange={onSelectArticle}
            className="min-w-0 flex-1 max-w-[340px] rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:justify-end">
          <button
            type="button"
            disabled={!prevItem}
            onClick={() => prevItem && onSelectArticle(prevItem.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.newer}</span>
          </button>
          <span className="font-mono-code text-xs text-[var(--ink-muted)] px-1 whitespace-nowrap shrink-0">
            {String(currentIndex + 1).padStart(2, "0")} /{" "}
            {String(items.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            disabled={!nextItem}
            onClick={() => nextItem && onSelectArticle(nextItem.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
          >
            <span>{messages.reader.older}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <header className="max-w-[72ch] border-b border-[var(--hairline)] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink-secondary)]">
            {article.source}
          </span>
          <span aria-hidden="true">·</span>
          <span>{article.section}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-code">
            {t(messages.reader.minRead, { minutes: article.readingMinutes })}
          </span>
          {(() => {
            const safeUrl = toSafeExternalUrl(article.url);
            if (!safeUrl) return null;
            return (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={safeUrl}
                  aria-label={t(messages.edition.openOriginalAria, {
                    source: article.source,
                  })}
                  className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] underline decoration-[var(--hairline)] underline-offset-4"
                >
                  <span>{messages.reader.original}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </>
            );
          })()}
        </div>

        <h1 className="mt-3 font-serif-editorial text-3xl sm:text-[2.25rem] font-semibold leading-[1.2] tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
          {article.titleFi}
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
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            {t(messages.reader.articleLexiconButton, {
              count: article.vocabulary.length,
            })}
          </button>

          <CopyLinkButton
            url={buildUrlForRoute({ view: "reader", articleId: article.id })}
            label={messages.reader.copyLink}
            copiedLabel={messages.reader.copiedLink}
            ariaLabel={messages.reader.copyLinkAria}
            resetKey={article.id}
          />
        </div>
      </header>

      <div className="mt-6 border-b border-[var(--hairline)] pb-4">
        <TranslationToggle
          showTranslations={showTranslations}
          onChange={onChangeShowTranslations}
        />
      </div>

      <div className="mt-8 max-w-[72ch] space-y-10">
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
              />
            ))}
          </section>
        ))}
      </div>

      {(() => {
        const safeUrl = toSafeExternalUrl(article.url);
        return (
          <footer className="mt-12 max-w-[72ch] border-t border-[var(--hairline)] pt-5 space-y-2 text-xs text-[var(--ink-muted)]">
            <p className="leading-relaxed text-[var(--ink-secondary)]">
              {t(messages.reader.authorRightsNote, { source: article.source })}
            </p>
            {safeUrl && (
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-medium text-[var(--ink-secondary)] whitespace-nowrap">
                  {messages.reader.originalUrlLabel}
                </span>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono-code text-[var(--accent-lapis)] underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-[var(--accent-lapis)] break-all"
                >
                  <span>{safeUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
          </footer>
        );
      })()}
    </div>
  );
}
