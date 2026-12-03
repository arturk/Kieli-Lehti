import type {
  AnalyzedArticle,
  ArticleSummary,
  NewsSource,
} from "./linguistics";

export type EditionSourceFilter = "all" | NewsSource;

export interface EditionSourceCounts {
  all: number;
  "Yle Uutiset": number;
  "Ilta-Sanomat": number;
}

export interface EditionPageResponse {
  updatedAt: string;
  retentionDays: number;
  languageSignature: string;
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  sourceCounts: EditionSourceCounts;
  items: ArticleSummary[];
}

export interface InitialHydrationPayload {
  edition?: EditionPageResponse;
  article?: AnalyzedArticle;
  requestedArticleId?: string;
}
