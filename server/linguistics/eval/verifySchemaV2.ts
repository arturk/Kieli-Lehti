import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {
  LANGUAGE_SIGNATURE,
  type AnalyzedArticle,
  type AnalyzedToken,
  type EditionIndex,
} from "../../../src/types/linguistics.ts";
import {
  getArticleSchemaVersion,
  reconstructFinnishSentenceText,
  sanitizeArticleDocument,
  validateArticleAnalysis,
} from "../../../src/utils/articleSchema.ts";
import {
  EditionRepository,
  toArticleSummary,
} from "../../repositories/editionRepository.ts";

function findTokenSpans(
  sentenceText: string,
  specs: Array<{
    id: string;
    text: string;
    occurrence?: number;
    candidates: AnalyzedToken["candidates"];
  }>
): AnalyzedToken[] {
  return specs.map((spec) => {
    const targetOccurrence = spec.occurrence ?? 0;
    let searchFrom = 0;
    let foundAt = -1;
    for (let i = 0; i <= targetOccurrence; i += 1) {
      foundAt = sentenceText.indexOf(spec.text, searchFrom);
      assert.notEqual(
        foundAt,
        -1,
        `Token "${spec.text}" occurrence ${targetOccurrence} not found in "${sentenceText}"`
      );
      searchFrom = foundAt + spec.text.length;
    }
    const start = foundAt;
    const end = foundAt + spec.text.length;
    assert.equal(sentenceText.slice(start, end), spec.text);
    return {
      id: spec.id,
      text: spec.text,
      span: { start, end },
      candidates: spec.candidates,
    };
  });
}

