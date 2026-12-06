import type { ArchiveErrorDescriptor } from "../hooks/useArticleArchive";
import { useI18n } from "../i18n/I18nContext";

export function InitialArchiveSkeleton() {
  const { messages } = useI18n();

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-16">
      <div className="max-w-2xl space-y-4">
        <p className="text-xs font-medium text-[var(--ink-muted)]">
          {messages.loading.broadsheetKicker}
        </p>
        <h1 className="font-serif-editorial text-3xl font-semibold text-[var(--ink-primary)]">
          {messages.loading.broadsheetTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          {messages.loading.broadsheetSubtitle}
        </p>
      </div>

      <div className="mt-10 space-y-5">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="space-y-4 rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-6"
          >
            <div className="h-4 w-1/4 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="h-6 w-3/4 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--bg-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface ArchiveErrorBannerProps {
  error: ArchiveErrorDescriptor;
  onRetry: () => void;
}

export function ArchiveErrorBanner({ error, onRetry }: ArchiveErrorBannerProps) {
  const { messages, t } = useI18n();

  return (
    <div className="mx-auto max-w-[1040px] px-6 pt-8">
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#9A3412]/30 bg-[#FFEDD5]/60 px-5 py-4 text-sm text-[#7C2D12]"
      >
        <div>
          <p className="font-medium">{messages.errors.archiveTitle}</p>
          <p className="mt-0.5 text-xs">
            {"raw" in error
              ? error.raw
              : t(messages.errors[error.key], error.vars)}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-[#7C2D12] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
        >
          {messages.errors.tryAgain}
        </button>
      </div>
    </div>
  );
}

export function EmptyArchiveNotice() {
  const { messages } = useI18n();

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-16">
      <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)]">
          {messages.empty.noArticlesTitle}
        </h2>
        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
          {messages.empty.noArticlesHintPrefix}{" "}
          <code className="font-mono-code text-xs">npm run update-news</code>{" "}
          {messages.empty.noArticlesHintMiddle}{" "}
          <span className="font-medium">Cloudflare D1</span>
          {messages.empty.noArticlesHintSuffix}.
        </p>
      </div>
    </div>
  );
}

interface ArticleLoadingSkeletonProps {
  showStatusText?: boolean;
  withContainerPadding?: boolean;
}

export function ArticleLoadingSkeleton({
  showStatusText = false,
  withContainerPadding = false,
}: ArticleLoadingSkeletonProps) {
  const { messages } = useI18n();
  const content = (
    <div className="max-w-2xl space-y-4 py-8">
      <div className="h-5 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
      <div className="h-8 w-4/5 animate-pulse rounded bg-[var(--bg-surface)]" />
      <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
      {showStatusText && (
        <p className="text-xs text-[var(--ink-muted)]">
          {messages.loading.articleAnalysis}
        </p>
      )}
    </div>
  );

  if (!withContainerPadding) return content;
  return <div className="mx-auto max-w-[1360px] px-6 py-10">{content}</div>;
}
