import type { InitialHydrationPayload } from "../src/types/archiveApi.ts";
import { buildJsonLdForPage } from "./seo.ts";

const DEFAULT_TITLE = "Kieli & Lehti — Finnish News & Grammar Reader";
const DEFAULT_DESCRIPTION =
  "Read daily Yle and Ilta-Sanomat Finnish news with English and Russian translations, interactive grammar notes, and contextual article glossaries.";

function serializeForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function hydrateHtmlDocument(
  baseHtmlResponse: Response,
  payload: InitialHydrationPayload,
  canonicalUrl: string
): Response {
  const article = payload.article;
  const pageTitle = article
    ? `${article.titleFi} — Kieli & Lehti`
    : DEFAULT_TITLE;
  const pageDescription = article?.leadFi?.trim() || DEFAULT_DESCRIPTION;
  const ogType = article ? "article" : "website";
  const serializedInitialData = serializeForInlineScript(payload);
  const serializedJsonLd = serializeForInlineScript(
    buildJsonLdForPage(canonicalUrl, article)
  );

  let rewriter = new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(pageTitle);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute("content", pageDescription);
      },
    })
    .on('meta[property="og:type"]', {
      element(el) {
        el.setAttribute("content", ogType);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute("content", canonicalUrl);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute("content", pageTitle);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute("content", pageDescription);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute("content", pageTitle);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute("content", pageDescription);
      },
    })
    .on('script#__JSON_LD__', {
      element(el) {
        el.setInnerContent(serializedJsonLd, { html: true });
      },
    })
    .on("head", {
      element(el) {
        el.append(
          `<link rel="canonical" href="${escapeHtml(
            canonicalUrl
          )}" /><script id="__INITIAL_DATA__" type="application/json">${serializedInitialData}</script>`,
          { html: true }
        );
      },
    });

  if (article) {
    const bodyText = article.sentences
      .map((s) => s.fiSegments.map((seg) => seg.text).join(""))
      .join(" ");
    const noscriptHtml = `<noscript><article><h1>${escapeHtml(
      article.titleFi
    )}</h1><p>${escapeHtml(article.leadFi)}</p><p>${escapeHtml(
      bodyText
    )}</p></article></noscript>`;
    rewriter = rewriter.on("body", {
      element(el) {
        el.append(noscriptHtml, { html: true });
      },
    });
  }

  return rewriter.transform(baseHtmlResponse);
}

