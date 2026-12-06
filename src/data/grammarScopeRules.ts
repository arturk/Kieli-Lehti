import type { SupportedLocale } from "../i18n/types.ts";

export type GrammarScopeId =
  | "inner_location"
  | "outer_location"
  | "core_object_cases"
  | "state_role_cases"
  | "verb_tenses"
  | "voice_mood_negation"
  | "infinitives"
  | "rection_modifiers"
  | "clauses_participles";

export type CanonicalGrammarRuleId =
  | "inessiivi"
  | "elatiivi"
  | "illatiivi"
  | "adessiivi"
  | "ablatiivi"
  | "allatiivi"
  | "nominatiivi"
  | "genetiivi"
  | "partitiivi"
  | "essiivi"
  | "translatiivi"
  | "preesens"
  | "imperfekti"
  | "perfekti"
  | "pluskvamperfekti"
  | "passiivi"
  | "kieltolause"
  | "konditionaali"
  | "a-infinitiivi"
  | "ma-infinitiivi-illatiivi"
  | "ma-infinitiivi-inessiivi"
  | "ma-infinitiivi-elatiivi"
  | "e-infinitiivi"
  | "postpositio-genetiivi"
  | "verbirektio"
  | "omistusliite"
  | "lukusana-partitiivi"
  | "liitepartikkeli"
  | "ehtolause"
  | "relatiivilause"
  | "partisiippirakenne"
  | "eksistentiaalilause"
  | "konjunktio";

export type LocalizedCopy = Record<SupportedLocale, string>;

export interface StaticGrammarRule {
  id: CanonicalGrammarRuleId;
  scopeId: GrammarScopeId;
  termFi: string;
  shortName: LocalizedCopy;
  pattern: string;
  title: LocalizedCopy;
  whenUsed: LocalizedCopy;
  howFormed: LocalizedCopy;
  shortContrast: LocalizedCopy;
  simpleRule: LocalizedCopy;
}

export interface GrammarScopeFamily {
  id: GrammarScopeId;
  title: LocalizedCopy;
  overview: LocalizedCopy;
  rules: ReadonlyArray<StaticGrammarRule>;
}

