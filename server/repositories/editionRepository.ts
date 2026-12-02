import fs from "node:fs/promises";
import path from "node:path";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type ArticleSummary,
  type EditionIndex,
} from "../../src/types/linguistics.ts";
import { sanitizeArticleDocument } from "../../src/utils/articleSchema.ts";
import { serverConfig } from "../config/env.ts";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAFE_ARTICLE_ID_REGEX = /^[a-z0-9_-]{4,80}$/;
const SAFE_ARTICLE_FILE_REGEX = /^[a-z0-9_-]{4,80}\.json$/;

export function isArticleExpired(
  publishedAt: string,
  analyzedAt?: string,
  retentionDays = serverConfig.retentionDays,
  nowMs = Date.now()
): boolean {
  if (retentionDays <= 0) return false;
  const cutoffMs = nowMs - retentionDays * MS_PER_DAY;
  const dateStr = publishedAt || analyzedAt || "";
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return false;
  return parsed < cutoffMs;
}

export function sanitizeArticleId(rawId: string): string {
  const normalized = rawId.toLowerCase();
  if (!SAFE_ARTICLE_ID_REGEX.test(normalized)) {
    throw new Error("Invalid article identifier.");
  }
  return normalized;
}

export function toArticleFileName(articleId: string): string {
  return `${sanitizeArticleId(articleId)}.json`;
}

export function toArticleSummary(
  article: AnalyzedArticle,
  fileName: string
): ArticleSummary {
  const annotationCount = article.sentences.reduce(
    (sum, s) => sum + s.grammarAnnotations.length,
    0
  );

  return {
    id: article.id,
    guid: article.guid,
    file: fileName,
    languageSignature: article.languageSignature,
    source: article.source,
    section: article.section,
    titleFi: article.titleFi,
    titleTranslations: article.titleTranslations,
    url: article.url,
    publishedAt: article.publishedAt,
    analyzedAt: article.analyzedAt,
    leadFi: article.leadFi,
    readingMinutes: article.readingMinutes,
    sentenceCount: article.sentences.length,
    annotationCount,
    vocabularyCount: article.vocabulary.length,
  };
}

export function sortArticleSummariesNewestFirst(
  summaries: ArticleSummary[]
): ArticleSummary[] {
  return [...summaries].sort((a, b) => {
    const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
    const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
    return tB - tA;
  });
}

export function buildEditionIndex(
  entries: Iterable<{ article: AnalyzedArticle; file: string }>,
  retentionDays = serverConfig.retentionDays
): EditionIndex {
  const summaries: ArticleSummary[] = [];
  for (const { article, file } of entries) {
    summaries.push(toArticleSummary(article, file || toArticleFileName(article.id)));
  }
  return {
    updatedAt: new Date().toISOString(),
    retentionDays,
    languageSignature: LANGUAGE_SIGNATURE,
    items: sortArticleSummariesNewestFirst(summaries),
  };
}

export class EditionRepository {
  private readonly articlesDir: string;
  private readonly indexFile: string;

  public constructor(
    articlesDir = serverConfig.articlesDir,
    indexFile = serverConfig.indexFile
  ) {
    this.articlesDir = path.resolve(articlesDir);
    this.indexFile = path.resolve(indexFile);
  }

  public resolveConfinedArticlePath(fileName: string): string {
    if (!SAFE_ARTICLE_FILE_REGEX.test(fileName)) {
      throw new Error(`Rejected unsafe article filename: ${fileName}`);
    }
    const resolved = path.resolve(this.articlesDir, fileName);
    if (!resolved.startsWith(this.articlesDir + path.sep)) {
      throw new Error("Path traversal attempt blocked.");
    }
    return resolved;
  }

  public async ensureDirs(): Promise<void> {
    await fs.mkdir(this.articlesDir, { recursive: true });
  }

  public async listArticleFiles(): Promise<string[]> {
    try {
      const entries = await fs.readdir(this.articlesDir, { withFileTypes: true });
      return entries
        .filter((e) => e.isFile() && SAFE_ARTICLE_FILE_REGEX.test(e.name))
        .map((e) => e.name);
    } catch {
      return [];
    }
  }

  public async readArticleFile(fileName: string): Promise<AnalyzedArticle | null> {
    try {
      const safePath = this.resolveConfinedArticlePath(fileName);
      const raw = await fs.readFile(safePath, "utf8");
      const parsed = JSON.parse(raw) as AnalyzedArticle;
      if (
        !parsed ||
        typeof parsed.id !== "string" ||
        parsed.languageSignature !== LANGUAGE_SIGNATURE ||
        !Array.isArray(parsed.sentences)
      ) {
        return null;
      }
      const { article, warnings } = sanitizeArticleDocument(parsed);
      if (warnings.length > 0) {
        console.warn(`[EditionRepository] ${fileName}: ${warnings.join("; ")}`);
      }
      return article;
    } catch {
      return null;
    }
  }

  public async readArticleById(articleId: string): Promise<AnalyzedArticle | null> {
    const fileName = toArticleFileName(articleId);
    return this.readArticleFile(fileName);
  }

  public async writeArticle(article: AnalyzedArticle): Promise<string> {
    await this.ensureDirs();
    const fileName = toArticleFileName(article.id);
    const { article: sanitized, warnings } = sanitizeArticleDocument(article);
    if (warnings.length > 0) {
      console.warn(
        `[EditionRepository] Sanitized ${fileName} before write: ${warnings.join("; ")}`
      );
    }
    const safePath = this.resolveConfinedArticlePath(fileName);
    const tempPath = `${safePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(sanitized, null, 2), "utf8");
    await fs.rename(tempPath, safePath);
    return fileName;
  }

  public async deleteArticleFile(fileName: string): Promise<void> {
    const safePath = this.resolveConfinedArticlePath(fileName);
    await fs.unlink(safePath);
  }

  public async readIndex(): Promise<EditionIndex | null> {
    try {
      const raw = await fs.readFile(this.indexFile, "utf8");
      const parsed = JSON.parse(raw) as EditionIndex;
      if (!parsed || !Array.isArray(parsed.items)) {
        return null;
      }
      const effectiveRetention =
        serverConfig.retentionDays <= 0
          ? 0
          : typeof parsed.retentionDays === "number"
            ? parsed.retentionDays
            : serverConfig.retentionDays;

      const activeItems = parsed.items
        .filter(
          (item) =>
            item.languageSignature === LANGUAGE_SIGNATURE &&
            SAFE_ARTICLE_FILE_REGEX.test(item.file) &&
            !isArticleExpired(item.publishedAt, item.analyzedAt, effectiveRetention)
        )
        .sort((a, b) => {
          const tA = Date.parse(a.publishedAt || a.analyzedAt || "") || 0;
          const tB = Date.parse(b.publishedAt || b.analyzedAt || "") || 0;
          return tB - tA;
        });

      return {
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        retentionDays: effectiveRetention,
        languageSignature: parsed.languageSignature || LANGUAGE_SIGNATURE,
        items: activeItems,
      };
    } catch {
      return null;
    }
  }

  public async writeIndex(index: EditionIndex): Promise<void> {
    await this.ensureDirs();
    const tempPath = `${this.indexFile}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(index, null, 2), "utf8");
    await fs.rename(tempPath, this.indexFile);
  }
}
