import type { NewsSourceId } from "../../src/types/linguistics.ts";
import { IltaSanomatSourceAdapter } from "./iltaSanomatAdapter.ts";
import type { NewsSourceProvider, RawNewsArticle } from "./types.ts";
import { YleSourceAdapter } from "./yleAdapter.ts";

export class NewsSourceFactory {
  private static readonly registry = new Map<NewsSourceId, NewsSourceProvider>([
    ["yle", new YleSourceAdapter()],
    ["iltasanomat", new IltaSanomatSourceAdapter()],
  ]);

  public static getProvider(id: NewsSourceId): NewsSourceProvider {
    const provider = this.registry.get(id);
    if (!provider) {
      throw new Error(`Unsupported news source provider: ${id}`);
    }
    return provider;
  }

  public static getAllProviders(): NewsSourceProvider[] {
    return Array.from(this.registry.values());
  }

  public static async fetchNewFromAllSources(
    perSourceLimit: number,
    knownGuids: ReadonlySet<string> = new Set()
  ): Promise<RawNewsArticle[]> {
    const providers = this.getAllProviders();
    const settled = await Promise.allSettled(
      providers.map((provider) =>
        provider.fetchNewArticles(perSourceLimit, knownGuids)
      )
    );

    const perProviderLists: RawNewsArticle[][] = [];
    for (let i = 0; i < settled.length; i += 1) {
      const outcome = settled[i];
      if (outcome.status === "fulfilled") {
        perProviderLists.push(outcome.value);
      } else {
        const reasonMsg =
          outcome.reason instanceof Error
            ? outcome.reason.message
            : String(outcome.reason);
        console.warn(
          `Source ${providers[i].displayName} skipped due to fetch error:`,
          reasonMsg
        );
      }
    }

    const collected: RawNewsArticle[] = [];
    const maxLen = Math.max(0, ...perProviderLists.map((list) => list.length));
    for (let idx = 0; idx < maxLen; idx += 1) {
      for (const list of perProviderLists) {
        if (idx < list.length) {
          collected.push(list[idx]);
        }
      }
    }

    return collected;
  }

  public static async fetchArticleBySourceUrl(
    sourceId: NewsSourceId,
    seed: import("./types.ts").RssFeedItem
  ): Promise<RawNewsArticle | null> {
    const provider = this.getProvider(sourceId);
    if (!provider.fetchArticleFromUrl) {
      return null;
    }
    return provider.fetchArticleFromUrl(seed);
  }
}
