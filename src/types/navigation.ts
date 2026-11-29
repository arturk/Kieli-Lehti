export type AppView = "edition" | "reader" | "lexicon";

export interface RouteParams {
  view: AppView;
  articleId: string;
}
