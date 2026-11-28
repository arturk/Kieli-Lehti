import * as cheerio from "cheerio";
import {
  cleanFinnishText,
  fetchPublisherText,
  hashContent,
} from "../utils/http.ts";
import { parseRssFeedItems } from "./rssParser.ts";
import type { NewsSourceProvider, RawNewsArticle, RssFeedItem } from "./types.ts";

const IS_RSS_URLS = [
  "https://www.is.fi/rss/tuoreimmat.xml",
  "https://www.is.fi/rss/uutiset.xml",
];

function extractCrumbsText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.content === "string") return obj.content;
  if (Array.isArray(obj.crumbs)) return obj.crumbs.map(extractCrumbsText).join("");
  if (Array.isArray(obj.children)) return obj.children.map(extractCrumbsText).join("");
  return "";
}

export class IltaSanomatSourceAdapter implements NewsSourceProvider {
  public readonly id = "iltasanomat" as const;
  public readonly displayName = "Ilta-Sanomat" as const;

  public async fetchNewArticles(
    limit: number,
    knownGuids: ReadonlySet<string> = new Set()
  ): Promise<RawNewsArticle[]> {
    let items: RssFeedItem[] = [];
    let lastErr: unknown;

    for (const url of IS_RSS_URLS) {
      try {
        const xml = await fetchPublisherText(url);
        items = parseRssFeedItems(xml);
        if (items.length > 0) break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (items.length === 0 && lastErr) {
      throw lastErr;
    }

    const results: RawNewsArticle[] = [];
    let inspectedValidSlots = 0;

    for (const item of items.slice(0, 30)) {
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
        // Skip individual blocked/video-only item
      }
    }

    return results;
  }

  private async extractArticle(item: RssFeedItem): Promise<RawNewsArticle | null> {
    const html = await fetchPublisherText(item.link);
    const $ = cheerio.load(html);
    const nextDataRaw = $("#__NEXT_DATA__").html();

    const paragraphs: string[] = [];
    let leadFi = item.description;
    let section = item.category || "Uutiset";

    if (nextDataRaw) {
      try {
        const parsed = JSON.parse(nextDataRaw) as {
          props?: {
            pageProps?: {
              page?: {
                assetData?: {
                  paidType?: string;
                  showPaywall?: boolean;
                  ingress?: string;
                  nodeTitle?: string;
                  splitBody?: Array<Record<string, unknown>>;
                };
              };
            };
          };
        };

        const asset = parsed.props?.pageProps?.page?.assetData;
        if (asset) {
          if (asset.showPaywall || (asset.paidType && asset.paidType !== "free")) {
            return null;
          }
          if (asset.nodeTitle) {
            section = cleanFinnishText(asset.nodeTitle);
          }
          if (asset.ingress) {
            leadFi = cleanFinnishText(asset.ingress);
          }
          if (Array.isArray(asset.splitBody)) {
            for (const block of asset.splitBody) {
              if (block.type === "paragraph") {
                const text = cleanFinnishText(extractCrumbsText(block));
                if (text.length >= 25 && !text.startsWith("Lue lisää")) {
                  paragraphs.push(text);
                }
              }
            }
          }
        }
      } catch {
        // Fallback to DOM extraction below
      }
    }

    if (paragraphs.length < 2) {
      $("article p, .article-body p").each((_, el) => {
        const text = cleanFinnishText($(el).text());
        if (text.length >= 30 && !paragraphs.includes(text)) {
          paragraphs.push(text);
        }
      });
    }

    if (paragraphs.length < 2) {
      return null;
    }

    const finalLead = leadFi || paragraphs[0] || item.title;
    const body = [finalLead, ...paragraphs.filter((p) => p !== finalLead)].slice(0, 5);
    const contentHash = hashContent(`${item.guid}::${item.title}::${body.join("\n")}`);

    return {
      guid: item.guid,
      contentHash,
      sourceId: this.id,
      source: this.displayName,
      section,
      titleFi: item.title,
      url: item.link,
      publishedAt: item.pubDate,
      leadFi: finalLead,
      paragraphs: body,
    };
  }
}
