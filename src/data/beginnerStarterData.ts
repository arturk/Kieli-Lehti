import type { SupportedLocale } from "../i18n/types";
import type { SavedDeckItem } from "../types/flashcards";
import type { TargetLanguage, VocabEntry } from "../types/linguistics";
import {
  normalizeLookupToken,
  syllabifyFinnishWord,
} from "../utils/finnishSyllables";

export const STARTER_DECK_ARTICLE_ID = "starter-core";

export interface BeginnerWordLookup {
  surface: string;
  syllables: string;
  lemma: string;
  partOfSpeech: string;
  morphologyNote?: string;
  glosses: Record<TargetLanguage, string>;
  tip?: Record<SupportedLocale, string>;
  vocabEntry?: VocabEntry;
  starterCard?: Omit<SavedDeckItem, "savedAt" | "mastered" | "srs">;
}

interface CoreWordEntry {
  lemma: string;
  pos: Record<SupportedLocale, string>;
  glosses: Record<TargetLanguage, string>;
  tip?: Record<SupportedLocale, string>;
}

const POS_VERB: Record<SupportedLocale, string> = {
  en: "verb",
  fi: "verbi",
  ru: "глагол",
};
const POS_PRON: Record<SupportedLocale, string> = {
  en: "pronoun",
  fi: "pronomini",
  ru: "местоимение",
};
const POS_CONJ: Record<SupportedLocale, string> = {
  en: "connector",
  fi: "konjunktio",
  ru: "союз",
};
const POS_ADV: Record<SupportedLocale, string> = {
  en: "adverb",
  fi: "adverbi",
  ru: "наречие",
};
const POS_POSTP: Record<SupportedLocale, string> = {
  en: "postposition",
  fi: "postpositio",
  ru: "послелог",
};
const POS_ADJ: Record<SupportedLocale, string> = {
  en: "adjective",
  fi: "adjektiivi",
  ru: "прилагательное",
};
const POS_NOUN: Record<SupportedLocale, string> = {
  en: "noun",
  fi: "substantiivi",
  ru: "существительное",
};

const OLLA_TIP: Record<SupportedLocale, string> = {
  en: "Verb 'olla' (to be) changes by person: olen, olet, on, olemme, olette, ovat.",
  fi: "Olla-verbi taipuu persoonan mukaan: olen, olet, on, olemme, olette, ovat.",
  ru: "Глагол «olla» (быть) спрягается по лицам: olen, olet, on, olemme, olette, ovat.",
};

const NEG_TIP: Record<SupportedLocale, string> = {
  en: "Finnish negation is a verb that matches the person (en, et, ei, emme, ette, eivät).",
  fi: "Kieltosana taipuu persoonan mukaan: en, et, ei, emme, ette, eivät.",
  ru: "Отрицание в финском — это глагол, который меняется по лицам (en, et, ei, emme, ette, eivät).",
};