export const GRAMMAR_SCOPE_FAMILIES: ReadonlyArray<GrammarScopeFamily> = [
  {
    id: "inner_location",
    title: {
      fi: "Sisäpaikallissijat",
      en: "Inner Location Cases",
      ru: "Внутренние местные падежи",
    },
    overview: {
      fi: "Kolme sijaa kuvaavat sisällä olemista, sieltä pois tulemista tai sisään menemistä.",
      en: "Three endings show being inside, coming out of, or going into an enclosed place or topic.",
      ru: "Три окончания показывают нахождение внутри, выход оттуда или движение внутрь.",
    },
    rules: [
      {
        id: "inessiivi",
        scopeId: "inner_location",
        termFi: "Inessiivi",
        shortName: {
          fi: "Inessiivi",
          en: "Inessiivi",
          ru: "Inessiivi",
        },
        pattern: "-ssa / -ssä",
        title: {
          fi: "Inessiivi — missä?",
          en: "Innessive — inside / in (inessiivi)",
          ru: "Инессив — где? внутри (inessiivi)",
        },
        whenUsed: {
          fi: "Kertoo, missä jokin on tai tapahtuu suljetun tilan, maan, kuukauden tai tilanteen sisällä.",
          en: "Used to show static location inside a place, country, month, or situation ('in' or 'inside').",
          ru: "Показывает нахождение внутри места, страны, месяца или ситуации («в чём-то / внутри»).",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon pääte -ssa tai -ssä vokaalisoinnun mukaan (talo → talossa, kylä → kylässä).",
          en: "Attach -ssa (back vowels a, o, u) or -ssä (front vowels ä, ö, y) to the word's weak inflection stem.",
          ru: "К основе слова добавляется -ssa (при твёрдых гласных a, o, u) или -ssä (при мягких ä, ö, y).",
        },
        shortContrast: {
          fi: "sisällä, jossakin",
          en: "inside, in",
          ru: "внутри, в (где?)",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -ssa tai -ssä, kun jokin on paikan tai asian sisällä (esimerkiksi talossa). Se vastaa pikkusanaa 'sisällä'.",
          en: "Add -ssa or -ssä to the end of a place word when something is inside it, like 'talossa' (in the house). Finnish glues 'inside' right onto the word instead of putting a small word in front.",
          ru: "Добавьте -ssa или -ssä в конец слова, когда кто-то или что-то находится внутри (например, talossa — в доме). Вместо отдельного слова «в» финский приклеивает его в конец.",
        },
      },
      {
        id: "elatiivi",
        scopeId: "inner_location",
        termFi: "Elatiivi",
        shortName: {
          fi: "Elatiivi",
          en: "Elatiivi",
          ru: "Elatiivi",
        },
        pattern: "-sta / -stä",
        title: {
          fi: "Elatiivi — mistä?",
          en: "Elative — out of / about (elatiivi)",
          ru: "Элатив — откуда? о чём? (elatiivi)",
        },
        whenUsed: {
          fi: "Ilmaisee liikettä jostakin ulos, alkuperää, materiaalia tai aihetta, josta puhutaan ('jostakin').",
          en: "Shows movement out of something, origin, material, or the topic someone speaks or thinks about ('from / about').",
          ru: "Обозначает движение изнутри наружу, источник, материал или тему речи («из / от / о чём-то»).",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon pääte -sta tai -stä (talo → talosta, tilanne → tilanteesta).",
          en: "Attach -sta or -stä to the word's inflection stem using vowel harmony (tilanne → tilanteesta).",
          ru: "К основе слова прибавляется окончание -sta или -stä по гармонии гласных (tilanne → tilanteesta).",
        },
        shortContrast: {
          fi: "pois jostakin, aiheesta",
          en: "out of, about",
          ru: "из, о чём-то",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -sta tai -stä, kun jokin tulee ulos sisältä tai kun puhutaan jostakin aiheesta. Se vastaa sanoja 'pois jostakin' tai 'aiheesta'.",
          en: "Add -sta or -stä to the end when something comes out of a place or when someone talks about a topic. It works just like saying 'out of' or 'about' at the end of the word.",
          ru: "Добавьте -sta или -stä в конец, когда что-то выходит изнутри или когда о чём-то говорят. Это как сказать «из» или «о» прямо в конце слова.",
        },
      },
      {
        id: "illatiivi",
        scopeId: "inner_location",
        termFi: "Illatiivi",
        shortName: {
          fi: "Illatiivi",
          en: "Illatiivi",
          ru: "Illatiivi",
        },
        pattern: "-Vn / -hVn / -seen",
        title: {
          fi: "Illatiivi — mihin?",
          en: "Illative — into / toward (illatiivi)",
          ru: "Иллатив — куда? внутрь (illatiivi)",
        },
        whenUsed: {
          fi: "Kertoo liikkeestä sisään, määränpäästä tai ajankohdan rajasta ('johonkin / asti').",
          en: "Marks movement into an enclosed place, a destination, or an end point in time ('into / to').",
          ru: "Показывает движение внутрь, направление к цели или предел времени («в / внутрь / к»).",
        },
        howFormed: {
          fi: "Pitennä lyhyen sanan loppuvokaali + n (talo → taloon) tai käytä päätettä -hVn, -seen tai monikossa -siin.",
          en: "Double the final vowel + -n on short stems (talo → taloon), or use -hVn / -seen (singular) and -siin (plural).",
          ru: "Удвойте конечную гласную + -n (talo → taloon) или используйте -hVn / -seen (ед. ч.) и -siin (мн. ч.).",
        },
        shortContrast: {
          fi: "sisään, kohti",
          en: "into, toward",
          ru: "внутрь, в (куда?)",
        },
        simpleRule: {
          fi: "Sanan loppuvokaali pitenee ja perään tulee -n (tai -seen / -hVn), kun mennään sisään jonnekin. Se tarkoittaa suuntaa 'sisään' tai 'kohti'.",
          en: "Stretch the last vowel and add -n (or -seen) when someone goes inside a place, like 'taloon' (into the house). Finnish puts the 'into' arrow right at the end of the word.",
          ru: "Продлите последнюю гласную и добавьте -n (или -seen), когда кто-то заходит внутрь, как «taloon» (в дом). Стрелка «внутрь» здесь приклеена в конце слова.",
        },
      },
    ],
  },
  {
    id: "outer_location",
    title: {
      fi: "Ulkopaikallissijat",
      en: "Outer & Surface Cases",
      ru: "Внешние местные падежи",
    },
    overview: {
      fi: "Kuvaavat pinnalla olemista, luota lähtemistä sekä vastaanottajaa tai pintaa kohti menemistä.",
      en: "Three endings express being on/at a surface, leaving a surface/person, or giving/moving onto something.",
      ru: "Три окончания выражают нахождение на поверхности/у кого-то, удаление с поверхности и направление к кому-то.",
    },
    rules: [
      {
        id: "adessiivi",
        scopeId: "outer_location",
        termFi: "Adessiivi",
        shortName: {
          fi: "Adessiivi",
          en: "Adessiivi",
          ru: "Adessiivi",
        },
        pattern: "-lla / -llä",
        title: {
          fi: "Adessiivi — millä / kenellä?",
          en: "Adessive — on / at / by means of (adessiivi)",
          ru: "Адессив — на / у / при помощи (adessiivi)",
        },
        whenUsed: {
          fi: "Kertoo pinnalla tai tapahtumassa olemisesta, omistamisesta (minulla on) tai välineestä ('jollakin').",
          en: "Used for surfaces and open places ('on/at'), ownership ('minulla on'), time periods, and tools or means ('with/by').",
          ru: "Указывает на поверхность («на»), нахождение у кого-то, владение (minulla on) или инструмент действия.",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon -lla tai -llä (pöytä → pöydällä, kevät → keväällä).",
          en: "Add -lla or -llä (matching vowel harmony) to the weak inflection stem (pöytä → pöydällä).",
          ru: "К слабой основе слова добавляется -lla или -llä по гармонии гласных (pöytä → pöydällä).",
        },
        shortContrast: {
          fi: "päällä, luona, väline",
          en: "on, at, using",
          ru: "на, у, чем-то",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -lla tai -llä, kun jokin on päällä, ulkona paikassa, jonkun luona tai tehdään jollakin välineellä. Sama loppu kertoo myös omistamisen (minulla on).",
          en: "Add -lla or -llä when something sits on top of something, happens at an open place, or is used as a tool (like a bus or a pen). Finnish also uses this ending for 'I have' (minulla on).",
          ru: "Добавьте -lla или -llä, когда что-то лежит сверху, происходит на открытом месте или служит инструментом. Этим же окончанием говорят «у меня есть» (minulla on).",
        },
      },
      {
        id: "ablatiivi",
        scopeId: "outer_location",
        termFi: "Ablatiivi",
        shortName: {
          fi: "Ablatiivi",
          en: "Ablatiivi",
          ru: "Ablatiivi",
        },
        pattern: "-lta / -ltä",
        title: {
          fi: "Ablatiivi — miltä / keneltä?",
          en: "Ablative — off / from someone (ablatiivi)",
          ru: "Аблатив — с поверхности / от кого (ablatiivi)",
        },
        whenUsed: {
          fi: "Ilmaisee pinnalta pois liikkumista, ihmiseltä saamista tai kysymistä sekä miltä jokin tuntuu tai näyttää.",
          en: "Marks moving off an open surface, receiving/hearing from a person, or how something looks, sounds, or tastes.",
          ru: "Показывает движение с поверхности, получение/вопрос от человека, а также впечатление («кажется каким»).",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon -lta tai -ltä (asema → asemalta, hän → häneltä).",
          en: "Attach -lta or -ltä to the weak inflection stem (asema → asemalta, työ → työltä).",
          ru: "К слабой основе прибавляется окончание -lta или -ltä (asema → asemalta).",
        },
        shortContrast: {
          fi: "pinnalta, joltakulta",
          en: "off, from person",
          ru: "с, от кого-то",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -lta tai -ltä, kun jokin lähtee pois pinnalta tai saadaan toiselta ihmiseltä. Sama loppu kertoo myös, miltä jokin näyttää tai tuntuu.",
          en: "Add -lta or -ltä when something leaves a surface, comes from a person, or seems a certain way (like looking nice). Think of it as an 'off' or 'from someone' sticker.",
          ru: "Добавьте -lta или -ltä, когда что-то уходит с поверхности, получено от человека или кажется каким-то. Это наклейка со смыслом «с» или «от кого-то».",
        },
      },
      {
        id: "allatiivi",
        scopeId: "outer_location",
        termFi: "Allatiivi",
        shortName: {
          fi: "Allatiivi",
          en: "Allatiivi",
          ru: "Allatiivi",
        },
        pattern: "-lle",
        title: {
          fi: "Allatiivi — mille / kenelle?",
          en: "Allative — onto / to someone (allatiivi)",
          ru: "Аллатив — на поверхность / кому (allatiivi)",
        },
        whenUsed: {
          fi: "Näyttää liikkeen pinnalle tai vastaanottajan, jolle annetaan, kerrotaan tai tehdään jotakin.",
          en: "Shows movement onto a surface ('onto') or marks the recipient/person benefiting from an action ('to/for').",
          ru: "Обозначает направление на поверхность («на») или адресата действия («кому / для кого»).",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon aina sama pääte -lle (ranta → rannalle, pelaaja → pelaajalle).",
          en: "Attach -lle (no vowel-harmony change) to the word's weak inflection stem (ranta → rannalle).",
          ru: "К слабой основе всегда добавляется неизменное окончание -lle (ranta → rannalle).",
        },
        shortContrast: {
          fi: "pinnalle, jollekin",
          en: "onto, to/for",
          ru: "на, кому-то",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -lle, kun mennään jonkin päälle tai annetaan ja kerrotaan jotakin toiselle ihmiselle. Se on kuin 'jollekin' tai 'pinnalle'.",
          en: "Add -lle to the end when moving onto a surface or giving and telling something to a person. It always stays -lle, like an easy 'to' or 'onto' tag.",
          ru: "Добавьте -lle в конец, когда что-то кладут на поверхность или отдают и говорят человеку. Это неизменная концовка со смыслом «на» или «кому-то».",
        },
      },
    ],
  },
  {
    id: "core_object_cases",
    title: {
      fi: "Perussijat ja objekti",
      en: "Core & Object Cases",
      ru: "Основные падежи и объект",
    },
    overview: {
      fi: "Nämä sijat kertovat tekijän, omistajan sekä sen, onko tekemisen kohde kokonainen vai keskeneräinen.",
      en: "These core forms name the subject, show links/possession, and tell whether an object is complete or ongoing/partial.",
      ru: "Эти падежи называют подлежащее, показывают связь/принадлежность и делят объект на целый и частичный.",
    },
    rules: [
      {
        id: "nominatiivi",
        scopeId: "core_object_cases",
        termFi: "Nominatiivi",
        shortName: {
          fi: "Nominatiivi",
          en: "Nominatiivi",
          ru: "Nominatiivi",
        },
        pattern: "perusmuoto / -t",
        title: {
          fi: "Nominatiivi — kuka / mikä / mitkä?",
          en: "Nominative — base & plural -t (nominatiivi)",
          ru: "Номинатив — базовая форма / мн. ч. -t (nominatiivi)",
        },
        whenUsed: {
          fi: "Käytetään lauseen tekijänä (subjekti), sanakirjamuotona sekä monikossa tai passiivissa kokonaisena objektina.",
          en: "Used for the sentence subject, dictionary base form, and total objects in plural (-t) or passive sentences.",
          ru: "Используется для подлежащего, словарной формы, а также для полного объекта во множественном числе (-t) или в пассиве.",
        },
        howFormed: {
          fi: "Yksikössä ei ole päätettä (talo, päätös). Monikko syntyy lisäämällä vartaloon -t (päätökset, toimet).",
          en: "Singular has no ending (base word). Plural adds -t to the inflection stem (toimi → toimet, päätös → päätökset).",
          ru: "В единственном числе окончания нет (базовая форма). Множественное число образуется с помощью -t на основе.",
        },
        shortContrast: {
          fi: "tekijä, kokonainen",
          en: "subject, whole plural",
          ru: "подлежащее, целое мн. ч.",
        },
        simpleRule: {
          fi: "Yksi asia on tavallisessa perusmuodossa, ja kun asioita on useampi, kaikkien kuvaavien sanojenkin loppuun tulee -t. Ne ikään kuin pukeutuvat samanlaiseen pelipaitaan.",
          en: "One thing uses its plain home word, and when there is more than one, every word in the group puts on a -t ending. Unlike English, which only changes the last word, Finnish puts -t on all of them.",
          ru: "Для одного предмета берётся обычное слово, а когда их много, окончание -t надевают сразу все слова в группе. Они будто надевают одинаковую форму.",
        },
      },
      {
        id: "genetiivi",
        scopeId: "core_object_cases",
        termFi: "Genetiivi",
        shortName: {
          fi: "Genetiivi",
          en: "Genetiivi",
          ru: "Genetiivi",
        },
        pattern: "-n / -den / -tten",
        title: {
          fi: "Genetiivi — kenen / minkä?",
          en: "Genitive — possession & total object (genetiivi)",
          ru: "Генитив — принадлежность и полный объект (genetiivi)",
        },
        whenUsed: {
          fi: "Näyttää omistajan tai määrittäjän ennen sanaa, esiintyy postpositioiden edellä ja toimii yksikössä loppuun viedyn teon kohteena.",
          en: "Shows ownership/association before a noun, pairs with postpositions, and marks a completed singular object in active clauses.",
          ru: "Показывает принадлежность перед существительным, сочетается с послелогами и отмечает завершённый объект в ед. ч.",
        },
        howFormed: {
          fi: "Lisää yksikön vartaloon -n (Suomi → Suomen, auto → auton) ja monikkoon -en, -den tai -tten.",
          en: "Add -n to the singular stem (Suomi → Suomen). Plural uses -en, -den, or -tten.",
          ru: "В единственном числе к основе добавляется -n (Suomi → Suomen), во множественном — -en, -den или -tten.",
        },
        shortContrast: {
          fi: "omistus, valmis kohde",
          en: "whose, finished object",
          ru: "чей, завершённый объект",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -n, kun jokin kuuluu jollekulle tai kun yksi asia tehdään valmiiksi loppuun asti. Se vastaa usein englannin 's-loppua.",
          en: "Add -n to the end to show who owns something (like 'Suomen' = Finland's) or to show that one whole action finished completely. It works like adding 's in English.",
          ru: "Добавьте -n в конец, чтобы показать, чья это вещь, или что с одним предметом дело довели до самого конца.",
        },
      },
      {
        id: "partitiivi",
        scopeId: "core_object_cases",
        termFi: "Partitiivi",
        shortName: {
          fi: "Partitiivi",
          en: "Partitiivi",
          ru: "Partitiivi",
        },
        pattern: "-a / -ä / -ta / -tä",
        title: {
          fi: "Partitiivi — keskeneräinen / osa",
          en: "Partitive — partial, ongoing, negative (partitiivi)",
          ru: "Партитив — часть, процесс, отрицание (partitiivi)",
        },
        whenUsed: {
          fi: "Käytetään keskeneräisen tai jatkuvan teon kohteessa, kieltolauseen objektissa, ainesanoissa sekä lukusanojen (2, 3...) jälkeen.",
          en: "Used for ongoing/incomplete actions, negative objects, uncounted amounts, and singular nouns counted after numbers 2+.",
          ru: "Используется для незавершённого действия, объекта при отрицании, неисчисляемых веществ и счёта после чисел (2, 3...).",
        },
        howFormed: {
          fi: "Lisää yksikössä -a/-ä, -ta/-tä tai -tta/-ttä sanatyypin mukaan (maito → maitoa, päätös → päätöstä).",
          en: "Add -a/-ä, -ta/-tä, or -tta/-ttä based on the noun ending (maito → maitoa, päätös → päätöstä).",
          ru: "Добавляется -a/-ä, -ta/-tä или -tta/-ttä в зависимости от типа основы слова (maito → maitoa).",
        },
        shortContrast: {
          fi: "osa, kesken, kielto",
          en: "partial, ongoing, neg.",
          ru: "часть, процесс, отриц.",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -a, -ä, -ta tai -tä, kun tekeminen on vielä kesken, kyse on vain osasta tai lauseessa sanotaan 'ei'. Se tarkoittaa: 'ei vielä valmis' tai 'jonkin verran'.",
          en: "Add -a, -ä, -ta, or -tä when an action is still unfinished, only part of something is meant, or the sentence says 'not'. Think of it as an 'in progress or some of it' ending.",
          ru: "Добавьте -a, -ä, -ta или -tä, когда действие ещё не закончено, речь идёт только о части или в предложении есть «не». Это знак незавершённости.",
        },
      },
    ],
  },
  {
    id: "state_role_cases",
    title: {
      fi: "Olomuoto ja muutos",
      en: "State & Role Cases",
      ru: "Состояние и изменение",
    },
    overview: {
      fi: "Kaksi sijaa kertovat, missä roolissa tai tilassa joku on nyt tai miksi se muuttuu.",
      en: "Two cases contrast a current role or time frame with turning into a new state or result.",
      ru: "Два падежа противопоставляют текущую роль или время переходу в новое состояние или результат.",
    },
    rules: [
      {
        id: "essiivi",
        scopeId: "state_role_cases",
        termFi: "Essiivi",
        shortName: {
          fi: "Essiivi",
          en: "Essiivi",
          ru: "Essiivi",
        },
        pattern: "-na / -nä",
        title: {
          fi: "Essiivi — rooli tai ajankohta",
          en: "Essive — as a role / on a day (essiivi)",
          ru: "Эссив — в роли кого / когда (essiivi)",
        },
        whenUsed: {
          fi: "Kertoo tilapäisestä tehtävästä tai roolista ('opettajana') sekä tarkoista päivistä ja vuosista ('maanantaina', 'tänä vuonna').",
          en: "Shows a temporary role or capacity ('working as a teacher') and exact days, dates, or years ('on Monday', 'this year').",
          ru: "Показывает временную роль или статус («работать кем-то») и точные даты/дни («в понедельник», «в этом году»).",
        },
        howFormed: {
          fi: "Lisää vahvaan vokaalivartaloon -na tai -nä (vuosi → vuote- → vuonna, lapsi → lapsena).",
          en: "Attach -na or -nä to the strong vowel stem (lapsi → lapsena, maanantai → maanantaina).",
          ru: "К сильной гласной основе добавляется -na или -nä (lapsi → lapsena, maanantai → maanantaina).",
        },
        shortContrast: {
          fi: "roolissa, ajankohtana",
          en: "as (role), on (day)",
          ru: "в роли, в (день/год)",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -na tai -nä, kun kerrotaan missä roolissa joku on ('opettajana') tai minä päivänä tai vuonna jotakin tapahtuu ('maanantaina').",
          en: "Add -na or -nä to say what role someone has right now (like 'working as a teacher') or to name an exact day or year (like 'on Monday').",
          ru: "Добавьте -na или -nä, чтобы сказать, в какой роли кто-то сейчас работает, или назвать точный день или год (например, «в понедельник»).",
        },
      },
      {
        id: "translatiivi",
        scopeId: "state_role_cases",
        termFi: "Translatiivi",
        shortName: {
          fi: "Translatiivi",
          en: "Translatiivi",
          ru: "Translatiivi",
        },
        pattern: "-ksi",
        title: {
          fi: "Translatiivi — muutos / tarkoitus",
          en: "Translative — becoming / turning into (translatiivi)",
          ru: "Транслатив — становление / цель (translatiivi)",
        },
        whenUsed: {
          fi: "Näyttää muutoksen lopputuloksen ('tulla valmiiksi'), kielen ('suomeksi') tai aiotun ajan ja tarkoituksen ('yöksi').",
          en: "Expresses becoming or changing into something, a language ('in Finnish'), or an intended duration/purpose ('for the night').",
          ru: "Показывает переход в новое состояние («стать кем/каким»), язык («по-фински») или цель/срок («на ночь»).",
        },
        howFormed: {
          fi: "Lisää taivutusvartaloon pääte -ksi (valmis → valmiiksi, suomi → suomeksi).",
          en: "Add -ksi to the weak inflection stem; no vowel-harmony change needed (suomi → suomeksi).",
          ru: "К слабой основе добавляется неизменное окончание -ksi (suomi → suomeksi).",
        },
        shortContrast: {
          fi: "joksikin muuttuminen",
          en: "becoming, into",
          ru: "стать кем/чем",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -ksi, kun jokin muuttuu toiseksi, tulee valmiiksi tai kun nimetään kieli ('suomeksi'). Se kertoo muutoksen lopputuloksen.",
          en: "Add -ksi to the end when something changes or turns into something new (like turning ready), or to name a language ('suomeksi' = in Finnish).",
          ru: "Добавьте -ksi в конец, когда кто-то или что-то превращается в новое состояние, становится готовым или называется язык (по-фински — suomeksi).",
        },
      },
    ],
  },
  {
    id: "verb_tenses",
    title: {
      fi: "Aikamuodot",
      en: "Verb Tenses",
      ru: "Времена глагола",
    },
    overview: {
      fi: "Neljä aikamuotoa erottavat nykyhetken, päättyneen menneen, nykyhetkeen ulottuvan teon ja sitä varhaisemman ajan.",
      en: "Four verb tenses place events in the present, finished past, past tied to now, or earlier past.",
      ru: "Четыре времени различают настоящее, завершённое прошлое, прошлое с результатом сейчас и предпрошедшее.",
    },
    rules: [
      {
        id: "preesens",
        scopeId: "verb_tenses",
        termFi: "Preesens",
        shortName: {
          fi: "Preesens",
          en: "Preesens",
          ru: "Preesens",
        },
        pattern: "-n / -t / -V / -vat",
        title: {
          fi: "Preesens — nyt tai tulevaisuudessa",
          en: "Present tense — now & future (preesens)",
          ru: "Настоящее время — сейчас и будущее (preesens)",
        },
        whenUsed: {
          fi: "Kuvaa parhaillaan tapahtuvaa, toistuvaa tai tulevaa tekemistä, sillä suomessa ei ole erillistä futuuria.",
          en: "Used for actions happening now, general truths, and future plans (Finnish uses present tense plus time words for future).",
          ru: "Обозначает действие сейчас, регулярное действие и будущее время (отдельного будущего времени в финском нет).",
        },
        howFormed: {
          fi: "Liitä verbin vartaloon persoonapääte (-n, -t, pitkä vokaali, -mme, -tte, -vat/-vät).",
          en: "Attach person endings directly to the verb stem (-n, -t, doubled vowel for he/she, -mme, -tte, -vat/-vät).",
          ru: "К основе глагола добавляется личное окончание (-n, -t, долгая гласная, -mme, -tte, -vat/-vät).",
        },
        shortContrast: {
          fi: "tapahtuu nyt / pian",
          en: "now or future",
          ru: "сейчас / скоро",
        },
        simpleRule: {
          fi: "Tekemistä kuvaava sana näyttää päätteellä, kuka tekee nyt tai pian. Suomessa ei ole erillistä tulevaisuuden muotoa, vaan sama muoto toimii myös huomisesta puhuttaessa.",
          en: "The ending on the action word tells who is doing it right now (like -n for I, -vat for they). Finnish also uses this exact same present form for tomorrow and future plans.",
          ru: "Концовка слова-действия показывает, кто делает это сейчас. Отдельного будущего времени в финском нет, поэтому эти же формы используют и для планов на завтра.",
        },
      },
      {
        id: "imperfekti",
        scopeId: "verb_tenses",
        termFi: "Imperfekti",
        shortName: {
          fi: "Imperfekti",
          en: "Imperfekti",
          ru: "Imperfekti",
        },
        pattern: "-i- / -si-",
        title: {
          fi: "Imperfekti — päättynyt mennyt",
          en: "Past tense — finished past (imperfekti)",
          ru: "Прошедшее время — факт в прошлом (imperfekti)",
        },
        whenUsed: {
          fi: "Kuvaa mennyttä tapahtumaa, joka tapahtui ja päättyi tiettynä aikana menneisyydessä (kuten 'eilen tapahtui').",
          en: "Tells about an event that happened and finished at a definite past time ('did / happened').",
          ru: "Описывает действие или событие, которое произошло и завершилось в прошлом («сделал / произошло»).",
        },
        howFormed: {
          fi: "Lisää vartaloon menneen ajan tunnus -i- (tai -si-) ja persoonapääte (sanoa → sanoi, vastata → vastasi).",
          en: "Insert the past marker -i- (or -si- on V-ta verbs) before person endings (sanoa → sanoi, pelata → pelasi).",
          ru: "Между основой и личным окончанием ставится показатель -i- или -si- (sanoa → sanoi, pelata → pelasi).",
        },
        shortContrast: {
          fi: "päättynyt mennyt",
          en: "finished past",
          ru: "завершённое прошлое",
        },
        simpleRule: {
          fi: "Tekemistä kuvaavan sanan sisään sujahtaa -i- tai -si-, kun asia tapahtui ja loppui jo aikaisemmin. Se on kuin aikakone, joka vie tarinan eiliseen.",
          en: "Slip a small -i- or -si- inside the action word to show the event already happened and finished earlier. Think of that -i- as a tiny 'yesterday' badge.",
          ru: "Внутрь слова-действия вставляется маленькая -i- или -si-, чтобы показать: всё уже произошло и закончилось раньше. Эта -i- работает как значок «вчера».",
        },
      },
      {
        id: "perfekti",
        scopeId: "verb_tenses",
        termFi: "Perfekti",
        shortName: {
          fi: "Perfekti",
          en: "Perfekti",
          ru: "Perfekti",
        },
        pattern: "on + -nut / -nyt",
        title: {
          fi: "Perfekti — mennyt vaikuttaa nyt",
          en: "Perfect — past tied to now (perfekti)",
          ru: "Перфект — результат к настоящему (perfekti)",
        },
        whenUsed: {
          fi: "Käytetään menneestä teosta, jonka tulos on yhä voimassa nyt, tai kokemuksesta ilman tarkkaa aikaa (kuten englannin 'has done').",
          en: "Used when a past action still matters now, continues into the present, or happened at an unspecified time ('has/have done').",
          ru: "Используется, когда прошлое действие важно сейчас, имеет результат в настоящем или время не уточняется (как англ. 'has done').",
        },
        howFormed: {
          fi: "Yhdistä olla-verbin preesens (on / ovat / olen) ja pääverbin menneen ajan partisiippi -nut/-nyt (monikossa -neet, passiivissa -tu/-ty).",
          en: "Pair present-tense olla (on / ovat / olen) with the past participle ending in -nut/-nyt (plural -neet, passive -tu/-ty).",
          ru: "Сочетайте глагол olla в настоящем времени (on / ovat) и причастие на -nut/-nyt (мн. ч. -neet, пассив -tu/-ty).",
        },
        shortContrast: {
          fi: "vaikuttaa nykyhetkeen",
          en: "past tied to now",
          ru: "результат сейчас",
        },
        simpleRule: {
          fi: "Lauseessa on kaksi sanaa: 'on' (tai 'ovat') ja sana, jonka lopussa on -nut/-nyt (tai -tu). Se kertoo jo tehdystä asiasta, joka tuntuu ja näkyy vielä nytkin.",
          en: "Two words team up here: 'on' (is/has) plus an action word ending in -nut/-nyt or -tu. It tells about something done earlier whose result still matters right now.",
          ru: "Два слова работают вместе: «on» и слово-действие на -nut/-nyt или -tu. Это значит, что дело уже сделали раньше, а результат виден прямо сейчас.",
        },
      },
      {
        id: "pluskvamperfekti",
        scopeId: "verb_tenses",
        termFi: "Pluskvamperfekti",
        shortName: {
          fi: "Pluskvamperfekti",
          en: "Pluskvamperfekti",
          ru: "Pluskvamperfekti",
        },
        pattern: "oli + -nut / -nyt",
        title: {
          fi: "Pluskvamperfekti — aiempi mennyt",
          en: "Pluperfect — earlier past (pluskvamperfekti)",
          ru: "Плюсквамперфект — предпрошедшее (pluskvamperfekti)",
        },
        whenUsed: {
          fi: "Kertoo tapahtumasta, joka oli ehtinyt sattua jo ennen toista mennyttä tapahtumaa (kuten englannin 'had done').",
          en: "Describes an action that had already happened before another past event ('had done').",
          ru: "Называет действие, которое уже произошло раньше другого события в прошлом (как англ. 'had done').",
        },
        howFormed: {
          fi: "Yhdistä olla-verbin imperfekti (oli / olivat) ja partisiippi -nut/-nyt/-neet (tai passiivissa -tu/-ty).",
          en: "Pair past-tense olla (oli / olivat) with the past participle -nut/-nyt/-neet (or passive -tu/-ty).",
          ru: "Сочетайте глагол olla в прошедшем времени (oli / olivat) и причастие на -nut/-nyt/-neet (пассив -tu/-ty).",
        },
        shortContrast: {
          fi: "ennen muuta mennyttä",
          en: "earlier past ('had')",
          ru: "раньше др. прошлого",
        },
        simpleRule: {
          fi: "Lauseessa käytetään sanaa 'oli' (tai 'olivat') yhdessä -nut/-nyt-loppuisen sanan kanssa. Se näyttää, että asia oli ehtinyt tapahtua jo ennen muuta vanhaa tarinaa.",
          en: "Pair 'oli' (was/had) with a word ending in -nut/-nyt to show one event had already finished even earlier than another past story.",
          ru: "Сочетание «oli» со словом на -nut/-nyt показывает, что событие успело произойти ещё раньше другой старой истории.",
        },
      },
    ],
  },
  {
    id: "voice_mood_negation",
    title: {
      fi: "Passiivi, kielto ja tapaluokat",
      en: "Voice, Negation & Mood",
      ru: "Пассив, отрицание и наклонение",
    },
    overview: {
      fi: "Verbin rakenne kertoo, onko tekijä nimetön, kielletäänkö asia vai onko kyse ehdollisesta ajatuksesta.",
      en: "These verb patterns mark an unnamed actor, negate a clause, or shift an action into hypothetical/conditional territory.",
      ru: "Эти глагольные формы показывают безымянного исполнителя, отрицание действия или условность/предположение.",
    },
    rules: [
      {
        id: "passiivi",
        scopeId: "voice_mood_negation",
        termFi: "Passiivi",
        shortName: {
          fi: "Passiivi",
          en: "Passiivi",
          ru: "Passiivi",
        },
        pattern: "-taan / -tiin / on -ttu",
        title: {
          fi: "Passiivi — tekijää ei mainita",
          en: "Impersonal passive (passiivi)",
          ru: "Безличный пассив (passiivi)",
        },
        whenUsed: {
          fi: "Käytetään uutisissa ja yleisissä toteamuksissa, kun teon tekijänä on ihmisiä mutta tekijää ei nimetä.",
          en: "Used constantly in Finnish news when people do something, without naming who the specific actors are ('is/was done').",
          ru: "Часто используется в новостях, когда действие совершается людьми, но конкретный исполнитель не назван («делают / сделано»).",
        },
        howFormed: {
          fi: "Preesensissä pääte -taan/-tään tai -daan/-dään (tehdään), menneessä -ttiin (tehtiin) ja perfektissä on + -tu/-ty/-ttu (on tehty).",
          en: "Present ends in -taan/-tään or -daan/-dään (tehdään), past in -ttiin/-tiin (tehtiin), and perfect uses on + -tu/-ty/-ttu.",
          ru: "Настоящее время на -taan/-tään (-daan/-dään), прошедшее на -ttiin/-tiin, перфект — on + -tu/-ty/-ttu.",
        },
        shortContrast: {
          fi: "yleinen / nimetön tekijä",
          en: "unnamed actor",
          ru: "без указания лица",
        },
        simpleRule: {
          fi: "Sanan loppuun tulee -taan/-daan (tai menneessä -ttiin), kun ihmiset tekevät jotakin mutta kukaan ei sano, ketkä tarkalleen. Se on uutisten tapa sanoa 'näin tehdään'.",
          en: "Add -taan/-daan (or -ttiin for earlier) when people do something, without naming exactly who did it. It works like saying 'people do this' or 'it is done'.",
          ru: "Концовка -taan/-daan (или -ttiin для прошлого) значит, что люди что-то делают, но кто именно — не называют. Как по-русски «так делают» или «было сделано».",
        },
      },
      {
        id: "kieltolause",
        scopeId: "voice_mood_negation",
        termFi: "Kieltolause",
        shortName: {
          fi: "Kieltolause",
          en: "Kieltolause",
          ru: "Kieltolause",
        },
        pattern: "ei / en / et + kantamuoto",
        title: {
          fi: "Kieltolause — taipuva kieltoverbi",
          en: "Negation verb pattern (kieltolause)",
          ru: "Отрицание — глагол ei (kieltolause)",
        },
        whenUsed: {
          fi: "Kieltää tekemisen. Kieltolauseessa tekemisen kohde (objekti) vaihtuu lähes aina partitiiviin.",
          en: "Negates any action. Remember that objects inside a negative clause almost always switch to the partitive case.",
          ru: "Отрицает действие. Дополнение (объект) в отрицательном предложении почти всегда ставится в партитив.",
        },
        howFormed: {
          fi: "Kieltosana taipuu tekijän mukaan (en, et, ei, emme, ette, eivät), ja pääverbistä jää pois persoonapääte (ei avaudu) tai tulee -nut/-nyt menneessä.",
          en: "Conjugate the negation verb (en, et, ei, emme, ette, eivät) + stripped verb stem (ei avaudu), or + -nut/-nyt in past tense.",
          ru: "Спрягается сам глагол отрицания (en, et, ei, emme, ette, eivät) + краткая основа без окончания (ei avaudu), в прошлом — -nut/-nyt.",
        },
        shortContrast: {
          fi: "kieltää teon",
          en: "negates verb",
          ru: "отрицание действия",
        },
        simpleRule: {
          fi: "Pikkusana 'ei' (tai 'en / et') ottaa tekijän päätteen itselleen, ja varsinainen tekeminen jää lyhyeksi pariksi sen perään. Kun tekeminen kielletään, kohde saa yleensä -a/-tä-lopun.",
          en: "The little 'no' word (en, et, ei, eivät) carries the person ending for who is saying no, leaving the main action word short and bare right behind it.",
          ru: "Маленькое слово «нет» (en, et, ei, eivät) само берёт личное окончание, а основное слово-действие за ним остаётся коротким и простым.",
        },
      },
      {
        id: "konditionaali",
        scopeId: "voice_mood_negation",
        termFi: "Konditionaali",
        shortName: {
          fi: "Konditionaali",
          en: "Konditionaali",
          ru: "Konditionaali",
        },
        pattern: "-isi-",
        title: {
          fi: "Konditionaali — olisi / tekisi",
          en: "Conditional mood — 'would' (konditionaali)",
          ru: "Условное наклонение — «бы» (konditionaali)",
        },
        whenUsed: {
          fi: "Ilmaisee ehtoa, toivetta, arviota, suunnitelmaa tai kohteliasta pyyntöä ('tekisi', 'olisi hyvä').",
          en: "Expresses hypothetical results, plans, estimates, wishes, or polite requests ('would do', 'could be').",
          ru: "Выражает условие, предположение, план, пожелание или вежливую просьбу («сделал бы», «было бы»).",
        },
        howFormed: {
          fi: "Lisää verbin vartaloon tunnus -isi- ennen persoonapäätettä (tulla → tulisi, voida → voisi).",
          en: "Insert -isi- before the person ending on the verb stem; 3rd-person singular takes no extra ending (tulla → tulisi).",
          ru: "Перед личным окончанием добавляется суффикс -isi-; в 3-м лице ед. ч. лишних окончаний нет (tulla → tulisi).",
        },
        shortContrast: {
          fi: "mahdollinen, toive ('-isi-')",
          en: "hypothetical ('would')",
          ru: "условие, «бы»",
        },
        simpleRule: {
          fi: "Sanan sisään laitetaan -isi-, kun asia ei ole vielä totta vaan toive, arvaus tai kohtelias idea. Se vastaa englannin sanaa 'would' ja venäjän sanaa 'бы'.",
          en: "Slip -isi- into the action word when you are imagining, guessing, wishing, or asking politely. That tiny -isi- works just like the English word 'would'.",
          ru: "Вставьте -isi- внутрь слова-действия, когда речь о мечте, догадке или вежливой просьбе. Эти три буквы работают точно так же, как русское «бы».",
        },
      },
    ],
  },
  {
    id: "infinitives",
    title: {
      fi: "Infinitiivit — verbiketjut",
      en: "Infinitive Verb Chains",
      ru: "Инфинитивы и связки глаголов",
    },
    overview: {
      fi: "Kun kaksi verbiä liittyy yhteen, toisen verbin pääte kertoo suhteen: perusmuoto, suuntaan pyrkiminen (-maan), käynnissä olo (-massa) vai lopettaminen (-masta).",
      en: "When two verbs link together, the second verb's ending shows how they connect: neutral base form, moving into an action (-maan), being in the middle of it (-massa), or stopping (-masta).",
      ru: "Когда в финском идут два глагола подряд, окончание второго показывает смысл связи: базовая форма, стремление/переход к действию (-maan), процесс (-massa) или прекращение (-masta).",
    },
    rules: [
      {
        id: "a-infinitiivi",
        scopeId: "infinitives",
        termFi: "A-infinitiivi",
        shortName: {
          fi: "A-infinitiivi",
          en: "A-infinitiivi",
          ru: "A-infinitiivi",
        },
        pattern: "-a / -ä / -da / -ta",
        title: {
          fi: "A-infinitiivi — perusmuoto",
          en: "1st infinitive — basic 'to do' (A-infinitiivi)",
          ru: "1-й инфинитив — базовая форма (A-infinitiivi)",
        },
        whenUsed: {
          fi: "Tämä on verbin sanakirjamuoto. Sitä käytetään tavallisten apu- ja tunneverbien kuten haluta, voida, täytyä ja yrittää jälkeen.",
          en: "This is the dictionary form of a verb. Used after modal, ability, and opinion verbs such as haluta (want), voida (can), täytyä (must), and yrittää (try).",
          ru: "Словарная форма глагола. Ставится после обычных глаголов вроде haluta (хотеть), voida (мочь), täytyä (нужно), yrittää (пытаться).",
        },
        howFormed: {
          fi: "Verbin perusmuoto päättyy tyypin mukaan päätteeseen -a/-ä, -da/-dä, -ta/-tä tai -la/-na/-ra (lukea, saada, pelata).",
          en: "Built directly as the verb's dictionary form ending in -a/-ä, -da/-dä, -ta/-tä, or -la/-na/-ra (lukea, saada, pelata).",
          ru: "Совпадает со словарной формой глагола на -a/-ä, -da/-dä, -ta/-tä или -la/-na/-ra (lukea, saada, pelata).",
        },
        shortContrast: {
          fi: "perusmuoto (voida tehdä)",
          en: "base 'to do'",
          ru: "базовый (мочь сделать)",
        },
        simpleRule: {
          fi: "Tämä on tekemisen sanakirjamuoto, joka tulee suoraan sanojen kuten 'haluta', 'voida' tai 'täytyä' perään. Se on kuin 'to do' ilman ylimääräisiä koukkuja.",
          en: "This is the plain dictionary form of an action word, used right after helper words like 'want', 'can', or 'must'. It works just like 'to do' in English.",
          ru: "Это обычная словарная форма слова-действия, которая идёт сразу после «хочу», «могу» или «нужно» — как обычное «сделать» в русском.",
        },
      },
      {
        id: "ma-infinitiivi-illatiivi",
        scopeId: "infinitives",
        termFi: "-maan (MA-infinitiivin illatiivi)",
        shortName: {
          fi: "-maan / -mään",
          en: "-maan (MA-infinitiivi)",
          ru: "-maan (MA-инфинитив)",
        },
        pattern: "-maan / -mään",
        title: {
          fi: "-maan/-mään — MA-infinitiivin illatiivi",
          en: "-maan / -mään — action-link infinitive (MA-infinitiivi)",
          ru: "-maan / -mään — инфинитив цели и начала (MA-infinitiivi)",
        },
        whenUsed: {
          fi: "Liittää toisen verbin tekemisen kohteeksi tai suunnaksi. Vaaditaan tiettyjen verbien jälkeen, kuten pyrkiä, alkaa/ruveta, mennä, tulla, jäädä, oppia, päästä ja auttaa.",
          en: "Links a verb to an action you move toward, start, learn, or try to achieve. Required after verbs like pyrkiä (seek), alkaa/ruveta (begin), mennä (go), jäädä (stay), oppia (learn), and auttaa (help).",
          ru: "Подключает второе действие как цель или начало процесса. Требуется после глаголов вроде pyrkiä (стремиться), alkaa/ruveta (начать), mennä (пойти), oppia (учиться), auttaa (помогать).",
        },
        howFormed: {
          fi: "Ota verbin vahva vokaalivartalo (he-muoto ilman -vät/-vat), lisää -ma/-mä ja illatiivin pääte -an/-än (ratkaista → ratkaise- → ratkaisemaan).",
          en: "Take the verb's strong stem (the 'they' present form minus -vat/-vät), add -ma/-mä, then attach the illative ending -an/-än (ratkaista → ratkaise- → ratkaisemaan).",
          ru: "Возьмите сильную основу (форма «они» без -vat/-vät), добавьте -ma/-mä и иллативное окончание -an/-än (ratkaista → ratkaise- → ratkaisemaan).",
        },
        shortContrast: {
          fi: "suunta tekemiseen (pyrkiä -maan)",
          en: "into doing (pyrkiä -maan)",
          ru: "к действию (pyrkiä -maan)",
        },
        simpleRule: {
          fi: "Kun joku pyytää, auttaa, menee tai yrittää päästä tekemään jotakin uutta, toinen sana saa -maan tai -mään -lopun. Se on kuin pieni nuoli, joka osoittaa uuteen tekoon.",
          en: "When someone asks, helps, goes, or starts getting into doing an action, Finnish puts -maan or -mään on that second action word. It acts like a little 'to' arrow pointing into the action.",
          ru: "Когда кто-то просит, помогает, идёт или начинает что-то делать, второе слово-действие берёт концовку -maan или -mään. Это стрелка к новому действию.",
        },
      },
      {
        id: "ma-infinitiivi-inessiivi",
        scopeId: "infinitives",
        termFi: "-massa (MA-infinitiivin inessiivi)",
        shortName: {
          fi: "-massa / -mässä",
          en: "-massa (käynnissä)",
          ru: "-massa (в процессе)",
        },
        pattern: "-massa / -mässä",
        title: {
          fi: "-massa/-mässä — meneillään oleva teko",
          en: "-massa / -mässä — in the middle of doing",
          ru: "-massa / -mässä — в процессе действия",
        },
        whenUsed: {
          fi: "Kertoo, että joku on juuri nyt tai parhaillaan tekemässä jotakin (usein olla-verbin kanssa, esim. 'on palaamassa') tai jossakin paikassa tekemässä.",
          en: "Shows someone is right in the middle of doing an action, most often with olla ('on palaamassa' = is returning / about to return).",
          ru: "Показывает, что действие происходит прямо сейчас или в процессе (обычно с olla: «on palaamassa» = как раз возвращается).",
        },
        howFormed: {
          fi: "Liitä verbin vahvaan vartaloon -ma/-mä ja inessiivin pääte -ssa/-ssä (palata → palaa- → palaamassa).",
          en: "Take the strong verb stem, add -ma/-mä, then attach the inessive ending -ssa/-ssä (palata → palaa- → palaamassa).",
          ru: "К сильной основе глагола добавьте -ma/-mä и окончание инессива -ssa/-ssä (palata → palaa- → palaamassa).",
        },
        shortContrast: {
          fi: "juuri tekemässä",
          en: "currently doing",
          ru: "в процессе сейчас",
        },
        simpleRule: {
          fi: "Sana 'on' yhdessä -massa tai -mässä -lopun kanssa kertoo, että joku on juuri tällä hetkellä tekemässä jotakin. Se on kuin pysäytyskuva keskeltä puuhaa.",
          en: "Pair 'is' (on) with -massa or -mässä on the action word to show someone is right in the middle of doing it at this exact moment.",
          ru: "Связка «on» с концовкой -massa или -mässä показывает, что кто-то занят этим прямо сейчас, в самую середину процесса.",
        },
      },
      {
        id: "ma-infinitiivi-elatiivi",
        scopeId: "infinitives",
        termFi: "-masta (MA-infinitiivin elatiivi)",
        shortName: {
          fi: "-masta / -mästä",
          en: "-masta (pois teosta)",
          ru: "-masta (прекратить)",
        },
        pattern: "-masta / -mästä",
        title: {
          fi: "-masta/-mästä — lopettaminen tai palaaminen",
          en: "-masta / -mästä — stopping or coming from doing",
          ru: "-masta / -mästä — выход или прекращение",
        },
        whenUsed: {
          fi: "Käytetään verbien kanssa, jotka ilmaisevat lopettamista, estämistä, kieltämistä tai palaamista (esim. lakata, estää, tulla jostakin tekemästä).",
          en: "Used after verbs meaning stop, prevent, forbid, or return from doing something (lakata, estää, kieltää, palata).",
          ru: "Ставится после глаголов прекращения, запрета, помехи или возвращения откуда-то (lakata, estää, palata).",
        },
        howFormed: {
          fi: "Liitä verbin vahvaan vartaloon -ma/-mä ja elatiivin pääte -sta/-stä (tehdä → teke- → tekemästä).",
          en: "Take the strong verb stem, add -ma/-mä, then attach the elative ending -sta/-stä (tehdä → teke- → tekemästä).",
          ru: "К сильной основе глагола добавьте -ma/-mä и окончание элатива -sta/-stä (tehdä → teke- → tekemästä).",
        },
        shortContrast: {
          fi: "lakkaa / estää tekemästä",
          en: "stop / from doing",
          ru: "перестать / помешать",
        },
        simpleRule: {
          fi: "Kun joku lopettaa tekemisen, estää sen tai palaa tekemästä jotakin, tekemissanan loppuun tulee -masta tai -mästä. Se näyttää, mistä puuhasta tullaan pois.",
          en: "Add -masta or -mästä when someone stops doing something, blocks it, or comes back from doing it. It shows stepping away from an action.",
          ru: "Концовка -masta или -mästä ставится, когда кто-то перестаёт что-то делать, мешает этому или возвращается с занятия.",
        },
      },
      {
        id: "e-infinitiivi",
        scopeId: "infinitives",
        termFi: "E-infinitiivi",
        shortName: {
          fi: "E-infinitiivi",
          en: "E-infinitiivi (-en / -essa)",
          ru: "E-infinitiivi (-en / -essa)",
        },
        pattern: "-en / -essa / -essä",
        title: {
          fi: "E-infinitiivi — tekemällä / aikana",
          en: "2nd infinitive — 'by doing / while doing' (E-infinitiivi)",
          ru: "2-й инфинитив — образ или время действия (E-infinitiivi)",
        },
        whenUsed: {
          fi: "Kertoo, millä tavalla pääverbin teko tehdään (-en, 'juosten') tai minkä aikana se tapahtuu (-essa/-essä, 'lukiessa').",
          en: "Shows the manner ('by doing / -ing' with -en) or simultaneous timing ('while doing' with -essa/-essä).",
          ru: "Показывает способ действия («как? делая» на -en) или одновременность («во время чего?» на -essa/-essä).",
        },
        howFormed: {
          fi: "Vaihda A-infinitiivin loppu-a/-ä e:ksi (jos vartalo loppuu e:hen, se muuttuu i:ksi) ja lisää -n tai -ssa/-ssä (tehdä → tehden).",
          en: "Replace the 1st infinitive's final -a/-ä with -e- (or -i- after e) and add -n or -ssa/-ssä (tehdä → tehden, tutkia → tutkiessa).",
          ru: "Конечная -a/-ä первого инфинитива меняется на -e- (после e — на -i-) + -n или -ssa/-ssä (tehdä → tehden).",
        },
        shortContrast: {
          fi: "tavalla / samaan aikaan",
          en: "by / while doing",
          ru: "как / во время чего",
        },
        simpleRule: {
          fi: "Loppu -en kertoo millä tavalla jotakin tehdään ('juosten'), ja -essa tai -essä kertoo että kaksi asiaa tapahtuu samaan aikaan ('lukiessa').",
          en: "Add -en to show how you do something ('running'), or -essa/-essä to show something else happens at the exact same time ('while reading').",
          ru: "Концовка -en объясняет способ («как? бегом»), а -essa/-essä показывает, что два дела происходят одновременно («пока читал»).",
        },
      },
    ],
  },
  {
    id: "rection_modifiers",
    title: {
      fi: "Rektio ja sanaliitot",
      en: "Word Links & Suffixes",
      ru: "Управление и суффиксы",
    },
    overview: {
      fi: "Suomessa tietyt verbit, lukusanat, suuntasanat ja omistuspäätteet määräävät tarkasti viereisen sanan muodon.",
      en: "In Finnish, specific verbs, postpositions, numbers, and possessive suffixes control which ending attaches to the linked word.",
      ru: "В финском языке глаголы, послелоги, числительные и суффиксы принадлежности жёстко задают форму соседнего слова.",
    },
    rules: [
      {
        id: "postpositio-genetiivi",
        scopeId: "rection_modifiers",
        termFi: "Postpositio + genetiivi",
        shortName: {
          fi: "Postpositio",
          en: "Postpositio + gen.",
          ru: "Послелог + ген.",
        },
        pattern: "[sana]-n + postpositio",
        title: {
          fi: "Postpositio + genetiivi",
          en: "Postposition + genitive (postpositio + genetiivi)",
          ru: "Послелог + родительный падеж (postpositio)",
        },
        whenUsed: {
          fi: "Toimii kuin englannin tai venäjän prepositio ('mukaan', 'vuoksi', 'aikana', 'kanssa'), mutta asettuu pääsanan jälkeen.",
          en: "Does the job of English prepositions ('according to', 'during', 'because of', 'with'), placed right after the noun.",
          ru: "Выполняет роль предлога («по словам», «во время», «из-за», «с»), но ставится после существительного.",
        },
        howFormed: {
          fi: "Aseta pääsana genetiiviin (-n) ja laita postpositio heti sen perään (uutistoimiston mukaan, sodan aikana).",
          en: "Put the main noun in the genitive (-n) and place the postposition immediately after it (raportin mukaan).",
          ru: "Существительное ставится в генитив (-n), а послелог следует сразу за ним (raportin mukaan).",
        },
        shortContrast: {
          fi: "suhdesana sanan jälkeen",
          en: "noun-n + link word",
          ru: "слово-n + послелог",
        },
        simpleRule: {
          fi: "Englannissa sanat kuten 'mukaan' tai 'aikana' tulevat eteen, mutta suomessa sana saa ensin -n-lopun ja suhdesana tulee vasta perässä.",
          en: "While English puts little link words like 'during' or 'according to' in front, Finnish puts -n on the main word first and places the link word right after it.",
          ru: "Там, где русский ставит предлог спереди («во время», «по словам»), финский сначала даёт главному слову -n, а слово-связку ставит следом.",
        },
      },
      {
        id: "verbirektio",
        scopeId: "rection_modifiers",
        termFi: "Verbirektio",
        shortName: {
          fi: "Verbirektio",
          en: "Verbirektio",
          ru: "Verbirektio",
        },
        pattern: "verbi + määrätty sija",
        title: {
          fi: "Verbirektio — verbin vaatima sija",
          en: "Verb government / case pairing (verbirektio)",
          ru: "Глагольное управление (verbirektio)",
        },
        whenUsed: {
          fi: "Monet suomen verbit vaativat tietyn sijapäätteen vakioparikseen, vaikka merkitys olisi samanlainen kuin muilla kielillä (esim. pitää + -sta, tutustua + -Vn, vaikuttaa + -Vn).",
          en: "Many Finnish verbs lock onto one specific case ending for their complement even when English uses a different preposition (pitää + -sta, tutustua + illatiivi).",
          ru: "Многие финские глаголы жёстко требуют определённого падежа (например, pitää + -sta «нравиться», vaikuttaa + illatiivi «влиять на»).",
        },
        howFormed: {
          fi: "Opettele verbi ja sen vaatima sija parina: pääverbi taipuu ajassa ja persoonassa, ja sitä täydentävä sana saa verbin määräämän sijapäätteen.",
          en: "Keep the verb + case as a fixed pair: conjugate the verb normally and attach the verb's required case ending to the linked word.",
          ru: "Запоминайте связку целиком: сам глагол спрягается обычно, а зависимое слово берёт требуемый этим глаголом падеж.",
        },
        shortContrast: {
          fi: "verbi valitsee sijan",
          en: "verb locks case",
          ru: "глагол задаёт падеж",
        },
        simpleRule: {
          fi: "Tietyt sanat kulkevat aina yhdessä oman pariloppunsa kanssa, aivan kuin lukko ja sen oma avain. Esimerkiksi 'pitää' haluaa aina -sta-lopun peräänsä.",
          en: "Some Finnish action words always pick one specific word-ending partner, like a lock that only takes one key. For example, 'pitää' (like) always asks for -sta on the next word.",
          ru: "Некоторые финские слова-действия всегда дружат только с одной концовкой, как замок со своим ключом. Например, «pitää» (нравиться) всегда просит -sta.",
        },
      },
      {
        id: "omistusliite",
        scopeId: "rection_modifiers",
        termFi: "Omistusliite",
        shortName: {
          fi: "Omistusliite",
          en: "Omistusliite",
          ru: "Omistusliite",
        },
        pattern: "-ni / -si / -nsa / -mme",
        title: {
          fi: "Omistusliite — kenen oma?",
          en: "Possessive suffix (omistusliite)",
          ru: "Притяжательный суффикс (omistusliite)",
        },
        whenUsed: {
          fi: "Kertoo omistajan ilman erillistä sanaa (esim. kotinsa = hänen kotinsa) tai viittaa lauseen tekijään myös muotojen kuten partisiippien lopussa.",
          en: "Shows who owns something directly at the end of the word ('my/your/their'), or points back to the sentence subject on participles.",
          ru: "Указывает на владельца прямо в конце слова («мой/твой/свой») или отсылает к подлежащему в причастных оборотах.",
        },
        howFormed: {
          fi: "Liitä persoonapääte (-ni, -si, -nsa/-nsä tai -Vn, -mme, -nne) sanan ja mahdollisen sijapäätteen perään (maa → maassaan).",
          en: "Attach -ni (my), -si (your), -nsa/-nsä or -Vn (his/her/their), -mme (our), or -nne (your pl.) at the very end after any case ending.",
          ru: "Суффикс (-ni, -si, -nsa/-nsä или -Vn, -mme, -nne) присоединяется самым последним — уже после падежного окончания.",
        },
        shortContrast: {
          fi: "omistaja sanan lopussa",
          en: "owner suffix at end",
          ru: "суффикс владельца",
        },
        simpleRule: {
          fi: "Sanan ihan perään liimataan pieni omistajan merkki (-ni = minun, -si = sinun, -nsa = hänen), joten erillistä 'my' tai 'his' -sanaa ei aina tarvita.",
          en: "Stick a tiny owner tag right at the very end of the word (-ni for my, -si for your, -nsa for his/her/their) so you do not even need a separate word like 'my' or 'his'.",
          ru: "В самый конец слова приклеивается короткая метка владельца (-ni — моё, -si — твоё, -nsa — его/её/их), и отдельное слово «мой» уже не обязательно.",
        },
      },
      {
        id: "lukusana-partitiivi",
        scopeId: "rection_modifiers",
        termFi: "Lukusana + yksikön partitiivi",
        shortName: {
          fi: "Lukusana + partitiivi",
          en: "Number + singular partitive",
          ru: "Число + партитив ед. ч.",
        },
        pattern: "2, 3, ... + yks. partitiivi",
        title: {
          fi: "Lukusana + yksikön partitiivi",
          en: "Numbers 2+ take singular partitive",
          ru: "Числительное + партитив ед. числа",
        },
        whenUsed: {
          fi: "Käytetään aina lukumäärästä luvusta 2 alkaen, kun lukusana on lauseen perusmuodossa ('kaksi vuotta', 'viisi maata').",
          en: "Always used after numbers from 2 upward whenever the number itself is in basic form ('three seasons' = kolme kautta, NOT plural).",
          ru: "Обязательно используется после чисел от 2 и выше: существительное ставится в партитив единственного числа (kolme kautta).",
        },
        howFormed: {
          fi: "Laita luku (2, 3, monta...) ensin ja sen perään yksikön partitiivi -a/-ä tai -ta/-tä (kaksi + kautta, kolme + ihmistä).",
          en: "Keep the counted noun singular and add the partitive ending -a/-ä or -ta/-tä after the number (kaksi + maata).",
          ru: "После числа (2, 3...) слово остаётся в единственном числе с окончанием партитива -a/-ä или -ta/-tä (kaksi + maata).",
        },
        shortContrast: {
          fi: "luku + yksikön partitiivi",
          en: "2+ takes singular -a",
          ru: "число + ед. ч. партитива",
        },
        simpleRule: {
          fi: "Kun asioita lasketaan luvusta 2 ylöspäin, itse laskettu sana jää yhden asian muotoon ja saa vain -a tai -ta-lopun ('kaksi autoa', ei monikkoa).",
          en: "Whenever you count 2 or more of anything, Finnish keeps the counted word in its one-item form and simply adds -a or -ta (saying 'two car-a' instead of 'cars').",
          ru: "Когда считают от 2 и больше, само слово оставляют как для одного предмета и просто добавляют -a или -ta (получается как «два машина-а»).",
        },
      },
      {
        id: "liitepartikkeli",
        scopeId: "rection_modifiers",
        termFi: "Liitepartikkeli",
        shortName: {
          fi: "Liitepartikkeli",
          en: "Attached tag (-kin / -kaan / -ko)",
          ru: "Частица (-kin / -kaan / -ko)",
        },
        pattern: "-kin / -kaan / -ko / -han",
        title: {
          fi: "Liitepartikkeli — -kin / -kaan / -ko / -han",
          en: "Attached particles — 'too / even / ? / you know' (liitepartikkeli)",
          ru: "Присоединяемые частицы — -kin / -kaan / -ko / -han (liitepartikkeli)",
        },
        whenUsed: {
          fi: "Sanan viimeiseksi liitettävä pikkupartikkeli tuo mukanaan merkityksen 'myös / jopa' (-kin), 'edes / ei myöskään' (-kaan/-kään), kysymyksen (-ko/-kö) tai sävyn 'kuten tiedät' (-han/-hän).",
          en: "Attaches directly to the end of a word to express 'also / even' (-kin), 'either / not even' (-kaan/-kään in negatives), a yes-no question (-ko/-kö), or mild emphasis (-han/-hän).",
          ru: "Крепится к концу слова и добавляет оттенок «тоже / даже» (-kin), «и не / даже не» (-kaan/-kään), вопроса «ли?» (-ko/-kö) или смягчения «ведь / же» (-han/-hän).",
        },
        howFormed: {
          fi: "Liitä partikkeli sanan ja kaikkien taivutuspäätteiden sekä omistusliitteen perään (-kin ei muutu; -kaan/-kään, -ko/-kö ja -han/-hän noudattavat vokaalisointua).",
          en: "Attach the particle at the very end after any case or possessive ending (-kin never changes; -kaan/-kään, -ko/-kö, and -han/-hän follow vowel harmony).",
          ru: "Добавляется самым последним — уже после падежей и притяжательного суффикса (-kin не меняется; -kaan/-kään, -ko/-kö, -han/-hän подчиняются гармонии гласных).",
        },
        shortContrast: {
          fi: "myös, kysymys, sävy lopussa",
          en: "too, even, question tag",
          ru: "тоже, даже не, вопрос",
        },
        simpleRule: {
          fi: "Sanan ihan viimeiseksi voi liimata pikkupäätteen kuten -kin ('myös'), -kaan ('ei edes') tai -ko (kysymys). Se liukuu aina muiden päätteiden perään.",
          en: "You can glue a tiny extra tag right onto the very end of a word, like -kin ('too/also'), -kaan ('not even'), or -ko (yes-or-no question). It always rides at the very back behind all other word endings.",
          ru: "В самый конец слова можно приклеить короткую добавку: -kin («тоже/даже»), -kaan («даже не») или -ko (вопрос «ли?»). Она всегда встаёт самой последней после всех остальных окончаний.",
        },
      },
    ],
  },
  {
    id: "clauses_participles",
    title: {
      fi: "Lauserakenteet ja partisiipit",
      en: "Clauses & Compact Structures",
      ru: "Придаточные и обороты речи",
    },
    overview: {
      fi: "Uutissuomi rakentaa pitkiä ajatuksia sekä sivulauseilla (jos, joka, että) että tiiviillä partisiippimuodoilla.",
      en: "Finnish news connects complex ideas either with clause link words (if, which, that) or compact participle verb forms.",
      ru: "Финские новости связывают сложные мысли с помощью союзов придаточных предложений или компактных причастных оборотов.",
    },
    rules: [
      {
        id: "ehtolause",
        scopeId: "clauses_participles",
        termFi: "Ehtolause",
        shortName: {
          fi: "Ehtolause",
          en: "Ehtolause (jos)",
          ru: "Ehtolause (если)",
        },
        pattern: "jos ... (+ -isi-)",
        title: {
          fi: "Ehtolause — jos jotakin tapahtuu",
          en: "Conditional 'if' clause (ehtolause)",
          ru: "Условное придаточное (ehtolause)",
        },
        whenUsed: {
          fi: "Esittää ehdon, jonka täyttyessä toinen asia tapahtuu tai voisi tapahtua.",
          en: "States a condition ('if ...') that leads to an actual or hypothetical outcome.",
          ru: "Задаёт условие («если ...»), при котором наступает реальное или возможное следствие.",
        },
        howFormed: {
          fi: "Aloita ehto sanalla jos (tai mikäli) ja pidä verbi joko preesensissä (todennäköinen) tai konditionaalissa -isi- (kuviteltu).",
          en: "Open with jos (or mikäli) and use present tense for likely outcomes or -isi- conditional for hypothetical ones.",
          ru: "Начните со слова jos (или mikäli) и поставьте глагол в настоящее время или на -isi- (если условие гипотетическое).",
        },
        shortContrast: {
          fi: "ehto (jos ...)",
          en: "condition ('if ...')",
          ru: "условие («если ...»)",
        },
        simpleRule: {
          fi: "Aloita lause sanalla 'jos', kun kerrot ensin ehdon ja sitten mitä siitä seuraa. Jos asia on vain kuviteltu, toimintasanassa näkyy -isi-.",
          en: "Start with 'jos' (if) to set a rule or condition before telling what happens next. When imagining a 'what if' outcome, add -isi- to the action word.",
          ru: "Начните со слова «jos» (если), чтобы задать условие, а потом сказать, что будет дальше. Для воображаемого результата добавьте -isi-.",
        },
      },
      {
        id: "relatiivilause",
        scopeId: "clauses_participles",
        termFi: "Relatiivilause",
        shortName: {
          fi: "Relatiivilause",
          en: "Relatiivilause (joka)",
          ru: "Relatiivilause (joka)",
        },
        pattern: "joka / mikä ...",
        title: {
          fi: "Relatiivilause — joka tarkentaa sanaa",
          en: "Relative clause — 'who / which' (relatiivilause)",
          ru: "Определительное придаточное (relatiivilause)",
        },
        whenUsed: {
          fi: "Tarkentaa edellistä substantiivia tai koko edellistä lausetta ('ihminen, joka...', 'päätös, jonka...').",
          en: "Adds detail about an earlier noun ('who/which/that' with joka) or comments on the whole previous clause (mikä).",
          ru: "Поясняет предыдущее существительное (joka «который») или даёт оценку всему предыдущему предложению (mikä «что»).",
        },
        howFormed: {
          fi: "Taivuta pronomini joka/mikä sen mukaan, mikä rooli sillä on sivulauseessa (joka, jonka, jossa, joita).",
          en: "Decline joka (or mikä for whole clauses) into the case needed inside the clause (joka, jonka, jossa, joita).",
          ru: "Местоимение joka (или mikä ко всей фразе) ставится в падеж, нужный внутри придаточного (joka, jonka, jossa).",
        },
        shortContrast: {
          fi: "tarkennus (joka / mikä)",
          en: "adds detail (joka)",
          ru: "пояснение (joka / mikä)",
        },
        simpleRule: {
          fi: "Sana 'joka' (tai 'mikä') toimii kuin osoittava sormi: se pysähtyy sanan jälkeen ja kertoo siitä tarkemman lisätiedon ('ihminen, joka...').",
          en: "The word 'joka' (who/which/that) acts like a pointing finger right after a word so you can add an extra clue about it, just like 'the person who...'.",
          ru: "Слово «joka» (который) работает как указка после слова: помогает добавить о нём подробную подсказку, как «человек, который...».",
        },
      },
      {
        id: "partisiippirakenne",
        scopeId: "clauses_participles",
        termFi: "Partisiippirakenne",
        shortName: {
          fi: "Partisiippi",
          en: "Partisiippirakenne",
          ru: "Partisiippirakenne",
        },
        pattern: "-va / -nut / -ttu",
        title: {
          fi: "Partisiippi ja tiivis lauseenvastike",
          en: "Participles & compressed clauses (partisiipit)",
          ru: "Причастия и сжатые обороты (partisiipit)",
        },
        whenUsed: {
          fi: "Tiivistää sivulauseen yhteen verbinmuotoon joko adjektiiviksi ennen pääsanaa ('tehty päätös'), epäsuoraksi puheeksi ('sanoi nähneensä') tai ajankohdaksi ('tultuaan').",
          en: "Compresses a whole 'that/who/after' clause into a participle: before a noun (-va/-nut/-ttu), in reported speech ('sanoi tehneensä'), or timing ('tehtyään').",
          ru: "Сжимает придаточное предложение в одно причастие: определение перед словом (-va/-nut/-ttu), косвенная речь или время действия.",
        },
        howFormed: {
          fi: "Käytä tunnusta -va/-vä (nykyinen), -nut/-nyt (mennyt aktiivi) tai -tu/-ty/-ttu (passiivi), ja liitä tarvittaessa sija tai omistusliite.",
          en: "Attach -va/-vä (present/ongoing), -nut/-nyt (past active), or -tu/-ty/-ttu (passive) to the verb stem, plus any needed case or possessive suffix.",
          ru: "К основе глагола добавляется -va/-vä (наст.), -nut/-nyt (прош. актив) или -tu/-ty/-ttu (пассив), а при нужде — падеж или суффикс.",
        },
        shortContrast: {
          fi: "tiivistetty sivulause",
          en: "compressed clause",
          ru: "сжатое придаточное",
        },
        simpleRule: {
          fi: "Tekemissana saa -va, -nut tai -tu-lopun ja tiivistyy yhdeksi kuvaavaksi paketiksi ennen pääsanaa ('tehty päätös' = päätös, joka tehtiin). Näin uutiset sanovat pitkän asian lyhyesti.",
          en: "An action word puts on -va, -nut, or -tu to pack a whole 'who/that did...' description into one neat word placed in front, like 'tehty päätös' (a decision that was made).",
          ru: "Слово-действие берёт концовку -va, -nut или -tu, чтобы сжать целую историю «который сделал...» в одно короткое определение впереди.",
        },
      },
      {
        id: "eksistentiaalilause",
        scopeId: "clauses_participles",
        termFi: "Eksistentiaalilause",
        shortName: {
          fi: "Eksistentiaalilause",
          en: "Eksistentiaalilause",
          ru: "Eksistentiaalilause",
        },
        pattern: "[paikka] + on + [asia]",
        title: {
          fi: "Eksistentiaalilause — paikassa on jotakin",
          en: "Existence sentence — 'there is/are' (eksistentiaalilause)",
          ru: "Бытийное предложение — «где-то есть что-то»",
        },
        whenUsed: {
          fi: "Esittelee uuden asian tai joukon jossakin paikassa (kuten englannin 'There is/are...').",
          en: "Introduces something new existing or happening in a place ('In Finland there are...' without 'there').",
          ru: "Вводит новый предмет или явление в определённом месте («в Финляндии есть / произошло что-то»).",
        },
        howFormed: {
          fi: "Laita paikka ensin, sitten yksikön 3. persoonan verbi (on / oli / tuli) ja loppuun subjekti usein partitiivissa tai monikossa.",
          en: "Start with the location, keep the verb singular (on / oli / syntyi), and place the new subject after the verb (often in partitive).",
          ru: "В начале ставится место, затем глагол всегда в ед. ч. (on / oli), а новое подлежащее в конце (часто в партитиве).",
        },
        shortContrast: {
          fi: "paikassa on uusi asia",
          en: "'there is/are' order",
          ru: "«в месте есть что-то»",
        },
        simpleRule: {
          fi: "Suomi aloittaa ensin paikalla ('Suomessa'), laittaa sitten sanan 'on' ja tuo uuden asian vasta lauseen loppuun. Näin kerrotaan ilman 'there is' -sanaa, että jossakin on jotakin.",
          en: "Finnish starts with the place first ('In Finland'), puts a simple 'is' (on), and brings in the new thing at the end. It says 'there is/are' without needing a word like 'there'.",
          ru: "Финский ставит место в самом начале, затем короткое «on» (есть), а новую вещь называет в конце — так говорят «там-то есть то-то».",
        },
      },
      {
        id: "konjunktio",
        scopeId: "clauses_participles",
        termFi: "Konjunktio",
        shortName: {
          fi: "Konjunktio",
          en: "Konjunktio",
          ru: "Konjunktio",
        },
        pattern: "ja / mutta / että / koska",
        title: {
          fi: "Konjunktio — lauseiden yhdistäjä",
          en: "Conjunctions & clause linkers (konjunktio)",
          ru: "Союзы и связки предложений (konjunktio)",
        },
        whenUsed: {
          fi: "Yhdistää sanoja tai kokonaisia lauseita ja näyttää niiden suhteen: lisäys (ja), vastakohta (mutta), sisältö (että), syy (koska) tai aika (kun).",
          en: "Joins phrases or clauses and shows how they relate: adding (ja), contrasting (mutta), reporting (että), cause (koska), or time (kun).",
          ru: "Соединяет слова и части фразы, задавая связь: добавление (ja), противопоставление (mutta), содержание (että), причина (koska), время (kun).",
        },
        howFormed: {
          fi: "Konjunktio on taipumaton pikkusana. Sivulauseen aloittavien sanojen (että, koska, kun, vaikka) edelle tulee suomessa yleensä pilkku.",
          en: "Conjunctions never inflect. Subordinating linkers like että, koska, kun, and vaikka almost always take a comma before them in Finnish.",
          ru: "Союзы не склоняются. Перед подчинительными союзами (että, koska, kun, vaikka) в финском обычно ставится запятая.",
        },
        shortContrast: {
          fi: "yhdistää ajatukset",
          en: "links clauses",
          ru: "связывает части фразы",
        },
        simpleRule: {
          fi: "Pienet liimasanaa muistuttavat sanat kuten 'ja', 'mutta', 'että' ja 'koska' liittävät kaksi ajatusta yhteen ja kertovat, miten ne liittyvät toisiinsa.",
          en: "Small glue words like 'ja' (and), 'mutta' (but), 'että' (that), and 'koska' (because) stick two ideas together so a sentence flows smoothly.",
          ru: "Короткие слова-клей вроде «ja» (и), «mutta» (но), «että» (что) и «koska» (потому что) склеивают две мысли в одну фразу.",
        },
      },
    ],
  },
];

export const STATIC_GRAMMAR_RULE_BY_ID: ReadonlyMap<
  CanonicalGrammarRuleId,
  { scope: GrammarScopeFamily; rule: StaticGrammarRule }
> = (() => {
  const map = new Map<
    CanonicalGrammarRuleId,
    { scope: GrammarScopeFamily; rule: StaticGrammarRule }
  >();
  for (const scope of GRAMMAR_SCOPE_FAMILIES) {
    for (const rule of scope.rules) {
      map.set(rule.id, { scope, rule });
    }
  }
  return map;
})();

export const CANONICAL_RULE_IDS: ReadonlyArray<CanonicalGrammarRuleId> =
  Array.from(STATIC_GRAMMAR_RULE_BY_ID.keys());