function buildSyntheticV2Article(): AnalyzedArticle {
  const sent0Segments = [
    { text: "Hän näki, että " },
    { text: "Åke kävi AFP:n kanssa", spanId: "s1" },
    { text: " tänään ja hän jäi yöksi." },
  ];
  const sent1Segments = [
    { text: "Öljyä ja " },
    { text: "»päärynää»", spanId: "s1" },
    { text: " myytiin " },
    { text: "29+37=66", spanId: "s2" },
    { text: " euroa." },
  ];

  const sent0Id = "synthetic_v2_01-sent-0";
  const sent1Id = "synthetic_v2_01-sent-1";

  const sent0Text = sent0Segments.map((s) => s.text).join("");
  const sent1Text = sent1Segments.map((s) => s.text).join("");

  const sent0Tokens = findTokenSpans(sent0Text, [
    {
      id: "t0",
      text: "Hän",
      occurrence: 0,
      candidates: [
        {
          lemma: "hän",
          partOfSpeech: "PRON",
          features: { Case: "Nom", Number: "Sing", Person: "3" },
          confidence: 0.99,
        },
      ],
    },
    {
      id: "t1",
      text: "Åke",
      candidates: [
        {
          lemma: "Åke",
          partOfSpeech: "PROPN",
          features: { Case: "Nom", Number: "Sing" },
        },
      ],
    },
    {
      id: "t2",
      text: "AFP:n",
      candidates: [
        {
          lemma: "AFP",
          partOfSpeech: "PROPN",
          features: { Case: "Gen", Number: "Sing", Abbr: "Yes" },
        },
      ],
    },
    {
      id: "t3",
      text: "hän",
      occurrence: 0,
      candidates: [
        {
          lemma: "hän",
          partOfSpeech: "PRON",
          features: { Case: "Nom", Number: "Sing", Person: "3" },
        },
      ],
    },
    {
      id: "t4",
      text: "yöksi",
      candidates: [
        {
          lemma: "yö",
          partOfSpeech: "NOUN",
          features: { Case: "Tra", Number: "Sing" },
        },
      ],
    },
  ]);

  const sent1Tokens = findTokenSpans(sent1Text, [
    {
      id: "t0",
      text: "Öljyä",
      candidates: [
        {
          lemma: "öljy",
          partOfSpeech: "NOUN",
          features: { Case: "Par", Number: "Sing" },
        },
      ],
    },
    {
      id: "t1",
      text: "päärynää",
      candidates: [
        {
          lemma: "päärynä",
          partOfSpeech: "NOUN",
          features: { Case: "Par", Number: "Sing" },
        },
      ],
    },
  ]);

  return {
    schemaVersion: 2,
    id: "synthetic_v2_01",
    guid: "urn:test:synthetic_v2_01",
    contentHash: "hash-synthetic-v2-01",
    languageSignature: LANGUAGE_SIGNATURE,
    source: "Yle Uutiset",
    section: "Kotimaa",
    titleFi: "Åke ja AFP:n uutinen",
    titleTranslations: {
      en: "Åke and the AFP news item",
      ru: "Оке и новость AFP",
    },
    url: "https://yle.fi/a/synthetic-v2-01",
    publishedAt: "2026-12-01T08:00:00.000Z",
    analyzedAt: "2026-12-01T08:05:00.000Z",
    leadFi: sent0Text,
    leadTranslations: {
      en: "He saw that Åke visited with AFP today and stayed overnight.",
      ru: "Он увидел, что Оке зашёл сегодня с AFP и остался на ночь.",
    },
    readingMinutes: 1,
    sentences: [
      {
        id: sent0Id,
        paragraphIndex: 0,
        fiSegments: sent0Segments,
        translations: {
          en: [
            { text: "He saw that " },
            { text: "Åke visited with AFP", spanId: "s1" },
            { text: " today and he stayed overnight." },
          ],
          ru: [
            { text: "Он увидел, что " },
            { text: "Оке зашёл с AFP", spanId: "s1" },
            { text: " сегодня и остался на ночь." },
          ],
        },
        grammarAnnotations: [
          {
            spanId: "s1",
            category: "rection",
            label: "Postpositio + genetiivi",
            lemma: "kanssa + genetiivi",
            finnishFeature: "Åke kävi AFP:n kanssa",
            mappings: {
              en: "Åke visited with AFP",
              ru: "Оке зашёл с AFP",
            },
            explanations: {
              en: "The postposition kanssa uses the -n ending (genetiivi) on the abbreviation AFP:n. English puts 'with' before the name, while Finnish places kanssa after the genitive noun.",
              ru: "Послелог kanssa требует окончания -n (genetiivi) у аббревиатуры AFP:n. В русском предлог «с» стоит перед словом, а в финском kanssa ставится после родительного падежа.",
            },
            provenance: "rule-template",
            ruleId: "postposition-genitive",
            ruleVersion: "1.0.0",
            verificationStatus: "verified",
          },
        ],
      },
      {
        id: sent1Id,
        paragraphIndex: 1,
        fiSegments: sent1Segments,
        translations: {
          en: [
            { text: "Oil and " },
            { text: "pears", spanId: "s1" },
            { text: " were sold for " },
            { text: "29+37=66", spanId: "s2" },
            { text: " euros." },
          ],
          ru: [
            { text: "Масло и " },
            { text: "груши", spanId: "s1" },
            { text: " продали за " },
            { text: "29+37=66", spanId: "s2" },
            { text: " евро." },
          ],
        },
        grammarAnnotations: [
          {
            spanId: "s1",
            category: "case",
            label: "Partitiivi",
            lemma: "päärynä",
            finnishFeature: "»päärynää»",
            mappings: { en: "pears", ru: "груши" },
            explanations: {
              en: "The mass noun takes the -ä ending (partitiivi) for an uncounted amount. English uses a bare noun, while Finnish marks partial quantity with a case ending.",
              ru: "Слово принимает окончание -ä (partitiivi) для неисчисляемого количества. В отличие от русского именительного/винительного, финский отмечает неопределённый объём партитивом.",
            },
            provenance: "hybrid-verified",
            verificationStatus: "verified",
          },
          {
            spanId: "s2",
            category: "case",
            label: "Numerus",
            lemma: "66",
            finnishFeature: "29+37=66",
            mappings: { en: "29+37=66", ru: "29+37=66" },
            explanations: {
              en: "The numeral phrase names the exact total price (nominatiivi). Both languages keep the figures unchanged.",
              ru: "Числительное обозначает точную итоговую сумму (nominatiivi). В обоих языках числа остаются без изменений.",
            },
            provenance: "llm",
            verificationStatus: "unverified",
          },
        ],
      },
    ],
    vocabulary: [
      {
        id: "synthetic_v2_01-vocab-0",
        lemma: "yö",
        formInArticle: "yöksi",
        partOfSpeech: "substantiivi",
        morphologyNote: "translatiivi yks. (yö + -ksi)",
        glosses: { en: "for the night, overnight", ru: "на ночь" },
        contextFi: sent0Text,
        contextTranslations: {
          en: "He saw that Åke visited with AFP today and he stayed overnight.",
          ru: "Он увидел, что Оке зашёл сегодня с AFP и остался на ночь.",
        },
        provenance: "hybrid-verified",
        ruleId: "vocab-translative",
        ruleVersion: "1.0.0",
        verificationStatus: "verified",
      },
    ],
    analysis: {
      analyzer: { id: "synthetic-test-fst", version: "0.1.0" },
      ruleSetVersion: "fi-rules-1.0.0",
      sentences: [
        { sentenceId: sent0Id, tokens: sent0Tokens },
        { sentenceId: sent1Id, tokens: sent1Tokens },
      ],
    },
  };
}

