import { useCallback, useEffect, useMemo, useState } from "react";
import { EditionView } from "./components/EditionView";
import { LexiconView } from "./components/LexiconView";
import { LinguisticMarginRail } from "./components/LinguisticMarginRail";
import { ParallelReader } from "./components/ParallelReader";
import { SiteFooter } from "./components/SupportSection";
import { TopBar, type AppView } from "./components/TopBar";
import { useI18n } from "./i18n/I18nContext";
import type { TranslationMessages } from "./i18n/types";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
  type GrammarAnnotation,
  type GrammarCategory,
  type TranslationMode,
} from "./types/linguistics";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAFE_ARTICLE_FILE_REGEX = /^[a-z0-9_-]{4,80}\.json$/;

function getDataBaseUrl(): string {
  const base = import.meta.env.BASE_URL || "./";
  return base.endsWith("/") ? base : `${base}/`;
}

function filterActiveSummaries(
  items: ArticleSummary[],
  retentionDays: number
): ArticleSummary[] {
  const cutoffMs =
    retentionDays > 0 ? Date.now() - retentionDays * MS_PER_DAY : null;
  return items
    .filter((item) => {
      if (item.languageSignature !== LANGUAGE_SIGNATURE) return false;
      if (!SAFE_ARTICLE_FILE_REGEX.test(item.file)) return false;
      if (cutoffMs === null) return true;
      const parsed = Date.parse(item.publishedAt || item.analyzedAt || "");
      if (Number.isNaN(parsed)) return true;
      return parsed >= cutoffMs;
    })
    .sort((a, b) => {
      const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
      const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
      return tB - tA;
    });
}

type ErrorDescriptor =
  | {
      key: keyof TranslationMessages["errors"];
      vars?: Record<string, string | number>;
    }
  | { raw: string };

