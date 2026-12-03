import {
  TARGET_LANGUAGES,
  type TargetLanguage,
} from "../../src/types/linguistics.ts";
import type { RawNewsArticle } from "../sources/types.ts";
import type { SplitFinnishSentence } from "../utils/finnishSentences.ts";
import { getTargetLanguageStrategies } from "./languageStrategy.ts";
import { getCanonicalRuleIdPromptList } from "./staticGrammarValidator.ts";

export interface ExplanationRewriteInput {
  idx: number;
  finnishFeature: string;
  label: string;
  lemma: string;
  sentenceFi: string;
  mappings: Record<TargetLanguage, string>;
  currentExplanations: Record<TargetLanguage, string>;
}

const STATIC_CACHEABLE_EXAMPLE = `{
  "titleTranslations": { "en": "Finland adds new winter trains", "ru": "Финляндия запускает новые зимние поезда" },
  "leadTranslations": { "en": "Rail connections to Lapland are increasing in December.", "ru": "Железнодорожное сообщение с Лапландией расширяется в декабре." },
  "sentences": [
    {
      "sentenceIndex": 0,
      "fiSegments": [
        { "text": "Monet matkustajat ", "spanId": "s1" },
        { "text": "odottavat ", "spanId": "s2" },
        { "text": "uusia vuoroja", "spanId": "s2" },
        { "text": "." }
      ],
      "translations": {
        "en": [
          { "text": "Many passengers ", "spanId": "s1" },
          { "text": "are waiting for ", "spanId": "s2" },
          { "text": "new departures", "spanId": "s2" },
          { "text": "." }
        ],
        "ru": [
          { "text": "Многие пассажиры ", "spanId": "s1" },
          { "text": "ждут ", "spanId": "s2" },
          { "text": "новых рейсов", "spanId": "s2" },
          { "text": "." }
        ]
      },
      "grammarAnnotations": [
        {
          "spanId": "s1",
          "category": "subject",
          "label": "Monikon nominatiivi",
          "ruleIds": ["nominatiivi"],
          "lemma": "moni matkustaja",
          "explanations": {
            "en": "Both words carry the -t plural ending (monikon nominatiivi) as the plural subject. English marks plural only on 'passengers', while Finnish marks both words.",
            "ru": "Оба слова стоят с окончанием множественного числа -t (monikon nominatiivi) в роли подлежащего. В русском «многие пассажиры» также согласуются по числу."
          }
        },
        {
          "spanId": "s2",
          "category": "rection",
          "label": "Verbirektio (partitiivi)",
          "ruleIds": ["verbirektio", "partitiivi"],
          "lemma": "odottaa + partitiivi",
          "explanations": {
            "en": "The verb odottaa governs the -a/-ja partitive ending (verbirektio) on uusia vuoroja. English uses 'waiting for', whereas Finnish marks the link on the noun ending.",
            "ru": "Глагол odottaa требует от объекта uusia vuoroja партитива на -a/-ja (verbirektio). В русском «ждать» управляет родительным падежом, а в финском используется партитив."
          }
        }
      ]
    }
  ],
  "vocabulary": [
    {
      "sentenceIndex": 0,
      "lemma": "vuoro",
      "formInArticle": "vuoroja",
      "partOfSpeech": "substantiivi",
      "morphologyNote": "gen. vuoron, mon. part. vuoroja (partitiivi)",
      "glosses": { "en": "scheduled departure, service", "ru": "рейс, отправление" }
    }
  ]
}`;

