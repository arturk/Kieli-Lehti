import type { InitialHydrationPayload } from "../src/types/archiveApi.ts";

const DEFAULT_TITLE = "Kieli & Lehti — Finnish News & Grammar Reader";
const DEFAULT_DESCRIPTION =
  "Finnish news reader and linguistic workbench with live Yle Uutiset and Ilta-Sanomat feeds, English and Russian translations tied to site language, interactive grammar notes, and spaced-repetition flashcards.";

function serializeForInlineScript(payload: InitialHydrationPayload): string {
  return JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function hydrateHtmlDocument(
  baseHtmlResponse: Response,
  payload: InitialHydrationPayload
): Response {
  const article = payload.article;
  const pageTitle = article
    ? `${article.titleFi} — Kieli & Lehti`
    : DEFAULT_TITLE;
  const pageDescription = article?.leadFi?.trim() || DEFAULT_DESCRIPTION;
  const serialized = serializeForInlineScript(payload);

  return new HTMLRewriter()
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
    .on("head", {
      element(el) {
        el.append(
          `<script id="__INITIAL_DATA__" type="application/json">${serialized}</script>`,
          { html: true }
        );
      },
    })
    .transform(baseHtmlResponse);
}