export default function App() {
  const { messages, t } = useI18n();
  const [index, setIndex] = useState<EditionIndex | null>(null);
  const [articlesById, setArticlesById] = useState<Record<string, AnalyzedArticle>>({});
  const [isLoadingIndex, setIsLoadingIndex] = useState(true);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [isLoadingAll, setIsLoadingAll] = useState(false);
  const [error, setError] = useState<ErrorDescriptor | null>(null);

  const [activeView, setActiveView] = useState<AppView>("edition");
  const [selectedArticleId, setSelectedArticleId] = useState<string>("");

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<
    GrammarCategory | "all"
  >("all");
  const [translationMode, setTranslationMode] = useState<TranslationMode>("all");
  const [hoveredSpanKey, setHoveredSpanKey] = useState<string | null>(null);
  const [lockedSpanKey, setLockedSpanKey] = useState<string | null>(null);

  const fetchArticleFile = useCallback(
    async (summary: ArticleSummary): Promise<AnalyzedArticle> => {
      if (!SAFE_ARTICLE_FILE_REGEX.test(summary.file)) {
        throw {
          key: "unsafeArticleFile",
          vars: { file: summary.file },
        } satisfies ErrorDescriptor;
      }
      const res = await fetch(`${getDataBaseUrl()}data/articles/${summary.file}`, {
        cache: "no-cache",
      });
      if (!res.ok) {
        throw {
          key: "loadArticleHttp",
          vars: { status: res.status },
        } satisfies ErrorDescriptor;
      }
      return (await res.json()) as AnalyzedArticle;
    },
    []
  );

  const loadIndex = useCallback(async () => {
    setIsLoadingIndex(true);
    setError(null);

    try {
      const response = await fetch(`${getDataBaseUrl()}data/index.json`, {
        cache: "no-cache",
      });
      if (!response.ok) {
        throw {
          key: "loadIndexHttp",
          vars: { status: response.status },
        } satisfies ErrorDescriptor;
      }

      const rawIndex = (await response.json()) as EditionIndex;
      const retentionDays =
        typeof rawIndex.retentionDays === "number" ? rawIndex.retentionDays : 0;
      const activeItems = filterActiveSummaries(rawIndex.items ?? [], retentionDays);

      const cleaned: EditionIndex = {
        ...rawIndex,
        retentionDays,
        items: activeItems,
      };

      setIndex(cleaned);
      setSelectedArticleId((prev) => {
        if (prev && activeItems.some((a) => a.id === prev)) return prev;
        return activeItems[0]?.id ?? "";
      });
    } catch (err) {
      if (err && typeof err === "object" && "key" in err) {
        setError(err as ErrorDescriptor);
      } else {
        setError(
          err instanceof Error
            ? { raw: err.message }
            : { key: "loadIndexFallback" }
        );
      }
    } finally {
      setIsLoadingIndex(false);
    }
  }, []);

  useEffect(() => {
    void loadIndex();
  }, [loadIndex]);

  // Lazy-load the selected article file from data/articles/<id>.json when needed
  useEffect(() => {
    if (!index || !selectedArticleId) return;
    if (articlesById[selectedArticleId]) return;

    const summary = index.items.find((i) => i.id === selectedArticleId);
    if (!summary) return;

    let cancelled = false;
    setIsLoadingArticle(true);

    fetchArticleFile(summary)
      .then((loaded) => {
        if (!cancelled) {
          setArticlesById((prev) => ({ ...prev, [loaded.id]: loaded }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (err && typeof err === "object" && "key" in err) {
            setError(err as ErrorDescriptor);
          } else {
            setError(
              err instanceof Error
                ? { raw: err.message }
                : { key: "loadArticleFallback" }
            );
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingArticle(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [index, selectedArticleId, articlesById, fetchArticleFile]);

  const handleLoadAllArticles = useCallback(async () => {
    if (!index) return;
    const missing = index.items.filter((item) => !articlesById[item.id]);
    if (missing.length === 0) return;

    setIsLoadingAll(true);
    try {
      const fetched = await Promise.all(missing.map((s) => fetchArticleFile(s)));
      setArticlesById((prev) => {
        const next = { ...prev };
        for (const art of fetched) {
          next[art.id] = art;
        }
        return next;
      });
    } catch (err) {
      if (err && typeof err === "object" && "key" in err) {
        setError(err as ErrorDescriptor);
      } else {
        setError(
          err instanceof Error
            ? { raw: err.message }
            : { key: "loadAllFallback" }
        );
      }
    } finally {
      setIsLoadingAll(false);
    }
  }, [index, articlesById, fetchArticleFile]);

  const activeArticle = selectedArticleId ? articlesById[selectedArticleId] ?? null : null;

  const loadedArticlesList = useMemo(() => {
    if (!index) return [];
    return index.items
      .map((item) => articlesById[item.id])
      .filter((art): art is AnalyzedArticle => Boolean(art));
  }, [index, articlesById]);

  const activeAnnotation: GrammarAnnotation | null = useMemo(() => {
    if (!activeArticle) return null;
    const targetKey = lockedSpanKey ?? hoveredSpanKey;
    if (!targetKey) return null;
    const [sentenceId, spanId] = targetKey.split("::");
    const sentence = activeArticle.sentences.find((s) => s.id === sentenceId);
    if (!sentence) return null;
    return sentence.grammarAnnotations.find((a) => a.spanId === spanId) ?? null;
  }, [activeArticle, hoveredSpanKey, lockedSpanKey]);

  const handleSelectArticle = (articleId: string) => {
    setSelectedArticleId(articleId);
    setHoveredSpanKey(null);
    setLockedSpanKey(null);
  };

  const handleHoverSpan = (sentenceId: string | null, spanId: string | null) => {
    if (!sentenceId || !spanId) {
      setHoveredSpanKey(null);
      return;
    }
    setHoveredSpanKey(`${sentenceId}::${spanId}`);
  };

  const handleToggleLockSpan = (sentenceId: string, spanId: string) => {
    const key = `${sentenceId}::${spanId}`;
    setLockedSpanKey((prev) => (prev === key ? null : key));
  };

  const handleReadLatest = () => {
    if (!index || index.items.length === 0) return;
    handleSelectArticle(index.items[0].id);
    setActiveView("reader");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onReadLatest={handleReadLatest}
        hasArticles={Boolean(index && index.items.length > 0)}
      />

      <main className="flex-1">
        {isLoadingIndex && !index && (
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
        )}

        {error && (
          <div className="mx-auto max-w-[1040px] px-6 pt-8">
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#9A3412]/30 bg-[#FFEDD5]/60 px-5 py-4 text-sm text-[#7C2D12]"
            >
              <div>
                <p className="font-medium">{messages.errors.archiveTitle}</p>
                <p className="mt-0.5 text-xs">
                  {"raw" in error ? error.raw : t(messages.errors[error.key], error.vars)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadIndex()}
                className="rounded-md bg-[#7C2D12] px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
              >
                {messages.errors.tryAgain}
              </button>
            </div>
          </div>
        )}

        {index && index.items.length === 0 && !isLoadingIndex && (
          <div className="mx-auto max-w-[1040px] px-6 py-16">
            <div className="rounded-lg border border-[var(--hairline)] bg-[var(--bg-card)] p-10 text-center">
              <h2 className="font-serif-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                {messages.empty.noArticlesTitle}
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                {messages.empty.noArticlesHintPrefix}{" "}
                <code className="font-mono-code text-xs">npm run update-news</code>{" "}
                {messages.empty.noArticlesHintMiddle}{" "}
                <code className="font-mono-code text-xs">public/data/articles/</code>
                {messages.empty.noArticlesHintSuffix}.
              </p>
            </div>
          </div>
        )}

        {index && index.items.length > 0 && (
          <>
            {activeView === "edition" && (
              <EditionView
                index={index}
                selectedArticleId={selectedArticleId}
                translationMode={translationMode}
                onChangeTranslationMode={setTranslationMode}
                onOpenArticle={(id) => {
                  handleSelectArticle(id);
                  setActiveView("reader");
                }}
                onOpenLexicon={(id) => {
                  handleSelectArticle(id);
                  setActiveView("lexicon");
                }}
              />
            )}

            {activeView === "reader" && (
              <div className="mx-auto max-w-[1360px] px-6 py-10">
                {activeArticle ? (
                  <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
                    <div className="lg:col-span-8">
                      <ParallelReader
                        items={index.items}
                        article={activeArticle}
                        onSelectArticle={handleSelectArticle}
                        onBackToList={() => setActiveView("edition")}
                        activeFilter={activeCategoryFilter}
                        onChangeFilter={setActiveCategoryFilter}
                        translationMode={translationMode}
                        onChangeTranslationMode={setTranslationMode}
                        activeSpanKey={hoveredSpanKey}
                        lockedSpanKey={lockedSpanKey}
                        onHoverSpan={handleHoverSpan}
                        onToggleLockSpan={handleToggleLockSpan}
                        onOpenLexicon={() => setActiveView("lexicon")}
                      />
                    </div>
                    <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
                      <LinguisticMarginRail
                        article={activeArticle}
                        activeAnnotation={activeAnnotation}
                        translationMode={translationMode}
                        isLocked={Boolean(lockedSpanKey)}
                        onClearLock={() => setLockedSpanKey(null)}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="max-w-2xl space-y-4 py-8">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-8 w-4/5 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
                    {isLoadingArticle && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        {messages.loading.articleAnalysis}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeView === "lexicon" &&
              (activeArticle ? (
                <LexiconView
                  items={index.items}
                  activeArticle={activeArticle}
                  loadedArticles={loadedArticlesList}
                  isLoadingAll={isLoadingAll}
                  translationMode={translationMode}
                  onChangeTranslationMode={setTranslationMode}
                  onSelectArticle={handleSelectArticle}
                  onRequestLoadAll={() => void handleLoadAllArticles()}
                  onOpenReader={() => setActiveView("reader")}
                />
              ) : (
                <div className="mx-auto max-w-[1360px] px-6 py-10">
                  <div className="max-w-2xl space-y-4 py-8">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-8 w-4/5 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
                  </div>
                </div>
              ))}
          </>
        )}
      </main>

      <SiteFooter showFullSupport={activeView !== "reader"} />
    </div>
  );
}