async function verifyExistingArchiveV1(): Promise<number> {
  const repo = new EditionRepository();
  const files = await repo.listArticleFiles();
  assert.ok(files.length > 0, "Expected archived v1 articles in public/data/articles/");

  for (const fileName of files) {
    const article = await repo.readArticleFile(fileName);
    assert.ok(article, `Failed to read archived v1 article ${fileName}`);
    assert.equal(
      getArticleSchemaVersion(article),
      1,
      `Expected ${fileName} to default to schemaVersion 1`
    );
    const validation = validateArticleAnalysis(article);
    assert.equal(validation.valid, true, `Unexpected validation error on ${fileName}`);
    const sanitized = sanitizeArticleDocument(article);
    assert.equal(
      sanitized.warnings.length,
      0,
      `Unexpected sanitization warnings on ${fileName}: ${sanitized.warnings.join("; ")}`
    );
  }

  const index = await repo.readIndex();
  assert.ok(index && index.items.length > 0, "Expected valid public/data/index.json");
  return files.length;
}

async function verifyV2RoundTripAndCorruptFallbacks(): Promise<void> {
  const tmpRoot = path.resolve(
    process.cwd(),
    ".cache/eval/v2-schema-check"
  );
  const tmpArticlesDir = path.join(tmpRoot, "articles");
  const tmpIndexFile = path.join(tmpRoot, "index.json");

  await fs.rm(tmpRoot, { recursive: true, force: true });

  try {
    const repo = new EditionRepository(tmpArticlesDir, tmpIndexFile);
    const synthetic = buildSyntheticV2Article();

    // 1. Validate UTF-16 slices directly
    const preCheck = validateArticleAnalysis(synthetic);
    assert.equal(preCheck.valid, true, preCheck.errors.join("\n"));

    for (const sentAnalysis of synthetic.analysis!.sentences) {
      const sent = synthetic.sentences.find((s) => s.id === sentAnalysis.sentenceId)!;
      const sentenceText = reconstructFinnishSentenceText(sent);
      for (const token of sentAnalysis.tokens) {
        assert.equal(
          sentenceText.slice(token.span.start, token.span.end),
          token.text
        );
      }
    }

    // Check optional confidence is preserved only when supplied
    assert.equal(synthetic.analysis!.sentences[0].tokens[0].candidates[0].confidence, 0.99);
    assert.equal(synthetic.analysis!.sentences[0].tokens[1].candidates[0].confidence, undefined);

    // 2. Round-trip through EditionRepository
    const fileName = await repo.writeArticle(synthetic);
    const loaded = await repo.readArticleFile(fileName);
    assert.ok(loaded, "Expected synthetic v2 article to load from EditionRepository");
    assert.equal(getArticleSchemaVersion(loaded), 2);
    assert.deepEqual(loaded, synthetic);

    const summary = toArticleSummary(loaded, fileName);
    const indexPayload: EditionIndex = {
      updatedAt: "2026-12-01T08:10:00.000Z",
      retentionDays: 0,
      languageSignature: LANGUAGE_SIGNATURE,
      items: [summary],
    };
    await repo.writeIndex(indexPayload);
    const loadedIndex = await repo.readIndex();
    assert.ok(loadedIndex && loadedIndex.items.length === 1);
    assert.equal(loadedIndex.items[0].id, synthetic.id);

    // 3. Corrupted offsets & malformed analysis fallback
    const badOffsetArticle: AnalyzedArticle = structuredClone(synthetic);
    badOffsetArticle.id = "corrupt_v2_01";
    badOffsetArticle.analysis!.sentences[0].tokens[1].span.end += 2; // mismatch "Åke" -> "Åke k"

    const badValidation = validateArticleAnalysis(badOffsetArticle);
    assert.equal(badValidation.valid, false);
    assert.ok(
      badValidation.errors.some((e) => e.includes("UTF-16 [start, end)")),
      `Expected UTF-16 span error, got: ${badValidation.errors.join("; ")}`
    );

    const badFileName = "corrupt_v2_01.json";
    await fs.writeFile(
      path.join(tmpArticlesDir, badFileName),
      JSON.stringify(badOffsetArticle, null, 2),
      "utf8"
    );

    const originalWarn = console.warn;
    const capturedWarnings: string[] = [];
    console.warn = (...args: unknown[]) => {
      capturedWarnings.push(args.map(String).join(" "));
    };
    let recovered: AnalyzedArticle | null = null;
    try {
      recovered = await repo.readArticleFile(badFileName);
    } finally {
      console.warn = originalWarn;
    }

    assert.ok(recovered, "Corrupted analysis must NOT fail article loading");
    assert.equal(recovered.analysis, undefined, "Malformed analysis block must be stripped");
    assert.equal(recovered.id, "corrupt_v2_01");
    assert.equal(recovered.sentences.length, 2);
    assert.equal(recovered.sentences[0].fiSegments[1].spanId, "s1");
    assert.equal(recovered.vocabulary.length, 1);
    assert.ok(
      capturedWarnings.some((w) => w.includes("Stripped malformed optional analysis block")),
      "Expected EditionRepository warning when stripping corrupted analysis"
    );

    // 4. Out-of-bounds, negative start, unknown sentenceId, bad confidence, bad provenance
    const multiBad: AnalyzedArticle = structuredClone(synthetic);
    multiBad.analysis!.sentences[0].tokens[0].span = { start: -1, end: 3 };
    multiBad.analysis!.sentences[1].tokens[0].span = { start: 2, end: 9999 };
    multiBad.analysis!.sentences[0].tokens[0].candidates[0].confidence = 1.5;
    multiBad.analysis!.sentences.push({
      sentenceId: "non-existent-sent",
      tokens: [],
    });
    // @ts-expect-error testing runtime tolerance for invalid provenance
    multiBad.sentences[0].grammarAnnotations[0].provenance = "bogus-source";

    const multiSanitized = sanitizeArticleDocument(multiBad);
    assert.equal(multiSanitized.article.analysis, undefined);
    assert.equal(
      multiSanitized.article.sentences[0].grammarAnnotations[0].provenance,
      undefined
    );
    assert.ok(multiSanitized.warnings.length >= 2);
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
}

async function main() {
  const v1Count = await verifyExistingArchiveV1();
  await verifyV2RoundTripAndCorruptFallbacks();
  console.log(
    `US-002 schema v2 verification passed: ${v1Count} archived v1 articles validated, synthetic v2 round-trip + UTF-16 slice + corrupt-offset fallback passed.`
  );
}

main().catch((err) => {
  console.error("US-002 schema v2 verification failed:", err);
  process.exit(1);
});
