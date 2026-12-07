import { Info, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

interface InfoPopoverProps {
  ariaLabel: string;
  title: string;
  buttonLabel?: string;
  align?: "left" | "right";
  widthClass?: string;
  children: ReactNode;
}

export function InfoPopover({
  ariaLabel,
  title,
  buttonLabel,
  align = "right",
  widthClass = "w-72 sm:w-80",
  children,
}: InfoPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)] ${
          buttonLabel ? "px-2.5 py-1.5" : "h-8 w-8"
        } ${
          isOpen
            ? "border-[var(--accent-lapis)] bg-[var(--accent-lapis)] text-white"
            : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
        }`}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {buttonLabel && <span>{buttonLabel}</span>}
      </button>

      {isOpen && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={title}
          className={`nordic-popover-enter studio-corner-frame absolute top-full z-40 mt-2 max-w-[calc(100vw-2rem)] ${widthClass} rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-4 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-2.5">
            <h3 className="font-serif-editorial text-sm font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
              {title}
            </h3>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close"
              className="-mr-1 -mt-1 rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
