import { useI18n } from "../../i18n/I18nContext";

interface MarginEmptyStateProps {
  isFiOnly: boolean;
}

export function MarginEmptyState({ isFiOnly }: MarginEmptyStateProps) {
  const { messages } = useI18n();
  const emptyHint = isFiOnly
    ? messages.marginRail.emptyHintFiOnly
    : messages.marginRail.emptyHintTranslated;

  return (
    <div className="mt-4 space-y-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
      <p>{emptyHint}</p>
      <p className="text-xs text-[var(--ink-muted)]">
        {messages.marginRail.lockHint}
      </p>
      <p className="text-xs text-[var(--ink-muted)]">
        {messages.marginRail.tapAnyWordHint}
      </p>
    </div>
  );
}