const CORE_BEGINNER_WORDS: Record<string, CoreWordEntry> = {
  // Olla (to be)
  olla: { lemma: "olla", pos: POS_VERB, glosses: { en: "to be", ru: "быть, являться" }, tip: OLLA_TIP },
  olen: { lemma: "olla", pos: POS_VERB, glosses: { en: "I am", ru: "я есть" }, tip: OLLA_TIP },
  olet: { lemma: "olla", pos: POS_VERB, glosses: { en: "you are (sg.)", ru: "ты есть" }, tip: OLLA_TIP },
  on: { lemma: "olla", pos: POS_VERB, glosses: { en: "is (he/she/it is)", ru: "есть, является" }, tip: OLLA_TIP },
  olemme: { lemma: "olla", pos: POS_VERB, glosses: { en: "we are", ru: "мы есть" }, tip: OLLA_TIP },
  olette: { lemma: "olla", pos: POS_VERB, glosses: { en: "you are (pl.)", ru: "вы есть" }, tip: OLLA_TIP },
  ovat: { lemma: "olla", pos: POS_VERB, glosses: { en: "they are", ru: "они есть" }, tip: OLLA_TIP },
  oli: { lemma: "olla", pos: POS_VERB, glosses: { en: "was", ru: "был / была / было" }, tip: OLLA_TIP },
  olivat: { lemma: "olla", pos: POS_VERB, glosses: { en: "were", ru: "были" }, tip: OLLA_TIP },
  ole: { lemma: "olla", pos: POS_VERB, glosses: { en: "be (after ei: is not)", ru: "будь / (после ei: не)" }, tip: OLLA_TIP },
  olisi: { lemma: "olla", pos: POS_VERB, glosses: { en: "would be", ru: "был бы" } },

  // Negation verb
  ei: { lemma: "ei", pos: POS_VERB, glosses: { en: "not / does not (3rd sg.)", ru: "не (3-е лицо ед. ч.)" }, tip: NEG_TIP },
  en: { lemma: "ei", pos: POS_VERB, glosses: { en: "I do not", ru: "я не" }, tip: NEG_TIP },
  et: { lemma: "ei", pos: POS_VERB, glosses: { en: "you do not (sg.)", ru: "ты не" }, tip: NEG_TIP },
  emme: { lemma: "ei", pos: POS_VERB, glosses: { en: "we do not", ru: "мы не" }, tip: NEG_TIP },
  ette: { lemma: "ei", pos: POS_VERB, glosses: { en: "you do not (pl.)", ru: "вы не" }, tip: NEG_TIP },
  eivät: { lemma: "ei", pos: POS_VERB, glosses: { en: "they do not", ru: "они не" }, tip: NEG_TIP },

  // Pronouns & demonstratives
  minä: { lemma: "minä", pos: POS_PRON, glosses: { en: "I", ru: "я" } },
  minun: { lemma: "minä", pos: POS_PRON, glosses: { en: "my / of me", ru: "мой / меня" } },
  sinä: { lemma: "sinä", pos: POS_PRON, glosses: { en: "you (singular)", ru: "ты" } },
  sinun: { lemma: "sinä", pos: POS_PRON, glosses: { en: "your / of you", ru: "твой / тебя" } },
  hän: { lemma: "hän", pos: POS_PRON, glosses: { en: "he / she", ru: "он / она" }, tip: { en: "'Hän' works for both he and she — Finnish has no grammatical gender.", fi: "Hän tarkoittaa sekä miestä että naista.", ru: "«Hän» означает и «он», и «она» — рода в финском нет." } },
  hänen: { lemma: "hän", pos: POS_PRON, glosses: { en: "his / her", ru: "его / её" } },
  me: { lemma: "me", pos: POS_PRON, glosses: { en: "we", ru: "мы" } },
  te: { lemma: "te", pos: POS_PRON, glosses: { en: "you (plural / formal)", ru: "вы" } },
  he: { lemma: "he", pos: POS_PRON, glosses: { en: "they (people)", ru: "они (люди)" } },
  heidän: { lemma: "he", pos: POS_PRON, glosses: { en: "their", ru: "их" } },
  se: { lemma: "se", pos: POS_PRON, glosses: { en: "it / that", ru: "оно / это / то" } },
  sen: { lemma: "se", pos: POS_PRON, glosses: { en: "its / of it", ru: "его / этого" } },
  ne: { lemma: "ne", pos: POS_PRON, glosses: { en: "they / those (things)", ru: "они / те (предметы)" } },
  tämä: { lemma: "tämä", pos: POS_PRON, glosses: { en: "this", ru: "это / этот" } },
  tämän: { lemma: "tämä", pos: POS_PRON, glosses: { en: "of this", ru: "этого" } },
  nämä: { lemma: "nämä", pos: POS_PRON, glosses: { en: "these", ru: "эти" } },
  tuo: { lemma: "tuo", pos: POS_PRON, glosses: { en: "that (over there)", ru: "тот / та / то" } },
  joka: { lemma: "joka", pos: POS_PRON, glosses: { en: "which / who / every", ru: "который / кто / каждый" } },
  jotka: { lemma: "joka", pos: POS_PRON, glosses: { en: "which / who (plural)", ru: "которые" } },

  // Question words
  mikä: { lemma: "mikä", pos: POS_PRON, glosses: { en: "what / which", ru: "что / какой" } },
  mitä: { lemma: "mikä", pos: POS_PRON, glosses: { en: "what (partitive)", ru: "что / чего" } },
  kuka: { lemma: "kuka", pos: POS_PRON, glosses: { en: "who", ru: "кто" } },
  ketä: { lemma: "kuka", pos: POS_PRON, glosses: { en: "whom", ru: "кого" } },
  missä: { lemma: "missä", pos: POS_ADV, glosses: { en: "where (in)", ru: "где" } },
  mistä: { lemma: "mistä", pos: POS_ADV, glosses: { en: "where from / about what", ru: "откуда / о чём" } },
  mihin: { lemma: "mihin", pos: POS_ADV, glosses: { en: "where to", ru: "куда" } },
  milloin: { lemma: "milloin", pos: POS_ADV, glosses: { en: "when", ru: "когда" } },
  miksi: { lemma: "miksi", pos: POS_ADV, glosses: { en: "why", ru: "почему / зачем" } },
  miten: { lemma: "miten", pos: POS_ADV, glosses: { en: "how", ru: "как" } },
  kuinka: { lemma: "kuinka", pos: POS_ADV, glosses: { en: "how / how much", ru: "как / насколько" } },

  // Conjunctions & connectors
  ja: { lemma: "ja", pos: POS_CONJ, glosses: { en: "and", ru: "и" } },
  tai: { lemma: "tai", pos: POS_CONJ, glosses: { en: "or", ru: "или" } },
  vai: { lemma: "vai", pos: POS_CONJ, glosses: { en: "or (in questions)", ru: "или (в вопросах)" } },
  mutta: { lemma: "mutta", pos: POS_CONJ, glosses: { en: "but", ru: "но / а" } },
  että: { lemma: "että", pos: POS_CONJ, glosses: { en: "that (subordinate clause)", ru: "что (придаточное)" } },
  koska: { lemma: "koska", pos: POS_CONJ, glosses: { en: "because", ru: "потому что" } },
  kun: { lemma: "kun", pos: POS_CONJ, glosses: { en: "when / as", ru: "когда" } },
  jos: { lemma: "jos", pos: POS_CONJ, glosses: { en: "if", ru: "если" } },
  kuin: { lemma: "kuin", pos: POS_CONJ, glosses: { en: "than / like / as", ru: "чем / как" } },
  vaikka: { lemma: "vaikka", pos: POS_CONJ, glosses: { en: "although / even if", ru: "хотя / даже если" } },
  sekä: { lemma: "sekä", pos: POS_CONJ, glosses: { en: "and / as well as", ru: "а также / и" } },
  sillä: { lemma: "sillä", pos: POS_CONJ, glosses: { en: "because / for", ru: "так как / ведь" } },

  // Adverbs, time & frequency
  myös: { lemma: "myös", pos: POS_ADV, glosses: { en: "also / too", ru: "также / тоже" } },
  vielä: { lemma: "vielä", pos: POS_ADV, glosses: { en: "still / yet / more", ru: "ещё / пока" } },
  jo: { lemma: "jo", pos: POS_ADV, glosses: { en: "already", ru: "уже" } },
  nyt: { lemma: "nyt", pos: POS_ADV, glosses: { en: "now", ru: "сейчас" } },
  tänään: { lemma: "tänään", pos: POS_ADV, glosses: { en: "today", ru: "сегодня" } },
  eilen: { lemma: "eilen", pos: POS_ADV, glosses: { en: "yesterday", ru: "вчера" } },
  huomenna: { lemma: "huomenna", pos: POS_ADV, glosses: { en: "tomorrow", ru: "завтра" } },
  aina: { lemma: "aina", pos: POS_ADV, glosses: { en: "always", ru: "всегда" } },
  usein: { lemma: "usein", pos: POS_ADV, glosses: { en: "often", ru: "часто" } },
  joskus: { lemma: "joskus", pos: POS_ADV, glosses: { en: "sometimes", ru: "иногда" } },
  vain: { lemma: "vain", pos: POS_ADV, glosses: { en: "only / just", ru: "только" } },
  ehkä: { lemma: "ehkä", pos: POS_ADV, glosses: { en: "maybe / perhaps", ru: "может быть" } },
  kuitenkin: { lemma: "kuitenkin", pos: POS_ADV, glosses: { en: "however / still", ru: "однако / всё же" } },
  sitten: { lemma: "sitten", pos: POS_ADV, glosses: { en: "then / ago", ru: "потом / назад" } },
  paljon: { lemma: "paljon", pos: POS_ADV, glosses: { en: "a lot / much / many", ru: "много" } },
  vähän: { lemma: "vähän", pos: POS_ADV, glosses: { en: "a little / few", ru: "мало / немного" } },
  hyvin: { lemma: "hyvin", pos: POS_ADV, glosses: { en: "very / well", ru: "очень / хорошо" } },
  täällä: { lemma: "täällä", pos: POS_ADV, glosses: { en: "here", ru: "здесь" } },
  siellä: { lemma: "siellä", pos: POS_ADV, glosses: { en: "there", ru: "там" } },
  siksi: { lemma: "siksi", pos: POS_ADV, glosses: { en: "therefore / that's why", ru: "поэтому" } },
  niin: { lemma: "niin", pos: POS_ADV, glosses: { en: "so / yes / like that", ru: "так / да" } },
  enää: { lemma: "enää", pos: POS_ADV, glosses: { en: "anymore (in negatives)", ru: "больше (в отрицаниях)" } },
  lisäksi: { lemma: "lisäksi", pos: POS_ADV, glosses: { en: "in addition / besides", ru: "кроме того" } },

  // Postpositions
  kanssa: { lemma: "kanssa", pos: POS_POSTP, glosses: { en: "with", ru: "с / вместе с" } },
  mukaan: { lemma: "mukaan", pos: POS_POSTP, glosses: { en: "according to / along", ru: "по словам / согласно" } },
  takia: { lemma: "takia", pos: POS_POSTP, glosses: { en: "because of", ru: "из-за" } },
  vuoksi: { lemma: "vuoksi", pos: POS_POSTP, glosses: { en: "because of / for the sake of", ru: "из-за / ради" } },
  jälkeen: { lemma: "jälkeen", pos: POS_POSTP, glosses: { en: "after", ru: "после" } },
  ennen: { lemma: "ennen", pos: POS_POSTP, glosses: { en: "before", ru: "до / перед" } },
  aikana: { lemma: "aikana", pos: POS_POSTP, glosses: { en: "during", ru: "во время" } },
  välillä: { lemma: "välillä", pos: POS_POSTP, glosses: { en: "between / sometimes", ru: "между / иногда" } },

  // High-frequency verbs & adjectives/nouns in news
  tulla: { lemma: "tulla", pos: POS_VERB, glosses: { en: "to come / to become", ru: "приходить / становиться" } },
  tulee: { lemma: "tulla", pos: POS_VERB, glosses: { en: "comes / will", ru: "приходит / станет" } },
  tuli: { lemma: "tulla", pos: POS_VERB, glosses: { en: "came / became", ru: "пришёл / стал" } },
  mennä: { lemma: "mennä", pos: POS_VERB, glosses: { en: "to go", ru: "идти / ехать" } },
  menee: { lemma: "mennä", pos: POS_VERB, glosses: { en: "goes", ru: "идёт" } },
  sanoa: { lemma: "sanoa", pos: POS_VERB, glosses: { en: "to say", ru: "сказать" } },
  sanoo: { lemma: "sanoa", pos: POS_VERB, glosses: { en: "says", ru: "говорит" } },
  sanoi: { lemma: "sanoa", pos: POS_VERB, glosses: { en: "said", ru: "сказал / сказала" } },
  kertoa: { lemma: "kertoa", pos: POS_VERB, glosses: { en: "to tell / report", ru: "рассказать / сообщить" } },
  kertoo: { lemma: "kertoa", pos: POS_VERB, glosses: { en: "tells / reports", ru: "рассказывает / сообщает" } },
  tehdä: { lemma: "tehdä", pos: POS_VERB, glosses: { en: "to do / make", ru: "делать" } },
  tekee: { lemma: "tehdä", pos: POS_VERB, glosses: { en: "does / makes", ru: "делает" } },
  pitää: { lemma: "pitää", pos: POS_VERB, glosses: { en: "must / to keep / to like", ru: "нужно / держать / нравиться" } },
  pitäisi: { lemma: "pitää", pos: POS_VERB, glosses: { en: "should / ought to", ru: "следовало бы" } },
  voida: { lemma: "voida", pos: POS_VERB, glosses: { en: "can / to be able to", ru: "мочь" } },
  voi: { lemma: "voida", pos: POS_VERB, glosses: { en: "can / may", ru: "может" } },
  voivat: { lemma: "voida", pos: POS_VERB, glosses: { en: "they can", ru: "они могут" } },
  saada: { lemma: "saada", pos: POS_VERB, glosses: { en: "to get / receive / be allowed", ru: "получить / мочь" } },
  saa: { lemma: "saada", pos: POS_VERB, glosses: { en: "gets / may", ru: "получает / можно" } },
  haluta: { lemma: "haluta", pos: POS_VERB, glosses: { en: "to want", ru: "хотеть" } },
  haluaa: { lemma: "haluta", pos: POS_VERB, glosses: { en: "wants", ru: "хочет" } },
  hyvä: { lemma: "hyvä", pos: POS_ADJ, glosses: { en: "good", ru: "хороший" } },
  uusi: { lemma: "uusi", pos: POS_ADJ, glosses: { en: "new", ru: "новый" } },
  uusia: { lemma: "uusi", pos: POS_ADJ, glosses: { en: "new (part. pl.)", ru: "новые / новых" } },
  suuri: { lemma: "suuri", pos: POS_ADJ, glosses: { en: "big / large", ru: "большой" } },
  pieni: { lemma: "pieni", pos: POS_ADJ, glosses: { en: "small", ru: "маленький" } },
  suomi: { lemma: "Suomi", pos: POS_NOUN, glosses: { en: "Finland / Finnish", ru: "Финляндия / финский" } },
  suomen: { lemma: "Suomi", pos: POS_NOUN, glosses: { en: "of Finland / Finnish", ru: "Финляндии / финского" } },
  suomessa: { lemma: "Suomi", pos: POS_NOUN, glosses: { en: "in Finland", ru: "в Финляндии" } },
  vuonna: { lemma: "vuosi", pos: POS_NOUN, glosses: { en: "in the year", ru: "в году" } },
  vuotta: { lemma: "vuosi", pos: POS_NOUN, glosses: { en: "years (after number)", ru: "лет / года" } },
  päivä: { lemma: "päivä", pos: POS_NOUN, glosses: { en: "day", ru: "день" } },
  aika: { lemma: "aika", pos: POS_NOUN, glosses: { en: "time / quite", ru: "время / довольно" } },
  ihminen: { lemma: "ihminen", pos: POS_NOUN, glosses: { en: "person / human", ru: "человек" } },
  ihmiset: { lemma: "ihminen", pos: POS_NOUN, glosses: { en: "people", ru: "люди" } },
};

