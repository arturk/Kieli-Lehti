import { ArrowUpRight, Coffee } from "lucide-react";

const PAYPAL_DONATE_URL =
  "https://www.paypal.com/donate/?hosted_button_id=6Y9MHRLTFJE2S";

interface SupportSectionProps {
  variant: "article-end" | "footer";
}

export function SupportSection({ variant }: SupportSectionProps) {
  if (variant === "article-end") {
    return (
      <aside
        aria-label="Support Kieli & Lehti"
        className="mt-10 rounded-lg border border-[var(--hairline)] bg-[var(--bg-surface)]/65 p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg space-y-1.5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Kiitos lukemisesta · Reader-supported project
            </p>
            <h3 className="font-serif-editorial text-xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
              Found these grammar notes helpful?
            </h3>
            <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
              Kieli &amp; Lehti is free and ad-free. If this breakdown helped your Finnish,
              consider buying a coffee to support automated news parsing and upkeep.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end shrink-0">
            <a
              href={PAYPAL_DONATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Donate with PayPal to support Kieli & Lehti"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-lapis)] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
            >
              <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Support via PayPal</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80 shrink-0" aria-hidden="true" />
            </a>
            <span className="text-xs text-[var(--ink-muted)]">
              Card or PayPal · No account needed
            </span>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <section
      aria-label="Support Kieli & Lehti"
      className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6 sm:p-8"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Tukea projektia · Independent Finnish study tool
          </p>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)] [text-wrap:balance]">
            Keep Kieli &amp; Lehti free and ad-free
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Every six hours, fresh articles from Yle Uutiset and Ilta-Sanomat are analyzed
            into aligned Finnish, English, and Russian study editions. If you use it in your
            daily reading, any small contribution helps cover translation API costs and keep
            this archive open for everyone.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2.5 md:items-end shrink-0">
          <a
            href={PAYPAL_DONATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Donate with PayPal to support Kieli & Lehti"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-lapis)] px-6 py-3 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lapis)]"
          >
            <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Buy a Coffee via PayPal</span>
            <ArrowUpRight className="h-4 w-4 opacity-80 shrink-0" aria-hidden="true" />
          </a>
          <p className="text-xs text-[var(--ink-muted)]">
            One-time or monthly · Secure PayPal checkout
          </p>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ showFullSupport }: { showFullSupport: boolean }) {
  return (
    <footer className="mt-16 border-t border-[var(--hairline)] bg-[var(--bg-surface)]/45">
      <div className="mx-auto max-w-[1360px] px-6 py-10 space-y-8">
        {showFullSupport && <SupportSection variant="footer" />}

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <p>
            Kieli &amp; Lehti · Finnish news from Yle Uutiset &amp; Ilta-Sanomat with
            aligned English &amp; Russian study notes
          </p>
          <a
            href={PAYPAL_DONATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-lapis)] transition-colors whitespace-nowrap shrink-0"
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Support this project</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
