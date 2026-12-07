export type AppView = "edition" | "reader" | "lexicon" | "flashcards";

export interface RouteParams {
  view: AppView;
  articleId: string;
}
