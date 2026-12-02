import type { ArticleSummary } from "../../types/linguistics";

interface ArticleSelectProps {
  items: ReadonlyArray<ArticleSummary>;
  value: string;
  ariaLabel: string;
  onChange: (articleId: string) => void;
  className?: string;
}

export function ArticleSelect({
  items,
  value,
  ariaLabel,
  onChange,
  className = "min-w-0 max-w-[340px] rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]",
}: ArticleSelectProps) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      {items.map((item, idx) => (
        <option key={item.id} value={item.id}>
          {String(idx + 1).padStart(2, "0")}. {item.source} — {item.titleFi}
        </option>
      ))}
    </select>
  );
}
