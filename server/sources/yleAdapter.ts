import * as cheerio from "cheerio";
import {
  cleanFinnishText,
  fetchPublisherText,
  hashContent,
} from "../utils/http.ts";
import {
  appendParagraphIfValid,
  buildArticleBodyParagraphs,
  isEditorialBoilerplate,
} from "./articleTextUtils.ts";
import { parseRssFeedItems } from "./rssParser.ts";
import type { NewsSourceProvider, RawNewsArticle, RssFeedItem } from "./types.ts";

const YLE_RSS_URL = "https://feeds.yle.fi/uutiset/v1/majorHeadlines/YLE_UUTISET.rss";

export function extractYleArticleFromHtml(
  html: string,
  item: RssFeedItem
): RawNewsArticle | null {
  const $ = cheerio.load(html);

  const leadCandidate = cleanFinnishText(
    $("p.yle__article__lead, [class*='article__lead']").first().text()
  );

  const paragraphs: string[] = [];
  const contentRoot = $(".yle__article__content").first();

  if (contentRoot.length > 0) {
    // Collect main-body paragraphs and section headings in reading order,
    // excluding factbox/summary asides, blockquotes, and lists.
    contentRoot
      .find("h2.yle__article__heading--2, p.yle__article__paragraph")
      .each((_, el) => {
        const node = $(el);
        if (node.closest("aside, blockquote, ul, ol").length > 0) {
          return;
        }
        appendParagraphIfValid(paragraphs, node.text(), 4);
      });
  }

  if (paragraphs.length < 2) {
    $("p.yle__article__paragraph").each((_, el) => {
      const node = $(el);
      if (node.closest("aside, blockquote, ul, ol").length > 0) return;
      appendParagraphIfValid(paragraphs, node.text(), 4);
    });
  }

  if (paragraphs.length < 2) {
    $("article p").each((_, el) => {
      const node = $(el);
      if (node.closest("aside, blockquote, ul, ol").length > 0) return;
      appendParagraphIfValid(paragraphs, node.text(), 15);
    });
  }

  const leadFi = leadCandidate || item.description || paragraphs[0] || item.title;
  const nonLeadParagraphs = paragraphs.filter((p) => p !== leadFi);
  if (nonLeadParagraphs.length === 0 && item.description && !isEditorialBoilerplate(item.description)) {
    appendParagraphIfValid(nonLeadParagraphs, item.description, 4);
  }
  if (nonLeadParagraphs.length < 2) {
    return null;
  }

  const body = buildArticleBodyParagraphs(leadFi, nonLeadParagraphs);
  const contentHash = hashContent(`${item.guid}::${item.title}::${body.join("\n")}`);

  return {
    guid: item.guid,
    contentHash,
    sourceId: "yle",
    source: "Yle Uutiset",
    section: item.category || "Uutiset",
    titleFi: item.title,
    url: item.link.split("?")[0],
    publishedAt: item.pubDate,
    leadFi,
    paragraphs: body,
  };
}

export class YleSourceAdapter implements NewsSourceProvider {
  public readonly id = "yle" as const;
  public readonly displayName = "Yle Uutiset" as const;

  public async fetchNewArticles(
    limit: number,
    knownGuids: ReadonlySet<string> = new Set()
  ): Promise<RawNewsArticle[]> {
    const xml = await fetchPublisherText(YLE_RSS_URL);
    const items = parseRssFeedItems(xml);

    const results: RawNewsArticle[] = [];
    let inspectedValidSlots = 0;

    for (const item of items.slice(0, 25)) {
      if (inspectedValidSlots >= limit) break;

      if (knownGuids.has(item.guid)) {
        inspectedValidSlots += 1;
        continue;
      }

      try {
        const extracted = await this.fetchArticleFromUrl(item);
        if (extracted) {
          results.push(extracted);
          inspectedValidSlots += 1;
        }
      } catch {
        // Skip malformed or transient individual item
      }
    }

    return results;
  }

  public async fetchArticleFromUrl(item: RssFeedItem): Promise<RawNewsArticle | null> {
    const html = await fetchPublisherText(item.link);
    return extractYleArticleFromHtml(html, item);
  }
}
