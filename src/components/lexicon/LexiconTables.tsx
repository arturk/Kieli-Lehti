import type { ReactNode } from "react";
import { useI18n } from "../../i18n/I18nContext";
import type { TargetLanguage, VocabEntry } from "../../types/linguistics";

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

function LexiconTableFrame({ children }: { children: ReactNode }) {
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
            <th className="px-4 py-3">{messages.lexicon.colGloss}</th>
            <th className="px-4 py-3">{messages.lexicon.colContext}</th>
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
  isFiOnly: boolean;
  visibleLangs: ReadonlyArray<TargetLanguage>;
  revealLangs: ReadonlyArray<TargetLanguage>;
  revealedRowIds: Record<string, boolean>;
  onToggleReveal: (rowId: string) => void;
}

export function ArticleLexiconTable({
  rows,
  isFiOnly,
  visibleLangs,
  revealLangs,
  revealedRowIds,
  onToggleReveal,
}: ArticleLexiconTableProps) {
  const { messages } = useI18n();

  return (
    <LexiconTableFrame>
      {rows.map((row, idx) => {
        const isFiOnlyRevealed = isFiOnly && Boolean(revealedRowIds[row.id]);
        const rowLangs = isFiOnlyRevealed ? revealLangs : visibleLangs;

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
          </tr>
        );
      })}
    </LexiconTableFrame>
  );
}