export function lookupBeginnerWordInArticle(
  rawWord: string,
  articleVocab: ReadonlyArray<VocabEntry>,
  locale: SupportedLocale
): BeginnerWordLookup | null {
  const normalized = normalizeLookupToken(rawWord);
  if (!normalized) return null;

  const cleanSurface = rawWord.trim();
  const syllables = syllabifyFinnishWord(cleanSurface);

  // 1. Check article vocabulary first so learners get contextual article glosses
  const vocabMatch = articleVocab.find(
    (v) =>
      v.formInArticle.toLowerCase() === normalized ||
      v.lemma.toLowerCase() === normalized
  );
  if (vocabMatch) {
    return {
      surface: cleanSurface,
      syllables,
      lemma: vocabMatch.lemma,
      partOfSpeech: vocabMatch.partOfSpeech,
      morphologyNote: vocabMatch.morphologyNote,
      glosses: { ...vocabMatch.glosses },
      vocabEntry: vocabMatch,
    };
  }

  // 2. Fall back to Starter Core Dictionary (pronouns, olla, ei, connectors, etc.)
  const core = CORE_BEGINNER_WORDS[normalized];
  if (!core) return null;

  const starterId = `starter::word::${normalized}`;
  return {
    surface: cleanSurface,
    syllables,
    lemma: core.lemma,
    partOfSpeech: core.pos[locale],
    glosses: { ...core.glosses },
    tip: core.tip,
    starterCard: {
      id: starterId,
      kind: "vocabulary",
      articleId: STARTER_DECK_ARTICLE_ID,
      articleTitleFi: "Starter Core Finnish",
      source: "Yle Uutiset",
      promptFi: core.lemma,
      subtitleFi:
        cleanSurface.toLowerCase() !== core.lemma.toLowerCase()
          ? cleanSurface
          : core.pos[locale],
      metaNote: core.pos[locale],
      glosses: { ...core.glosses },
      contextFi: cleanSurface,
      contextTranslations: {
        en: core.glosses.en,
        ru: core.glosses.ru,
      },
    },
  };
}

