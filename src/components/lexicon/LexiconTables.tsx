import { Bookmark, BookmarkCheck, Check, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "../../i18n/I18nContext";
import type { SavedDeckItem } from "../../types/flashcards";
import type {
  TargetLanguage,
  TranslationMode,
  VocabEntry,
} from "../../types/linguistics";
import { makeVocabDeckId } from "../../utils/savedDeckStorage";

interface GlossaryTranslationsCellProps {
  rowId: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
  rowLangs: ReadonlyArray<TargetLanguage>;
  isFiOnlyRevealed: boolean;
  onToggleReveal: (id: string) => void;
  extraContextFooter?: ReactNode;
}

function GlossaryRowCells({
  rowId,
  glosses,
  contextFi,
  contextTranslations,
  rowLangs,
  isFiOnlyRevealed,
  onToggleReveal,
  extraContextFooter,
}: GlossaryTranslationsCellProps) {
  const { messages } = useI18n();

  return (
    <>
      <td className="px-4 py-4 min-w-[200px] space-y-1">
        {rowLangs.length > 0 ? (
          <>
            {rowLangs.includes("en") && (
              <div className="font-serif-editorial text-base font-medium text-[var(--ink-primary)]">
                {glosses.en}
              </div>
            )}
            {rowLangs.includes("ru") && (
              <div className="font-serif-editorial text-sm text-[var(--ink-secondary)]">
                {glosses.ru}
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => onToggleReveal(rowId)}
            className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
          >
            {messages.lexicon.revealGlossAndTranslation}
          </button>
        )}
      </td>

      <td className="px-4 py-4 min-w-[290px] space-y-1.5">
        <p className="font-serif-editorial text-sm leading-relaxed text-[var(--ink-primary)]">
          {contextFi}
        </p>
        {rowLangs.includes("en") && (
          <p className="text-xs leading-relaxed text-[var(--ink-primary)]/80">
            <span className="font-mono-code text-[10px] text-[var(--ink-muted)] mr-1.5">
              EN
            </span>
            {contextTranslations.en}
          </p>
        )}
        {rowLangs.includes("ru") && (
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            <span className="font-mono-code text-[10px] text-[var(--ink-muted)] mr-1.5">
              RU
            </span>
            {contextTranslations.ru}
          </p>
        )}
        {extraContextFooter}
        {isFiOnlyRevealed && (
          <button
            type="button"
            onClick={() => onToggleReveal(rowId)}
            className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
          >
            {messages.lexicon.hideTranslations}
          </button>
        )}
      </td>
    </>
  );
}

function LexiconTableFrame({
  translationMode,
  children,
}: {
  translationMode: TranslationMode;
  children: ReactNode;
}) {
  const { messages } = useI18n();

  return (
    <div className="mt-6 overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--hairline)] bg-[var(--bg-surface)]/70 text-[11px] font-semibold tracking-wide text-[var(--ink-secondary)] uppercase">
            <th className="px-4 py-3 font-mono-code w-12">
              {messages.lexicon.colNumber}
            </th>
            <th className="px-4 py-3">{messages.lexicon.colLemmaForm}</th>
            <th className="px-4 py-3">{messages.lexicon.colMorphology}</th>
            <th className="px-4 py-3">
              {translationMode === "en"
                ? messages.lexicon.colGlossEn
                : translationMode === "ru"
                  ? messages.lexicon.colGlossRu
                  : messages.lexicon.colGlossBoth}
            </th>
            <th className="px-4 py-3">{messages.lexicon.colContext}</th>
            <th className="px-4 py-3 text-right">{messages.lexicon.colDeck}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--hairline)] text-sm">
          {children}
        </tbody>
      </table>
    </div>
  );
}

interface ArticleLexiconTableProps {
  rows: VocabEntry[];
  translationMode: TranslationMode;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  revealedRowIds: Record<string, boolean>;
  onToggleReveal: (rowId: string) => void;
  isItemSaved: (id: string) => boolean;
  onToggleSave: (entry: VocabEntry) => void;
}

