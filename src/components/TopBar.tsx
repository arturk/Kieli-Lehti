export type AppView = "edition" | "reader" | "lexicon";

interface TopBarProps {
  onGoHome: () => void;
}

export function TopBar({ onGoHome }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between px-6 py-4">
        <button
          type="button"
          onClick={onGoHome}
          className="font-serif-editorial text-xl font-semibold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lapis)]"
        >
          Kieli &amp; Lehti
        </button>
      </div>
    </header>
  );
}
