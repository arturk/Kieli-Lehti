import * as cheerio from "cheerio";
import { cleanFinnishText } from "../utils/http.ts";
import type { RssFeedItem } from "./types.ts";

export function parseRssFeedItems(xml: string): RssFeedItem[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items: RssFeedItem[] = [];

  $("item").each((_, el) => {
    const node = $(el);
    const title = cleanFinnishText(node.find("title").first().text());
    const link = node.find("link").first().text().trim();
    const guid = node.find("guid").first().text().trim() || link;
    const description = cleanFinnishText(node.find("description").first().text());
    const pubDate = node.find("pubDate").first().text().trim();
    const category = cleanFinnishText(node.find("category").first().text()) || "Uutiset";

    if (!title || !link) return;
    const parsedTime = Date.parse(pubDate);
    items.push({
      guid,
      title,
      link,
      description,
      pubDate: Number.isNaN(parsedTime)
        ? new Date().toISOString()
        : new Date(parsedTime).toISOString(),
      timestamp: Number.isNaN(parsedTime) ? 0 : parsedTime,
      category,
    });
  });

  return items.sort((a, b) => b.timestamp - a.timestamp);
}
