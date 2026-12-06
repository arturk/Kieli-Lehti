import assert from "node:assert/strict";
import type { EditionPageResponse } from "../../../src/types/archiveApi.ts";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
} from "../../../src/types/linguistics.ts";
import {
  getArticleSchemaVersion,
  sanitizeArticleDocument,
  validateArticleAnalysis,
} from "../../../src/utils/articleSchema.ts";
import { hasEditionChanged } from "../../../src/utils/editionFreshness.ts";
import { resolveGrammarScopesForAnnotation } from "../../../src/utils/grammarScopeResolver.ts";
import {
  computeEditionEtag,
  EDITION_CACHE_CONTROL,
  matchesIfNoneMatch,
} from "../../../worker/editionCache.ts";
import { cloudflarePublisher } from "../../repositories/cloudflarePublisher.ts";
import { EditionRepository } from "../../repositories/editionRepository.ts";

export async function verifyEditionCacheAndFreshness(): Promise<void> {
  assert.ok(EDITION_CACHE_CONTROL.includes("max-age=0"));
  assert.ok(EDITION_CACHE_CONTROL.includes("must-revalidate"));
  assert.ok(EDITION_CACHE_CONTROL.includes("s-maxage=86400"));

  const sampleEdition: EditionPageResponse = {
    updatedAt: "2026-12-04T09:00:00.000Z",
    retentionDays: 14,
    languageSignature: LANGUAGE_SIGNATURE,
    page: 1,
    limit: 10,
    totalItems: 1,
    totalPages: 1,
    sourceCounts: {
      all: 1,
      "Yle Uutiset": 1,
      "Ilta-Sanomat": 0,
    },
    items: [
      {
        id: "art-1",
        guid: "guid-1",
        file: "art-1.json",
        contentHash: "hash-1",
        revision: "rev-1",
        languageSignature: LANGUAGE_SIGNATURE,
        source: "Yle Uutiset",
        section: "Kotimaa",
        titleFi: "Ensimmäinen uutinen",
        titleTranslations: { en: "First story", ru: "Первая новость" },
        url: "https://yle.fi/a/1",
        publishedAt: "2026-12-04T08:00:00.000Z",
        analyzedAt: "2026-12-04T08:05:00.000Z",
        leadFi: "Johtolause",
        readingMinutes: 2,
        sentenceCount: 5,
        annotationCount: 6,
        vocabularyCount: 4,
      },
    ],
  };

  const etagA = await computeEditionEtag(sampleEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "",
  });
  const etagASame = await computeEditionEtag(sampleEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "   ",
  });
  assert.equal(etagA, etagASame);

  const updatedEdition: EditionPageResponse = {
    ...sampleEdition,
    updatedAt: "2026-12-04T10:00:00.000Z",
    totalItems: 2,
    sourceCounts: {
      all: 2,
      "Yle Uutiset": 2,
      "Ilta-Sanomat": 0,
    },
    items: [
      {
        ...sampleEdition.items[0],
        id: "art-2",
        guid: "guid-2",
        revision: "rev-2",
      },
      ...sampleEdition.items,
    ],
  };
  const etagB = await computeEditionEtag(updatedEdition, {
    page: 1,
    limit: 10,
    source: "all",
    q: "",
  });
  assert.notEqual(etagA, etagB);

  assert.equal(matchesIfNoneMatch(etagA, etagA), true);
  assert.equal(matchesIfNoneMatch(`W/${etagA}`, etagA), true);
  assert.equal(matchesIfNoneMatch(`"other", ${etagA}`, etagA), true);
  assert.equal(matchesIfNoneMatch("*", etagA), true);
  assert.equal(matchesIfNoneMatch(etagB, etagA), false);
  assert.equal(matchesIfNoneMatch(null, etagA), false);

  assert.equal(hasEditionChanged(null, sampleEdition), true);
  assert.equal(hasEditionChanged(sampleEdition, { ...sampleEdition }), false);
  assert.equal(hasEditionChanged(sampleEdition, updatedEdition), true);
}

export async function verifyLiveArchiveCoverage(): Promise<void> {
  const repo = new EditionRepository();
  const files = await repo.listArticleFiles();

  let sourceLabel = "local archive";
  const articles: AnalyzedArticle[] = [];

  if (files.length > 0) {
    for (const fileName of files) {
      const article = await repo.readArticleFile(fileName);
      assert.ok(article, `Failed to load ${fileName}`);
      articles.push(article);
    }
    const index = await repo.readIndex();
    assert.ok(index && index.items.length > 0, "Expected valid index.json");
  } else if (cloudflarePublisher.isConfigured()) {
    sourceLabel = "Cloudflare D1";
    const remote = await cloudflarePublisher.fetchLatestArticles(30);
    assert.ok(remote.length > 0, "Expected archived articles in Cloudflare D1");
    articles.push(...remote);
  } else {
    console.log(
      "Archive check skipped: no local public/data/articles/ files and Cloudflare credentials not configured (catalog & synthetic checks passed)."
    );
    return;
  }

  let totalAnnotations = 0;
  let matchedAnnotations = 0;
  let multiRuleAnnotations = 0;

  for (const article of articles) {
    const schemaVersion = getArticleSchemaVersion(article);
    assert.ok(schemaVersion === 1 || schemaVersion === 2);

    const validation = validateArticleAnalysis(article);
    assert.equal(validation.valid, true, `Validation failed on ${article.id}`);
    const sanitized = sanitizeArticleDocument(article);
    assert.equal(
      sanitized.warnings.length,
      0,
      `Sanitize warnings on ${article.id}: ${sanitized.warnings.join("; ")}`
    );

    for (const sent of article.sentences) {
      for (const ann of sent.grammarAnnotations) {
        totalAnnotations += 1;
        const matches = resolveGrammarScopesForAnnotation(ann);
        if (matches.length > 0) matchedAnnotations += 1;
        if (matches.length > 1) multiRuleAnnotations += 1;
      }
    }
  }

  const coveragePct =
    totalAnnotations > 0
      ? ((matchedAnnotations / totalAnnotations) * 100).toFixed(1)
      : "0.0";
  assert.ok(
    matchedAnnotations / Math.max(1, totalAnnotations) >= 0.85,
    `Expected >=85% archive static-rule coverage, got ${coveragePct}%`
  );

  console.log(
    `Archive verification passed (${sourceLabel}): ${articles.length} articles, ${matchedAnnotations}/${totalAnnotations} (${coveragePct}%) annotations mapped to static scope rules (${multiRuleAnnotations} multi-rule compound entries).`
  );
}
