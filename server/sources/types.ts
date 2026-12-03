import type { NewsSource, NewsSourceId } from "../../src/types/linguistics.ts";

export interface RawNewsArticle {
  guid: string;
  contentHash: string;
  sourceId: NewsSourceId;
  source: NewsSource;
  section: string;
  titleFi: string;
  url: string;
  publishedAt: string;
  leadFi: string;
  paragraphs: string[];
}

export interface RssFeedItem {
  guid: string;
  title: string;
  link: string;
  description: string;
  pubDate: string;
  timestamp: number;
  category: string;
}

export interface NewsSourceProvider {
  readonly id: NewsSourceId;
  readonly displayName: NewsSource;
  fetchNewArticles(
    limit: number,
    knownGuids?: ReadonlySet<string>
  ): Promise<RawNewsArticle[]>;
  fetchArticleFromUrl?(seed: RssFeedItem): Promise<RawNewsArticle | null>;
}
