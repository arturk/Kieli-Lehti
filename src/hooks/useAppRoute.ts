import { useCallback, useEffect, useRef, useState } from "react";
import type { ArticleSummary } from "../types/linguistics";
import type { AppView } from "../types/navigation";
import { readRouteFromLocation, syncRouteToHistory } from "../utils/urlSync";

export function useAppRoute(onRouteChange?: () => void) {
  const [initialRoute] = useState(() => readRouteFromLocation());
  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    initialRoute.articleId
  );

  const onRouteChangeRef = useRef(onRouteChange);
  onRouteChangeRef.current = onRouteChange;

  useEffect(() => {
    const handlePopState = () => {
      const next = readRouteFromLocation();
      setActiveView(next.view);
      if (next.articleId) {
        setSelectedArticleId(next.articleId);
      }
      onRouteChangeRef.current?.();
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTo = useCallback((nextView: AppView, nextArticleId: string) => {
    setActiveView(nextView);
    if (nextArticleId) {
      setSelectedArticleId(nextArticleId);
    }
    syncRouteToHistory({ view: nextView, articleId: nextArticleId }, "push");
    onRouteChangeRef.current?.();
  }, []);

  const selectArticle = useCallback(
    (articleId: string) => {
      setSelectedArticleId(articleId);
      if (activeView !== "edition") {
        syncRouteToHistory({ view: activeView, articleId }, "push");
      }
      onRouteChangeRef.current?.();
    },
    [activeView]
  );

  const reconcileWithArchive = useCallback(
    (items: ArticleSummary[]) => {
      setSelectedArticleId((prev) => {
        if (prev && items.some((a) => a.id === prev)) return prev;
        return items[0]?.id ?? "";
      });
      if (
        initialRoute.articleId &&
        !items.some((a) => a.id === initialRoute.articleId)
      ) {
        setActiveView("edition");
        syncRouteToHistory({ view: "edition", articleId: "" }, "replace");
      }
    },
    [initialRoute.articleId]
  );

  return {
    activeView,
    selectedArticleId,
    navigateTo,
    selectArticle,
    reconcileWithArchive,
  };
}
