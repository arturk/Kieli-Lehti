import type { AnalyzedArticle } from "../src/types/linguistics.ts";

export interface SitemapArticleEntry {
  id: string;
  publishedAt: string;
  analyzedAt: string;
}

export const SITEMAP_PAGE_SIZE = 10000;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /internal/",
    "",
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    "",
  ].join("\n");
}

function toIsoDate(rawDate: string | undefined): string | null {
  if (!rawDate) return null;
  const parsed = Date.parse(rawDate);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

export function buildSitemapIndexXml(
  origin: string,
  totalArticles: number,
  latestModified?: string
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const totalPages = Math.max(1, Math.ceil(totalArticles / SITEMAP_PAGE_SIZE));
  const lastmod = toIsoDate(latestModified);

  const sitemaps: string[] = [];
  for (let page = 1; page <= totalPages; page += 1) {
    const loc = escapeXml(`${cleanOrigin}/sitemap-${page}.xml`);
    sitemaps.push(
      [
        "  <sitemap>",
        `    <loc>${loc}</loc>`,
        ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        "  </sitemap>",
      ].join("\n")
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemaps,
    "</sitemapindex>",
    "",
  ].join("\n");
}

export function buildSitemapUrlsetXml(
  origin: string,
  entries: SitemapArticleEntry[],
  options?: { includeHome?: boolean; homeLastMod?: string }
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const urls: string[] = [];

  if (options?.includeHome !== false) {
    const homeLastMod =
      toIsoDate(options?.homeLastMod) ??
      toIsoDate(entries[0]?.analyzedAt || entries[0]?.publishedAt);
    urls.push(
      [
        "  <url>",
        `    <loc>${escapeXml(`${cleanOrigin}/`)}</loc>`,
        ...(homeLastMod ? [`    <lastmod>${escapeXml(homeLastMod)}</lastmod>`] : []),
        "    <changefreq>hourly</changefreq>",
        "    <priority>1.0</priority>",
        "  </url>",
      ].join("\n")
    );
  }

  for (const entry of entries) {
    const articleUrl = `${cleanOrigin}/?article=${encodeURIComponent(entry.id)}&view=reader`;
    const lastmod = toIsoDate(entry.analyzedAt || entry.publishedAt);
    urls.push(
      [
        "  <url>",
        `    <loc>${escapeXml(articleUrl)}</loc>`,
        ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        "    <changefreq>weekly</changefreq>",
        "    <priority>0.8</priority>",
        "  </url>",
      ].join("\n")
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

export function buildJsonLdForPage(
  canonicalUrl: string,
  article?: AnalyzedArticle
): Record<string, unknown> {
  if (article) {
    return {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.titleFi,
      description: article.leadFi,
      inLanguage: "fi",
      url: canonicalUrl,
      datePublished: toIsoDate(article.publishedAt) ?? article.publishedAt,
      dateModified:
        toIsoDate(article.analyzedAt || article.publishedAt) ??
        article.publishedAt,
      isBasedOn: article.url,
      author: {
        "@type": "Organization",
        name: article.source,
      },
      publisher: {
        "@type": "Organization",
        name: "Kieli & Lehti",
      },
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Kieli & Lehti",
    url: canonicalUrl,
    applicationCategory: "EducationalApplication",
    operatingSystem: "All",
    inLanguage: ["fi", "en", "ru"],
    description:
      "Read daily Yle and Ilta-Sanomat Finnish news with English and Russian translations, interactive grammar notes, and contextual article glossaries.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}
