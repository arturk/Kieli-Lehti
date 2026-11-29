import type { AppView, RouteParams } from "../types/navigation";

const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;

export type { RouteParams };

export function readRouteFromLocation(): RouteParams {
  if (typeof window === "undefined") {
    return { view: "edition", articleId: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const rawArticle = params.get("article") ?? "";
  const rawView = params.get("view") ?? "";

  const articleId = SAFE_ARTICLE_ID_REGEX.test(rawArticle) ? rawArticle : "";
  if (!articleId) {
    return { view: "edition", articleId: "" };
  }

  const view: AppView =
    rawView === "lexicon" ? "lexicon" : rawView === "reader" ? "reader" : "reader";

  return { view, articleId };
}

export function buildUrlForRoute(route: RouteParams): string {
  const url = new URL(window.location.href);
  if (route.view === "edition" || !route.articleId) {
    url.searchParams.delete("article");
    url.searchParams.delete("view");
  } else {
    url.searchParams.set("article", route.articleId);
    url.searchParams.set("view", route.view);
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
