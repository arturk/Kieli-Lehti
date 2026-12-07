import type { EditionSourceFilter } from "../types/archiveApi";
import type { AppView, RouteParams } from "../types/navigation";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;

export type { RouteParams };

export interface EditionQueryParams {
  page: number;
  source: EditionSourceFilter;
  q: string;
}

export function readRouteFromLocation(): RouteParams {
  if (typeof window === "undefined") {
    return { view: "edition", articleId: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const rawArticle = params.get("article") ?? "";
  const rawView = params.get("view") ?? "";

  const articleId = SAFE_ARTICLE_ID_REGEX.test(rawArticle) ? rawArticle : "";
  if (rawView === "flashcards") {
    return { view: "flashcards", articleId };
  }

  if (!articleId) {
    return { view: "edition", articleId: "" };
  }

  const view: AppView =
    rawView === "lexicon" ? "lexicon" : rawView === "reader" ? "reader" : "reader";

  return { view, articleId };
}

export function readEditionQueryFromLocation(): EditionQueryParams {
  if (typeof window === "undefined") {
    return { page: 1, source: "all", q: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const rawPage = Number.parseInt(params.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawSource = params.get("source") ?? "all";
  const source: EditionSourceFilter =
    rawSource === "Yle Uutiset" || rawSource === "Ilta-Sanomat"
      ? rawSource
      : "all";
  const q = (params.get("q") ?? "").slice(0, 120);
  return { page, source, q };
}

export function syncEditionQueryToHistory(query: EditionQueryParams): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (query.page > 1) {
    url.searchParams.set("page", String(query.page));
  } else {
    url.searchParams.delete("page");
  }
  if (query.source !== "all") {
    url.searchParams.set("source", query.source);
  } else {
    url.searchParams.delete("source");
  }
  const trimmedQ = query.q.trim();
  if (trimmedQ) {
    url.searchParams.set("q", trimmedQ);
  } else {
    url.searchParams.delete("q");
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(window.history.state, "", nextUrl);
  }
}

export function buildUrlForRoute(route: RouteParams): string {
  const url = new URL(window.location.href);
  if (route.view === "flashcards") {
    url.searchParams.set("view", "flashcards");
    if (route.articleId) {
      url.searchParams.set("article", route.articleId);
    } else {
      url.searchParams.delete("article");
    }
    url.searchParams.delete("page");
    url.searchParams.delete("source");
    url.searchParams.delete("q");
  } else if (route.view === "edition" || !route.articleId) {
    url.searchParams.delete("article");
    url.searchParams.delete("view");
  } else {
    url.searchParams.set("article", route.articleId);
    url.searchParams.set("view", route.view);
    url.searchParams.delete("page");
    url.searchParams.delete("source");
    url.searchParams.delete("q");
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function syncRouteToHistory(
  route: RouteParams,
  mode: "push" | "replace" = "push"
): void {
  if (typeof window === "undefined") return;
  const nextUrl = buildUrlForRoute(route);
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;

  if (mode === "replace") {
    window.history.replaceState(route, "", nextUrl);
  } else {
    window.history.pushState(route, "", nextUrl);
  }
}

export async function copyShareUrl(url: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const fullUrl = new URL(url, window.location.origin).toString();
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(fullUrl);
      return true;
    }
  } catch {
    // Fall through to legacy selection copy
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = fullUrl;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
