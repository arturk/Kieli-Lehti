import * as cheerio from "cheerio";
import {
  cleanFinnishText,
  fetchPublisherText,
  hashContent,
} from "../utils/http.ts";
import { parseRssFeedItems } from "./rssParser.ts";
import type { NewsSourceProvider, RawNewsArticle, RssFeedItem } from "./types.ts";

const YLE_RSS_URL = "https://feeds.yle.fi/uutiset/v1/majorHeadlines/YLE_UUTISET.rss";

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
        const extracted = await this.extractArticle(item);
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

  private async extractArticle(item: RssFeedItem): Promise<RawNewsArticle | null> {
    const html = await fetchPublisherText(item.link);
    const $ = cheerio.load(html);

    const paragraphs: string[] = [];
    const leadCandidate = cleanFinnishText(
      $("p.yle__article__lead, [class*='article__lead']").first().text()
    );

    $("p.yle__article__paragraph").each((_, el) => {
      const text = cleanFinnishText($(el).text());
      if (text.length >= 25 && !text.startsWith("Lue lisää")) {
        paragraphs.push(text);
      }
    });

    if (paragraphs.length < 3) {
      $("article p").each((_, el) => {
        const text = cleanFinnishText($(el).text());
        if (text.length >= 30 && !paragraphs.includes(text)) {
          paragraphs.push(text);
        }
      });
    }

    const leadFi = leadCandidate || item.description || paragraphs[0] || item.title;
    const deduped = paragraphs.filter((p) => p !== leadFi).slice(0, 4);
    if (deduped.length === 0 && item.description) {
      deduped.push(item.description);
    }
    if (deduped.length < 2) {
      return null;
    }

    const body = [leadFi, ...deduped.filter((p) => p !== leadFi)].slice(0, 5);
    const contentHash = hashContent(`${item.guid}::${item.title}::${body.join("\n")}`);

    return {
      guid: item.guid,
      contentHash,
      sourceId: this.id,
      source: this.displayName,
      section: item.category || "Uutiset",
      titleFi: item.title,
      url: item.link.split("?")[0],
      publishedAt: item.pubDate,
      leadFi,
      paragraphs: body,
    };
  }
}
