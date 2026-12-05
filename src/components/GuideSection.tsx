import { X } from "lucide-react";
import { useEffect } from "react";
import { useI18n } from "../i18n/I18nContext";

function GuideStepsGrid({ columns = 3 }: { columns?: 1 | 3 }) {
  const { messages } = useI18n();

  return (
    <div
      className={
        columns === 3
          ? "grid grid-cols-1 gap-5 md:grid-cols-3"
          : "space-y-4"
      }
    >
      {messages.guide.steps.map((step, idx) => (
        <div key={idx} className="space-y-1.5">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-code text-xs font-semibold text-[var(--accent-lapis)] tabular-nums shrink-0">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <h3 className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
              {step.title}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {step.body}
          </p>
        </div>
      ))}
    </div>
  );
}

interface OnboardingBannerProps {
  onDismiss: () => void;
}

export function OnboardingBanner({ onDismiss }: OnboardingBannerProps) {
  const { messages } = useI18n();

  return (
    <section
      aria-label={messages.guide.title}
      className="mt-6 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] pb-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {messages.guide.kicker}
          </p>
          <h2 className="mt-0.5 font-serif-editorial text-lg font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
            {messages.guide.title}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDismiss}
            className="hidden sm:inline-flex items-center rounded-md border border-[var(--hairline)] bg-[var(--bg-surface)]/70 px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            {messages.guide.dismissButton}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={messages.guide.closeAria}
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer sm:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <GuideStepsGrid columns={3} />
    </section>
  );
}

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GuideModal({ isOpen, onClose }: GuideModalProps) {
  const { messages } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={messages.guide.dialogAria}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {messages.guide.kicker}
            </p>
            <h2 className="mt-1 font-serif-editorial text-xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
              {messages.guide.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={messages.guide.closeAria}
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-6">
          <GuideStepsGrid columns={1} />

          <div className="border-t border-[var(--hairline)] pt-4 space-y-3">
            <h3 className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
              {messages.guide.beginnerTitle}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {messages.guide.beginnerTips.map((tip, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-[var(--hairline)] bg-[var(--bg-canvas)]/70 p-3 space-y-1"
                >
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    {tip.title}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {tip.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--hairline)] bg-[var(--bg-surface)]/45 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
          >
            {messages.guide.closeAria}
          </button>
        </div>
      </div>
    </div>
  );
}
