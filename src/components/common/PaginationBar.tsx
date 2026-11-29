import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { buildPageTokens } from "../../utils/pagination";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  onPageChange: (page: number) => void;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  onPageChange,
}: PaginationBarProps) {
  const { messages, t } = useI18n();

  if (totalPages <= 1) return null;

  const tokens = buildPageTokens(currentPage, totalPages);

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--hairline)] pt-6">
      <p className="font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
        {t(messages.pagination.rangeSummary, {
          start: startItem,
          end: endItem,
          total: totalItems,
        })}
      </p>

      <nav
        aria-label={messages.pagination.navAria}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.pagination.previous}</span>
        </button>

        <div className="flex items-center gap-1">
          {tokens.map((token, idx) =>
            token === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="px-1.5 font-mono-code text-xs text-[var(--ink-muted)] select-none"
              >
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                aria-label={t(messages.pagination.pageAria, { page: token })}
                aria-current={token === currentPage ? "page" : undefined}
                onClick={() => onPageChange(token)}
                className={`min-w-[34px] rounded-md px-2.5 py-1.5 font-mono-code text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                  token === currentPage
                    ? "bg-[var(--ink-primary)] text-white"
                    : "border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {token}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <span>{messages.pagination.next}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
