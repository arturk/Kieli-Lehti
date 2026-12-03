import * as cheerio from "cheerio";
import {
  cleanFinnishText,
  fetchPublisherText,
  hashContent,
} from "../utils/http.ts";
import {
  appendParagraphIfValid,
  buildArticleBodyParagraphs,
} from "./articleTextUtils.ts";
import { parseRssFeedItems } from "./rssParser.ts";
import type { NewsSourceProvider, RawNewsArticle, RssFeedItem } from "./types.ts";

const IS_RSS_URLS = [
  "https://www.is.fi/rss/tuoreimmat.xml",
  "https://www.is.fi/rss/uutiset.xml",
];

const SKIPPED_SPLIT_BODY_TYPES = new Set([
  "articleadplaceholder",
  "img",
  "iframe",
  "summary",
  "relatedArticles",
  "embed",
  "video",
  "newsletter",
  "ad",
  "blockquote",
  "factbox",
  "list",
]);

function extractCrumbsText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.content === "string") return obj.content;
  if (Array.isArray(obj.crumbs)) return obj.crumbs.map(extractCrumbsText).join("");
  if (Array.isArray(obj.children)) return obj.children.map(extractCrumbsText).join("");
  return "";
}

function isShortOrAllCapsHeading(heading: string): boolean {
  const words = heading.split(/\s+/).filter(Boolean);
  const hasLowercase = /[a-zåäö]/.test(heading);
  return words.length <= 2 || !hasLowercase;
}

function collectSplitBodyParagraphs(
  blocks: ReadonlyArray<Record<string, unknown>>,
  output: string[]
): void {
  let pendingPrefixHeading = "";

  const pushText = (rawText: string) => {
    const cleaned = cleanFinnishText(rawText);
    if (!cleaned) return;
    if (pendingPrefixHeading) {
      const combined = `${pendingPrefixHeading}: ${cleaned}`;
      pendingPrefixHeading = "";
      appendParagraphIfValid(output, combined, 4);
      return;
    }
    appendParagraphIfValid(output, cleaned, 4);
  };

  for (const block of blocks) {
    const type = typeof block.type === "string" ? block.type : "";
    if (type === "blockquote" || type === "factbox" || type === "list") {
      pendingPrefixHeading = "";
      continue;
    }
    if (!type || SKIPPED_SPLIT_BODY_TYPES.has(type)) {
      continue;
    }

    if (type === "paragraph") {
      pushText(extractCrumbsText(block));
      continue;
    }

    if (type === "heading") {
      const heading = cleanFinnishText(
        typeof block.content === "string" ? block.content : extractCrumbsText(block)
      );
      if (!heading) continue;
      if (isShortOrAllCapsHeading(heading)) {
        pendingPrefixHeading = heading;
      } else {
        pendingPrefixHeading = "";
        appendParagraphIfValid(output, heading, 4);
      }
    }
  }
}

export function extractIltaSanomatArticleFromHtml(
  html: string,
  item: RssFeedItem
): RawNewsArticle | null {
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
          collectSplitBodyParagraphs(asset.splitBody, paragraphs);
        }
      }
    } catch {
      // Fallback to DOM extraction below
    }
  }

  if (paragraphs.length < 2) {
    $("article p, .article-body p").each((_, el) => {
      const node = $(el);
      if (node.closest("aside, blockquote, ul, ol").length > 0) return;
      appendParagraphIfValid(paragraphs, node.text(), 15);
    });
  }

  if (paragraphs.length < 2) {
    return null;
  }

  const finalLead = leadFi || paragraphs[0] || item.title;
  const body = buildArticleBodyParagraphs(finalLead, paragraphs);
  const contentHash = hashContent(`${item.guid}::${item.title}::${body.join("\n")}`);

  return {
    guid: item.guid,
    contentHash,
    sourceId: "iltasanomat",
    source: "Ilta-Sanomat",
    section,
    titleFi: item.title,
    url: item.link.split("?")[0],
    publishedAt: item.pubDate,
    leadFi: finalLead,
    paragraphs: body,
  };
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
        const extracted = await this.fetchArticleFromUrl(item);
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

  public async fetchArticleFromUrl(item: RssFeedItem): Promise<RawNewsArticle | null> {
    const html = await fetchPublisherText(item.link);
    return extractIltaSanomatArticleFromHtml(html, item);
  }
}
