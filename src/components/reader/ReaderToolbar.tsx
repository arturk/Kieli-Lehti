import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import type { ArticleSummary } from "../../types/linguistics";
import { ArticleSelect } from "../common/ArticleSelect";

interface ReaderToolbarProps {
  items: ArticleSummary[];
  activeArticleId: string;
  onSelectArticle: (id: string) => void;
  onBackToList: () => void;
}

export function ReaderToolbar({
  items,
  activeArticleId,
  onSelectArticle,
  onBackToList,
}: ReaderToolbarProps) {
  const { messages } = useI18n();
  const currentIndex = items.findIndex((a) => a.id === activeArticleId);
  const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < items.length - 1
      ? items[currentIndex + 1]
      : null;

  return (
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
          value={activeArticleId}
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
  );
}