function buildStaticAnalysisSystemInstruction(): string {
  const strategies = getTargetLanguageStrategies(TARGET_LANGUAGES);
  const languageBrief = strategies
    .map((s) => `- ${s.code} (${s.name}): ${s.promptGuidance}`)
    .join("\n");

  return `You are a friendly Finnish language tutor helping everyday learners with no linguistics background understand real Finnish news in English and Russian. Return strictly valid JSON matching the response schema.

Target translation languages (in order):
${languageBrief}

CRITICAL INSTRUCTIONS FOR TRILINGUAL ALIGNMENT (apply to every article):
1. Sentences are already split and numbered [S0], [S1], ... in reading order. Return one entry in \`sentences\` for EVERY input \`[S{N}]\` with matching \`sentenceIndex: N\`. Do NOT omit, merge, or skip any sentence.
2. For each sentence:
   - Concatenating \`fiSegments.map(s => s.text).join("")\` MUST reconstruct the exact original Finnish sentence \`[S{N}]\` character-for-character (including spaces and punctuation). Keep leading/trailing spaces as plain un-tagged segments (\`{ "text": " " }\`) when possible, and do NOT tag terminal sentence punctuation (\`.\`, \`!\`, \`?\`) with a phrase's \`spanId\`.
   - Concatenating \`translations.en.map(s => s.text).join("")\` and \`translations.ru.map(s => s.text).join("")\` MUST produce natural, accurate English and Russian translations.
   - Partition almost the entire sentence into 2 to 4 meaningful, non-overlapping grammatical phrases (subject noun phrase, verb + governed noun/infinitive/complement, local case or postposition phrase, subordinate clause), leaving only bare punctuation or ungrouped glue spaces untagged. Never tag a lone verb (e.g. "kurkistaa" or "joutuvat") without the governed case noun or infinitive it pairs with.
   - Tag each selected grammatical phrase with a short \`spanId\` (e.g. "s1", "s2", "s3", "s4").
   - Every \`spanId\` used in \`fiSegments\` MUST also tag the corresponding phrase in BOTH \`translations.en\` AND \`translations.ru\`, AND have a matching entry in \`grammarAnnotations\`.
   - When Finnish word order packs words together in one block while English/Russian splits them around another clause (for example, a pre-nominal Finnish participle \`[Jokereista lähtöpassit saanut](s1) [Maxime Fortier on palaamassa](s2)\` vs. English \`[Maxime Fortier](s2), [who got his marching orders from Jokerit](s1), [is returning](s2)\`), or vice versa (such as Finnish split negation \`[ei](s1) ollut ... [kuullut](s1)\`), reuse the SAME \`spanId\` on each separated piece instead of swallowing unrelated words into another span.
   - Do NOT output \`finnishFeature\` or \`mappings\`; the caller computes those directly from your \`spanId\` segments (joining split pieces with \`...\`).
3. For \`category\`, strictly use one of: "case", "rection", "clause", "subject", "connector".
4. For \`ruleIds\`, output 1 to 3 canonical IDs from this exact list matching every grammar rule active in the phrase (for example \`["perfekti", "ma-infinitiivi-illatiivi"]\` for \`on pyrkinyt ratkaisemaan\`):
   ${getCanonicalRuleIdPromptList()}
5. In \`grammarAnnotations\`, keep \`explanations.en\` and \`explanations.ru\` crisp, concise, and focused ONLY on how the specific words in THIS sentence work (the UI already shows general textbook rules separately):
   - Write exactly two short, plain sentences in everyday language (never academic jargon or CEFR tags like A1/B1/C1).
   - Sentence 1 (This phrase): State clearly what form/ending appears on these specific Finnish words, putting the official Finnish term in brackets—for example \`(partitiivi)\`, \`(elatiivi)\`, \`(passiivi)\`.
   - Sentence 2 (Comparison): Briefly show how English/Russian expresses this exact phrase here.
6. Extract 7–9 useful Finnish vocabulary items in \`vocabulary\` with \`sentenceIndex\` pointing to the \`[S{N}]\` sentence where \`formInArticle\` appears, plus \`glosses.en\` and \`glosses.ru\`. Do NOT repeat context sentences; the caller copies them from \`sentences[sentenceIndex]\`.

Reference example of the exact output structure:
${STATIC_CACHEABLE_EXAMPLE}`;
}

export const STATIC_ANALYSIS_SYSTEM_INSTRUCTION = buildStaticAnalysisSystemInstruction();

export const STATIC_SIMPLIFY_SYSTEM_INSTRUCTION = `You are a friendly Finnish language tutor translating academic grammar notes into clear, accurate everyday English and Russian for learners without linguistic training. Return strictly valid JSON matching the requested schema.

Example JSON output:
{
  "items": [
    {
      "idx": 0,
      "en": "The noun takes the -a ending (partitiivi) after the negative verb. Unlike English, Finnish switches objects to this partial form whenever a sentence says something did not happen.",
      "ru": "Существительное получает окончание -а (partitiivi) после отрицательного глагола. Как и родительный падеж при отрицании в русском, партитив показывает, что действие не состоялось."
    }
  ]
}`;

