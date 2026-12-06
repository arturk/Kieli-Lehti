import { Square, Volume2 } from "lucide-react";

interface SpeechButtonProps {
  isPlaying: boolean;
  onClick: () => void;
  ariaLabel: string;
  title?: string;
  label?: string;
  size?: "icon" | "pill";
}

export function SpeechButton({
  isPlaying,
  onClick,
  ariaLabel,
  title,
  label,
  size = "icon",
}: SpeechButtonProps) {
  const baseClasses =
    size === "pill"
      ? "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
      : "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]";

  const stateClasses = isPlaying
    ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
    : size === "pill"
      ? "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isPlaying}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      className={`${baseClasses} ${stateClasses}`}
    >
      {isPlaying ? (
        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
      ) : (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {label && <span>{label}</span>}
    </button>
  );
}
