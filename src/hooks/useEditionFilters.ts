import { useCallback, useEffect, useState } from "react";
import type { EditionSourceFilter } from "../types/archiveApi";
import type { AppView } from "../types/navigation";
import {
  readEditionQueryFromLocation,
  syncEditionQueryToHistory,
} from "../utils/urlSync";

export function useEditionFilters(activeView: AppView) {
  const [initialQuery] = useState(() => readEditionQueryFromLocation());
  const [editionPage, setEditionPage] = useState(initialQuery.page);
  const [sourceFilter, setSourceFilter] = useState<EditionSourceFilter>(
    initialQuery.source
  );
  const [searchQuery, setSearchQuery] = useState(initialQuery.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.q);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [searchQuery]);

  useEffect(() => {
    if (activeView === "edition") {
      syncEditionQueryToHistory({
        page: editionPage,
        source: sourceFilter,
        q: debouncedQuery,
      });
    }
  }, [activeView, editionPage, sourceFilter, debouncedQuery]);

  const changeSourceFilter = useCallback((nextSource: EditionSourceFilter) => {
    setSourceFilter(nextSource);
    setEditionPage(1);
  }, []);

  const changeSearchQuery = useCallback((nextQuery: string) => {
    setSearchQuery(nextQuery);
    setEditionPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSourceFilter("all");
    setSearchQuery("");
    setDebouncedQuery("");
    setEditionPage(1);
  }, []);

  return {
    editionPage,
    setEditionPage,
    sourceFilter,
    searchQuery,
    debouncedQuery,
    changeSourceFilter,
    changeSearchQuery,
    resetFilters,
  };
}
