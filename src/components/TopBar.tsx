export type AppView = "edition" | "reader" | "lexicon";

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onReadLatest: () => void;
  hasArticles: boolean;
}

const NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  { id: "edition", label: "Reading List" },
  { id: "reader", label: "Reader" },
  { id: "lexicon", label: "Lexicon" },
];

export function TopBar({
  activeView,
  onSelectView,
  onReadLatest,
  hasArticles,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onSelectView("edition")}
          className="font-serif-editorial text-xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)]"
        >
          Kieli &amp; Lehti
        </button>

        <nav
          aria-label="Primary sections"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)] ${
                  isActive
                    ? "text-[var(--ink-primary)] underline decoration-[var(--accent-lapis)] decoration-2 underline-offset-8"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:underline hover:decoration-[var(--hairline)] hover:underline-offset-8"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onReadLatest}
            disabled={!hasArticles}
            className="rounded-md bg-[var(--accent-lapis)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-90 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
          >
            Read Latest
          </button>
        </div>
      </div>
    </header>
  );
}