export function canLookupBeginnerWord(
  rawWord: string,
  articleVocab: ReadonlyArray<VocabEntry>
): boolean {
  const normalized = normalizeLookupToken(rawWord);
  if (!normalized || normalized.length < 2) return false;
  if (CORE_BEGINNER_WORDS[normalized]) return true;
  return articleVocab.some(
    (v) =>
      v.formInArticle.toLowerCase() === normalized ||
      v.lemma.toLowerCase() === normalized
  );
}

interface StarterSeedSpec {
  id: string;
  kind: "vocabulary" | "grammar";
  promptFi: string;
  subtitleFi: string;
  metaNote: string;
  glosses: Record<TargetLanguage, string>;
  contextFi: string;
  contextTranslations: Record<TargetLanguage, string>;
}

const STARTER_SEEDS: ReadonlyArray<StarterSeedSpec> = [
  {
    id: "starter-olen",
    kind: "vocabulary",
    promptFi: "olla (on / olen / ovat)",
    subtitleFi: "to be",
    metaNote: "Essential verb · changes by person",
    glosses: { en: "to be (is / I am / they are)", ru: "быть (есть / я есть / они есть)" },
    contextFi: "Tänään on hyvä päivä oppia suomea.",
    contextTranslations: {
      en: "Today is a good day to learn Finnish.",
      ru: "Сегодня хороший день, чтобы учить финский.",
    },
  },
  {
    id: "starter-ei",
    kind: "vocabulary",
    promptFi: "ei (en / et / eivät)",
    subtitleFi: "negation verb",
    metaNote: "Essential verb · no 'don't', conjugates directly",
    glosses: { en: "not / does not / I don't", ru: "не (меняется по лицам)" },
    contextFi: "En tiedä vielä kaikkea, mutta opin nopeasti.",
    contextTranslations: {
      en: "I don't know everything yet, but I learn quickly.",
      ru: "Я пока не знаю всего, но быстро учусь.",
    },
  },
  {
    id: "starter-mina",
    kind: "vocabulary",
    promptFi: "minä · sinä · hän",
    subtitleFi: "personal pronouns (sg.)",
    metaNote: "'hän' covers both he and she",
    glosses: { en: "I · you · he/she", ru: "я · ты · он/она" },
    contextFi: "Minä luen uutisen ja hän kuuntelee.",
    contextTranslations: {
      en: "I read the news and he/she listens.",
      ru: "Я читаю новость, а он/она слушает.",
    },
  },
  {
    id: "starter-me",
    kind: "vocabulary",
    promptFi: "me · te · he",
    subtitleFi: "personal pronouns (pl.)",
    metaNote: "Plural pronouns ('te' is also polite singular)",
    glosses: { en: "we · you (pl.) · they", ru: "мы · вы · они" },
    contextFi: "Me asumme nyt Suomessa.",
    contextTranslations: {
      en: "We live in Finland now.",
      ru: "Мы сейчас живём в Финляндии.",
    },
  },
  {
    id: "starter-mika",
    kind: "vocabulary",
    promptFi: "mikä? · kuka?",
    subtitleFi: "question words",
    metaNote: "Things vs. people",
    glosses: { en: "what? · who?", ru: "что / какой? · кто?" },
    contextFi: "Mikä tämä sana on ja kuka sen sanoi?",
    contextTranslations: {
      en: "What is this word and who said it?",
      ru: "Что это за слово и кто его сказал?",
    },
  },
  {
    id: "starter-missa",
    kind: "vocabulary",
    promptFi: "missä? · mistä? · mihin?",
    subtitleFi: "location questions",
    metaNote: "Static in · from · into",
    glosses: { en: "where? · where from? · where to?", ru: "где? · откуда? · куда?" },
    contextFi: "Missä kahvila on ja mihin menemme seuraavaksi?",
    contextTranslations: {
      en: "Where is the café and where are we going next?",
      ru: "Где кафе и куда мы пойдём дальше?",
    },
  },
  {
    id: "starter-milloin",
    kind: "vocabulary",
    promptFi: "milloin? · miksi? · miten?",
    subtitleFi: "time, reason, manner",
    metaNote: "High-frequency question words",
    glosses: { en: "when? · why? · how?", ru: "когда? · почему? · как?" },
    contextFi: "Milloin kurssi alkaa ja miten pääsen sinne?",
    contextTranslations: {
      en: "When does the course start and how do I get there?",
      ru: "Когда начинается курс и как туда добраться?",
    },
  },
  {
    id: "starter-ja-mutta",
    kind: "vocabulary",
    promptFi: "ja · mutta · tai",
    subtitleFi: "core connectors",
    metaNote: "Linking clauses in every sentence",
    glosses: { en: "and · but · or", ru: "и · но · или" },
    contextFi: "Teksti on uusi, mutta se on helppo lukea.",
    contextTranslations: {
      en: "The text is new, but it is easy to read.",
      ru: "Текст новый, но его легко читать.",
    },
  },
  {
    id: "starter-etta-koska",
    kind: "vocabulary",
    promptFi: "että · koska · kun",
    subtitleFi: "clause starters",
    metaNote: "Comma always goes before 'että' and 'koska'",
    glosses: { en: "that · because · when", ru: "что · потому что · когда" },
    contextFi: "Tiedän, että tämä auttaa, koska luen joka päivä.",
    contextTranslations: {
      en: "I know that this helps because I read every day.",
      ru: "Я знаю, что это помогает, потому что читаю каждый день.",
    },
  },
  {
    id: "starter-tanaan",
    kind: "vocabulary",
    promptFi: "tänään · nyt · jo · vielä",
    subtitleFi: "time anchors",
    metaNote: "Everyday time words",
    glosses: { en: "today · now · already · still/yet", ru: "сегодня · сейчас · уже · ещё" },
    contextFi: "Luin uutiset jo tänään, mutta katson vielä sanat.",
    contextTranslations: {
      en: "I already read the news today, but I'm still checking the words.",
      ru: "Я уже прочитал новости сегодня, но ещё посмотрю слова.",
    },
  },
  {
    id: "starter-myos-vain",
    kind: "vocabulary",
    promptFi: "myös · vain · ehkä",
    subtitleFi: "everyday adverbs",
    metaNote: "Very frequent in news & conversation",
    glosses: { en: "also · only · maybe", ru: "также · только · может быть" },
    contextFi: "Luen vain yhden jutun nyt ja ehkä myös toisen illalla.",
    contextTranslations: {
      en: "I'm reading just one story now and maybe another in the evening too.",
      ru: "Я прочту сейчас только одну статью и, возможно, ещё одну вечером.",
    },
  },
  {
    id: "starter-tulla-menna",
    kind: "vocabulary",
    promptFi: "tulla · mennä",
    subtitleFi: "come & go",
    metaNote: "Core motion verbs",
    glosses: { en: "to come · to go", ru: "приходить · идти/ехать" },
    contextFi: "Tulen kotiin viideltä ja menen sitten lenkille.",
    contextTranslations: {
      en: "I come home at five and then go for a walk.",
      ru: "Я приду домой в пять, а потом пойду гулять.",
    },
  },
  {
    id: "starter-sanoa-kertoa",
    kind: "vocabulary",
    promptFi: "sanoa · kertoa",
    subtitleFi: "say & tell",
    metaNote: "Used in almost every news headline",
    glosses: { en: "to say · to tell / report", ru: "сказать · рассказать / сообщить" },
    contextFi: "Artikkeli kertoo, mitä ministeri sanoi aamulla.",
    contextTranslations: {
      en: "The article reports what the minister said in the morning.",
      ru: "Статья рассказывает, что министр сказал утром.",
    },
  },
  {
    id: "starter-voida-pitaa",
    kind: "vocabulary",
    promptFi: "voida · pitää · haluta",
    subtitleFi: "can · must/like · want",
    metaNote: "Followed by a second verb in basic form",
    glosses: { en: "can · must/like · to want", ru: "мочь · нужно/нравиться · хотеть" },
    contextFi: "Haluan lukea suomea ja voin kuunnella lauseen hitaasti.",
    contextTranslations: {
      en: "I want to read Finnish and I can listen to the sentence slowly.",
      ru: "Я хочу читать по-фински и могу послушать предложение медленно.",
    },
  },
  {
    id: "starter-hyva-uusi",
    kind: "vocabulary",
    promptFi: "hyvä · uusi · suuri · pieni",
    subtitleFi: "core adjectives",
    metaNote: "Basic descriptive words",
    glosses: { en: "good · new · big · small", ru: "хороший · новый · большой · маленький" },
    contextFi: "Pieni uusi sana tekee suuren eron.",
    contextTranslations: {
      en: "A small new word makes a big difference.",
      ru: "Одно маленькое новое слово имеет большое значение.",
    },
  },
  {
    id: "starter-paljon-vahan",
    kind: "vocabulary",
    promptFi: "paljon · vähän · hyvin",
    subtitleFi: "amount & quality",
    metaNote: "Use with partitive: paljon uutisia",
    glosses: { en: "a lot · a little · well/very", ru: "много · немного · хорошо/очень" },
    contextFi: "Puhun vielä vähän, mutta ymmärrän jo hyvin.",
    contextTranslations: {
      en: "I still speak a little, but I already understand well.",
      ru: "Я пока говорю немного, но уже хорошо понимаю.",
    },
  },
  {
    id: "starter-case-ssa",
    kind: "grammar",
    promptFi: "talo·ssa / Suome·ssa",
    subtitleFi: "Inessive (-ssa / -ssä)",
    metaNote: "Ending meaning 'in / inside'",
    glosses: { en: "in the house / in Finland", ru: "в доме / в Финляндии" },
    contextFi: "Suomessa asuu paljon uusia opiskelijoita.",
    contextTranslations: {
      en: "Many new students live in Finland.",
      ru: "В Финляндии живёт много новых студентов.",
    },
  },
  {
    id: "starter-case-sta",
    kind: "grammar",
    promptFi: "talo·sta / Suome·sta",
    subtitleFi: "Elative (-sta / -stä)",
    metaNote: "Ending meaning 'from inside / about'",
    glosses: { en: "from the house / from or about Finland", ru: "из дома / из Финляндии, о Финляндии" },
    contextFi: "Luin uutisen Suomesta ja sen luonnosta.",
    contextTranslations: {
      en: "I read a news story about Finland and its nature.",
      ru: "Я прочитал новость о Финляндии и её природе.",
    },
  },
  {
    id: "starter-case-lla",
    kind: "grammar",
    promptFi: "asema·lla / minu·lla on",
    subtitleFi: "Adessive (-lla / -llä)",
    metaNote: "Means 'at / on', and 'minulla on' = I have",
    glosses: { en: "at the station / I have", ru: "на станции / у меня есть" },
    contextFi: "Minulla on aikaa lukea asemalla.",
    contextTranslations: {
      en: "I have time to read at the station.",
      ru: "У меня есть время почитать на вокзале.",
    },
  },
  {
    id: "starter-case-lle",
    kind: "grammar",
    promptFi: "minu·lle / asema·lle",
    subtitleFi: "Allative (-lle)",
    metaNote: "Means 'onto / to someone'",
    glosses: { en: "to me / to the station", ru: "мне / на станцию" },
    contextFi: "Kävelen asemalle ja kerron uutisen sinulle.",
    contextTranslations: {
      en: "I walk to the station and tell the news to you.",
      ru: "Я иду на станцию и рассказываю новость тебе.",
    },
  },
  {
    id: "starter-case-gen",
    kind: "grammar",
    promptFi: "Suome·n / minu·n",
    subtitleFi: "Genitive (-n)",
    metaNote: "Shows ownership or 'of'",
    glosses: { en: "Finland's (of Finland) / my", ru: "Финляндии / мой" },
    contextFi: "Suomen talvi ja minun uusi kirjani.",
    contextTranslations: {
      en: "Finland's winter and my new book.",
      ru: "Финская зима и моя новая книга.",
    },
  },
  {
    id: "starter-case-part",
    kind: "grammar",
    promptFi: "kahvi·a / suome·a",
    subtitleFi: "Partitive (-a / -ä / -ta)",
    metaNote: "Used for 'some', ongoing actions, and negatives",
    glosses: { en: "(some) coffee / Finnish (language)", ru: "(немного) кофе / финский язык" },
    contextFi: "Juon kahvia ja opiskelen suomea.",
    contextTranslations: {
      en: "I drink coffee and study Finnish.",
      ru: "Я пью кофе и учу финский.",
    },
  },
  {
    id: "starter-postp-mukaan",
    kind: "vocabulary",
    promptFi: "... mukaan / ... kanssa",
    subtitleFi: "after-word prepositions",
    metaNote: "Finnish places these AFTER the noun (-n + postposition)",
    glosses: { en: "according to ... / with ...", ru: "по словам ... / вместе с ..." },
    contextFi: "Ylen mukaan sää lämpenee ystävän kanssa.",
    contextTranslations: {
      en: "According to Yle, the weather warms up (with a friend).",
      ru: "По данным Yle, погода теплеет (с другом).",
    },
  },
  {
    id: "starter-kiitos",
    kind: "vocabulary",
    promptFi: "hei · kiitos · anteeksi",
    subtitleFi: "daily essentials",
    metaNote: "Everyday polite greetings",
    glosses: { en: "hi · thank you · excuse me / sorry", ru: "привет · спасибо · извините" },
    contextFi: "Hei! Kiitos avusta ja anteeksi, voisitko toistaa?",
    contextTranslations: {
      en: "Hi! Thanks for the help and sorry, could you repeat?",
      ru: "Привет! Спасибо за помощь и извините, не могли бы вы повторить?",
    },
  },
];

export const STARTER_CORE_CARD_COUNT = STARTER_SEEDS.length;

export function createStarterCoreDeckItems(
  nowIso = new Date().toISOString()
): SavedDeckItem[] {
  return STARTER_SEEDS.map((seed) => ({
    id: seed.id,
    kind: seed.kind,
    articleId: STARTER_DECK_ARTICLE_ID,
    articleTitleFi: "Starter Core Finnish",
    source: "Yle Uutiset",
    promptFi: seed.promptFi,
    subtitleFi: seed.subtitleFi,
    metaNote: seed.metaNote,
    glosses: { ...seed.glosses },
    contextFi: seed.contextFi,
    contextTranslations: { ...seed.contextTranslations },
    savedAt: nowIso,
    mastered: false,
    srs: {
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      dueAt: nowIso,
    },
  }));
}
