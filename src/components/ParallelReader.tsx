import { ChevronLeft, ChevronRight, ExternalLink, List } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  getVisibleLanguages,
  GRAMMAR_CATEGORIES,
  LANGUAGE_LABELS,
  TARGET_LANGUAGES,
  toSafeExternalUrl,
  TRANSLATION_MODE_OPTIONS,
  type AlignedSentence,
  type AnalyzedArticle,
  type ArticleSummary,
  type GrammarAnnotation,
  type GrammarCategory,
  type TargetLanguage,
  type TranslationMode,
} from "../types/linguistics";

interface ParallelReaderProps {
  items: ArticleSummary[];
  article: AnalyzedArticle;
  onSelectArticle: (id: string) => void;
  onBackToList: () => void;
  activeFilter: GrammarCategory | "all";
  onChangeFilter: (cat: GrammarCategory | "all") => void;
  translationMode: TranslationMode;
  onChangeTranslationMode: (mode: TranslationMode) => void;
  activeSpanKey: string | null;
  lockedSpanKey: string | null;
  onHoverSpan: (sentenceId: string | null, spanId: string | null) => void;
  onToggleLockSpan: (sentenceId: string, spanId: string) => void;
  onOpenLexicon: () => void;
}

function makeSpanKey(sentenceId: string, spanId: string): string {
  return `${sentenceId}::${spanId}`;
}