export function ArticleLexiconTable({
  rows,
  translationMode,
  visibleLangs,
  revealedRowIds,
  onToggleReveal,
  isItemSaved,
  onToggleSave,
}: ArticleLexiconTableProps) {
  const { messages } = useI18n();

  return (
    <LexiconTableFrame translationMode={translationMode}>
      {rows.map((row, idx) => {
        const isFiOnlyRevealed =
          translationMode === "none" && Boolean(revealedRowIds[row.id]);
        const rowLangs = isFiOnlyRevealed ? (["en", "ru"] as const) : visibleLangs;
        const saved = isItemSaved(makeVocabDeckId(row));

        return (
          <tr key={row.id} className="align-top hover:bg-[var(--bg-canvas)]/70">
            <td className="px-4 py-4 font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
              {String(idx + 1).padStart(2, "0")}
            </td>
            <td className="px-4 py-4 min-w-[175px]">
              <div className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
                {row.lemma}
              </div>
              {row.formInArticle !== row.lemma && (
                <div className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {messages.lexicon.inTextLabel}{" "}
                  <span className="font-medium text-[var(--ink-primary)]">
                    {row.formInArticle}
                  </span>
                </div>
              )}
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                {row.partOfSpeech}
              </div>
            </td>
            <td className="px-4 py-4 min-w-[175px] text-xs leading-relaxed text-[var(--ink-secondary)]">
              {row.morphologyNote}
            </td>
            <GlossaryRowCells
              rowId={row.id}
              glosses={row.glosses}
              contextFi={row.contextFi}
              contextTranslations={row.contextTranslations}
              rowLangs={rowLangs}
              isFiOnlyRevealed={isFiOnlyRevealed}
              onToggleReveal={onToggleReveal}
            />
            <td className="px-4 py-4 text-right whitespace-nowrap">
              <button
                type="button"
                onClick={() => onToggleSave(row)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  saved
                    ? "border-[var(--accent-lapis)]/40 bg-[var(--bg-surface)] text-[var(--accent-lapis)]"
                    : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {saved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {saved ? messages.lexicon.savedCard : messages.lexicon.saveCard}
                </span>
              </button>
            </td>
          </tr>
        );
      })}
    </LexiconTableFrame>
  );
}

interface SavedDeckTableProps {
  rows: SavedDeckItem[];
  translationMode: TranslationMode;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  revealedRowIds: Record<string, boolean>;
  onToggleReveal: (rowId: string) => void;
  onToggleMastered: (id: string) => void;
  onRemoveItem: (id: string) => void;
}

export function SavedDeckTable({
  rows,
  translationMode,
  visibleLangs,
  revealedRowIds,
  onToggleReveal,
  onToggleMastered,
  onRemoveItem,
}: SavedDeckTableProps) {
  const { messages } = useI18n();

  return (
    <LexiconTableFrame translationMode={translationMode}>
      {rows.map((row, idx) => {
        const isFiOnlyRevealed =
          translationMode === "none" && Boolean(revealedRowIds[row.id]);
        const rowLangs = isFiOnlyRevealed ? (["en", "ru"] as const) : visibleLangs;

        return (
          <tr key={row.id} className="align-top hover:bg-[var(--bg-canvas)]/70">
            <td className="px-4 py-4 font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
              {String(idx + 1).padStart(2, "0")}
            </td>
            <td className="px-4 py-4 min-w-[175px]">
              <div className="font-serif-editorial text-base font-semibold text-[var(--ink-primary)]">
                {row.promptFi}
              </div>
              <div
                className={
                  row.kind === "grammar" && row.scopeCssClass
                    ? `mt-0.5 grammar-span ${row.scopeCssClass} grammar-swatch inline-block text-xs font-medium`
                    : "mt-0.5 text-xs text-[var(--ink-secondary)]"
                }
              >
                {row.subtitleFi}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)] font-mono-code">
                {row.kind === "grammar"
                  ? messages.lexicon.kindGrammar
                  : messages.lexicon.kindVocabulary}
                {row.srs && row.srs.intervalDays > 0 && (
                  <span> · +{row.srs.intervalDays}d</span>
                )}
              </div>
            </td>
            <td className="px-4 py-4 min-w-[175px] text-xs leading-relaxed text-[var(--ink-secondary)]">
              {row.metaNote}
            </td>
            <GlossaryRowCells
              rowId={row.id}
              glosses={row.glosses}
              contextFi={row.contextFi}
              contextTranslations={row.contextTranslations}
              rowLangs={rowLangs}
              isFiOnlyRevealed={isFiOnlyRevealed}
              onToggleReveal={onToggleReveal}
              extraContextFooter={
                <p className="text-[11px] text-[var(--ink-muted)] truncate max-w-[320px]">
                  {messages.lexicon.sourceLabel} {row.articleTitleFi}
                </p>
              }
            />
            <td className="px-4 py-4 text-right whitespace-nowrap">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleMastered(row.id)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    row.mastered
                      ? "border-[#166534]/40 bg-[var(--bg-surface)] text-[#166534]"
                      : "border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {row.mastered
                      ? messages.lexicon.reviewMastered
                      : messages.lexicon.reviewMarkMastered}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveItem(row.id)}
                  aria-label={messages.lexicon.removeCard}
                  className="inline-flex items-center rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] p-1.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[#9a3412] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </td>
          </tr>
        );
      })}
    </LexiconTableFrame>
  );
}
