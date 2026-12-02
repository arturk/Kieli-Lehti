import { Check } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "../../i18n/I18nContext";
import type { RecallChallenge } from "../../utils/recallChallengeBuilder";

interface RecallChallengeWidgetProps {
  challenge: RecallChallenge;
  resetKey: string | number;
  variant: "compact" | "grid";
  headerAction?: ReactNode;
  onSolved?: () => void;
}

export function RecallChallengeWidget({
  challenge,
  resetKey,
  variant,
  headerAction,
  onSolved,
}: RecallChallengeWidgetProps) {
  const { messages } = useI18n();
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [wrongRuleId, setWrongRuleId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRuleId(null);
    setWrongRuleId(null);
  }, [resetKey]);

  const promptText =
    challenge.mode === "cloze"
      ? messages.lexicon.recallClozePrompt
      : messages.lexicon.recallScopePrompt;

  const handleOptionClick = (ruleId: string, isCorrect: boolean) => {
    setSelectedRuleId(ruleId);
    if (isCorrect) {
      setWrongRuleId(null);
      onSolved?.();
    } else {
      setWrongRuleId(ruleId);
    }
  };

  if (variant === "compact") {
    return (
      <div className="space-y-2">
        <div className="text-xs font-medium text-[var(--ink-muted)]">
          {promptText}
        </div>
        {challenge.mode === "cloze" && (
          <div className="font-serif-editorial text-sm font-semibold text-[var(--ink-primary)]">
            {challenge.maskedPrompt}
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {challenge.options.map((opt) => {
            const isPickedCorrect =
              selectedRuleId === opt.ruleId && opt.isCorrect;
            const isPickedWrong = wrongRuleId === opt.ruleId;
            return (
              <button
                key={opt.ruleId}
                type="button"
                onClick={() => handleOptionClick(opt.ruleId, opt.isCorrect)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isPickedCorrect
                    ? "border-[#166534] bg-[var(--bg-surface)] text-[#166534]"
                    : isPickedWrong
                      ? "recall-shake-feedback border-[#9a3412] bg-[var(--bg-card)] text-[#9a3412]"
                      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
                }`}
              >
                <span className="font-mono-code">{opt.label}</span>
                {isPickedCorrect && (
                  <Check className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
        {wrongRuleId && (
          <p className="text-[11px] text-[#9a3412]">
            {messages.lexicon.recallTryAgain}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-[var(--hairline)]/80 pt-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink-muted)]">
          {promptText}
        </span>
        {headerAction}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {challenge.options.map((opt) => {
          const isPickedCorrect =
            selectedRuleId === opt.ruleId && opt.isCorrect;
          const isPickedWrong = wrongRuleId === opt.ruleId;
          return (
            <button
              key={opt.ruleId}
              type="button"
              onClick={() => handleOptionClick(opt.ruleId, opt.isCorrect)}
              className={`flex items-baseline justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                isPickedCorrect
                  ? "border-[#166534] bg-[var(--bg-surface)] text-[#166534]"
                  : isPickedWrong
                    ? "recall-shake-feedback border-[#9a3412] bg-[var(--bg-card)] text-[#9a3412]"
                    : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
              }`}
            >
              <span className="font-mono-code font-semibold">{opt.label}</span>
              <span className="text-[11px] text-[var(--ink-secondary)] truncate">
                {opt.hint}
              </span>
            </button>
          );
        })}
      </div>

      {wrongRuleId && (
        <p className="text-[11px] text-[#9a3412]">
          {messages.lexicon.recallTryAgain}
        </p>
      )}
    </div>
  );
}