export function ParallelReader({
  items,
  article,
  onSelectArticle,
  onBackToList,
  activeFilter,
  onChangeFilter,
  translationMode,
  onChangeTranslationMode,
  activeSpanKey,
  lockedSpanKey,
  onHoverSpan,
  onToggleLockSpan,
  onOpenLexicon,
}: ParallelReaderProps) {
  const { messages, t } = useI18n();
  const [revealedSentenceIds, setRevealedSentenceIds] = useState<Record<string, boolean>>({});
  const headerLangs = getVisibleLanguages(translationMode);

  const currentIndex = items.findIndex((a) => a.id === article.id);
  const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < items.length - 1
      ? items[currentIndex + 1]
      : null;

  const toggleSentenceReveal = (sentenceId: string) => {
    setRevealedSentenceIds((prev) => ({
      ...prev,
      [sentenceId]: !prev[sentenceId],
    }));
  };

  const paragraphGroups: Array<{ paragraphIndex: number; sentences: AlignedSentence[] }> = [];
  for (const sent of article.sentences) {
    const lastGroup = paragraphGroups[paragraphGroups.length - 1];
    if (lastGroup && lastGroup.paragraphIndex === sent.paragraphIndex) {
      lastGroup.sentences.push(sent);
    } else {
      paragraphGroups.push({ paragraphIndex: sent.paragraphIndex, sentences: [sent] });
    }
  }

  const visibleLanguagesForSentence = (sentenceId: string): TargetLanguage[] => {
    if (translationMode === "all" || revealedSentenceIds[sentenceId]) {
      return [...TARGET_LANGUAGES];
    }
    if (translationMode === "en") return ["en"];
    if (translationMode === "ru") return ["ru"];
    return [];
  };

  const renderWaveText = (text: string) => {
    const tokens = text.split(/(\s+)/);
    const totalChars = Array.from(text.replace(/\s+/g, "")).length;
    const stepMs = totalChars <= 1 ? 0 : Math.min(28, 320 / (totalChars - 1));
    let charIndex = 0;

    return (
      <span aria-hidden="true">
        {tokens.map((token, tIdx) => {
          if (!token) return null;
          if (/^\s+$/.test(token)) {
            return token;
          }
          const chars = Array.from(token);
          return (
            <span key={tIdx} className="grammar-wave-word">
              {chars.map((ch, cIdx) => {
                const delay = Math.round(charIndex * stepMs);
                charIndex += 1;
                return (
                  <span
                    key={cIdx}
                    className="grammar-wave-char"
                    style={{ "--char-delay": `${delay}ms` } as CSSProperties}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    );
  };

  const renderSegments = (
    sentence: AlignedSentence,
    segments: AlignedSentence["fiSegments"],
    annotationsById: Map<string, GrammarAnnotation>,
    role: "source" | "counterpart"
  ) =>
    segments.map((seg, idx) => {
      if (!seg.spanId) {
        return <span key={idx}>{seg.text}</span>;
      }
      const ann = annotationsById.get(seg.spanId);
      if (!ann) {
        return <span key={idx}>{seg.text}</span>;
      }

      const matchesFilter = activeFilter === "all" || ann.category === activeFilter;
      const key = makeSpanKey(sentence.id, seg.spanId);
      const isHovered = activeSpanKey === key;
      const isLocked = lockedSpanKey === key;
      const shouldWave = role === "source" && isHovered && !isLocked;

      if (!matchesFilter) {
        return (
          <span key={idx} className="grammar-span is-dimmed">
            {seg.text}
          </span>
        );
      }

      const roleClass =
        role === "source" ? "grammar-role-source" : "grammar-role-counterpart";

      return (
        <button
          key={idx}
          type="button"
          onMouseEnter={() => onHoverSpan(sentence.id, seg.spanId!)}
          onMouseLeave={() => onHoverSpan(null, null)}
          onFocus={() => onHoverSpan(sentence.id, seg.spanId!)}
          onBlur={() => onHoverSpan(null, null)}
          onClick={() => onToggleLockSpan(sentence.id, seg.spanId!)}
          aria-pressed={isLocked}
          aria-label={role === "source" ? seg.text : undefined}
          title={`${ann.label}: ${ann.finnishFeature}`}
          className={`grammar-span grammar-span-${ann.category} ${roleClass} inline text-left font-inherit leading-inherit ${
            isHovered ? "is-active" : ""
          } ${isLocked ? "is-locked" : ""} ${shouldWave ? "is-waving" : ""}`}
        >
          {role === "source" ? renderWaveText(seg.text) : seg.text}
        </button>
      );
    });

  return (
    <div className="min-w-0">
      <div className="mb-8 grid grid-cols-1 gap-3 border-b border-[var(--hairline)] pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.allArticles}</span>
          </button>

          <select
            aria-label={messages.reader.chooseArticleAria}
            value={article.id}
            onChange={(e) => onSelectArticle(e.target.value)}
            className="min-w-0 flex-1 max-w-[340px] rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lapis)]"
          >
            {items.map((item, idx) => (
              <option key={item.id} value={item.id}>
                {String(idx + 1).padStart(2, "0")}. {item.source} — {item.titleFi}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:justify-end">
          <button
            type="button"
            disabled={!prevItem}
            onClick={() => prevItem && onSelectArticle(prevItem.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.reader.newer}</span>
          </button>
          <span className="font-mono-code text-xs text-[var(--ink-muted)] px-1 whitespace-nowrap shrink-0">
            {String(currentIndex + 1).padStart(2, "0")} /{" "}
            {String(items.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            disabled={!nextItem}
            onClick={() => nextItem && onSelectArticle(nextItem.id)}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
          >
            <span>{messages.reader.older}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <header className="max-w-[72ch] border-b border-[var(--hairline)] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink-secondary)]">{article.source}</span>
          <span aria-hidden="true">·</span>
          <span>{article.section}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-code">
            {t(messages.reader.minRead, { minutes: article.readingMinutes })}
          </span>
          {(() => {
            const safeUrl = toSafeExternalUrl(article.url);
            if (!safeUrl) return null;
            return (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] underline decoration-[var(--hairline)] underline-offset-4"
                >
                  <span>{messages.reader.original}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </>
            );
          })()}
        </div>

        <h1 className="mt-3 font-serif-editorial text-3xl sm:text-[2.25rem] font-semibold leading-[1.2] tracking-tight text-[var(--ink-primary)] [text-wrap:balance]">
          {article.titleFi}
        </h1>
        {headerLangs.includes("en") && (
          <p className="mt-2 font-serif-editorial text-base text-[var(--ink-primary)]/85 leading-relaxed">
            {article.titleTranslations.en}
          </p>
        )}
        {headerLangs.includes("ru") && (
          <p className="mt-1 font-serif-editorial text-[15px] text-[var(--ink-secondary)] leading-relaxed">
            {article.titleTranslations.ru}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenLexicon}
            className="rounded-md border border-[var(--hairline)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--bg-surface)] transition-colors duration-150 cursor-pointer"
          >
            {t(messages.reader.articleLexiconButton, {
              count: article.vocabulary.length,
            })}
          </button>
        </div>
      </header>

      <div className="mt-6 space-y-3 border-b border-[var(--hairline)] pb-4">
        <div>
          <div
            role="group"
            aria-label={messages.translationModeGroupAria}
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1"
          >
            {TRANSLATION_MODE_OPTIONS.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangeTranslationMode(mode.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  translationMode === mode.id
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {messages.translationModes[mode.id]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div
            role="group"
            aria-label={messages.reader.filterGrammarAria}
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface)] p-1 max-w-full"
          >
            <button
              type="button"
              onClick={() => onChangeFilter("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                activeFilter === "all"
                  ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {messages.reader.allStructures}
            </button>
            {GRAMMAR_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeFilter(cat.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  activeFilter === cat.id
                    ? "bg-[var(--bg-card)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {messages.grammarCategories[cat.id].title}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 max-w-[72ch] space-y-10">
        {paragraphGroups.map((group, pIdx) => (
          <section key={group.paragraphIndex} className="space-y-7">
            {group.sentences.map((sent, sIdx) => {
              const annotationsById = new Map<string, GrammarAnnotation>(
                sent.grammarAnnotations.map((a) => [a.spanId, a])
              );
              const visibleLangs = visibleLanguagesForSentence(sent.id);

              return (
                <div
                  key={sent.id}
                  className="border-b border-[var(--hairline)]/80 pb-6 last:border-b-0"
                >
                  <div className="flex items-start gap-3">
                    <span className="font-mono-code mt-1.5 text-[11px] text-[var(--ink-muted)] select-none shrink-0">
                      {String(pIdx + 1).padStart(2, "0")}.{sIdx + 1}
                    </span>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <p className="font-serif-editorial text-[18px] leading-[1.78] text-[var(--ink-primary)]">
                        {renderSegments(sent, sent.fiSegments, annotationsById, "source")}
                      </p>

                      {visibleLangs.map((lang) => (
                        <div key={lang} className="flex items-baseline gap-2.5">
                          <span className="font-mono-code text-[10px] font-medium text-[var(--ink-muted)] select-none shrink-0 w-5">
                            {LANGUAGE_LABELS[lang].code}
                          </span>
                          <p
                            className={`font-serif-editorial leading-[1.68] ${
                              lang === "en"
                                ? "text-[15.5px] text-[var(--ink-primary)]/85"
                                : "text-[15px] text-[var(--ink-secondary)]"
                            }`}
                          >
                            {renderSegments(
                              sent,
                              sent.translations[lang],
                              annotationsById,
                              "counterpart"
                            )}
                          </p>
                        </div>
                      ))}

                      {translationMode === "none" && (
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleSentenceReveal(sent.id)}
                            className="text-xs font-medium text-[var(--accent-lapis)] hover:underline cursor-pointer"
                          >
                            {revealedSentenceIds[sent.id]
                              ? messages.reader.hideTranslations
                              : messages.reader.revealTranslations}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
