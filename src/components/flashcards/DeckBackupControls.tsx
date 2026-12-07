import { Download, Upload, X } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { parseAndValidateFlashcardImport } from "../../utils/flashcardDeckStorage";

interface DeckBackupControlsProps {
  savedCardCount: number;
  onExportJson: () => string;
  onImportJson: (
    rawText: string,
    mode: "merge" | "replace"
  ) => {
    ok: boolean;
    errorCode?: "invalid_json" | "invalid_schema" | "empty_deck";
    importedCount?: number;
  };
}

export function DeckBackupControls({
  savedCardCount,
  onExportJson,
  onImportJson,
}: DeckBackupControlsProps) {
  const { messages, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImportText, setPendingImportText] = useState<string | null>(
    null
  );
  const [pendingCardCount, setPendingCardCount] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const handleExport = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `kieli-lehti-flashcards-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage({
      kind: "success",
      text: t(messages.flashcards.exportSuccess, { count: savedCardCount }),
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const preview = parseAndValidateFlashcardImport(text);
      if (!preview.ok) {
        setPendingImportText(null);
        setStatusMessage({
          kind: "error",
          text:
            preview.errorCode === "empty_deck"
              ? messages.flashcards.importEmptyError
              : messages.flashcards.importInvalidError,
        });
        return;
      }

      setStatusMessage(null);
      setPendingImportText(text);
      setPendingCardCount(preview.data.savedCards.length);
    } catch {
      setPendingImportText(null);
      setStatusMessage({
        kind: "error",
        text: messages.flashcards.importInvalidError,
      });
    }
  };

  const applyImport = (mode: "merge" | "replace") => {
    if (!pendingImportText) return;
    const result = onImportJson(pendingImportText, mode);
    setPendingImportText(null);
    if (!result.ok) {
      setStatusMessage({
        kind: "error",
        text: messages.flashcards.importInvalidError,
      });
      return;
    }
    setStatusMessage({
      kind: "success",
      text: t(messages.flashcards.importSuccess, {
        count: result.importedCount ?? 0,
      }),
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.flashcards.exportJson}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.flashcards.importJson}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          aria-label={messages.flashcards.importJson}
        />
      </div>

      {pendingImportText && (
        <div
          role="region"
          aria-label={messages.flashcards.importConfirmLabel}
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--hairline)] bg-[var(--bg-surface)]/75 px-3.5 py-2.5 text-xs"
        >
          <span className="text-[var(--ink-primary)] font-medium">
            {t(messages.flashcards.importReadySummary, {
              count: pendingCardCount,
            })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyImport("merge")}
              className="min-h-9 rounded-md bg-[var(--accent-lapis)] px-3 py-1 text-xs font-medium text-white whitespace-nowrap hover:opacity-90 cursor-pointer"
            >
              {messages.flashcards.importMerge}
            </button>
            <button
              type="button"
              onClick={() => applyImport("replace")}
              className="min-h-9 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap hover:bg-[var(--bg-canvas)] cursor-pointer"
            >
              {messages.flashcards.importReplace}
            </button>
            <button
              type="button"
              onClick={() => setPendingImportText(null)}
              aria-label={messages.flashcards.cancelImport}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <p
          role="status"
          className={`text-xs ${
            statusMessage.kind === "error"
              ? "text-[#9a3412]"
              : "text-[#166534]"
          }`}
        >
          {statusMessage.text}
        </p>
      )}
    </div>
  );
}
