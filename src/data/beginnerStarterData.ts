import type { SupportedLocale } from "../i18n/types";
import type { TargetLanguage, VocabEntry } from "../types/linguistics";
import {
  normalizeLookupToken,
  syllabifyFinnishWord,
} from "../utils/finnishSyllables";

export interface BeginnerWordLookup {
  surface: string;
  syllables: string;
  lemma: string;
  partOfSpeech: string;
  morphologyNote?: string;
  glosses: Record<TargetLanguage, string>;
  tip?: Record<SupportedLocale, string>;
  vocabEntry?: VocabEntry;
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

  return {
    surface: cleanSurface,
    syllables,
    lemma: core.lemma,
    partOfSpeech: core.pos[locale],
    glosses: { ...core.glosses },
    tip: core.tip,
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

export const CORE_WORD_GLOSS_POOL: ReadonlyArray<{
  lemma: string;
  glosses: Record<TargetLanguage, string>;
}> = Object.values(CORE_BEGINNER_WORDS).reduce<
  Array<{ lemma: string; glosses: Record<TargetLanguage, string> }>
>((acc, item) => {
  if (!acc.some((existing) => existing.glosses.en === item.glosses.en)) {
    acc.push({ lemma: item.lemma, glosses: item.glosses });
  }
  return acc;
}, []);


