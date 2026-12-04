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
          "simpleExplanations": {
            "en": "Both words put on a -t ending like matching team jerseys so you know there is more than one. English only changes the second word 'passengers', while Finnish dresses up both words.",
            "ru": "Оба слова надевают окончание -t, как одинаковую форму в команде, чтобы показать, что их много. В русском оба слова тоже меняются, как и в финском."
          },
          "grammarBookExplanations": {
            "en": "The plural nominative (monikon nominatiivi) attaches -t to the weak vowel stem of both the adjective modifier and head noun in a subject phrase. Unlike English, Finnish requires number agreement across all pre-nominal modifiers.",
            "ru": "Номинатив множественного числа (monikon nominatiivi) присоединяет -t к слабой гласной основе как определения, так и главного существительного в роли подлежащего. Оба члена именной группы согласуются по числу и падежу."
          },
          "usageExamples": [
            {
              "goal": {
                "en": "I want to talk about several specific things doing something",
                "ru": "Хочу сказать про несколько конкретных вещей, которые что-то делают"
              },
              "steps": {
                "en": "Take the describing word and the thing word, and add -t to the end of both.",
                "ru": "Возьмите оба слова в паре и добавьте окончание -t к каждому из них."
              },
              "exampleFi": "Uudet junat kulkevat nopeasti.",
              "translation": {
                "en": "The new trains run fast.",
                "ru": "Новые поезда едут быстро."
              }
            },
            {
              "goal": {
                "en": "I want to say all of the items in a group are ready",
                "ru": "Хочу сказать, что все предметы из группы готовы"
              },
              "steps": {
                "en": "Put -t on the end of the thing word and pair it with 'ovat' (are).",
                "ru": "Добавьте -t в конец слова и свяжите его со словом «ovat» (суть / являются)."
              },
              "exampleFi": "Liput ovat jo valmiit.",
              "translation": {
                "en": "The tickets are already ready.",
                "ru": "Билеты уже готовы."
              }
            }
          ]
        },
        {
          "spanId": "s2",
          "category": "rection",
          "label": "Verbirektio (partitiivi)",
          "ruleIds": ["verbirektio", "partitiivi"],
          "lemma": "odottaa + partitiivi",
          "simpleExplanations": {
            "en": "The action word 'odottaa' (wait) leaves the thing you wait for unfinished, so both describing and naming words add -a or -ja. English adds the little word 'for', while Finnish glues that waiting feeling onto the ends of the words.",
            "ru": "Слово «odottaa» (ждать) описывает ожидание того, что ещё не случилось, поэтому оба слова рядом берут концовку -a или -ja. Финский приклеивает это чувство ожидания прямо к концам слов."
          },
          "grammarBookExplanations": {
            "en": "The verb odottaa governs an obligatory partitive object (verbirektio + partitiivi) regardless of sentence polarity or result. Plural adjectives and nouns take the plural partitive markers -ia/-ja on their plural stems.",
            "ru": "Глагол odottaa обладает жёстким управлением (verbirektio + partitiivi) и всегда требует партитивного объекта независимо от завершённости. Во множественном числе определение и существительное получают показатели партитива -ia/-ja."
          },
          "usageExamples": [
            {
              "goal": {
                "en": "I want to say I am waiting for one bus or friend right now",
                "ru": "Хочу сказать, что жду один автобус или друга"
              },
              "steps": {
                "en": "Start with 'odottaa', then take the thing you wait for and add -a/-ä to the end.",
                "ru": "Возьмите слово «odottaa», а к тому, кого ждёте, добавьте концовку -a/-ä."
              },
              "exampleFi": "Odotan bussia pysäkillä.",
              "translation": {
                "en": "I am waiting for the bus at the stop.",
                "ru": "Я жду автобус на остановке."
              }
            },
            {
              "goal": {
                "en": "I want to say someone loves or misses something",
                "ru": "Хочу сказать, что кто-то любит или скучает по чему-то"
              },
              "steps": {
                "en": "With feeling words like 'rakastaa' or 'kaivata', put the person or thing into the -a/-ä/-ta form too.",
                "ru": "После слов чувств вроде «rakastaa» или «kaivata» добавляйте -a/-ä/-ta к тому, о ком говорите."
              },
              "exampleFi": "Kaipaan lämmintä kesää.",
              "translation": {
                "en": "I miss the warm summer.",
                "ru": "Я скучаю по тёплому лету."
              }
            }
          ]
        }
      ]
    },
    {
      "sentenceIndex": 1,
      "fiSegments": [
        { "text": "Johtaja " },
        { "text": "pyysi viittä tutkijaa kertomaan", "spanId": "s1" },
        { "text": " " },
        { "text": "tuloksista", "spanId": "s2" },
        { "text": "." }
      ],
      "translations": {
        "en": [
          { "text": "The director " },
          { "text": "asked five researchers to tell", "spanId": "s1" },
          { "text": " " },
          { "text": "about the results", "spanId": "s2" },
          { "text": "." }
        ],
        "ru": [
          { "text": "Директор " },
          { "text": "попросил пятерых исследователей рассказать", "spanId": "s1" },
          { "text": " " },
          { "text": "о результатах", "spanId": "s2" },
          { "text": "." }
        ]
      },
      "grammarAnnotations": [
        {
          "spanId": "s1",
          "category": "rection",
          "label": "Verbirektio + -maan",
          "ruleIds": ["verbirektio", "lukusana-partitiivi", "ma-infinitiivi-illatiivi"],
          "lemma": "pyytää + -maan",
          "simpleExplanations": {
            "en": "When you ask people to do something, Finnish puts an -a ending on the counted words (five-a researcher-a) and glues -maan onto the second action word like a pointing arrow. English just puts the little word 'to' in front of 'tell', while Finnish puts -maan at the end of 'kertoa'.",
            "ru": "Когда кого-то просят что-то сделать, к числу и слову рядом добавляют -a/-ä, а к второму действию клеят -maan как стрелочку «чтобы сделали». Русский просто ставит слово «рассказать», а финский добавляет -maan в конец."
          },
          "grammarBookExplanations": {
            "en": "The verb pyytää governs a partitive object paired with a 3rd infinitive illative (-maan/-mään) complement (verbirektio + ma-infinitiivi-illatiivi). After cardinal numbers 2+, the counted noun remains in the singular partitive (lukusana-partitiivi: viittä tutkijaa).",
            "ru": "Глагол pyytää управляет партитивным дополнением и требует 3-го инфинитива в иллативе на -maan/-mään (verbirektio + ma-infinitiivi-illatiivi). После числительных от 2 и выше исчисляемое слово ставится в партитив единственного числа (lukusana-partitiivi: viittä tutkijaa)."
          },
          "usageExamples": [
            {
              "goal": {
                "en": "I want to ask a friend to help me",
                "ru": "Хочу попросить друга помочь мне"
              },
              "steps": {
                "en": "Take 'pyysin' (asked), add -a to the friend's word, then attach -maan to 'auttaa'.",
                "ru": "Возьмите «pyysin», добавьте -a к слову «друг», а к «auttaa» приклейте -maan."
              },
              "wordSteps": [
                {
                  "formFi": "auttaa",
                  "reason": {
                    "en": "Start with the strong 'he' stem (autta·vat -> autta-).",
                    "ru": "Возьмите основу от «они» (autta·vat -> autta-)."
                  }
                },
                {
                  "formFi": "autta·maan",
                  "changeHint": "+ maan",
                  "reason": {
                    "en": "Add -ma- plus echo -an to point into the action.",
                    "ru": "Добавьте -ma- и -an — как стрелку внутрь действия."
                  }
                }
              ],
              "trick": {
                "en": "Treat the action like a room: after asking or going, step INTO it with -maan/-mään.",
                "ru": "Действие как комната: после просьбы или движения заходите внутрь с -maan/-mään."
              },
              "exampleFi": "Pyysin ystävää auttamaan.",
              "translation": {
                "en": "I asked a friend to help.",
                "ru": "Я попросил друга помочь."
              }
            },
            {
              "goal": {
                "en": "I want to ask two people to wait a moment",
                "ru": "Хочу попросить двоих людей подождать минутку"
              },
              "steps": {
                "en": "Keep the counted person word in its one-item form with -a (kahta ihmistä), then put -maan on 'odottaa'.",
                "ru": "После числа два оставьте слово в форме одного предмета с -a (kahta ihmistä) и добавьте -maan к «odottaa»."
              },
              "exampleFi": "Pyysin kahta ihmistä odottamaan.",
              "translation": {
                "en": "I asked two people to wait.",
                "ru": "Я попросил двоих людей подождать."
              }
            }
          ]
        },
        {
          "spanId": "s2",
          "category": "case",
          "label": "Elatiivi",
          "ruleIds": ["elatiivi"],
          "lemma": "tulos",
          "simpleExplanations": {
            "en": "The -sta ending on 'tuloksista' means 'about' or 'out of', showing what the researchers are talking about. Instead of placing a separate word like 'about' in front, Finnish sticks -sta on the end.",
            "ru": "Концовка -sta в слове «tuloksista» значит «о» или «из» и показывает, о чём пойдёт рассказ. Вместо отдельного предлога «о» впереди финский ставит -sta в конец слова."
          },
          "grammarBookExplanations": {
            "en": "The plural elative (monikon elatiivi) adds -sta/-stä to the plural stem (tulos → tuloksista) to mark the topic of speaking or thinking with verbs like kertoa. It corresponds to prepositional phrases with 'about' in English.",
            "ru": "Элатив множественного числа (monikon elatiivi) прибавляет -sta/-stä к основе множественного числа (tulos → tuloksista), обозначая тему речи после глаголов вроде kertoa."
          },
          "usageExamples": [
            {
              "goal": {
                "en": "I want to tell someone about a trip or film",
                "ru": "Хочу рассказать кому-то о поездке или фильме"
              },
              "steps": {
                "en": "Start with 'kerron' (I tell) and stick -sta or -stä onto the end of the topic word.",
                "ru": "Начните с «kerron» (расскажу) и приклейте -sta или -stä в конец темы рассказа."
              },
              "exampleFi": "Kerron matkasta huomenna.",
              "translation": {
                "en": "I will tell about the trip tomorrow.",
                "ru": "Я расскажу о поездке завтра."
              }
            },
            {
              "goal": {
                "en": "I want to say we are talking about a new plan",
                "ru": "Хочу сказать, что мы говорим о новом плане"
              },
              "steps": {
                "en": "Add -sta to both the describing word and the thing word (uudesta suunnitelmasta).",
                "ru": "Добавьте -sta сразу к обоим словам темы (uudesta suunnitelmasta)."
              },
              "exampleFi": "Puhumme uudesta suunnitelmasta.",
              "translation": {
                "en": "We are talking about the new plan.",
                "ru": "Мы говорим о новом плане."
              }
            }
          ]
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
   - Copy \`[S{N}]\` verbatim into \`fiSegments\`: concatenating \`fiSegments.map(s => s.text).join("")\` MUST match the exact original Finnish sentence character-for-character (keep every space, letter, and punctuation mark; put leading/trailing spaces into plain un-tagged segments \`{ "text": " " }\` and leave terminal \`.\`/\`!\`/\`?\` untagged).
   - Concatenating \`translations.en.map(s => s.text).join("")\` and \`translations.ru.map(s => s.text).join("")\` MUST produce natural, accurate English and Russian translations.
   - Partition the sentence into 2 to 3 meaningful, non-overlapping grammatical phrases (subject noun phrase, verb + governed noun/infinitive/complement, local case or postposition phrase, subordinate clause), leaving bare punctuation or glue spaces untagged. Never tag a lone verb (e.g. "kurkistaa" or "joutuvat") without the governed case noun or infinitive it pairs with.
   - Tag each selected grammatical phrase with a short \`spanId\` (e.g. "s1", "s2", "s3").
   - Ensure the EXACT same \`spanId\` set appears in \`fiSegments\`, \`translations.en\`, \`translations.ru\`, AND \`grammarAnnotations\`.
   - When Finnish word order packs words together in one block while English/Russian splits them around another clause (for example, a pre-nominal Finnish participle \`[Jokereista lähtöpassit saanut](s1) [Maxime Fortier on palaamassa](s2)\` vs. English \`[Maxime Fortier](s2), [who got his marching orders from Jokerit](s1), [is returning](s2)\`), or vice versa (such as Finnish split negation \`[ei](s1) ollut ... [kuullut](s1)\`), reuse the SAME \`spanId\` on each separated piece instead of swallowing unrelated words into another span.
   - Do NOT output \`finnishFeature\` or \`mappings\`; the caller computes those directly from your \`spanId\` segments (joining split pieces with \`...\`).
3. For \`category\`, strictly use one of: "case", "rection", "clause", "subject", "connector".
4. For \`ruleIds\`, output 1 to 3 canonical IDs from this exact list matching every grammar rule active in the phrase (for example \`["perfekti", "ma-infinitiivi-illatiivi"]\` for \`on pyrkinyt ratkaisemaan\`):
   ${getCanonicalRuleIdPromptList()}
5. In \`grammarAnnotations\`, keep output crisp and compact while populating ALL THREE layered study fields in both \`en\` and \`ru\` (never include CEFR tags like A1/B1/C1):
   - \`simpleExplanations\`: Explain how this phrase works as if talking directly to an 8-9 year old child who has NEVER heard of grammar words. Write exactly two short, warm, concrete sentences:
     * STRICT JARGON BAN for \`simpleExplanations\`: Do NOT put bracketed grammar terms like \`(partitiivi)\`, \`(elatiivi)\`, or \`(ma-infinitiivi-illatiivi)\` inside \`simpleExplanations\`—keep all official Finnish grammar names inside \`grammarBookExplanations\`. NEVER use linguistics words like \`governs\`, \`partitive\`, \`nominative\`, \`genitive\`, \`inessive\`, \`elative\`, \`illative\`, \`infinitive\`, \`predicate\`, \`suffix\`, \`stem\`, \`clause\`, \`modifier\`, \`subject\`, \`object\`, \`plural\`, \`singular\`, \`управляет\`, \`падеж\`, \`партитив\`, \`номинатив\`, \`генитив\`, \`инфинитив\`, \`суффикс\`, \`основа\`, \`предикат\`, \`сказуемое\`, \`подлежащее\`, \`дополнение\`, \`причастие\`. Use everyday words like \`ending\`, \`word\`, \`action word\`, \`helper word\`, \`more than one\`, \`pointing arrow\`, \`окончание\`, \`концовка\`, \`слово\`, \`слово-действие\`.
     * Sentence 1: Show which ending or helper word Finnish glues onto these words and what picture/feeling it gives.
     * Sentence 2: Compare in plain everyday speech how English or Russian says the same thing.
   - \`grammarBookExplanations\`: Write 2 crisp grammar-textbook sentences giving the real grammatical rule, official Finnish terms in brackets (e.g. \`(partitiivi)\`, \`(verbirektio)\`, \`(ma-infinitiivi-illatiivi)\`), stem/formation mechanics, and syntactic conditions.
   - \`usageExamples\`: Provide 2 concise conversational "how-to-use-it" recipes showing everyday ways to apply the same rule on fresh words (not repeating the article sentence verbatim):
     * \`goal\` (en, ru): 1 short sentence saying what the speaker wants to express.
     * \`steps\` (en, ru): 1 crisp plain-language summary of how the form is built.
     * \`wordSteps\`: 2–3 compact step nodes (\`formFi\`, optional \`changeHint\` like \`-e, + isi\` or \`kk -> k\`, and 1 short \`reason\` in \`en\`/\`ru\` explaining *why* that stem, vowel, or consonant changed). Keep concise to save tokens.
     * \`trick\` (en, ru): 1 short playful everyday metaphor or teacher memory trick (e.g. "whole apple vs. half apple", "dream bubble -isi- on the present stem", "springy bridge under -n").
     * \`exampleFi\`: Short natural Finnish example sentence illustrating that recipe.
     * \`translation\` (en, ru): Accurate English and Russian translation of \`exampleFi\`.
6. Extract 5–7 useful Finnish vocabulary items in \`vocabulary\` with \`sentenceIndex\` pointing to the \`[S{N}]\` sentence where \`formInArticle\` appears, plus \`glosses.en\` and \`glosses.ru\`. Do NOT repeat context sentences; the caller copies them from \`sentences[sentenceIndex]\`.

Reference example of the exact output structure:
${STATIC_CACHEABLE_EXAMPLE}`;
}

export const STATIC_ANALYSIS_SYSTEM_INSTRUCTION = buildStaticAnalysisSystemInstruction();

export const STATIC_SIMPLIFY_SYSTEM_INSTRUCTION = `You are a friendly Finnish language tutor rewriting grammar notes so an 8-9 year old child with zero grammar training can understand them immediately in English and Russian. Return strictly valid JSON matching the requested schema.

Example JSON output:
{
  "items": [
    {
      "idx": 0,
      "en": "When a sentence says 'not' (ei), the thing word at the end adds -a to show the action did not happen. English leaves the word unchanged, while Finnish sticks -a on the end.",
      "ru": "Когда в предложении есть слово «нет» (ei), слово в конце получает концовку -a. В русском в похожих фразах говорят «не видно чего», а финский просто ставит -a в конец."
    }
  ]
}`;

export const SINGLE_ARTICLE_JSON_CONTRACT = `Top-level JSON object keys:
{
  "titleTranslations": { "en": string, "ru": string },
  "leadTranslations": { "en": string, "ru": string },
  "sentences": [{ "sentenceIndex": integer, "fiSegments": [{ "text": string, "spanId"?: string }], "translations": { "en": [{ "text": string, "spanId"?: string }], "ru": [{ "text": string, "spanId"?: string }] }, "grammarAnnotations": [{ "spanId": string, "category": "case"|"rection"|"clause"|"subject"|"connector", "label": string, "ruleIds": string[], "lemma": string, "simpleExplanations": { "en": string, "ru": string }, "grammarBookExplanations": { "en": string, "ru": string }, "usageExamples": [{ "goal": { "en": string, "ru": string }, "steps": { "en": string, "ru": string }, "wordSteps"?: [{ "formFi": string, "changeHint"?: string, "reason": { "en": string, "ru": string } }], "trick"?: { "en": string, "ru": string }, "exampleFi": string, "translation": { "en": string, "ru": string } }] }] }],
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

  return `Rewrite ALL ${items.length} Finnish grammar explanations below as if explaining to an 8-9 year old child who has zero grammar training.

Rules for EVERY item (both \`en\` and \`ru\`):
1. Write exactly TWO short, concrete sentences in warm everyday language.
2. Sentence 1 (What happens): Show which ending or helper word Finnish glues onto \`phrase\` and what picture or meaning it gives. Do NOT put bracketed grammar labels like \`(partitiivi)\` or \`(ma-infinitiivi-illatiivi)\`.
3. Sentence 2 (Comparison): Explain in everyday words how English or Russian says the same idea.
4. STRICT JARGON BAN: Never use words like \`governs\`, \`partitive\`, \`nominative\`, \`genitive\`, \`inessive\`, \`elative\`, \`illative\`, \`infinitive\`, \`predicate\`, \`suffix\`, \`stem\`, \`clause\`, \`modifier\`, \`subject\`, \`object\`, \`управляет\`, \`падеж\`, \`партитив\`, \`номинатив\`, \`генитив\`, \`инфинитив\`, \`суффикс\`, \`основа\`, \`предикат\`, \`сказуемое\`, \`подлежащее\`, \`дополнение\`, \`причастие\`.
5. Return a JSON object with \`items\` containing one entry for every input \`idx\`.

Input annotations JSON:
${JSON.stringify(compactItems)}`;
}