export const SINGLE_ARTICLE_JSON_CONTRACT = `Top-level JSON object keys:
{
  "titleTranslations": { "en": string, "ru": string },
  "leadTranslations": { "en": string, "ru": string },
  "sentences": [{ "sentenceIndex": integer, "fiSegments": [{ "text": string, "spanId"?: string }], "translations": { "en": [{ "text": string, "spanId"?: string }], "ru": [{ "text": string, "spanId"?: string }] }, "grammarAnnotations": [{ "spanId": string, "category": "case"|"rection"|"clause"|"subject"|"connector", "label": string, "ruleIds": string[], "lemma": string, "explanations": { "en": string, "ru": string } }] }],
  "vocabulary": [{ "sentenceIndex": integer, "lemma": string, "formInArticle": string, "partOfSpeech": string, "morphologyNote": string, "glosses": { "en": string, "ru": string } }]
}`;

export const BATCH_ARTICLES_JSON_CONTRACT = `Top-level JSON object key:
{
  "articles": [
    {
      "articleIndex": integer,
      "titleTranslations": { "en": string, "ru": string },
      "leadTranslations": { "en": string, "ru": string },
      "sentences": [...],
      "vocabulary": [...]
    }
  ]
}`;

export const SIMPLIFY_JSON_CONTRACT = `Top-level JSON object key:
{
  "items": [{ "idx": integer, "en": string, "ru": string }]
}`;

export function formatArticleForPrompt(
  raw: RawNewsArticle,
  sentences: SplitFinnishSentence[],
  articleIndex?: number
): string {
  const header =
    typeof articleIndex === "number"
      ? `=== [Article ${articleIndex}] ===`
      : "=== [Article] ===";
  const firstIdx = sentences[0]?.sentenceIndex ?? 0;
  const lastIdx = sentences[sentences.length - 1]?.sentenceIndex ?? 0;
  const numberedSentences = sentences
    .map((s) => `[S${s.sentenceIndex}]: ${s.text}`)
    .join("\n");

  return `${header}
Source: ${raw.source} (${raw.section})
Headline (FI): ${raw.titleFi}
Lead (FI): ${raw.leadFi}
Sentences (return exact sentenceIndex S${firstIdx}..S${lastIdx}):
${numberedSentences}`;
}

export function buildSingleArticlePrompt(
  raw: RawNewsArticle,
  sentences: SplitFinnishSentence[]
): string {
  const articleBlock = formatArticleForPrompt(raw, sentences);
  return `Analyze the single Finnish news article below and return one complete JSON object containing every pre-split \`[S{N}]\` sentence in full.

Article to analyze:
${articleBlock}`;
}

export function buildBatchArticlesPrompt(
  rawArticles: RawNewsArticle[],
  inputSentencesByArticle: SplitFinnishSentence[][]
): string {
  const articlesPrompt = rawArticles
    .map((raw, idx) =>
      formatArticleForPrompt(raw, inputSentencesByArticle[idx], idx)
    )
    .join("\n\n");

  return `Analyze ALL ${rawArticles.length} Finnish news articles below. Return a JSON object with an \`articles\` array containing one complete entry for every \`[Article N]\` (setting \`articleIndex\` to \`N\` from 0 to ${rawArticles.length - 1}) and every pre-split \`[S{N}]\` sentence included in full.

Articles to analyze:
${articlesPrompt}`;
}

export function buildSimplifyExplanationsPrompt(
  items: ExplanationRewriteInput[]
): string {
  const compactItems = items.map((item) => ({
    idx: item.idx,
    phrase: item.finnishFeature,
    term: item.label,
    base: item.lemma,
    sentence: item.sentenceFi,
    enMatch: item.mappings.en,
    ruMatch: item.mappings.ru,
    oldEn: item.currentExplanations.en,
    oldRu: item.currentExplanations.ru,
  }));

  return `Rewrite ALL ${items.length} Finnish grammar explanations below so regular readers with NO linguistics education can understand them effortlessly, while still teaching the real Finnish rule accurately.

Rules for EVERY item (both \`en\` and \`ru\`):
1. Write exactly TWO short, plain sentences in everyday language.
2. Sentence 1 (What happens): Explain clearly what ending, word form, or pattern Finnish uses for \`phrase\`, and place the official Finnish grammar term in brackets for reference—for example \`(partitiivi)\`, \`(elatiivi)\`, \`(passiivi)\`, \`(verbirektio)\`.
3. Sentence 2 (Why & comparison): Explain in everyday words WHY Finnish uses that form in this sentence and how English/Russian expresses the same idea.
4. Avoid heavy linguistics jargon (such as "genitive-accusative", "morphological realization", "syntactic valence", "clitic particle", "participial modifier", "генитив-аккузатив", "тотальный объект", "препозиционное управление") unless explained in simple everyday terms.
5. Return a JSON object with \`items\` containing one entry for every input \`idx\`.

Input annotations JSON:
${JSON.stringify(compactItems)}`;
}
