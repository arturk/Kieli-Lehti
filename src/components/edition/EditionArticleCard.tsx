import { ArrowUpRight, BookOpen } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import {
  toSafeExternalUrl,
  type ArticleSummary,
  type TargetLanguage,
} from "../../types/linguistics";

interface EditionArticleCardProps {
  item: ArticleSummary;
  storyNumber: number;
  isCurrent: boolean;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  onOpenArticle: (articleId: string) => void;
  onOpenLexicon: (articleId: string) => void;
}

export function EditionArticleCard({
  item,
  storyNumber,
  isCurrent,
  visibleLangs,
  onOpenArticle,
  onOpenLexicon,
}: EditionArticleCardProps) {
  const { messages, t, plural, formatDate } = useI18n();
  const safeUrl = toSafeExternalUrl(item.url);

  return (
    <article className="py-7">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
        <span className="font-mono-code tabular-nums">
          {String(storyNumber).padStart(2, "0")}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-medium text-[var(--ink-secondary)]">
          {item.source}
        </span>
        <span aria-hidden="true">·</span>
        <span>{item.section}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono-code">{formatDate(item.publishedAt)}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono-code">
          {t(messages.edition.minRead, {
            minutes: item.readingMinutes,
          })}
        </span>
      </div>

      <h2 className="mt-2 font-serif-editorial text-2xl font-semibold leading-snug text-[var(--ink-primary)] [text-wrap:balance]">
        <button
          type="button"
          onClick={() => onOpenArticle(item.id)}
          className="text-left hover:text-[var(--accent-lapis)] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
        >
          {item.titleFi}
        </button>
      </h2>

      {visibleLangs.map((lang) => (
        <p
          key={lang}
          className="mt-1.5 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed"
        >
          {item.titleTranslations[lang]}
        </p>
      ))}

      <p className="mt-3 max-w-[75ch] text-sm text-[var(--ink-secondary)] leading-relaxed line-clamp-2">
        {item.leadFi}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono-code">
          <span>
            {t(messages.edition.sentencesCount, {
              count: item.sentenceCount,
              unit: plural(
                item.sentenceCount,
                messages.edition.plurals.sentence
              ),
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t(messages.edition.grammarLinksCount, {
              count: item.annotationCount,
              unit: plural(
                item.annotationCount,
                messages.edition.plurals.grammarLink
              ),
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t(messages.edition.lexiconItemsCount, {
              count: item.vocabularyCount,
              unit: plural(
                item.vocabularyCount,
                messages.edition.plurals.lexiconItem
              ),
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenLexicon(item.id)}
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            {messages.edition.lexiconButton}
          </button>
          <button
            type="button"
            onClick={() => onOpenArticle(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              isCurrent
                ? "bg-[var(--ink-primary)] text-white"
                : "bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-white"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isCurrent
                ? messages.edition.continueReading
                : messages.edition.openInReader}
            </span>
          </button>
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={safeUrl}
              aria-label={t(messages.edition.openOriginalAria, {
                source: item.source,
              })}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors duration-150"
            >
              <span>{messages.reader.original}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {safeUrl && (
        <div className="mt-2.5 flex items-baseline gap-1.5 min-w-0 text-[11px] text-[var(--ink-muted)]">
          <span className="whitespace-nowrap shrink-0">
            {messages.reader.originalUrlLabel}
          </span>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 truncate font-mono-code text-[var(--ink-secondary)] underline decoration-[var(--hairline)] underline-offset-2 hover:text-[var(--accent-lapis)] hover:decoration-[var(--accent-lapis)] transition-colors duration-150"
          >
            {safeUrl}
          </a>
        </div>
      )}
    </article>
  );
}
