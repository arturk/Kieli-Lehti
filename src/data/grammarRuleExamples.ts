import type { CanonicalGrammarRuleId, LocalizedCopy } from "./grammarScopeRules.ts";

export interface CatalogWordStep {
  formFi: string;
  changeHint?: string;
  reason: LocalizedCopy;
}

export interface CatalogGrammarExample {
  goal: LocalizedCopy;
  wordSteps: ReadonlyArray<CatalogWordStep>;
  trick: LocalizedCopy;
  exampleFi: string;
  translation: LocalizedCopy;
}

export const GRAMMAR_RULE_EXAMPLES: Record<
  CanonicalGrammarRuleId,
  ReadonlyArray<CatalogGrammarExample>
> = {
  inessiivi: [
    {
      goal: {
        fi: "Kun jokin on suljetun paikan sisällä",
        en: "Say something is inside a room, building, or country",
        ru: "Сказать, что предмет находится внутри места или страны",
      },
      wordSteps: [
        {
          formFi: "talo",
          reason: {
            fi: "Aloita perusmuodosta, joka päättyy vokaaliin.",
            en: "Start with the dictionary word ending in a vowel.",
            ru: "Начните с начальной формы слова.",
          },
        },
        {
          formFi: "talo·ssa",
          changeHint: "+ ssa",
          reason: {
            fi: "Liimaa -ssa suoraan loppuun (taka-vokaali o vaatii -ssa).",
            en: "Glue -ssa onto the end (back vowel 'o' picks -ssa over -ssä).",
            ru: "Приклейте -ssa (твёрдая «o» выбирает -ssa, а не -ssä).",
          },
        },
      ],
      trick: {
        fi: "Muista S = Sisällä: kun tavara on laatikon sisällä, loppuun tulee -ssa tai -ssä.",
        en: "Teacher trick: double S means inSide the box — -ssa / -ssä keeps you inside.",
        ru: "Приём: двойная S — как внутри коробки (inSide): -ssa / -ssä значит «внутри».",
      },
      exampleFi: "Asumme vanhassa talossa.",
      translation: {
        fi: "Asumme vanhassa talossa.",
        en: "We live in an old house.",
        ru: "Мы живём в старом доме.",
      },
    },
    {
      goal: {
        fi: "Kun sana taipuu ennen päätettä (KPT-vaihtelu)",
        en: "Put a city or KPT word inside -ssa / -ssä",
        ru: "Поставить слово с чередованием согласных в «внутри»",
      },
      wordSteps: [
        {
          formFi: "Helsinki",
          reason: {
            fi: "Perusmuoto, jossa on vahva nk.",
            en: "Dictionary form has a strong 'nk' pair in the middle.",
            ru: "Начальная форма с сильным сочетанием «nk».",
          },
        },
        {
          formFi: "Helsingi-",
          changeHint: "nk → ng",
          reason: {
            fi: "Raskas pääte sulkee tavun, joten nk pehmenee muotoon ng.",
            en: "Closing the syllable with an ending softens 'nk' into 'ng'.",
            ru: "Перед окончанием слог закрывается, и «nk» смягчается в «ng».",
          },
        },
        {
          formFi: "Helsingi·ssä",
          changeHint: "+ ssä",
          reason: {
            fi: "Etuvokaalit e ja i valitsevat etisen päätteen -ssä.",
            en: "Front vowels (e, i) pull in front-vowel -ssä.",
            ru: "Передние гласные (e, i) выбирают переднее окончание -ssä.",
          },
        },
      ],
      trick: {
        fi: "KPT on kuin silta painon alla: kun loppuun tulee -ssa, vahva nk taipuu pehmeäksi ng:ksi.",
        en: "Teacher trick: KPT acts like a springy bridge — heavy endings like -ssa bend 'nk' down to 'ng'.",
        ru: "Приём: буквы K-P-T как мост под нагрузкой — окончание -ssa придавливает «nk» в мягкое «ng».",
      },
      exampleFi: "Tapasin hänet Helsingissä.",
      translation: {
        fi: "Tapasin hänet Helsingissä.",
        en: "I met her in Helsinki.",
        ru: "Я встретил её в Хельсинки.",
      },
    },
  ],

  elatiivi: [
    {
      goal: {
        fi: "Kun kerrot aiheesta tai mistä tullaan ulos",
        en: "Say where someone comes out of, or what you talk about",
        ru: "Сказать, откуда выходят или о чём говорят",
      },
      wordSteps: [
        {
          formFi: "kirja",
          reason: {
            fi: "Aloita aiheen tai paikan perusmuodosta.",
            en: "Start with the topic or place word.",
            ru: "Возьмите слово темы или места.",
          },
        },
        {
          formFi: "kirja·sta",
          changeHint: "+ sta",
          reason: {
            fi: "Lisää -sta, koska sanassa on takavokaali a.",
            en: "Add -sta (back vowel 'a' picks -sta) to show 'out of / about'.",
            ru: "Добавьте -sta (гласная «a» требует -sta) со значением «из / о».",
          },
        },
      ],
      trick: {
        fi: "Muista STa = Sieltä ulos / Tästä aiheesta: suomalainen pitää myös puheen aihetta laatikkona, josta ajatukset tulevat ulos.",
        en: "Teacher trick: STa = STepping out of the box — Finnish treats conversation topics like a box thoughts come out of.",
        ru: "Приём: STa = шаг наружу (STep out): тему разговора финский тоже видит как коробку, откуда «выходят» мысли.",
      },
      exampleFi: "Puhuimme uudesta kirjasta.",
      translation: {
        fi: "Puhuimme uudesta kirjasta.",
        en: "We talked about the new book.",
        ru: "Мы говорили о новой книге.",
      },
    },
    {
      goal: {
        fi: "Kun perusmuoto päättyy e-kirjaimeen",
        en: "Use -sta with an -e noun like 'huone' (room)",
        ru: "Добавить -sta к слову на -e (например, «huone»)",
      },
      wordSteps: [
        {
          formFi: "huone",
          reason: {
            fi: "Monet e-loppuiset sanat venyttävät vartalonsa taipuessa.",
            en: "Many words ending in -e stretch out when taking an ending.",
            ru: "Многие слова на -e удлиняют гласную перед окончанием.",
          },
        },
        {
          formFi: "huonee-",
          changeHint: "e → ee",
          reason: {
            fi: "Loppuvokaali pitenee kaksois-e:ksi, jotta pääte tarttuu tukevasti.",
            en: "Double the final -e to build the strong inflection stem 'huonee-'.",
            ru: "Конечная «e» удваивается в основу «huonee-» для связки.",
          },
        },
        {
          formFi: "huonee·sta",
          changeHint: "+ sta",
          reason: {
            fi: "Liitä loppuun -sta (takavokaalit u ja o määräävät päätteen).",
            en: "Attach -sta (back vowels u/o in 'huone' keep -sta).",
            ru: "Приклейте -sta (гласные u и o выбирают твёрдое -sta).",
          },
        },
      ],
      trick: {
        fi: "e-sanat ottavat hengähdystauon: ennen päätettä yhdestä e:stä tulee pitkä ee (huone → huonee·sta).",
        en: "Teacher trick: -e nouns take a deep breath first — single 'e' stretches into 'ee' before the ending snaps on.",
        ru: "Приём: слова на -e сначала «делают вдох» — одинокая «e» тянется в «ee» перед тем, как приклеится -sta.",
      },
      exampleFi: "Lähdimme huoneesta ajoissa.",
      translation: {
        fi: "Lähdimme huoneesta ajoissa.",
        en: "We left the room on time.",
        ru: "Мы вышли из комнаты вовремя.",
      },
    },
  ],

  illatiivi: [
    {
      goal: {
        fi: "Kun mennään suoraan sisään lyhyeen vokaaliin",
        en: "Show movement into a place ending in one short vowel",
        ru: "Показать движение внутрь слова на одну краткую гласную",
      },
      wordSteps: [
        {
          formFi: "talo",
          reason: {
            fi: "Sana päättyy yhteen lyhyeen vokaaliin (o).",
            en: "The word ends in a single short vowel (o).",
            ru: "Слово заканчивается на одну краткую гласную (o).",
          },
        },
        {
          formFi: "talo·o·n",
          changeHint: "+ o + n",
          reason: {
            fi: "Kaikuvokaali toistaa lopun o:n ja lukitsee suunnan n-kirjaimella.",
            en: "Echo that final vowel once more, then seal the arrow with -n.",
            ru: "Повторите последнюю гласную ещё раз (эхо) и закройте стрелку буквой -n.",
          },
        },
      ],
      trick: {
        fi: "Kaikutemppu: huuda sisään taloon — viimeinen vokaali kaikuu kahdeksi (talo → taloon, koulu → kouluun) ja -n osoittaa sisään.",
        en: "Teacher trick: shout into the cave — the last vowel echoes twice, plus -n pointing straight in (talo → taloon).",
        ru: "Приём: эхо при входе — последняя гласная откликается эхом дважды, а -n ведёт внутрь (talo → taloon).",
      },
      exampleFi: "Astuimme lämpimään taloon.",
      translation: {
        fi: "Astuimme lämpimään taloon.",
        en: "We stepped into the warm house.",
        ru: "Мы вошли в тёплый дом.",
      },
    },
    {
      goal: {
        fi: "Kun sana päättyy jo pitkään vokaaliin tai diftongiin",
        en: "Go into a short one-syllable word or long -ee stem",
        ru: "Войти в короткое слово или длинную основу на -ee",
      },
      wordSteps: [
        {
          formFi: "työ",
          reason: {
            fi: "Yksitavuisessa sanassa on jo kaksi vokaalia (yö).",
            en: "Short word already ends in a vowel pair (yö).",
            ru: "В коротком слове уже есть пара гласных (yö).",
          },
        },
        {
          formFi: "työ·hön",
          changeHint: "+ h + ö + n",
          reason: {
            fi: "Lisää h-silta ja toista viimeinen vokaali ö + n.",
            en: "Insert an 'h' bridge, echo the last vowel 'ö', and close with -n.",
            ru: "Вставьте мостик «h», повторите последнюю «ö» и добавьте -n.",
          },
        },
      ],
      trick: {
        fi: "Vokaalit eivät jaksa kolmestaan jonossa: h hyppää väliin sillaksi (työ → työ·hön, maa → maa·han, huone → huonee·seen).",
        en: "Teacher trick: vowels refuse a 3-letter pile-up — an 'h' (or 'see') steps in as a spacer (työ → työ·hön).",
        ru: "Приём: три гласные подряд не дружат — буква «h» встаёт между ними разделителем (työ → työ·hön).",
      },
      exampleFi: "Menen uuteen työhön maanantaina.",
      translation: {
        fi: "Menen uuteen työhön maanantaina.",
        en: "I am starting a new job on Monday.",
        ru: "Я выхожу на новую работу в понедельник.",
      },
    },
  ],

  adessiivi: [
    {
      goal: {
        fi: "Kun jokin on pinnalla tai käytät jotakin välinettä",
        en: "Say something is on a surface, or using a tool/vehicle",
        ru: "Сказать, что предмет на поверхности или используется как средство",
      },
      wordSteps: [
        {
          formFi: "pöytä",
          reason: {
            fi: "Aloita vahvasta perusmuodosta (vahva t).",
            en: "Start from the dictionary form with strong 't'.",
            ru: "Начните с начальной формы с сильной «t».",
          },
        },
        {
          formFi: "pöydä-",
          changeHint: "t → d",
          reason: {
            fi: "Pääte -llä sulkee tavun, joten t pehmenee d:ksi.",
            en: "Closing the syllable before -llä softens 't' down to 'd'.",
            ru: "Перед окончанием -llä согласная «t» смягчается в «d».",
          },
        },
        {
          formFi: "pöydä·llä",
          changeHint: "+ llä",
          reason: {
            fi: "Etuvokaalit ö ja ä valitsevat etisen -llä-päätteen.",
            en: "Front vowels (ö, ä) choose front-vowel -llä.",
            ru: "Передние гласные (ö, ä) выбирают -llä.",
          },
        },
      ],
      trick: {
        fi: "Muista L = Lattia / Lauta: -lla pitää asiat pinnan päällä (ja 'minulla on' tarkoittaa kirjaimellisesti 'minun päälläni / hallussani').",
        en: "Teacher trick: L = Ledge (or Lamp on a tabLe) — -lla/-llä keeps things on top of a surface, or 'at hand' in 'minulla on'.",
        ru: "Приём: L — это полка/поверхность (Ledge): -lla/-llä держит предметы наверху или «под рукой» в «minulla on».",
      },
      exampleFi: "Kahvikuppi on pöydällä.",
      translation: {
        fi: "Kahvikuppi on pöydällä.",
        en: "The coffee cup is on the table.",
        ru: "Кофейная чашка стоит на столе.",
      },
    },
    {
      goal: {
        fi: "Kun kerrot millä kulkuvälineellä matkustat",
        en: "Say you travel by bus or train",
        ru: "Сказать, на каком транспорте вы едете",
      },
      wordSteps: [
        {
          formFi: "bussi",
          reason: {
            fi: "i-loppuisessa lainasanassa i säilyy sellaisenaan.",
            en: "Modern -i loanwords keep their final -i intact.",
            ru: "Современные слова на -i полностью сохраняют гласную -i.",
          },
        },
        {
          formFi: "bussi·lla",
          changeHint: "+ lla",
          reason: {
            fi: "Liitä -lla suoraan loppuun — väline ja kulkuneuvo ottavat aina -lla!",
            en: "Attach -lla straight on — tools and vehicles act like surfaces.",
            ru: "Добавьте -lla — транспорт и инструменты в финском всегда на -lla!",
          },
        },
      ],
      trick: {
        fi: "Kulkuneuvot ja työkalut ovat kuin lautta: suomalainen matkustaa 'bussin päällä' (bussi·lla) ja kirjoittaa 'kynän päällä' (kynä·llä).",
        en: "Teacher trick: picture riding on top of your vehicle or tool — buses, trains, and pens all take -lla/-llä.",
        ru: "Приём: представляйте транспорт и инструменты как платформу, на которой вы едете или работаете: всегда -lla/-llä.",
      },
      exampleFi: "Tulin tänne bussilla.",
      translation: {
        fi: "Tulin tänne bussilla.",
        en: "I came here by bus.",
        ru: "Я приехал сюда на автобусе.",
      },
    },
  ],

  ablatiivi: [
    {
      goal: {
        fi: "Kun otat jotakin pois pinnalta tai saat joltakulta",
        en: "Say you pick something off a surface, or get it from someone",
        ru: "Взять предмет с поверхности или получить что-то от человека",
      },
      wordSteps: [
        {
          formFi: "ystävä",
          reason: {
            fi: "Henkilön nimi tai sana perusmuodossa.",
            en: "Person word in dictionary form.",
            ru: "Слово, обозначающее человека, в базовой форме.",
          },
        },
        {
          formFi: "ystävä·ltä",
          changeHint: "+ ltä",
          reason: {
            fi: "Lisää -ltä (y ja ä ovat etuvokaaleja) tarkoittamaan 'joltakulta'.",
            en: "Attach -ltä (front vowels y, ä) to show movement away from a person.",
            ru: "Приклейте -ltä (передние гласные y, ä), чтобы показать «от кого-то».",
          },
        },
      ],
      trick: {
        fi: "Ihmisillä on aina ulkosija: saamme viestin ystävä·ltä (ei *ystävästä), koska kukaan ei asu kaverin sisällä!",
        en: "Teacher trick: people take the outer surface trio (-lla, -lta, -lle) — you get messages off a friend's 'desk', never from inside them!",
        ru: "Приём: люди всегда берут «внешние» окончания (-lla, -lta, -lle): письмо получают как бы «со стороны» друга, а не изнутри!",
      },
      exampleFi: "Sain hyvän neuvon ystävältä.",
      translation: {
        fi: "Sain hyvän neuvon ystävältä.",
        en: "I got good advice from a friend.",
        ru: "Я получил хороший совет от друга.",
      },
    },
    {
      goal: {
        fi: "Kun kissa hyppää alas tai miltä jokin maistuu",
        en: "Express 'tastes like / feels like' or 'off the table'",
        ru: "Сказать «на вкус как» или «со стола»",
      },
      wordSteps: [
        {
          formFi: "kahvi",
          reason: {
            fi: "Ainesana perusmuodossa.",
            en: "Base noun for what it smells or tastes like.",
            ru: "Базовое слово того, на что похож вкус или запах.",
          },
        },
        {
          formFi: "kahvi·lta",
          changeHint: "+ lta",
          reason: {
            fi: "Aistiverbit (maistua, tuoksua, näyttää) pyytävät aina -lta/-ltä.",
            en: "Sense verbs ('tastes like', 'looks like') always pull -lta/-ltä.",
            ru: "Глаголы чувств (паxнет, кажется на вкус/вид) всегда требуют -lta/-ltä.",
          },
        },
      ],
      trick: {
        fi: "Aistisääntö: haju ja maku leijuvat pinnalta sinuun päin — siksi tee maistuu kahvi·lta ja uutinen kuulostaa hyvä·ltä.",
        en: "Teacher trick: smells and flavors float 'off' an object toward you — that is why senses (looks/tastes/sounds) always use -lta/-ltä.",
        ru: "Приём: запахи и вкусы как бы «слетают с поверхности» к вам — поэтому всё, что «кажется / пахнет / звучит», требует -lta/-ltä.",
      },
      exampleFi: "Tämä jälkiruoka maistuu kahvilta.",
      translation: {
        fi: "Tämä jälkiruoka maistuu kahvilta.",
        en: "This dessert tastes like coffee.",
        ru: "Этот десерт на вкус как кофе.",
      },
    },
  ],

  allatiivi: [
    {
      goal: {
        fi: "Kun ojennat tai annat jotakin toiselle henkilölle",
        en: "Give or say something to a person (recipient)",
        ru: "Дать или сказать что-то кому-то (адресат)",
      },
      wordSteps: [
        {
          formFi: "poika",
          reason: {
            fi: "Aloita vahvasta perusmuodosta, jossa on k.",
            en: "Start with strong 'poika'.",
            ru: "Начните с сильной формы «poika».",
          },
        },
        {
          formFi: "poja-",
          changeHint: "ik → j",
          reason: {
            fi: "Pääte -lle sulkee tavun, ja katoava k kääntyy tässä sanassa j:ksi.",
            en: "Closing the syllable weakens 'k' — between i and a, it turns into 'j'.",
            ru: "Перед окончанием -lle буква «k» выпадает, превращаясь в мягкую «j».",
          },
        },
        {
          formFi: "poja·lle",
          changeHint: "+ lle",
          reason: {
            fi: "Lisää -lle osoittamaan vastaanottajaa ('pojalle').",
            en: "Add -lle (never changes for vowel harmony!) to mark 'to/for'.",
            ru: "Добавьте -lle (оно не меняется по гармонии гласных!) — «кому».",
          },
        },
      ],
      trick: {
        fi: "Helppo loppu: -lle ei muutu koskaan (-llö ei ole olemassa!), ja se toimii kuin paketin osoitelappu 'kenelle'.",
        en: "Teacher trick: -lle is stress-free — there is NO back/front twin, just de-L-iver the gift onto someone with -lle!",
        ru: "Приём: -lle никогда не меняется (парного варианта нет!) — оно работает как адресная наклейка «кому доставить».",
      },
      exampleFi: "Annoin kirjeen pojalle.",
      translation: {
        fi: "Annoin kirjeen pojalle.",
        en: "I gave the letter to the boy.",
        ru: "Я отдал письмо мальчику.",
      },
    },
    {
      goal: {
        fi: "Kun laitat tavaran avoimelle pinnalle",
        en: "Put something onto an open surface or street",
        ru: "Положить что-то на поверхность или выйти на улицу",
      },
      wordSteps: [
        {
          formFi: "katu",
          reason: {
            fi: "Perusmuoto vahvalla t:llä.",
            en: "Base word with strong 't'.",
            ru: "Базовая форма с твёрдой «t».",
          },
        },
        {
          formFi: "kadu-",
          changeHint: "t → d",
          reason: {
            fi: "Ennen -lle-päätettä vahva t pehmenee d:ksi.",
            en: "Closing syllable weakens 't' to 'd' before -lle.",
            ru: "Перед -lle сильная «t» смягчается в «d».",
          },
        },
        {
          formFi: "kadu·lle",
          changeHint: "+ lle",
          reason: {
            fi: "Liike pinnalle päin käyttää aina päätettä -lle.",
            en: "Movement landing onto an open place takes -lle.",
            ru: "Движение на открытую поверхность берёт -lle.",
          },
        },
      ],
      trick: {
        fi: "Laskeutuminen pinnalle: kun astut katolle, torille tai kadu·lle, laskeudut avoimelle tasolle.",
        en: "Teacher trick: landing strip — stepping onto a street, roof, or square always lands on -lle.",
        ru: "Приём: посадочная полоса — шаг на открытую улицу, площадь или стол всегда «садится» на -lle.",
      },
      exampleFi: "Lapset juoksivat kadulle.",
      translation: {
        fi: "Lapset juoksivat kadulle.",
        en: "The children ran out onto the street.",
        ru: "Дети выбежали на улицу.",
      },
    },
  ],

  nominatiivi: [
    {
      goal: {
        fi: "Kun nimeät useamman tietyn asian tekijänä (monikko)",
        en: "Name several specific items doing an action (plural)",
        ru: "Назвать несколько конкретных предметов (множественное число)",
      },
      wordSteps: [
        {
          formFi: "kauppa",
          reason: {
            fi: "Perusmuodossa on vahva pp.",
            en: "Dictionary word has strong double 'pp'.",
            ru: "В начальной форме стоит сильная двойная «pp».",
          },
        },
        {
          formFi: "kaupa-",
          changeHint: "pp → p",
          reason: {
            fi: "Monikon -t sulkee tavun, joten pp pehmenee yhdeksi p:ksi.",
            en: "Adding plural -t closes the syllable, softening 'pp' to single 'p'.",
            ru: "Буква -t закрывает слог, и «pp» сжимается в одну «p».",
          },
        },
        {
          formFi: "kaupa·t",
          changeHint: "+ t",
          reason: {
            fi: "Lisää -t näyttämään 'kaikki ne kaupat'.",
            en: "Add -t for the specific plural subject ('the shops').",
            ru: "Добавьте -t — получатся «эти магазины».",
          },
        },
      ],
      trick: {
        fi: "Tiimipaita-sääntö: jos adjektiivi ja sana ovat yhdessä tekijänä, molemmat pukevat -t-paidan (iso·t kaupa·t)!",
        en: "Teacher trick: matching jerseys — both adjective and noun put on the -t ending together (iso·t kaupa·t).",
        ru: "Приём: одинаковая форма в команде — если рядом прилагательное и предмет, оба надевают букву -t (iso·t kaupa·t).",
      },
      exampleFi: "Isot kaupat ovat jo auki.",
      translation: {
        fi: "Isot kaupat ovat jo auki.",
        en: "The big shops are already open.",
        ru: "Большие магазины уже открыты.",
      },
    },
    {
      goal: {
        fi: "Kun lauseessa nimetään vain yksi tekijä",
        en: "Introduce one clear subject or complete whole object",
        ru: "Назвать одного конкретного исполнителя действия",
      },
      wordSteps: [
        {
          formFi: "bussi",
          reason: {
            fi: "Sana pysyy perusmuodossa ilman lisäpäätettä.",
            en: "Singular nominative keeps the clean dictionary form.",
            ru: "Единственное число остаётся чистым словарным словом.",
          },
        },
      ],
      trick: {
        fi: "Tyhjä tasku: kun sana ei liiku eikä omista eikä jakaudu, se pysyy kevyenä ilman päätettä.",
        en: "Teacher trick: empty pockets — when a single noun is simply the star of the sentence, it wears zero ending.",
        ru: "Приём: без груза — когда один предмет просто главный герой фразы, на него не вешают никаких окончаний.",
      },
      exampleFi: "Punainen bussi saapui ajoissa.",
      translation: {
        fi: "Punainen bussi saapui ajoissa.",
        en: "The red bus arrived on time.",
        ru: "Красный автобус приехал вовремя.",
      },
    },
  ],

  genetiivi: [
    {
      goal: {
        fi: "Kun näytät omistajan ('kenen?')",
        en: "Show ownership ('whose?') before another noun",
        ru: "Показать владельца («чей?»)",
      },
      wordSteps: [
        {
          formFi: "kukka",
          reason: {
            fi: "Perusmuoto vahvalla kaksois-k:lla.",
            en: "Dictionary word has strong double 'kk'.",
            ru: "В исходной форме сильная двойная «kk».",
          },
        },
        {
          formFi: "kuka-",
          changeHint: "kk → k",
          reason: {
            fi: "Genetiivin -n sulkee tavun ja taivuttaa sillan: kk → k.",
            en: "Closing the syllable with -n bends double 'kk' down to single 'k'.",
            ru: "Буква -n закрывает слог и сгибает «kk» в одиночную «k».",
          },
        },
        {
          formFi: "kuka·n",
          changeHint: "+ n",
          reason: {
            fi: "Liitä -n näyttämään kenen osa tai omistus seuraa.",
            en: "Attach -n to mean 'of the flower / the flower's'.",
            ru: "Приклейте -n, чтобы получилось «цветка».",
          },
        },
      ],
      trick: {
        fi: "N-ankkuri ja -s: kun omistaja on edessä kuka·n tuoksu, muista että suomessa omistaja tulee aina ENNEN omistettua asiaa.",
        en: "Teacher trick: flip 'the scent of the flower' to English 'the flower's scent' — that final -n acts just like English 's!",
        ru: "Приём: «-n» работает как связка «кого/чего» — и владелец в финском всегда стоит ПЕРЕД предметом (kuka·n tuoksu).",
      },
      exampleFi: "Kukan väri on kirkas.",
      translation: {
        fi: "Kukan väri on kirkas.",
        en: "The flower's color is bright.",
        ru: "Цвет цветка яркий.",
      },
    },
    {
      goal: {
        fi: "Kun koko työ tai kohde tulee tehdyksi loppuun",
        en: "Mark a single complete whole object (finished action)",
        ru: "Показать полностью завершённое действие над одним объектом",
      },
      wordSteps: [
        {
          formFi: "omena",
          reason: {
            fi: "Valitse kokonainen esine.",
            en: "Pick the single countable object.",
            ru: "Возьмите один целый предмет.",
          },
        },
        {
          formFi: "omena·n",
          changeHint: "+ n",
          reason: {
            fi: "Lisää -n, kun teko menee alusta loppuun ja omena katoaa!",
            en: "Add -n because you finish eating the whole apple completely.",
            ru: "Добавьте -n, если яблоко съедено полностью до огрызка!",
          },
        },
      ],
      trick: {
        fi: "Koko omena -testi: syön omena·n = lautanen jäi tyhjäksi; syön omena·a = pala jäi vielä kesken.",
        en: "Teacher trick: the Whole-Apple Test — 'Syön omenan' means the whole apple is gone; 'Syön omenaa' leaves some left!",
        ru: "Приём: тест с яблоком — «Syön omenan» (-n) значит яблоко съели целиком; «omenAA» значит ещё жуют половину!",
      },
      exampleFi: "Söin vihreän omenan nopeasti.",
      translation: {
        fi: "Söin vihreän omenan nopeasti.",
        en: "I ate the green apple quickly.",
        ru: "Я быстро съел зелёное яблоко.",
      },
    },
  ],

  partitiivi: [
    {
      goal: {
        fi: "Kun kyse on aineesta, määrästä tai keskeneräisestä teosta",
        en: "Show an open amount, drink, or ongoing action",
        ru: "Назвать вещество, неполное количество или незаконченное действие",
      },
      wordSteps: [
        {
          formFi: "kahvi",
          reason: {
            fi: "Aloita perusmuodosta, joka päättyy yhteen vokaaliin.",
            en: "Start with a noun ending in one short vowel.",
            ru: "Возьмите слово, оканчивающееся на одну гласную.",
          },
        },
        {
          formFi: "kahvi·a",
          changeHint: "+ a",
          reason: {
            fi: "Lisää pelkkä -a (ilman pehmennystä!), jotta näytät 'vähän / jotakin määrää'.",
            en: "Attach single -a (strong stem stays!) to express 'some coffee'.",
            ru: "Приклейте одиночную -a (согласные не меняются!) — «кофе (сколько-то)».",
          },
        },
      ],
      trick: {
        fi: "Puolikas omena ja vahva vartalo: partitiivi ei koskaan pehmennä KPT:tä (kahvi → kahvi·a, kauppa → kauppa·a)!",
        en: "Teacher trick: Half-Apple rule — use -a/-ä when something is uncountable or ongoing, and KPT stays STRONG (never weakens)!",
        ru: "Приём: правило «половины яблока» — для веществ и незавершённости берите -a/-ä, и K-P-T в корне НЕ смягчаются!",
      },
      exampleFi: "Juon aamulla kuumaa kahvia.",
      translation: {
        fi: "Juon aamulla kuumaa kahvia.",
        en: "I drink hot coffee in the morning.",
        ru: "Утром я пью горячий кофе.",
      },
    },
    {
      goal: {
        fi: "Kun sana päättyy e-kirjaimeen tai konsonanttiin",
        en: "Add partitive to an -e noun like 'perhe' (family)",
        ru: "Поставить в партитив слово на -e (например, «perhe»)",
      },
      wordSteps: [
        {
          formFi: "perhe",
          reason: {
            fi: "Perusmuoto päättyy -e-kirjaimeen.",
            en: "Dictionary word ends in -e.",
            ru: "Начальная форма заканчивается на -e.",
          },
        },
        {
          formFi: "perhe·ttä",
          changeHint: "+ ttä",
          reason: {
            fi: "-e-sanat ottavat vahvistukseksi tupla-t:n (-tta / -ttä).",
            en: "-e nouns lock onto double-t (-tta / -ttä) in partitive.",
            ru: "Слова на -e в партитиве притягивают двойную «tt» (-tta / -ttä).",
          },
        },
      ],
      trick: {
        fi: "e-sanojen kaksois-t: sanat perhe, huone, kirje pitävät yhä lopun e:n ja nappaavat peräänsä raskaan -tta / -ttä (perhe·ttä).",
        en: "Teacher trick: -e nouns wear double 'tt' boots — keep the -e and snap on -tta/-ttä (perhe → perhe·ttä, huone → huone·tta).",
        ru: "Приём: слова на -e обожают двойную «tt» — оставьте -e на месте и добавьте -tta/-ttä (perhe → perhe·ttä).",
      },
      exampleFi: "Ikävöin perhettäni paljon.",
      translation: {
        fi: "Ikävöin perhettäni paljon.",
        en: "I miss my family a lot.",
        ru: "Я очень скучаю по своей семье.",
      },
    },
  ],

  essiivi: [
    {
      goal: {
        fi: "Kun kerrot missä roolissa tai työssä toimit juuri nyt",
        en: "Say you work 'as' a teacher or act in a role right now",
        ru: "Сказать, кем человек работает или выступает сейчас",
      },
      wordSteps: [
        {
          formFi: "opettaja",
          reason: {
            fi: "Ammatti- tai roolisana perusmuodossa.",
            en: "Role or profession in strong dictionary stem.",
            ru: "Профессия или роль в сильной базовой основе.",
          },
        },
        {
          formFi: "opettaja·na",
          changeHint: "+ na",
          reason: {
            fi: "Lisää vahvaan vartaloon -na merkityksessä 'opettajan roolissa'.",
            en: "Attach -na directly (stays strong!) to mean 'as a teacher'.",
            ru: "Добавьте -na прямо к сильной основе — «в качестве учителя».",
          },
        },
      ],
      trick: {
        fi: "Muista NA = Nykytila / Roolipuku: olet nyt opettaja·na tai tänään tervee·nä — mikään ei muutu toiseksi.",
        en: "Teacher trick: 'Na' = Natural current costume — you wear the role 'as a teacher' right now without changing into something new.",
        ru: "Приём: «-na» — это нынешняя роль или костюм: вы выступаете *как* учитель сейчас, без превращения во что-то новое.",
      },
      exampleFi: "Työskentelen koulussa opettajana.",
      translation: {
        fi: "Työskentelen koulussa opettajana.",
        en: "I work at the school as a teacher.",
        ru: "Я работаю в школе учителем.",
      },
    },
    {
      goal: {
        fi: "Kun puhut tietystä viikonpäivästä tai ajankohdasta",
        en: "Name a specific day or holiday ('on Monday')",
        ru: "Назвать конкретный день недели или праздник («в понедельник»)",
      },
      wordSteps: [
        {
          formFi: "maanantai",
          reason: {
            fi: "Päivän tai vuodenajan nimi.",
            en: "Day name in base form.",
            ru: "Название дня недели.",
          },
        },
        {
          formFi: "maanantai·na",
          changeHint: "+ na",
          reason: {
            fi: "Kalenteripäivät käyttävät lähes aina päätettä -na/-nä.",
            en: "Calendar days take -na/-nä to mean 'on [day]'.",
            ru: "Дни календаря всегда берут -na/-nä для ответа «когда?».",
          },
        },
      ],
      trick: {
        fi: "Kalenterisääntö: päivät ja vuodenajat menevät aina NA-lipun alle (maanantai·na, kesä·nä, jouluaatto·na).",
        en: "Teacher trick: Calendar days love -na/-nä — Monday, Tuesday, Christmas, and summer nights all take -na/-nä for 'when'.",
        ru: "Приём: правило календаря — все дни недели и праздники на вопрос «когда?» берут -na/-nä (maanantai·na).",
      },
      exampleFi: "Kokous alkaa maanantaina.",
      translation: {
        fi: "Kokous alkaa maanantaina.",
        en: "The meeting starts on Monday.",
        ru: "Собрание начнётся в понедельник.",
      },
    },
  ],

  translatiivi: [
    {
      goal: {
        fi: "Kun jokin muuttuu tai valmistut uudeksi ammatiksi",
        en: "Show becoming, turning into, or training for a new role",
        ru: "Показать превращение, изменение или будущую профессию",
      },
      wordSteps: [
        {
          formFi: "lääkäri",
          reason: {
            fi: "Uusi rooli tai lopputulos.",
            en: "Target role or outcome.",
            ru: "Целевая роль или новое состояние.",
          },
        },
        {
          formFi: "lääkäri·ksi",
          changeHint: "+ ksi",
          reason: {
            fi: "Lisää -ksi näyttämään muutos ('lääkäriksi').",
            en: "Attach -ksi to show transforming into a doctor.",
            ru: "Приклейте -ksi, чтобы показать цель превращения («стать врачом»).",
          },
        },
      ],
      trick: {
        fi: "Taikasuudelma -ksi: sadussa sammakko muuttuu prinssi·ksi — aina kun jokin vaihtaa muotoa tai tavoitetta, loppuun tulee -ksi!",
        en: "Teacher trick: 'Ksi' sounds like a fairy-tale kiss — kissing a frog turns it into a prince ('prinssi·ksi'); use -ksi whenever X turns into Y.",
        ru: "Приём: «ksi» как волшебный поцелуй из сказки (kiss → -ksi), превращающий лягушку в принца (prinssi·ksi): всегда про перемену!",
      },
      exampleFi: "Hän opiskelee lääkäriksi.",
      translation: {
        fi: "Hän opiskelee lääkäriksi.",
        en: "She is studying to become a doctor.",
        ru: "Она учится на врача.",
      },
    },
    {
      goal: {
        fi: "Kun i-loppuinen sana tai KPT taipuu ennen -ksi-päätettä",
        en: "Turn a cold/old -i noun like 'kylmä' or 'uusi' into a new state",
        ru: "Показать изменение состояния у слова на -i или с KPT",
      },
      wordSteps: [
        {
          formFi: "lämmin",
          reason: {
            fi: "Aloita adjektiivista ('lämmin' → vartalo 'lämpimä-').",
            en: "Base adjective 'lämmin' builds on vowel stem 'lämpimä-'.",
            ru: "Прилагательное «lämmin» меняет основу на «lämpimä-».",
          },
        },
        {
          formFi: "lämpimä·ksi",
          changeHint: "+ ksi",
          reason: {
            fi: "Lisää -ksi näyttämään, millaiseksi ilma tai tila muuttuu.",
            en: "Attach -ksi to express 'turning warm'.",
            ru: "Приклейте -ksi, чтобы показать переход в тёплое состояние.",
          },
        },
      ],
      trick: {
        fi: "Tulos- vs. tilatesti: 'ilma on lämmin' (nyt) → 'ilma muuttuu lämpimä·ksi' (muutos!).",
        en: "Teacher trick: 'Snapshot vs. Movie' — if it is a still snapshot now, use -na; if it is moving into a new state, use -ksi.",
        ru: "Приём: фото vs. кино — застывший кадр сейчас берёт -na, а кадр превращения в новое состояние берёт -ksi.",
      },
      exampleFi: "Sää muuttui lämpimäksi.",
      translation: {
        fi: "Sää muuttui lämpimäksi.",
        en: "The weather turned warm.",
        ru: "Погода стала тёплой.",
      },
    },
  ],

  preesens: [
    {
      goal: {
        fi: "Kun tekijä on 'minä', 'sinä' tai 'me' (1. tyyppi)",
        en: "Conjugate a Type 1 verb like 'puhua' for I / you / we",
        ru: "Проспрягать глагол 1-го типа (puhua) для «я / ты / мы»",
      },
      wordSteps: [
        {
          formFi: "puhua",
          reason: {
            fi: "1. tyypin verbi päättyy kahteen vokaaliin (ua).",
            en: "Type 1 verb ends in two vowels (u + a).",
            ru: "Глагол 1-го типа заканчивается на две гласные (ua).",
          },
        },
        {
          formFi: "puhu-",
          changeHint: "- a",
          reason: {
            fi: "Leikkaa pois vain viimeinen a — jäljelle jää vahva vartalo puhu-.",
            en: "Chop off only the final -a to expose the stem 'puhu-'.",
            ru: "Отрежьте только последнюю -a, чтобы получить основу «puhu-».",
          },
        },
        {
          formFi: "puhu·n",
          changeHint: "+ n",
          reason: {
            fi: "Lisää tekijän merkki: -n (minä), -t (sinä) tai -mme (me).",
            en: "Snap on person ending: -n (I), -t (you), -mme (we).",
            ru: "Приклейте личное окончание: -n (я), -t (ты), -mme (мы).",
          },
        },
      ],
      trick: {
        fi: "Veitsitemppu: 1. tyypin verbistä napsaistaan vain vihoviimeinen vokaali pois; 3. tyypissä (tulla) katoaa kaksi viimeistä kirjainta ja väliin sujahtaa e (tule-)!",
        en: "Teacher trick: Type 1 is 'Chop & Drop' — slice off just the last vowel; only for 'hän' do you echo the stem's last vowel (puhu·u)!",
        ru: "Приём: для 1-го типа работает правило «срежь одну последнюю букву», а в форме «он/она» последняя гласная удваивается (puhu·u).",
      },
      exampleFi: "Puhun suomea joka päivä.",
      translation: {
        fi: "Puhun suomea joka päivä.",
        en: "I speak Finnish every day.",
        ru: "Я говорю по-фински каждый день.",
      },
    },
    {
      goal: {
        fi: "Kun käytät 3. tyypin verbiä kuten 'tulla' tai 'mennä'",
        en: "Build present tense on a Type 3 verb ending in -lla/-nna",
        ru: "Образовать настоящее время от глагола 3-го типа (-lla/-nna)",
      },
      wordSteps: [
        {
          formFi: "tulla",
          reason: {
            fi: "3. tyyppi päättyy kahteen konsonanttiin + a/ä (lla).",
            en: "Type 3 ends in consonant + la/na/ra/ta.",
            ru: "3-й тип заканчивается на согласную + la/na/ra/ta.",
          },
        },
        {
          formFi: "tule-",
          changeHint: "-la, +e",
          reason: {
            fi: "Tiputa -la pois ja nosta esiin vahva e-vartalo 'tule-'.",
            en: "Drop '-la' and wake up the linking vowel '-e-' → 'tule-'.",
            ru: "Отбросьте «-la» и добавьте связку «-e-» → «tule-».",
          },
        },
        {
          formFi: "tule·vat",
          changeHint: "+ vat",
          reason: {
            fi: "Liitä persoonapääte (minä tule·n, hän tule·e, he tule·vat).",
            en: "Add the person ending (minä tule·n, hän tule·e, he tule·vat).",
            ru: "Присоедините окончание лица (minä tule·n, he tule·vat).",
          },
        },
      ],
      trick: {
        fi: "3. tyyppi tarvitsee aina e-sillan: kun leikkaat -la/-na/-ra/-ta pois, suuhun pitää työntää -e-, muuten konsonantit törmäävät (tulla → tule·n).",
        en: "Teacher trick: Type 3 'gymnasts' always insert a friendly '-e-' cushion after chopping -la/-na/-ta so consonants don't crash (tulla → tule·n).",
        ru: "Приём: глаголы 3-го типа после отсечения -la/-na/-ta всегда подставляют гласную «-e-», чтобы согласные не сталкивались (tulla → tule·n).",
      },
      exampleFi: "Vieraat tulevat kello kuusi.",
      translation: {
        fi: "Vieraat tulevat kello kuusi.",
        en: "The guests are coming at six.",
        ru: "Гости придут в шесть часов.",
      },
    },
  ],

  imperfekti: [
    {
      goal: {
        fi: "Kun e-vartalo muuttuu menneeksi ajaksi (tulla → tuli)",
        en: "Make past tense when the stem ends in -e (tulla → tuli)",
        ru: "Сделать прошедшее время от основы на -e (tulla → tuli)",
      },
      wordSteps: [
        {
          formFi: "tulla",
          reason: {
            fi: "Aloita verbin perusmuodosta.",
            en: "Start with the dictionary verb.",
            ru: "Начните со словарной формы.",
          },
        },
        {
          formFi: "tule-",
          changeHint: "-la, +e",
          reason: {
            fi: "Tee ensin nykyajan vartalo 'tule-' (kuten minä tule·n).",
            en: "Find the present stem 'tule-' first.",
            ru: "Сначала найдите основу настоящего времени «tule-».",
          },
        },
        {
          formFi: "tul·i",
          changeHint: "-e, + i",
          reason: {
            fi: "Menneisyyden -i syö vartalon e:n (tule- + i → tuli).",
            en: "Past-tense -i eats the short -e right off the stem (tule- + i → tuli).",
            ru: "Буква прошедшего времени -i «съедает» краткую -e (tule- + i → tuli).",
          },
        },
      ],
      trick: {
        fi: "Nälkäinen -i: menneisyyden -i syö aina e:n pois tieltä (tule- → tuli, mene- → meni, ole- → oli), mutta 4. tyypissä (haluta) tarvitaan lisäksi s (halu·si)!",
        en: "Teacher trick: Hungry '-i' — past tense -i swallows short -e cleanly (tule- → tuli), while Type 4 verbs insert -s- instead (haluta → halu·si).",
        ru: "Приём: «прожорливая -i» всегда съедает конечную -e (tule- → tuli, ole- → oli), а глаголы 4-го типа (haluta) ставят -si (halu·si).",
      },
      exampleFi: "Juna tuli asemalle ajoissa.",
      translation: {
        fi: "Juna tuli asemalle ajoissa.",
        en: "The train arrived at the station on time.",
        ru: "Поезд прибыл на станцию вовремя.",
      },
    },
    {
      goal: {
        fi: "Kun 1. tyypin a-verbi muuttuu menneeksi (maksaa → maksoi)",
        en: "Shift an -aa verb like 'maksaa' or 'antaa' into past tense",
        ru: "Поставить глагол на -aa (maksaa / antaa) в прошедшее время",
      },
      wordSteps: [
        {
          formFi: "maksaa",
          reason: {
            fi: "Kaksi tavua, ensimmäinen vokaali on a.",
            en: "Two-syllable verb whose first vowel is 'a'.",
            ru: "Двусложный глагол с первой гласной «a».",
          },
        },
        {
          formFi: "maksa-",
          changeHint: "- a",
          reason: {
            fi: "Ota nykyajan vartalo 'maksa-'.",
            en: "Strip final -a for stem 'maksa-'.",
            ru: "Снимите конечную -a → «maksa-».",
          },
        },
        {
          formFi: "makso·i",
          changeHint: "a → o + i",
          reason: {
            fi: "Kun alussa on a, lopun a vaihtuu o:ksi ennen -i:tä (makso·i).",
            en: "With 'a' in the first syllable, stem -a turns to -o before -i (makso·i).",
            ru: "Если первый слог на «a», конечная -a перед -i превращается в «o» (makso·i).",
          },
        },
      ],
      trick: {
        fi: "A-sääntö vs. muut: jos ekassa tavussa on a (antaa, maksaa), a muuttuu o:ksi (antoi, maksoi); muuten a vain katoaa (ottaa → otti)!",
        en: "Teacher trick: If the 1st syllable has 'a' (maksaa, antaa), stem -a rounds to -o (maksoi, antoi); otherwise -a drops (ottaa → otti)!",
        ru: "Приём: если в первом слоге есть «a» (maksaa, antaa), вторая «a» округляется в «o» (maksoi, antoi); иначе просто выпадает (ottaa → otti).",
      },
      exampleFi: "Lippu maksoi kaksikymmentä euroa.",
      translation: {
        fi: "Lippu maksoi kaksikymmentä euroa.",
        en: "The ticket cost twenty euros.",
        ru: "Билет стоил двадцать евро.",
      },
    },
  ],

  perfekti: [
    {
      goal: {
        fi: "Kun mennyt teko näkyy tai vaikuttaa vielä nyt",
        en: "Say 'has done' when a past event still matters right now",
        ru: "Сказать, что действие уже произошло и результат важен сейчас",
      },
      wordSteps: [
        {
          formFi: "asua",
          reason: {
            fi: "Perusmuoto, jonka loppuosa poistetaan.",
            en: "Start from dictionary verb.",
            ru: "Начните с начальной формы глагола.",
          },
        },
        {
          formFi: "asu·nut",
          changeHint: "on + nut",
          reason: {
            fi: "Lisää -nut (tai -nyt etuvokaaleille) pääverbiin.",
            en: "Add -nut (or front -nyt) to form the finished participle.",
            ru: "Добавьте -nut (или -nyt), чтобы показать завершённое действие.",
          },
        },
        {
          formFi: "on asu·nut",
          changeHint: "olla + nut",
          reason: {
            fi: "Laita eteen nykyajan 'olla'-verbi (olen, olet, on, ovat + -neet).",
            en: "Pair with present 'olla' (olen/on/ovat; plural uses -neet).",
            ru: "Поставьте перед ним «olla» в настоящем времени (во мн. ч. -neet).",
          },
        },
      ],
      trick: {
        fi: "Valokuva-aika: perfekti on kuin 'olen jo käynyt siellä' — 'on' sitoo tapahtuman tähän päivään, ja monikossa -nut muuttuu -neet-muodoksi!",
        en: "Teacher trick: Present-bridge rule — 'on/olen' pins the action to today ('have done'), and for plural subjects -nut stretches into -neet!",
        ru: "Приём: «мост в настоящее» — связка olen/on привязывает прошлый результат к сегодняшнему дню (а во мн. ч. -nut → -neet).",
      },
      exampleFi: "Hän on asunut Suomessa kolme vuotta.",
      translation: {
        fi: "Hän on asunut Suomessa kolme vuotta.",
        en: "She has lived in Finland for three years.",
        ru: "Она прожила в Финляндии три года.",
      },
    },
    {
      goal: {
        fi: "Kun 3. tyypin verbi saa tuplakonsonantin (-nut → -lut/-nut/-sut)",
        en: "Build 'has come' or 'has gone' with Type 3 consonant assimilation",
        ru: "Сказать «пришёл» или «ушёл» с удвоением согласной (tullut)",
      },
      wordSteps: [
        {
          formFi: "tulla",
          reason: {
            fi: "Leikkaa pois infinitiivin -la → jää 'tul-'.",
            en: "Chop '-la' off 'tulla' to leave 'tul-'.",
            ru: "Отрежьте «-la» от «tulla» — останется «tul-».",
          },
        },
        {
          formFi: "tul·lut",
          changeHint: "n → l + ut",
          reason: {
            fi: "l imee n:n puolelleen (tullut, mennyt, purrut, noussut).",
            en: "The 'l' pulls 'n' to match itself: l+nut → l·lut.",
            ru: "Буква «l» притягивает «n» к себе: l+nut превращается в l·lut.",
          },
        },
        {
          formFi: "on tul·lut",
          changeHint: "on + lut",
          reason: {
            fi: "Lisää eteen olla-verbi (on tullut / ei ole tullut).",
            en: "Put 'on' (or 'ei ole' for negative) in front.",
            ru: "Поставьте спереди «on» (или «ei ole» для отрицания).",
          },
        },
      ],
      trick: {
        fi: "Kameleonttikonsonantti: -nut matkii edellistä kirjainta — l → tullut, r → purrut, s → pessyt, vain m/n → mennyt!",
        en: "Teacher trick: Chameleon -nut — after l, r, or s, the 'n' changes color to match: tul·lut, pur·rut, pes·syt!",
        ru: "Приём: суффикс-хамелеон — после l, r или s буква «n» перекрашивается под соседа: tul·lut, pur·rut, pes·syt!",
      },
      exampleFi: "Kevät on vihdoin tullut.",
      translation: {
        fi: "Kevät on vihdoin tullut.",
        en: "Spring has finally arrived.",
        ru: "Весна наконец-то наступила.",
      },
    },
  ],

  pluskvamperfekti: [
    {
      goal: {
        fi: "Kun jokin oli ehtinyt tapahtua jo ennen toista mennyttä asiaa",
        en: "Show an earlier past event ('had already finished')",
        ru: "Показать, что что-то уже произошло раньше другого события",
      },
      wordSteps: [
        {
          formFi: "tehdä",
          reason: {
            fi: "Valitse pääverbi ja tee siitä -nut/-nyt-muoto (teh·nyt).",
            en: "Build the finished participle (-nut / -nyt).",
            ru: "Образуйте форму на -nut / -nyt.",
          },
        },
        {
          formFi: "oli teh·nyt",
          changeHint: "on → oli",
          reason: {
            fi: "Käännä vain apuverbi menneeseen: on → oli (olin, olit, oli, olivat).",
            en: "Simply rewind the helper verb into past tense: 'on' becomes 'oli'.",
            ru: "Просто переведите связку в прошлое: «on» меняется на «oli».",
          },
        },
      ],
      trick: {
        fi: "Yhden sanan temppu: jos osaat 'on tehnyt', vaihda pelkkä 'on' sanaksi 'oli' — ja aikakone vie askeleen vielä kauemmaksi menneisyyteen!",
        en: "Teacher trick: One-word rewind — keep the '-nut' word untouched and just swap 'on' to 'oli' to jump one step deeper into the past.",
        ru: "Приём: «перемотка одним словом» — не трогайте второе слово, просто замените «on» на «oli», чтобы уйти глубже в прошлое.",
      },
      exampleFi: "Hän oli tehnyt päätöksen jo eilen.",
      translation: {
        fi: "Hän oli tehnyt päätöksen jo eilen.",
        en: "He had already made the decision yesterday.",
        ru: "Он принял решение ещё вчера.",
      },
    },
    {
      goal: {
        fi: "Kun monikko tai kielto kertoo aiemmasta tapahtumasta",
        en: "Use 'had not' or plural 'had' before something else happened",
        ru: "Сказать «не успели» или во множественном числе («olivat»)",
      },
      wordSteps: [
        {
          formFi: "ehtiä",
          reason: {
            fi: "Verbin lopputulos on monikossa -neet.",
            en: "Plural participle changes -nyt → -neet.",
            ru: "Во множественном числе -nyt меняется на -neet.",
          },
        },
        {
          formFi: "ehti·neet",
          changeHint: "nyt → neet",
          reason: {
            fi: "Monikko vaatii aina -neet-muodon.",
            en: "Multiple people require plural -neet.",
            ru: "Для нескольких людей ставится -neet.",
          },
        },
        {
          formFi: "olivat ehti·neet",
          changeHint: "+ olivat",
          reason: {
            fi: "Liitä mennyt apuverbi 'olivat' (kielto: eivät olleet).",
            en: "Pair with 'olivat' (negative uses 'eivät olleet').",
            ru: "Добавьте «olivat» (в отрицании «eivät olleet»).",
          },
        },
      ],
      trick: {
        fi: "Kieltomuoto pudottaa -t-päätteen sijaan 'olleet': kun et ehtinyt, apuverbi on 'en ollut', monikossa 'eivät olleet'!",
        en: "Teacher trick: Double check negative past — 'ei ollut' / 'eivät olleet' holds the past time while the main verb stays -nut/-neet.",
        ru: "Приём: в отрицании прошедшее время держит «ei ollut» / «eivät olleet», а главный глагол остаётся на -nut/-neet.",
      },
      exampleFi: "He eivät olleet ehtineet kotiin ennen sadetta.",
      translation: {
        fi: "He eivät olleet ehtineet kotiin ennen sadetta.",
        en: "They had not made it home before the rain.",
        ru: "Они не успели домой до дождя.",
      },
    },
  ],

  passiivi: [
    {
      goal: {
        fi: "Kun tekijää ei mainita uutisessa — tai sanot puhekielessä 'me'",
        en: "Say 'it is spoken' or casual Helsinki 'we speak' (1st/2nd type)",
        ru: "Сказать безлично или по-разговорному «мы говорим»",
      },
      wordSteps: [
        {
          formFi: "puhua",
          reason: {
            fi: "Ota 1. tyypin verbin vartalo 'puhu-'.",
            en: "Take the Type 1 stem 'puhu-'.",
            ru: "Возьмите основу 1-го типа «puhu-».",
          },
        },
        {
          formFi: "puhu·taan",
          changeHint: "+ taan",
          reason: {
            fi: "Liitä passiivin tunnus -taan/-tään (1. typissä ilman kaksois-t:tä).",
            en: "Attach single-t '-taan/-tään' after vowel stem.",
            ru: "Добавьте -taan/-tään с одной «t» после гласной.",
          },
        },
      ],
      trick: {
        fi: "Näkymättömyysviitta ja puhekielen 'me': uutisissa passiivi piilottaa tekijän, mutta arjessa lähes kaikki sanovat 'me mennään' eikä 'me menemme'!",
        en: "Teacher trick: The Invisibility Cloak / Helsinki 'We' Hack — news hides who did it, while in real speech Finns use passive for 'me' ('me puhutaan')!",
        ru: "Приём: «плащ-невидимка» и разговорное «мы» — в новостях скрывает автора, а в жизни финны говорят так вместо -mme («me puhutaan»)!",
      },
      exampleFi: "Suomessa puhutaan myös ruotsia.",
      translation: {
        fi: "Suomessa puhutaan myös ruotsia.",
        en: "Swedish is also spoken in Finland.",
        ru: "В Финляндии говорят также по-шведски.",
      },
    },
    {
      goal: {
        fi: "Kun 1. tyypin verbi päättyy a/ä-vokaaliin (odottaa → odotetaan)",
        en: "Flip final -a/-ä into -e- in Type 1 passive (lukea / odottaa)",
        ru: "Превратить -a/-ä в -e- в пассиве 1-го типа (lukea / odottaa)",
      },
      wordSteps: [
        {
          formFi: "odottaa",
          reason: {
            fi: "Perusmuoto päättyy -aa-vokaaliin ja sisältää vahvan tt:n.",
            en: "Ends in -aa with strong double 'tt'.",
            ru: "Оканчивается на -aa и содержит сильную «tt».",
          },
        },
        {
          formFi: "odota-",
          changeHint: "tt → t",
          reason: {
            fi: "Passiivi pehmentää aina KPT:n ensin heikoksi (odota-).",
            en: "Passive always softens KPT down first (tt → t).",
            ru: "Пассив всегда сначала смягчает KPT (tt → t).",
          },
        },
        {
          formFi: "odote·taan",
          changeHint: "a → e + taan",
          reason: {
            fi: "1. tyypin viimeinen a/ä vaihtuu e:ksi juuri ennen -taan-päätettä!",
            en: "In Type 1, final -a/-ä flips to -e- right before -taan!",
            ru: "В 1-м типе конечная -a/-ä всегда меняется на -e- перед -taan!",
          },
        },
      ],
      trick: {
        fi: "a → e -vaihto: 1. tyypin -a/-ä-verbien passiivi pehmentää KPT:n ja vaihtaa lopun a:n e:ksi (maksaa → makse·taan, lukea → lue·taan)!",
        en: "Teacher trick: Type 1 '-a' verbs love two tweaks in passive — soften KPT AND swap final -a to -e (odottaa → odote·taan, maksaa → makse·taan).",
        ru: "Приём: глаголы 1-го типа на -a делают два шага в пассиве: смягчают KPT и меняют -a на -e (odottaa → odote·taan).",
      },
      exampleFi: "Päätöstä odotetaan huomenna.",
      translation: {
        fi: "Päätöstä odotetaan huomenna.",
        en: "The decision is expected tomorrow.",
        ru: "Решение ожидается завтра.",
      },
    },
  ],

  kieltolause: [
    {
      goal: {
        fi: "Kun kiellät nykyajassa: kuka EI tee?",
        en: "Say you don't do something right now ('en / et / ei')",
        ru: "Сказать «я не… / ты не… / он не…» в настоящем времени",
      },
      wordSteps: [
        {
          formFi: "lukea",
          reason: {
            fi: "Aloita perusmuodosta ja etsi heikko minä-vartalo ilman -n:ää.",
            en: "Find the 'minä' stem and strip off the final -n.",
            ru: "Найдите основу как для «minä», но уберите -n в конце.",
          },
        },
        {
          formFi: "lue",
          changeHint: "k → ø, -n",
          reason: {
            fi: "Minä-muoto on 'luen'; ota -n pois → jää pelkkä 'lue'.",
            en: "'Luen' minus -n leaves bare 'lue' (note weak stem has no 'k'!).",
            ru: "От «luen» уберите -n → останется «lue» (слабая основа без «k»!).",
          },
        },
        {
          formFi: "en lue",
          changeHint: "en + lue",
          reason: {
            fi: "Kieltoverbi 'en' ottaa persoonapäätteen; pääverbi jää alastomaksi.",
            en: "'En' wears the person marker (-n/-t/-mme) so 'lue' stays bare.",
            ru: "Глагол «en» забирает личное окончание, а «lue» остаётся голым.",
          },
        },
      ],
      trick: {
        fi: "Varas-kieltoverbi: 'en / et / ei / emme' varastaa persoonapäätteen pääverbiltä — ja samalla lauseen kohde kääntyy partitiiviin (en lue kirja·a)!",
        en: "Teacher trick: The Ending Thief — 'en / et / ei' steals the person ending off the main verb (leaving bare 'lue'), AND flips the object to partitive!",
        ru: "Приём: глагол «en / et / ei» крадёт личное окончание (оставляя «lue» без хвоста) и заодно переводит объект в партитив (kirja·a)!",
      },
      exampleFi: "En lue tätä lehteä tänään.",
      translation: {
        fi: "En lue tätä lehteä tänään.",
        en: "I am not reading this paper today.",
        ru: "Я не читаю эту газету сегодня.",
      },
    },
    {
      goal: {
        fi: "Kun kiellät menneessä ajassa ('en tehnyt')",
        en: "Say someone did NOT do something in the past",
        ru: "Сказать, что чего-то НЕ делали в прошлом",
      },
      wordSteps: [
        {
          formFi: "nähdä",
          reason: {
            fi: "Tee verbistä menneisyyden partisiippi (-nut/-nyt).",
            en: "Build the past -nut/-nyt form of the verb.",
            ru: "Образуйте форму на -nut/-nyt.",
          },
        },
        {
          formFi: "näh·nyt",
          changeHint: "+ nyt",
          reason: {
            fi: "Menneessä kiellossa pääverbi muuttuu muotoon -nut/-nyt.",
            en: "In past negation, the main verb turns into -nut/-nyt (plural -neet).",
            ru: "В прошедшем отрицании главный глагол стоит в форме -nut/-nyt.",
          },
        },
        {
          formFi: "en näh·nyt",
          changeHint: "en + nyt",
          reason: {
            fi: "Lisää eteen kieltoverbi 'en / ei / eivät'.",
            en: "Place 'en / ei / eivät' in front.",
            ru: "Поставьте спереди «en / ei / eivät».",
          },
        },
      ],
      trick: {
        fi: "Menneisyys hyppää -nut-muotoon: sano 'en mennyt' (älä koskaan *en meni!), ja monikossa 'emme menneet'!",
        en: "Teacher trick: Never mix 'ei' with past '-i' — Finnish switches the verb straight to -nut/-nyt ('ei mennyt', plural 'eivät menneet')!",
        ru: "Приём: «ei» никогда не дружит с прошлым на «-i» — сразу берите форму на -nut/-nyt («ei mennyt», во мн. ч. «eivät menneet»)!",
      },
      exampleFi: "En nähnyt häntä kokouksessa.",
      translation: {
        fi: "En nähnyt häntä kokouksessa.",
        en: "I did not see her at the meeting.",
        ru: "Я не видел её на встрече.",
      },
    },
  ],

  konditionaali: [
    {
      goal: {
        fi: "Kun toivot, suunnittelet tai sanot 'tekisi' (a/ä/o/u-vartalo)",
        en: "Add 'would' to a regular vowel stem like 'tasapainottaa'",
        ru: "Сказать «уравновесил бы / хотел бы» от основы на a/ä/o/u",
      },
      wordSteps: [
        {
          formFi: "haluta",
          reason: {
            fi: "Aloita 4. tyypin verbistä ja ota nykyajan vartalo (ei imperfektiä!).",
            en: "Start from the present vowel stem — NEVER the past tense.",
            ru: "Возьмите основу настоящего времени (НЕ прошедшее время!).",
          },
        },
        {
          formFi: "halua-",
          changeHint: "-ta, +a",
          reason: {
            fi: "Nykyajan vartalo on 'halua-' (vertaa: menneisyys olisi halu·si).",
            en: "Present stem is 'halua-' (whereas past tense was 'halu·si').",
            ru: "Основа настоящего времени — «halua-» (в прошлом было «halu·si»).",
          },
        },
        {
          formFi: "halua·isi·n",
          changeHint: "+ isi + n",
          reason: {
            fi: "Liitä unelmamerkki -isi- ja loppuun tekijä -n ('haluaisin').",
            en: "Attach dream-marker -isi- plus person ending -n ('haluaisin').",
            ru: "Приклейте -isi- («бы») и окончание лица -n («haluaisin»).",
          },
        },
      ],
      trick: {
        fi: "Unelmakupla -isi- istuu AINA nykyvartalossa: siksi haluta → halua·isi (ei *halusisi) ja tasapainottaa → tasapainotta·isi!",
        en: "Teacher trick: Dream-bubble '-isi-' ALWAYS sits on the present vowel stem (never past tense!) — so haluta gives halua·isi, and tasapainottaa gives tasapainotta·isi.",
        ru: "Приём: «облако мечты» -isi- ВСЕГДА клеится к настоящей основе (не к прошлому!): haluta → halua·isi, tasapainottaa → tasapainotta·isi.",
      },
      exampleFi: "Haluaisin oppia suomea nopeammin.",
      translation: {
        fi: "Haluaisin oppia suomea nopeammin.",
        en: "I would like to learn Finnish faster.",
        ru: "Я хотел бы выучить финский быстрее.",
      },
    },
    {
      goal: {
        fi: "Kun nykyvartalo päättyy -e:hen (tulla → tulisi, olla → olisi)",
        en: "Add 'would' to an -e stem verb like 'tulla' or 'olla'",
        ru: "Сказать «пришёл бы / был бы» от глагола с основой на -e",
      },
      wordSteps: [
        {
          formFi: "tulla",
          reason: {
            fi: "Ota 3. tyypin verbin nykyvartalo 'tule-'.",
            en: "Find the present stem 'tule-' (from 'minä tulen').",
            ru: "Найдите основу настоящего времени «tule-».",
          },
        },
        {
          formFi: "tule-",
          changeHint: "-la, +e",
          reason: {
            fi: "Vartalon lopussa on lyhyt -e.",
            en: "The stem ends in a short -e.",
            ru: "Основа заканчивается на краткую -e.",
          },
        },
        {
          formFi: "tul·isi",
          changeHint: "-e, + isi",
          reason: {
            fi: "Lyhyt -e väistyy aina ennen -isi-tunnusta (tule- → tul·isi, ole- → ol·isi)!",
            en: "Short -e drops cleanly before -isi- so vowels stay smooth (tul·isi, ol·isi)!",
            ru: "Краткая -e всегда выпадает перед -isi- (tule- → tul·isi, ole- → ol·isi)!",
          },
        },
      ],
      trick: {
        fi: "Miksi tulisi näyttää kuin tuli + si? Koska -e katoaa ennen i:tä SEKÄ menneessä (tuli) ETTÄ konditionaalissa (tul·isi) — pelkkä yhteensattuma!",
        en: "Teacher trick: Why does 'tulisi' look like past 'tuli + si'? Only because short -e drops before ANY 'i' — both in past (tuli) and conditional (tul·isi)!",
        ru: "Приём: почему «tulisi» похоже на «tuli + si»? Только потому, что краткая -e выпадает перед любой «i» — и в прошлом (tuli), и с -isi- (tul·isi)!",
      },
      exampleFi: "Hän tulisi mielellään mukaan.",
      translation: {
        fi: "Hän tulisi mielellään mukaan.",
        en: "She would gladly come along.",
        ru: "Она с радостью пошла бы с нами.",
      },
    },
  ],

  "a-infinitiivi": [
    {
      goal: {
        fi: "Kun kaksi verbiä on peräkkäin (haluta, voida, täytyä + perusmuoto)",
        en: "Place a dictionary verb after 'can', 'want', or 'must'",
        ru: "Поставить второй глагол после «могу / хочу / нужно»",
      },
      wordSteps: [
        {
          formFi: "haluan",
          reason: {
            fi: "Ensimmäinen verbi taipuu tekijän mukaan (minä haluan).",
            en: "First verb conjugates for the person (haluan = I want).",
            ru: "Первый глагол изменяется по лицу (haluan = я хочу).",
          },
        },
        {
          formFi: "haluan lukea",
          changeHint: "+ perusmuoto",
          reason: {
            fi: "Toinen verbi jää suoraan sanakirjan A-infinitiiviin ('lukea').",
            en: "Second verb stays untouched in its dictionary form ('lukea').",
            ru: "Второй глагол остаётся в чистой словарной форме («lukea»).",
          },
        },
      ],
      trick: {
        fi: "Vain yksi kuski ratissa: ensimmäinen verbi ottaa persoonapäätteen, toinen lepää perusmuodossa (ei koskaan *haluan luen)!",
        en: "Teacher trick: One driver at the wheel — only the first verb takes the person ending; the helper verb rides free in dictionary form.",
        ru: "Приём: за рулём только один глагол — первый берёт личное окончание, а второй едет пассажиром в начальной форме!",
      },
      exampleFi: "Haluan lukea suomalaisia uutisia.",
      translation: {
        fi: "Haluan lukea suomalaisia uutisia.",
        en: "I want to read Finnish news.",
        ru: "Я хочу читать финские новости.",
      },
    },
    {
      goal: {
        fi: "Kun kerrot tekemisen tarkoituksen ('syödäkseen / ymmärtääksemme')",
        en: "Express 'in order to' with -kse- + possessive ending",
        ru: "Сказать «чтобы сделать» (-kse- + притяжательный суффикс)",
      },
      wordSteps: [
        {
          formFi: "oppia",
          reason: {
            fi: "Aloita sanakirjamuodosta.",
            en: "Start with the dictionary infinitive.",
            ru: "Начните с начальной формы глагола.",
          },
        },
        {
          formFi: "oppi·a·kse·ni",
          changeHint: "+ kse + ni",
          reason: {
            fi: "Liitä perään -kse- ja omistuspääte (oppia·kse·ni = jotta oppisin).",
            en: "Attach '-kse-' plus owner tag (-ni/-si/-nsa) for 'in order to'.",
            ru: "Добавьте «-kse-» и суффикс владельца (-ni/-si/-nsa) — «чтобы».",
          },
        },
      ],
      trick: {
        fi: "Tavoiteliima -kse-: ota valmis sanakirjaverbi ja liimaa perään -kse + oma loppusi (nähdä·kse·ni = mielestäni / nähdäkseni)!",
        en: "Teacher trick: Glue '-kse-' + your owner tag right onto the dictionary verb to say 'in order to' without needing 'jotta'!",
        ru: "Приём: «-kse-» + личный хвостик прямо на инфинитив заменяет союз «чтобы»: oppia·kse·ni = чтобы мне выучить!",
      },
      exampleFi: "Harjoittelen joka ilta oppiakseni nopeasti.",
      translation: {
        fi: "Harjoittelen joka ilta oppiakseni nopeasti.",
        en: "I practice every evening in order to learn fast.",
        ru: "Я тренируюсь каждый вечер, чтобы быстро научиться.",
      },
    },
  ],

  "ma-infinitiivi-illatiivi": [
    {
      goal: {
        fi: "Kun lähdet tekemään jotakin tai pyydät toista tekemään",
        en: "Say 'going to sleep / asked someone to help' (-maan)",
        ru: "Сказать «иду спать / попросил помочь» (-maan)",
      },
      wordSteps: [
        {
          formFi: "auttaa",
          reason: {
            fi: "Ota verbin vahva 'he'-vartalo (he autta·vat → autta-).",
            en: "Find the strong 'he' (they) stem: 'autta·vat' minus '-vat' → 'autta-'.",
            ru: "Возьмите сильную основу как от «они» (he autta·vat → «autta-»).",
          },
        },
        {
          formFi: "autta·ma-",
          changeHint: "+ ma",
          reason: {
            fi: "Liimaa -ma-/-mä- tehdäksesi tekemisestä 'huoneen'.",
            en: "Snap on -ma/-mä to turn the action into a 'place'.",
            ru: "Добавьте -ma/-mä, превращая действие в «комнату».",
          },
        },
        {
          formFi: "autta·maan",
          changeHint: "+ an",
          reason: {
            fi: "Kaikuvokaali + n (kuten talo → taloon!) näyttää suunnan toimintaan.",
            en: "Echo vowel + -n (just like talo → taloon!) points INTO the action.",
            ru: "Эхо + -n (как talo → taloon!) ведёт внутрь этого действия.",
          },
        },
      ],
      trick: {
        fi: "Toiminta on huone: kun menet nukku·maan tai pyydät autta·maan, astut ikään kuin toiminnan ovesta sisään (aivan kuten koti → koti·in)!",
        en: "Teacher trick: Treat an action like a room — after motion verbs (mennä, tulla, pyytää), step INTO the room with -maan/-mään!",
        ru: "Приём: действие как комната — после глаголов движения или просьбы мы «входим» в действие на -maan/-mään!",
      },
      exampleFi: "Pyysin ystävää auttamaan.",
      translation: {
        fi: "Pyysin ystävää auttamaan.",
        en: "I asked a friend to help.",
        ru: "Я попросил друга помочь.",
      },
    },
    {
      goal: {
        fi: "Kun 3. tyypin tai vahvan he-vartalon verbi menee -maan-muotoon",
        en: "Build -maan on a stem change verb like 'kertoa' or 'tehdä'",
        ru: "Построить -maan от глагола с сильной основой («tehdä» / «kertoa»)",
      },
      wordSteps: [
        {
          formFi: "tehdä",
          reason: {
            fi: "Verbi 'tehdä' muuttuu muodossa 'he tekevät'.",
            en: "Take the strong 'they' form: 'he tekevät'.",
            ru: "Возьмите сильную основу «они»: «he tekevät».",
          },
        },
        {
          formFi: "teke·mä-",
          changeHint: "hd → k + mä",
          reason: {
            fi: "Poista -vät → jää 'teke-'; liitä -mä.",
            en: "Drop '-vät' to get strong 'teke-', then attach '-mä'.",
            ru: "Уберите «-vät» → «teke-», добавьте «-mä».",
          },
        },
        {
          formFi: "teke·mään",
          changeHint: "+ än",
          reason: {
            fi: "Pitkä ä + n muodostaa lopun 'tekemään'.",
            en: "Double ä + n finishes 'tekemään'.",
            ru: "Удвоенная «ä» + «n» завершает «tekemään».",
          },
        },
      ],
      trick: {
        fi: "'He'-oikotie: aina kun mietit MA-vartaloa, kysy vain 'miten he tekevät?' — leikkaa -vat/-vät pois, ja vahva MA-vartalo on valmis!",
        en: "Teacher trick: The 'He' Shortcut — always pull the stem from 'he' (they): 'he teke·vät' → drop '-vät' → 'teke·mään'!",
        ru: "Приём: шпаргалка «они» (he) — всегда отрезайте -vat/-vät от формы «они»: he teke·vät → teke·mään!",
      },
      exampleFi: "Menen tekemään ruokaa.",
      translation: {
        fi: "Menen tekemään ruokaa.",
        en: "I am going to make food.",
        ru: "Я иду готовить еду.",
      },
    },
  ],

  "ma-infinitiivi-inessiivi": [
    {
      goal: {
        fi: "Kun olet juuri nyt keskellä tekemistä ('olla + -massa')",
        en: "Say someone is right in the middle of an action ('is sleeping')",
        ru: "Сказать, что человек прямо сейчас занят делом",
      },
      wordSteps: [
        {
          formFi: "lukea",
          reason: {
            fi: "Ota vahva 'he'-vartalo (he luke·vat → luke-).",
            en: "Take the strong 'he' stem ('luke·vat' → 'luke-').",
            ru: "Возьмите сильную основу от «he luke·vat» → «luke-».",
          },
        },
        {
          formFi: "luke·ma-",
          changeHint: "+ ma",
          reason: {
            fi: "Tee toiminnasta huone tunnuksella -ma-.",
            en: "Add -ma- to make the action a room.",
            ru: "Добавьте -ma-.",
          },
        },
        {
          formFi: "ole·e luke·massa",
          changeHint: "+ ssa",
          reason: {
            fi: "Lisää sisäpääte -ssa: olet nyt tuon tekemisen sisällä!",
            en: "Snap on -ssa ('inside'): you are inside the action right now!",
            ru: "Приклейте -ssa («внутри»): вы прямо сейчас внутри этого процесса!",
          },
        },
      ],
      trick: {
        fi: "Suomen 'kestomuoto': jos kaveri soittaa ja kysyy mitä teet juuri nyt, vastaa 'olen syö·mässä / luke·massa' — olet tekemisen sisällä!",
        en: "Teacher trick: Finnish's missing '-ing' — being 'inside' the room with olla + -massa means an action is happening right this moment.",
        ru: "Приём: финский аналог английского «-ing» — olla + -massa буквально значит «находиться внутри действия прямо сейчас».",
      },
      exampleFi: "Hän on juuri nyt lukemassa kirjaa.",
      translation: {
        fi: "Hän on juuri nyt lukemassa kirjaa.",
        en: "She is right in the middle of reading a book.",
        ru: "Она прямо сейчас читает книгу.",
      },
    },
    {
      goal: {
        fi: "Kun käytät arjen paikka- tai asiointiverbiä (-massa)",
        en: "Say 'at the store shopping' (käymässä / ostamassa)",
        ru: "Сказать «зайти в магазин / покупать» (-massa)",
      },
      wordSteps: [
        {
          formFi: "käydä",
          reason: {
            fi: "Ota 'he käy·vät' → vartalo 'käy-'.",
            en: "From 'he käy·vät' take 'käy-'.",
            ru: "От «he käy·vät» берём «käy-».",
          },
        },
        {
          formFi: "käy·mässä",
          changeHint: "+ mässä",
          reason: {
            fi: "Etuvokaali y valitsee -mässä ('käymässä kaupassa').",
            en: "Front vowel 'y' pairs with -mässä.",
            ru: "Передняя «y» выбирает -mässä.",
          },
        },
      ],
      trick: {
        fi: "Kolmikon tasapaino: menen osta·maan (menossa), olen osta·massa (siellä nyt), tulen osta·masta (tulossa takaisin)!",
        en: "Teacher trick: One triad, three prepositions — -maan (going TO do), -massa (busy DOING), -masta (coming BACK from doing).",
        ru: "Приём: три шага одного маршрута — -maan (иду туда), -massa (делаю там сейчас), -masta (иду обратно оттуда).",
      },
      exampleFi: "Hän on käymässä kaupassa.",
      translation: {
        fi: "Hän on käymässä kaupassa.",
        en: "She is out visiting the store right now.",
        ru: "Она сейчас в магазине (пошла и вернётся).",
      },
    },
  ],

  "ma-infinitiivi-elatiivi": [
    {
      goal: {
        fi: "Kun palaat tekemästä jotakin tai lopetat/kiellät teon",
        en: "Say you are coming back from doing something (-masta)",
        ru: "Сказать, что вы возвращаетесь после какого-то дела (-masta)",
      },
      wordSteps: [
        {
          formFi: "uida",
          reason: {
            fi: "Ota vahva 'he ui·vat' → vartalo 'ui-'.",
            en: "From 'he ui·vat' strip '-vat' → 'ui-'.",
            ru: "От «he ui·vat» снимите «-vat» → «ui-».",
          },
        },
        {
          formFi: "ui·ma·sta",
          changeHint: "+ masta",
          reason: {
            fi: "Liitä -masta ('ulos uimahuoneesta'): tulet pois uimasta!",
            en: "Attach -masta ('out of the swim room') after return verbs.",
            ru: "Добавьте -masta («из плавания») после глагола возврата.",
          },
        },
      ],
      trick: {
        fi: "Ulos ovesta -masta: palaan juokse·masta ja myös kieltäminen/estäminen ('varo kaatu·masta', 'kielsi mene·mästä') käyttävät samaa -sta-ovea!",
        en: "Teacher trick: Stepping OUT of the room — both coming back (tulla ui·masta) and stopping someone (estää kaatu·masta) exit through -masta!",
        ru: "Приём: выход из комнаты — не только возвращение (tulla uimasta), но и «помешать / запретить / уберечься» выходят через -masta!",
      },
      exampleFi: "Tulin juuri uimasta.",
      translation: {
        fi: "Tulin juuri uimasta.",
        en: "I just came back from swimming.",
        ru: "Я только что пришёл с плавания.",
      },
    },
    {
      goal: {
        fi: "Kun varoitat tai estät jotakuta tekemästä (-masta / -mästä)",
        en: "Say 'stop from falling' or 'forbid going' (-mästä)",
        ru: "Сказать «помешать упасть» или «запретить идти» (-mästä)",
      },
      wordSteps: [
        {
          formFi: "lähteä",
          reason: {
            fi: "Vahva 'he lähtevät' antaa vartalon 'lähte-'.",
            en: "Strong 'he lähte·vät' gives stem 'lähte-'.",
            ru: "Сильная основа «he lähte·vät» даёт «lähte-».",
          },
        },
        {
          formFi: "lähte·mästä",
          changeHint: "+ mästä",
          reason: {
            fi: "Verbi 'estää' (tai lakata) vetää aina peräänsä -masta/-mästä.",
            en: "Verbs like 'estää' (stop/prevent) or 'lakata' (cease) pull -mästä.",
            ru: "Глаголы вроде «estää» (мешать) или «lakata» (перестать) тянут -mästä.",
          },
        },
      ],
      trick: {
        fi: "Lakata ja estää -sääntö: suomessa lopetat tai estät jonkin kuin vetämällä henkilön POIS tekemästä (-masta / -mästä)!",
        en: "Teacher trick: Pulling away — to stop/prevent/quit an action, Finnish literally pulls you OUT of doing it with -masta/-mästä.",
        ru: "Приём: «вытащить из действия» — чтобы остановить или запретить дело, финский буквально «выводит» из него через -masta/-mästä.",
      },
      exampleFi: "Sade esti meitä lähtemästä retkelle.",
      translation: {
        fi: "Sade esti meitä lähtemästä retkelle.",
        en: "The rain prevented us from going on the trip.",
        ru: "Дождь помешал нам отправиться в поход.",
      },
    },
  ],

  "e-infinitiivi": [
    {
      goal: {
        fi: "Kun kaksi asiaa tapahtuu samaan aikaan ('sanoessa / lukiessa')",
        en: "Say 'while reading' or 'while waiting' (-essa / -essä)",
        ru: "Сказать «во время чтения / пока ждёшь» (-essa / -essä)",
      },
      wordSteps: [
        {
          formFi: "lukea",
          reason: {
            fi: "Ota vahva vartalo 'luke-'.",
            en: "Start from the strong stem 'luke-'.",
            ru: "Возьмите сильную основу «luke-».",
          },
        },
        {
          formFi: "luki-",
          changeHint: "e → i",
          reason: {
            fi: "Ennen E-infinitiiviä loppu-e vaihtuu i:ksi, jottei kaksi e:tä törmää!",
            en: "Before -essa, stem -e flips to -i so two e's don't clash!",
            ru: "Перед -essa конечная -e переходит в -i, чтобы две «e» не столкнулись!",
          },
        },
        {
          formFi: "luki·essa",
          changeHint: "+ essa",
          reason: {
            fi: "Liitä -essa (taustalla kaksi asiaa tapahtuu yhtaikaa).",
            en: "Attach -essa to show 'while reading'.",
            ru: "Приклейте -essa — «при чтении / пока читаешь».",
          },
        },
      ],
      trick: {
        fi: "Kaksi näyttöä kerralla: -essa/-essä vastaa sanaa 'kun' — 'lukiessa' = 'kun luen/luetaan', ja -e vaihtuu i:ksi kuin silmälasit!",
        en: "Teacher trick: Split-screen shortcut — '-essa/-essä' compresses a whole 'when/while' clause into one compact word!",
        ru: "Приём: «двойной экран» — окончание -essa/-essä сжимает целое «пока / когда делаешь» в одно компактное слово!",
      },
      exampleFi: "Lukiessa oppii uusia sanoja.",
      translation: {
        fi: "Lukiessa oppii uusia sanoja.",
        en: "One learns new words while reading.",
        ru: "Во время чтения узнаёшь новые слова.",
      },
    },
    {
      goal: {
        fi: "Kun kuvaat millä tavalla jokin tehdään ('hymyillen / katsoen')",
        en: "Describe HOW an action happens ('smiling / looking', -en)",
        ru: "Показать, КАК выполняется действие («улыбаясь», -en)",
      },
      wordSteps: [
        {
          formFi: "katsoa",
          reason: {
            fi: "Ota verbin vartalo 'katso-'.",
            en: "Take the verb stem 'katso-'.",
            ru: "Возьмите основу глагола «katso-».",
          },
        },
        {
          formFi: "katso·en",
          changeHint: "+ en",
          reason: {
            fi: "Liitä -en kertomaan tekemisen tavan ('katsoen').",
            en: "Attach -en to show 'by looking / while looking'.",
            ru: "Добавьте -en — «глядя / смотря».",
          },
        },
      ],
      trick: {
        fi: "Tapa-tunnus -en vastaa kysymykseen MITEN? — 'hymyillen' (kuin), 'kävellen' (jalan), 'katsoen' (silmin)!",
        en: "Teacher trick: Style tag -en answers 'HOW?' — hymyillen (smilingly), kävellen (walking/on foot), juosten (running).",
        ru: "Приём: -en отвечает на вопрос «КАК?» и работает как деепричастие: hymyillen (улыбаясь), kävellen (пешком).",
      },
      exampleFi: "Hän kuunteli tarkasti silmiin katsoen.",
      translation: {
        fi: "Hän kuunteli tarkasti silmiin katsoen.",
        en: "She listened closely looking into the eyes.",
        ru: "Она слушала внимательно, глядя в глаза.",
      },
    },
  ],

  "postpositio-genetiivi": [
    {
      goal: {
        fi: "Kun kerrot missä suhteessa paikkaan jokin on (alla, takana, edessä)",
        en: "Place a spatial word ('behind / under / next to') AFTER its noun",
        ru: "Поставить слово «под / за / рядом» ПОСЛЕ существительного",
      },
      wordSteps: [
        {
          formFi: "talo",
          reason: {
            fi: "Ota ankkurisana, jonka takana tai alla jotakin on.",
            en: "Pick the anchor noun first.",
            ru: "Сначала назовите главный ориентир.",
          },
        },
        {
          formFi: "talo·n",
          changeHint: "+ n",
          reason: {
            fi: "Ankkuri ottaa aina genetiivin -n ennen suuntasanan tuloa.",
            en: "Lock the anchor in genitive -n first ('talo·n').",
            ru: "Поставьте ориентир в форму на -n («talo·n»).",
          },
        },
        {
          formFi: "talo·n takana",
          changeHint: "+ postpositio",
          reason: {
            fi: "Suuntasana 'takana' tulee vasta lopussa — nurinpäin englantiin verrattuna!",
            en: "Put 'takana' (behind) AFTER — flipped vs English 'behind the house'.",
            ru: "Само слово «takana» (за) ставится ПОСЛЕ него.",
          },
        },
      ],
      trick: {
        fi: "Ensin kohde, sitten kamera: suomi osoittaa ensin esineen (-n) ja zoomaa vasta sitten päälle/alle/taakse (talo·n takana)!",
        en: "Teacher trick: 'Target first, camera second' — name the noun with -n first, then aim 'behind/under/near' at the end.",
        ru: "Приём: «сначала цель, потом камера» — назовите предмет с -n и только потом добавьте «за / под / рядом».",
      },
      exampleFi: "Auto on talon takana.",
      translation: {
        fi: "Auto on talon takana.",
        en: "The car is behind the house.",
        ru: "Машина находится за домом.",
      },
    },
    {
      goal: {
        fi: "Kun osoitat liikettä tai aikaa suuntasanalla (kanssa, aikana, jälkeen)",
        en: "Express 'with / during / after' using noun-n + postposition",
        ru: "Сказать «с / во время / после» с -n + послелог",
      },
      wordSteps: [
        {
          formFi: "työpäivä",
          reason: {
            fi: "Sana ennen liite- tai aikapositiota.",
            en: "Noun before 'jälkeen' (after) or 'kanssa' (with).",
            ru: "Слово перед «jälkeen» (после) или «kanssa» (с).",
          },
        },
        {
          formFi: "työpäivä·n jälkeen",
          changeHint: "+ n + jälkeen",
          reason: {
            fi: "Lisää -n sanaan ja 'jälkeen' heti perään ('työpäivän jälkeen').",
            en: "Add -n onto 'työpäivä' followed by 'jälkeen'.",
            ru: "Добавьте -n и сразу «jälkeen» («после рабочего дня»).",
          },
        },
      ],
      trick: {
        fi: "Liikkuva postpositio: monet postpositiot muuttuvat itse sijoissa: talo·n alla (missä) → talo·n alta (mistä) → talo·n alle (mihin)!",
        en: "Teacher trick: Three-way postpositions — words like 'alla / alta / alle' bend just like location cases while the noun keeps its calm -n!",
        ru: "Приём: ориентир остаётся на -n, а сам послелог двигается как падеж: alla (под) → alta (из-под) → alle (под куда)!",
      },
      exampleFi: "Lepään pitkän työpäivän jälkeen.",
      translation: {
        fi: "Lepään pitkän työpäivän jälkeen.",
        en: "I rest after a long workday.",
        ru: "Я отдыхаю после долгого рабочего дня.",
      },
    },
  ],

  verbirektio: [
    {
      goal: {
        fi: "Kun verbi valitsee kohteelleen tietyn sijapäätteen",
        en: "Match a verb with its fixed case partner ('pitää + -sta')",
        ru: "Соединить глагол с его постоянным падежом («pitää + -sta»)",
      },
      wordSteps: [
        {
          formFi: "pitää",
          reason: {
            fi: "Verbi 'pitää' (tykätä) ei hyväksy perusmuotoa tai -a:ta.",
            en: "'Pitää' (to like) refuses nominative or partitive objects.",
            ru: "Глагол «pitää» (нравиться) требует особый падеж.",
          },
        },
        {
          formFi: "musiikki → musiiki·sta",
          changeHint: "kk → k + sta",
          reason: {
            fi: "Se vaatii aina -sta/-stä-päätteen (ja kk pehmenee k:ksi!).",
            en: "It pulls -sta/-stä (with KPT softening kk → k) onto whatever you like.",
            ru: "Он всегда тянет окончание -sta/-stä (и смягчает kk → k).",
          },
        },
      ],
      trick: {
        fi: "Magneettiverbit: opettele verbi aina parina 'tykätä-magneetin' kanssa — pitää + -sta, tutustua + mihin (-Vn), tykätä + -stä!",
        en: "Teacher trick: Magnet verbs — learn verbs with their sticky partner built in (pitää + -sta, osallistua + -Vn, etsiä + -a).",
        ru: "Приём: «глаголы-магниты» — учите такие глаголы сразу с их любимым хвостиком: pitää + -sta, tutustua + к/во что (-Vn).",
      },
      exampleFi: "Pidän tästä musiikista paljon.",
      translation: {
        fi: "Pidän tästä musiikista paljon.",
        en: "I like this music a lot.",
        ru: "Мне очень нравится эта музыка.",
      },
    },
    {
      goal: {
        fi: "Kun muutos- tai tunneverbi vaatii mihin-muodon (-maan / -Vn)",
        en: "Connect 'start / forget / belong' to their directional ending",
        ru: "Связать глаголы «влюбляться / знакомиться / забывать» с падежом",
      },
      wordSteps: [
        {
          formFi: "tutustua",
          reason: {
            fi: "Verbi kuvaa menemistä lähelle uutta asiaa.",
            en: "'Tutustua' (get to know) imagines stepping toward something new.",
            ru: "Глагол «tutustua» описывает сближение с новым.",
          },
        },
        {
          formFi: "kaupunki → kaupunki·in",
          changeHint: "+ in",
          reason: {
            fi: "Siksi se vetää mihin-sijan (illatiivi): tutustua kaupunki·in!",
            en: "So it pulls the INTO ending (-in), not -ssa!",
            ru: "Поэтому он тянет форму «куда» (-in), а не «где»!",
          },
        },
      ],
      trick: {
        fi: "Kysy 'MIHIN liike menee?': rakastua (mihin?), tutustua (mihin?), osallistua (mihin?) — kaikki suuntautuvat sisään!",
        en: "Teacher trick: Follow the mental arrow — getting to know, falling in love, and joining all aim INTO something (-Vn / -hVn / -maan).",
        ru: "Приём: проверьте стрелку в голове — знакомиться, влюбляться и участвовать направлены «внутрь» (-Vn / -maan).",
      },
      exampleFi: "Haluan tutustua uuteen kaupunkiin.",
      translation: {
        fi: "Haluan tutustua uuteen kaupunkiin.",
        en: "I want to get to know the new city.",
        ru: "Я хочу познакомиться с новым городом.",
      },
    },
  ],

  omistusliite: [
    {
      goal: {
        fi: "Kun liität 'minun / sinun / hänen' suoraan sanaan (-ni / -nsa)",
        en: "Snap 'my / his' onto a noun and watch -n or -t disappear",
        ru: "Приклеить «мой / его» к концу слова",
      },
      wordSteps: [
        {
          formFi: "auto",
          reason: {
            fi: "Aloita vahvasta vartalosta.",
            en: "Start with the noun stem.",
            ru: "Начните с основы слова.",
          },
        },
        {
          formFi: "auto·n + ni → auto·ni",
          changeHint: "-n, + ni",
          reason: {
            fi: "Jos sanassa oli -n tai -t lopussa, omistusliite pudottaa sen pois!",
            en: "The possessive tag kicks out any final -n or -t cleanly.",
            ru: "Притяжательный суффикс всегда выталкивает конечные -n и -t!",
          },
        },
      ],
      trick: {
        fi: "Tarranauha-nimilappu: 'minun auto·ni' sanoo omistajan lopussa tarralla — ja 3. persoonassa -nsa (kirja·nsa) tai -Vn (kirja·a·n) tarkoittaa 'hänen omansa'!",
        en: "Teacher trick: Snap-on name tag — attach -ni (my), -si (your), -mme (our) at the very end, and remember -n/-t gets kicked off the train!",
        ru: "Приём: «наклейка владельца» — суффикс -ni / -si / -nsa всегда клеится самым последним (после падежа!), выталкивая -n и -t.",
      },
      exampleFi: "Autoni on tuolla pihalla.",
      translation: {
        fi: "Autoni on tuolla pihalla.",
        en: "My car is over there in the yard.",
        ru: "Моя машина там во дворе.",
      },
    },
    {
      goal: {
        fi: "Kun sanaan tulee ensin sija (-ssa) ja sitten omistus (-mme)",
        en: "Stack a case ending AND an owner ending ('in our home')",
        ru: "Сложить падеж + притяжательный суффикс («в нашем доме»)",
      },
      wordSteps: [
        {
          formFi: "koti",
          reason: {
            fi: "Aloita perussanasta (heikko t → d ennen -ssa).",
            en: "Take the base noun (soften t → d for -ssa).",
            ru: "Возьмите слово и смягчите t → d для -ssa.",
          },
        },
        {
          formFi: "kodi·ssa",
          changeHint: "+ ssa",
          reason: {
            fi: "Laita sijapääte ensin paikalleen ('kodissa').",
            en: "Attach the location ending first ('kodissa' = at home).",
            ru: "Сначала поставьте падеж («kodissa» = дома).",
          },
        },
        {
          formFi: "kodi·ssa·mme",
          changeHint: "+ mme",
          reason: {
            fi: "Liimaa omistusliite viimeiseksi päälle ('kodissamme').",
            en: "Snap '-mme' (our) onto the very end.",
            ru: "И самым последним приклейте «-mme» (наш).",
          },
        },
      ],
      trick: {
        fi: "Lego-järjestys: sana + sija + omistaja (kodi + ssa + mme) — omistaja seisoo AINA jonon viimeisenä!",
        en: "Teacher trick: Lego stacking order — [Root] + [Case] + [Owner]; the owner badge ALWAYS locks on last.",
        ru: "Приём: порядок кубиков Лего — [Корень] + [Падеж] + [Владелец]; наклейка владельца ВСЕГДА самая крайняя справа.",
      },
      exampleFi: "Viihdymme hyvin kodissamme.",
      translation: {
        fi: "Viihdymme hyvin kodissamme.",
        en: "We feel very comfortable in our home.",
        ru: "Нам очень уютно в нашем доме.",
      },
    },
  ],

  "lukusana-partitiivi": [
    {
      goal: {
        fi: "Kun lasket 2 tai enemmän tavallista asiaa",
        en: "Count 2 or more items ('two cars', 'three books')",
        ru: "Посчитать 2 или больше предметов («две машины», «три книги»)",
      },
      wordSteps: [
        {
          formFi: "kaksi + auto",
          reason: {
            fi: "Aloita luvulla 2 tai suurempi ja yksikön sanalla.",
            en: "Take the number (2+) and the SINGULAR noun.",
            ru: "Возьмите число (от 2 и выше) и слово в ЕДИНСТВЕННОМ числе.",
          },
        },
        {
          formFi: "kaksi auto·a",
          changeHint: "+ yks. part.",
          reason: {
            fi: "Jätä sana yksikköön ja lisää partitiivi -a (kaksi auto·a, EI *autoja).",
            en: "Keep the noun singular and add -a/-ä (NEVER plural 'autot'!).",
            ru: "Оставьте слово в ед. ч. и добавьте -a/-ä (НЕ множественное число!).",
          },
        },
      ],
      trick: {
        fi: "1 = perusmuoto, 2+ = yksikön partitiivi: numero kertoo jo että niitä on monta, joten suomi säästää monikon ja laittaa vain -a/-ä!",
        en: "Teacher trick: 'The number already said plural' — since '2, 3, 5' already tells you there are many, Finnish keeps the noun singular + partitive!",
        ru: "Приём: число уже показало множественность, поэтому финский экономит и ставит единственное число + партитив (-a/-ä)!",
      },
      exampleFi: "Pihalla on kaksi autoa.",
      translation: {
        fi: "Pihalla on kaksi autoa.",
        en: "There are two cars in the yard.",
        ru: "Во дворе стоят две машины.",
      },
    },
    {
      goal: {
        fi: "Kun myös itse lukusana taipuu ennen sanaa ('viittä tutkijaa')",
        en: "Inflect both the number AND the noun ('asked five researchers')",
        ru: "Изменить и число, и слово рядом («попросил пятерых учёных»)",
      },
      wordSteps: [
        {
          formFi: "viisi",
          reason: {
            fi: "Luvut viisi / kuusi / yksi / kaksi lyhentävät vartalon konsonanttiin (viit- / kuut-).",
            en: "Numbers ending in -si switch to a crisp -t- stem in partitive (viisi → viit-).",
            ru: "Числительные на -si (viisi, kuusi) меняют основу на «-t-» (viit-).",
          },
        },
        {
          formFi: "viit·tä tutkija·a",
          changeHint: "+ tä / + a",
          reason: {
            fi: "Molemmat ottavat yksikön partitiivin, kun verbi tai lause sitä pyytää.",
            en: "Both number and noun take singular partitive together.",
            ru: "Оба слова вместе принимают партитив единственного числа.",
          },
        },
      ],
      trick: {
        fi: "si → t-käännös: luvut yksi → yh·tä, kaksi → kah·ta, viisi → viit·tä, kuusi → kuut·ta vaihtavat -si:n teräväksi t:ksi ennen -ta/-tä!",
        en: "Teacher trick: Sharp '-t-' numbers — yksi/kaksi/viisi/kuusi flip -si to crisp -t- before -ta/-tä (kah·ta, viit·tä, kuut·ta).",
        ru: "Приём: числа yksi/kaksi/viisi/kuusi меняют -si на твёрдую «t» перед -ta/-tä (kah·ta, viit·tä, kuut·ta).",
      },
      exampleFi: "Odotamme vielä viittä tutkijaa.",
      translation: {
        fi: "Odotamme vielä viittä tutkijaa.",
        en: "We are still waiting for five researchers.",
        ru: "Мы всё ещё ждём пятерых исследователей.",
      },
    },
  ],

  liitepartikkeli: [
    {
      goal: {
        fi: "Kun haluat sanoa 'myös' tai 'jopa' yhdellä päätteellä (-kin)",
        en: "Say 'also / too / even' right on the emphasized word (-kin)",
        ru: "Сказать «тоже / также / даже» одним хвостиком (-kin)",
      },
      wordSteps: [
        {
          formFi: "henkilöstö",
          reason: {
            fi: "Aloita sanasta (tai jo taipuneesta muodosta, kuten 'kotonani').",
            en: "Start with the word you want to include or highlight.",
            ru: "Возьмите слово, к которому хотите добавить смысл «тоже / и».",
          },
        },
        {
          formFi: "henkilöstö·kin",
          changeHint: "+ kin",
          reason: {
            fi: "Liimaa -kin ihan perään — se pysyy aina muodossa -kin kaikissa sanoissa!",
            en: "Glue -kin onto the very end — it never changes for back or front vowels!",
            ru: "Приклейте -kin в самый конец — оно никогда не меняется по гласным!",
          },
        },
      ],
      trick: {
        fi: "Vetoketjun vedin: -kin on aina sanan vihoviimeinen pala ('kodi·ssa·ni·kin' = minun kodissanikin), ja kieltolauseessa sen korvaa -kaan/-kään!",
        en: "Teacher trick: Zipper pull — -kin always snaps onto the very last slot of any word (even after cases and owner tags), and flips to -kaan/-kään in 'not' sentences!",
        ru: "Приём: «собачка на молнии» — -kin всегда пристёгивается самым последним в слове (уже после всех окончаний), а с отрицанием «ei» меняется на -kaan/-kään!",
      },
      exampleFi: "Henkilöstökin kaipaa lisää tukea.",
      translation: {
        fi: "Henkilöstökin kaipaa lisää tukea.",
        en: "The staff too needs more support.",
        ru: "Персонал тоже нуждается в большей поддержке.",
      },
    },
    {
      goal: {
        fi: "Kun kieltolauseessa sanotaan 'ei edes' tai 'ei myöskään' (-kaan / -kään)",
        en: "Say 'not even / neither' inside a negative sentence (-kaan / -kään)",
        ru: "Сказать «даже не / тоже не» при отрицании (-kaan / -kään)",
      },
      wordSteps: [
        {
          formFi: "minä",
          reason: {
            fi: "Kielto 'en' muuttaa -kin-päätteen muotoon -kaan tai -kään.",
            en: "A negative clause ('en / ei') swaps -kin out for -kaan / -kään.",
            ru: "При отрицании («en / ei») частица -kin превращается в -kaan или -kään.",
          },
        },
        {
          formFi: "minä·kään",
          changeHint: "+ kään",
          reason: {
            fi: "Etuvokaali ä valitsee etisen parin -kään ('en minäkään' = en minä myöskään).",
            en: "Front vowel 'ä' chooses front-vowel -kään ('en minäkään' = neither do I).",
            ru: "Передняя гласная «ä» выбирает -kään («en minäkään» = я тоже не).",
          },
        },
      ],
      trick: {
        fi: "Kieltopari: myönteisessä lauseessa minä·kin (✔), mutta heti kun mukana on 'ei / en', se kääntyy muotoon minä·kään (✕)!",
        en: "Teacher trick: Positive vs. Negative twin — 'minä·kin' means 'me too ✔', while adding 'ei / en' flips it to 'minä·kään' for 'me neither ✕'!",
        ru: "Приём: «пара-близнец» — без отрицания пишем minä·kin (✔ «и я»), а с «ei / en» оно сразу меняется на minä·kään (✕ «и я нет»)!",
      },
      exampleFi: "En minäkään ole kuullut tästä.",
      translation: {
        fi: "En minäkään ole kuullut tästä.",
        en: "I haven't heard about this either.",
        ru: "Я тоже об этом не слышал.",
      },
    },
  ],

  ehtolause: [
    {
      goal: {
        fi: "Kun kuvittelet 'jos tekisin näin, kävisi näin'",
        en: "Connect a hypothetical 'if' condition with its result",
        ru: "Связать воображаемое условие «если бы… то…»",
      },
      wordSteps: [
        {
          formFi: "jos + on → jos ol·isi",
          changeHint: "jos + -isi-",
          reason: {
            fi: "Aloita 'jos'-sanalla ja laita ehtoon -isi- (ole- → olisi).",
            en: "Open with 'jos' (if) and put its verb into -isi-.",
            ru: "Начните с «jos» и поставьте глагол в условную форму на -isi-.",
          },
        },
        {
          formFi: "matkusta·isi·mme",
          changeHint: "result + -isi-",
          reason: {
            fi: "Toisin kuin englannissa ('if I had, I WOULD'), suomi laittaa -isi-:n MOLEMPIIN verbeihin!",
            en: "Unlike English (past + would), Finnish puts '-isi-' in BOTH halves!",
            ru: "Как и в русском «бы», финский ставит -isi- в ОБЕ части фразы!",
          },
        },
      ],
      trick: {
        fi: "Peilisääntö: jos lause alkaa 'jos ol·isi...', toinenkin puoli saa -isi-:n ('...niin ostai·sin'). Molemmilla puolilla on sama unelmamerkki!",
        en: "Teacher trick: Mirror rule — English uses past tense after 'if', but Finnish puts the -isi- dream tag on BOTH verbs like twin mirrors!",
        ru: "Приём: «правило зеркала» — финский ставит -isi- сразу в ОБА глагола (и после «jos», и в результате)!",
      },
      exampleFi: "Jos meillä olisi aikaa, matkustaisimme Lappiin.",
      translation: {
        fi: "Jos meillä olisi aikaa, matkustaisimme Lappiin.",
        en: "If we had time, we would travel to Lapland.",
        ru: "Если бы у нас было время, мы бы поехали в Лапландию.",
      },
    },
    {
      goal: {
        fi: "Kun ehto voi oikeasti toteutua ('jos sataa, otan...')",
        en: "Use ordinary present tense for a real everyday 'if'",
        ru: "Сказать о реальном условии («если пойдёт дождь, возьму…»)",
      },
      wordSteps: [
        {
          formFi: "jos sataa",
          reason: {
            fi: "Todenmukainen ehto käyttää tavallista nykyajan muotoa (preesens).",
            en: "Real, likely conditions stay in plain present tense (no -isi-).",
            ru: "Реальное условие остаётся в обычном настоящем времени.",
          },
        },
        {
          formFi: "otan sateenvarjon",
          changeHint: "+ nykyaika",
          reason: {
            fi: "Myös tulos jää tavalliseen nykyaikaan ('otan', kun suomi kattaa myös tulevan).",
            en: "Result stays in present tense too (covering English 'will').",
            ru: "Результат тоже в настоящем времени (оно передаёт и будущее).",
          },
        },
      ],
      trick: {
        fi: "Totta vs. unelma: arjen 'jos' on tavallinen preesens (jos sataa, jään kotiin); pelkkä unelma ottaa -isi- (jos sata·isi, jä·isin).",
        en: "Teacher trick: Real vs. Dream — likely plans skip -isi- completely (jos sataa, jään kotiin); only daydreams bring out -isi-!",
        ru: "Приём: реальность vs. мечта — реальный план обходится без -isi- (jos sataa, jään kotiin), а мечта включает -isi-.",
      },
      exampleFi: "Jos huomenna sataa, jäämme kotiin.",
      translation: {
        fi: "Jos huomenna sataa, jäämme kotiin.",
        en: "If it rains tomorrow, we will stay home.",
        ru: "Если завтра пойдёт дождь, мы останемся дома.",
      },
    },
  ],

  relatiivilause: [
    {
      goal: {
        fi: "Kun lisäät tarkennuksen sanalla 'joka' (viittaa yhteen sanaan)",
        en: "Describe a specific noun using 'joka' ('which / who')",
        ru: "Уточнить одно конкретное слово с помощью «joka» («который»)",
      },
      wordSteps: [
        {
          formFi: "kirja, joka...",
          reason: {
            fi: "'joka' kumartaa juuri sitä edellistä sanaa ('kirja').",
            en: "'joka' points straight back to the single noun before the comma.",
            ru: "«joka» указывает на конкретное слово прямо перед запятой.",
          },
        },
        {
          formFi: "joka → jo·nka / jo·ssa",
          changeHint: "jo + sija",
          reason: {
            fi: "'joka' taipuu sen mukaan, mitä sille tehdään sivulauseessa!",
            en: "'joka' shifts to 'jonka / jossa / jota' based on its job inside the clause.",
            ru: "«joka» склоняется как обычное слово: jonka, jossa, jota.",
          },
        },
      ],
      trick: {
        fi: "joka vs. mikä -kompassi: 'joka' osoittaa YHTEEN esineeseen/ihmiseen ennen pilkkua, kun taas 'mikä' viittaa KOKO edelliseen asiaan tai lauseeseen!",
        en: "Teacher trick: 'joka' = laser pointer on ONE noun (always put a comma before it!); 'mikä' = spotlight on a WHOLE idea or clause.",
        ru: "Приём: «joka» — указка на ОДНО слово перед запятой (в финском запятая перед «joka» обязательна!), а «mikä» — на всю мысль целиком.",
      },
      exampleFi: "Tämä on kirja, jonka ostin eilen.",
      translation: {
        fi: "Tämä on kirja, jonka ostin eilen.",
        en: "This is the book that I bought yesterday.",
        ru: "Это книга, которую я купил вчера.",
      },
    },
    {
      goal: {
        fi: "Kun kuvailet useampaa kuin yhtä asiaa ('jotka')",
        en: "Describe several items with plural 'jotka / joita / joissa'",
        ru: "Уточнить несколько предметов («которые» — jotka)",
      },
      wordSteps: [
        {
          formFi: "ystävät",
          reason: {
            fi: "Edellinen sana on monikossa.",
            en: "The noun before the comma is plural.",
            ru: "Слово перед запятой стоит во множественном числе.",
          },
        },
        {
          formFi: "jo·tka",
          changeHint: "joka → jotka",
          reason: {
            fi: "Monikossa 'joka' ottaa -t-merkin keskelle: jo·t·ka (taipuu joissa, joita).",
            en: "Plural puts -t- inside the root: 'jo·t·ka' (cases: joita, joissa, joihin).",
            ru: "Во мн. ч. внутрь встаёт -t-: «jo·t·ka» (в падежах joita, joissa).",
          },
        },
      ],
      trick: {
        fi: "'jo-' on monikon koodi: kaikki 'joka'-sanan monikot alkavat jo·i- (joita, joissa, joille) ja 'mikä' puolestaan taipuu vain yksikössä!",
        en: "Teacher trick: Watch the plural 't' sneak inside — 'joka' becomes 'jotka', and all its case forms swap to 'joi-' (joita, joissa).",
        ru: "Приём: в слове «joka» во мн. ч. появляется «t» внутри (jotka), а в падежах — основа «joi-» (joita, joissa).",
      },
      exampleFi: "Tapasin ystävät, jotka asuvat Tampereella.",
      translation: {
        fi: "Tapasin ystävät, jotka asuvat Tampereella.",
        en: "I met the friends who live in Tampere.",
        ru: "Я встретил друзей, которые живут в Тампере.",
      },
    },
  ],

  partisiippirakenne: [
    {
      goal: {
        fi: "Kun tiivistät tekijän tai meneillään olevan teon (-va / -vä)",
        en: "Turn an active verb into an adjective right before a noun (-va)",
        ru: "Сделать из глагола определение перед существительным (-va / -vä)",
      },
      wordSteps: [
        {
          formFi: "nauraa",
          reason: {
            fi: "Ota vahva 'he'-vartalo (he naura·vat → naura-).",
            en: "Take the strong 'he' stem ('naura·vat' → 'naura-').",
            ru: "Возьмите основу от «они» (naura·vat → «naura-»).",
          },
        },
        {
          formFi: "naura·va lapsi",
          changeHint: "+ va",
          reason: {
            fi: "Lisää -va/-vä: 'naurava lapsi' (= lapsi, joka nauraa) tulee ENNEN sanaa!",
            en: "Add -va/-vä: 'the laughing child' packs right BEFORE the noun.",
            ru: "Добавьте -va/-vä («смеющийся ребёнок») и поставьте ПЕРЕД словом.",
          },
        },
      ],
      trick: {
        fi: "He-temppu uudestaan: leikkaa vain 'he naura·vat' -muodosta viimeinen t pois → saat suoraan partisiipin 'naurava'!",
        en: "Teacher trick: One-letter slice! Take 'he naura·vat' (they laugh), chop ONLY the final '-t' off, and boom: 'naurava' (laughing)!",
        ru: "Приём: фокус с одной буквой! Возьмите «они» (he naura·vat) и отрежьте только самую последнюю «-t» — сразу готово «naurava»!",
      },
      exampleFi: "Naurava lapsi juoksi puistossa.",
      translation: {
        fi: "Naurava lapsi juoksi puistossa.",
        en: "The laughing child ran in the park.",
        ru: "Смеющийся ребёнок бежал по парку.",
      },
    },
    {
      goal: {
        fi: "Kun kuvaat jo tehtyä tekoa ennen pääsanaa (-nut / -ttu)",
        en: "Pack 'who arrived / written' right before the noun (-nut / -ttu)",
        ru: "Поставить «приехавший / написанный» перед главным словом",
      },
      wordSteps: [
        {
          formFi: "saapua → saapu·nut",
          reason: {
            fi: "Aktiivinen jo tapahtunut teko saa -nut/-nyt (monikossa -neet).",
            en: "Completed active action gets -nut/-nyt (plural -neet).",
            ru: "Завершённое действие берёт -nut/-nyt.",
          },
        },
        {
          formFi: "eilen saapu·nut vieras",
          changeHint: "etukäteis-paketti",
          reason: {
            fi: "Suomi laittaa koko lisätiedon ('eilen') pakettina ENNEN sanaa 'vieras'!",
            en: "Finnish packs time/place words right IN FRONT of the participle before 'vieras'.",
            ru: "Всё уточнение («вчера приехавший») ставится единым блоком ПЕРЕД словом «vieras»!",
          },
        },
      ],
      trick: {
        fi: "Uutispaketti edessä: englanti sanoo 'the guest WHO ARRIVED yesterday', mutta suomi rakentaa junan sanan eteen ('eilen saapunut vieras')!",
        en: "Teacher trick: Front-loaded train car — whenever you see '-nut / -va / -ttu' right before a noun in news, read from the noun backward!",
        ru: "Приём: «прицеп перед локомотивом» — в новостях всё описание ставится перед существительным (eilen saapunut vieras); читайте к существительному!",
      },
      exampleFi: "Eilen saapunut vieras piti puheen.",
      translation: {
        fi: "Eilen saapunut vieras piti puheen.",
        en: "The guest who arrived yesterday gave a speech.",
        ru: "Приехавший вчера гость произнёс речь.",
      },
    },
  ],

  eksistentiaalilause: [
    {
      goal: {
        fi: "Kun kerrot että jossakin paikassa ON jotakin ('there is / are')",
        en: "Say 'there is / there are' in a place (new thing introduced)",
        ru: "Сказать, что где-то ЧТО-ТО есть («на столе лежит…»)",
      },
      wordSteps: [
        {
          formFi: "Pöydällä",
          reason: {
            fi: "Aloita aina PAIKALLA ensin (missä?).",
            en: "Always open with the PLACE first ('On the table...').",
            ru: "Всегда начните с МЕСТА («На столе…»).",
          },
        },
        {
          formFi: "on",
          changeHint: "ainoa yksikkö",
          reason: {
            fi: "Verbi 'on' pysyy AINA yksikössä, vaikka asioita olisi monta!",
            en: "Verb 'on' stays singular even if there are multiple items!",
            ru: "Глагол «on» ВСЕГДА в единственном числе, даже если вещей много!",
          },
        },
        {
          formFi: "uusia kirjoja",
          changeHint: "partitiivi (mon.)",
          reason: {
            fi: "Monikko tai ainesana tulee loppuun partitiivina ('kirjoja').",
            en: "Multiple or uncountable things at the end take partitive ('kirjoja').",
            ru: "Несколько предметов или вещество в конце берут партитив («kirjoja»).",
          },
        },
      ],
      trick: {
        fi: "Paikka ensin, verbi aina 'on': paikka + ON + asia! Jos asioita on monta, lause ei koskaan sano 'ovat' vaan 'Pöydällä ON kirjoja'!",
        en: "Teacher trick: 'There-is' formula = [Place] + [ALWAYS singular 'on'] + [Thing]! Never use 'ovat' when introducing new items in a place.",
        ru: "Приём: формула «где-то есть» = [Место] + [ВСЕГДА «on»] + [Что]! Никогда не ставьте «ovat», даже если предметов сто!",
      },
      exampleFi: "Pöydällä on uusia kirjoja.",
      translation: {
        fi: "Pöydällä on uusia kirjoja.",
        en: "There are new books on the table.",
        ru: "На столе лежат новые книги.",
      },
    },
    {
      goal: {
        fi: "Kun kerrot ettei paikassa ole jotakin ('ei ole + partitiivi')",
        en: "Say 'there is no / there are no' in a place",
        ru: "Сказать, что где-то чего-то НЕТ («в магазине нет…»)",
      },
      wordSteps: [
        {
          formFi: "Kaupassa ei ole",
          reason: {
            fi: "Paikka alussa + kielto 'ei ole'.",
            en: "Place first, followed by 'ei ole' (there is no).",
            ru: "Сначала место, потом «ei ole» (нет).",
          },
        },
        {
          formFi: "maito·a",
          changeHint: "+ a",
          reason: {
            fi: "Kieltolause laittaa puuttuvan asian aina partitiiviin (-a/-ä/-ta).",
            en: "Negative puts the missing item into partitive (-a/-ä/-ta).",
            ru: "Отсутствующий предмет всегда уходит в партитив (-a/-ä/-ta).",
          },
        },
      ],
      trick: {
        fi: "Ei ole -imuri: kun jotakin puuttuu paikasta, lauseen lopussa oleva sana saa aina partitiivin (ei ole aika·a, ei ole ongelmi·a)!",
        en: "Teacher trick: Missing-item rule — 'ei ole' always puts the missing noun in partitive (ei ole aika·a = no time, ei ole kahvi·a = no coffee).",
        ru: "Приём: правило пустоты — после «ei ole» то, чего нет, всегда стоит в партитиве (ei ole aika·a, ei ole maitoa).",
      },
      exampleFi: "Kaupassa ei ole tänään tuoretta maitoa.",
      translation: {
        fi: "Kaupassa ei ole tänään tuoretta maitoa.",
        en: "There is no fresh milk in the store today.",
        ru: "В магазине сегодня нет свежего молока.",
      },
    },
  ],

  konjunktio: [
    {
      goal: {
        fi: "Kun liität ajatuksen 'että' tai syyn 'koska' (ja pilkkusääntö!)",
        en: "Join thoughts with 'että' (that) or 'koska' (because)",
        ru: "Связать части фразы союзами «että» (что) или «koska» (потому что)",
      },
      wordSteps: [
        {
          formFi: "Tiedän,",
          reason: {
            fi: "Ensimmäinen lause loppuu ja suomi laittaa pilkun lähes kaikkien liitesanojen eteen.",
            en: "Finnish places a comma right before 'että', 'koska', 'mutta', and 'kun'.",
            ru: "Финский ставит запятую перед «että», «koska», «mutta» и «kun».",
          },
        },
        {
          formFi: "että hän tulee.",
          changeHint: ", + että",
          reason: {
            fi: "'että' aloittaa sisällön ('että mitä tiedät'); 'koska' antaa syyn ('miksi').",
            en: "'että' introduces what you know/think; 'koska' answers 'why'.",
            ru: "«että» вводит содержание мысли («что»), а «koska» — причину («потому что»).",
          },
        },
      ],
      trick: {
        fi: "Pilkku ennen liitettä: englanti jättää pilkun pois ennen 'that' ja 'because', mutta suomessa pilkku tulee AINA ennen että, koska, kun ja mutta (vain ja / tai ovat pilkuttomia)!",
        en: "Teacher trick: Comma magnet — unlike English, ALWAYS put a comma before 'että' (that) and 'koska' (because); only 'ja / tai' skip the comma!",
        ru: "Приём: «запятая-магнит» — перед «että», «koska», «mutta», «kun» запятая ставится почти всегда; без неё обходятся только «ja» и «tai».",
      },
      exampleFi: "Tiedän, että hän tulee ajoissa.",
      translation: {
        fi: "Tiedän, että hän tulee ajoissa.",
        en: "I know that she will arrive on time.",
        ru: "Я знаю, что она придёт вовремя.",
      },
    },
    {
      goal: {
        fi: "Kun yhdistät vastakohdat ('vaikka' tai 'mutta')",
        en: "Contrast expectations with 'mutta' (but) or 'vaikka' (although)",
        ru: "Противопоставить факты через «mutta» (но) или «vaikka» (хотя)",
      },
      wordSteps: [
        {
          formFi: "Ulkona sataa,",
          reason: {
            fi: "Ensimmäinen fakta.",
            en: "First fact or expectation.",
            ru: "Первый факт.",
          },
        },
        {
          formFi: "mutta lähdemme silti.",
          changeHint: ", + mutta",
          reason: {
            fi: "'mutta' kääntää suunnan yllätykseen; 'vaikka' voi aloittaa lauseen alusta.",
            en: "'mutta' goes between two parts; 'vaikka' (although) can start right at the front!",
            ru: "«mutta» ставится посередине, а «vaikka» (хотя) можно ставить даже в начало фразы!",
          },
        },
      ],
      trick: {
        fi: "vaikka-sääntö: jos aloitat lauseen sanalla 'vaikka', älä laita pilkun jälkeen enää sanaa 'mutta' samaan virkkeeseen!",
        en: "Teacher trick: One-turn rule — if you start with 'Vaikka...' (Although), never add 'mutta' (but) after the comma; Finnish picks one turn signal!",
        ru: "Приём: «один поворот» — если фраза началась с «Vaikka…» (Хотя), после запятой нельзя добавлять «mutta» (но)!",
      },
      exampleFi: "Ulkona sataa, mutta lähdemme silti.",
      translation: {
        fi: "Ulkona sataa, mutta lähdemme silti.",
        en: "It is raining outside, but we are leaving anyway.",
        ru: "На улице идёт дождь, но мы всё равно пойдём.",
      },
    },
  ],
};

export function getExamplesForCanonicalRule(
  ruleId: CanonicalGrammarRuleId
): ReadonlyArray<CatalogGrammarExample> {
  return GRAMMAR_RULE_EXAMPLES[ruleId] ?? [];
}
