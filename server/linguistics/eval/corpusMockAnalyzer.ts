import { VoikkoCliAnalyzer } from "../analyzers/index.ts";

/**
 * Representative `voikkospell -m` outputs for the US-001 corpus tokens (preserving
 * real Voikko mor-standard quirks such as `-nsa/-nsä` Nom/Sing/Px3 syncretism).
 */
export const CORPUS_VOIKKO_FIXTURES: Record<string, string[]> = {
  // Article 0239f2bc0be6
  Viron: ["C: Viron", "A(Viron):1:BASEFORM=Viro", "A(Viron):1:CLASS=paikannimi", "A(Viron):1:NUMBER=singular", "A(Viron):1:SIJAMUOTO=omanto"],
  sisäministerin: ["C: sisäministerin", "A(sisäministerin):1:BASEFORM=sisäministeri", "A(sisäministerin):1:CLASS=nimisana", "A(sisäministerin):1:NUMBER=singular", "A(sisäministerin):1:SIJAMUOTO=omanto"],
  mukaan: ["C: mukaan", "A(mukaan):1:BASEFORM=mukaan", "A(mukaan):1:CLASS=seikkasana"],
  tilanteesta: ["C: tilanteesta", "A(tilanteesta):1:BASEFORM=tilanne", "A(tilanteesta):1:CLASS=nimisana", "A(tilanteesta):1:NUMBER=singular", "A(tilanteesta):1:SIJAMUOTO=sisaeronto"],
  jos: ["C: jos", "A(jos):1:BASEFORM=jos", "A(jos):1:CLASS=sidesana"],
  Jos: ["C: Jos", "A(Jos):1:BASEFORM=jos", "A(Jos):1:CLASS=sidesana"],
  lopettaa: [
    "C: lopettaa",
    "A(lopettaa):1:BASEFORM=lopettaa", "A(lopettaa):1:CLASS=teonsana", "A(lopettaa):1:MOOD=indicative", "A(lopettaa):1:TENSE=present_simple", "A(lopettaa):1:PERSON=3", "A(lopettaa):1:NUMBER=singular",
    "A(lopettaa):2:BASEFORM=lopettaa", "A(lopettaa):2:CLASS=teonsana", "A(lopettaa):2:MOOD=A-infinitive",
  ],
  toimensa: ["C: toimensa", "A(toimensa):1:BASEFORM=toimi", "A(toimensa):1:CLASS=nimisana", "A(toimensa):1:NUMBER=singular", "A(toimensa):1:SIJAMUOTO=nimento", "A(toimensa):1:POSSESSIVE=3"],
  Venäjälle: ["C: Venäjälle", "A(Venäjälle):1:BASEFORM=Venäjä", "A(Venäjälle):1:CLASS=paikannimi", "A(Venäjälle):1:NUMBER=singular", "A(Venäjälle):1:SIJAMUOTO=ulkotulento"],
  rajanylityspaikkansa: ["C: rajanylityspaikkansa", "A(rajanylityspaikkansa):1:BASEFORM=rajanylityspaikka", "A(rajanylityspaikkansa):1:CLASS=nimisana", "A(rajanylityspaikkansa):1:NUMBER=singular", "A(rajanylityspaikkansa):1:SIJAMUOTO=nimento", "A(rajanylityspaikkansa):1:POSSESSIVE=3"],
  eikä: ["C: eikä", "A(eikä):1:BASEFORM=ei", "A(eikä):1:CLASS=kieltosana"],
  avaudu: ["C: avaudu", "A(avaudu):1:BASEFORM=avautua", "A(avaudu):1:CLASS=teonsana", "A(avaudu):1:MOOD=imperative", "A(avaudu):1:NUMBER=singular", "A(avaudu):1:PERSON=2", "A(avaudu):1:NEGATIVE=both"],
  rajansa: ["C: rajansa", "A(rajansa):1:BASEFORM=raja", "A(rajansa):1:CLASS=nimisana", "A(rajansa):1:NUMBER=singular", "A(rajansa):1:SIJAMUOTO=nimento", "A(rajansa):1:POSSESSIVE=3"],
  käytöksensä: [
    "C: käytöksensä",
    "A(käytöksensä):1:BASEFORM=käyttö", "A(käytöksensä):1:CLASS=nimisana", "A(käytöksensä):1:NUMBER=singular", "A(käytöksensä):1:SIJAMUOTO=tulento", "A(käytöksensä):1:POSSESSIVE=3",
    "A(käytöksensä):2:BASEFORM=käytös", "A(käytöksensä):2:CLASS=nimisana", "A(käytöksensä):2:NUMBER=singular", "A(käytöksensä):2:SIJAMUOTO=nimento", "A(käytöksensä):2:POSSESSIVE=3",
  ],
  aggressionsa: ["C: aggressionsa", "A(aggressionsa):1:BASEFORM=aggressio", "A(aggressionsa):1:CLASS=nimisana", "A(aggressionsa):1:NUMBER=singular", "A(aggressionsa):1:SIJAMUOTO=nimento", "A(aggressionsa):1:POSSESSIVE=3"],
  Ukrainaa: ["C: Ukrainaa", "A(Ukrainaa):1:BASEFORM=Ukraina", "A(Ukrainaa):1:CLASS=paikannimi", "A(Ukrainaa):1:NUMBER=singular", "A(Ukrainaa):1:SIJAMUOTO=osanto"],
  toimet: ["C: toimet", "A(toimet):1:BASEFORM=toimi", "A(toimet):1:CLASS=nimisana", "A(toimet):1:NUMBER=plural", "A(toimet):1:SIJAMUOTO=nimento"],
  Viroa: ["C: Viroa", "A(Viroa):1:BASEFORM=Viro", "A(Viroa):1:CLASS=paikannimi", "A(Viroa):1:NUMBER=singular", "A(Viroa):1:SIJAMUOTO=osanto"],
  harkita: ["C: harkita", "A(harkita):1:BASEFORM=harkita", "A(harkita):1:CLASS=teonsana", "A(harkita):1:MOOD=A-infinitive"],
  muuttumista: ["C: muuttumista", "A(muuttumista):1:BASEFORM=muuttuminen", "A(muuttumista):1:CLASS=nimisana", "A(muuttumista):1:NUMBER=singular", "A(muuttumista):1:SIJAMUOTO=osanto"],
  on: ["C: on", "A(on):1:BASEFORM=olla", "A(on):1:CLASS=teonsana", "A(on):1:MOOD=indicative", "A(on):1:TENSE=present_simple", "A(on):1:PERSON=3", "A(on):1:NUMBER=singular"],
  kertonut: ["C: kertonut", "A(kertonut):1:BASEFORM=kertoa", "A(kertonut):1:CLASS=teonsana", "A(kertonut):1:PARTICIPLE=past_active", "A(kertonut):1:NUMBER=singular", "A(kertonut):1:SIJAMUOTO=nimento"],
  pysyy: ["C: pysyy", "A(pysyy):1:BASEFORM=pysyä", "A(pysyy):1:CLASS=teonsana", "A(pysyy):1:MOOD=indicative", "A(pysyy):1:TENSE=present_simple", "A(pysyy):1:PERSON=3", "A(pysyy):1:NUMBER=singular"],
  kuuden: [
    "C: kuuden",
    "A(kuuden):1:BASEFORM=kuusi", "A(kuuden):1:CLASS=lukusana", "A(kuuden):1:NUMBER=singular", "A(kuuden):1:SIJAMUOTO=omanto",
    "A(kuuden):2:BASEFORM=kuusi", "A(kuuden):2:CLASS=nimisana", "A(kuuden):2:NUMBER=singular", "A(kuuden):2:SIJAMUOTO=omanto",
  ],
  kuukauden: ["C: kuukauden", "A(kuukauden):1:BASEFORM=kuukausi", "A(kuukauden):1:CLASS=nimisana", "A(kuukauden):1:NUMBER=singular", "A(kuukauden):1:SIJAMUOTO=omanto"],

  // Article 1b1d381023dd
  veneiskuissa: ["C: veneiskuissa", "A(veneiskuissa):1:BASEFORM=veneisku", "A(veneiskuissa):1:CLASS=nimisana", "A(veneiskuissa):1:NUMBER=plural", "A(veneiskuissa):1:SIJAMUOTO=sisaolento"],
  asevoimat: ["C: asevoimat", "A(asevoimat):1:BASEFORM=asevoimat", "A(asevoimat):1:CLASS=nimisana", "A(asevoimat):1:NUMBER=plural", "A(asevoimat):1:SIJAMUOTO=nimento"],
  väitetysti: ["C: väitetysti", "A(väitetysti):1:BASEFORM=väitetysti", "A(väitetysti):1:CLASS=seikkasana"],
  veneeseen: ["C: veneeseen", "A(veneeseen):1:BASEFORM=vene", "A(veneeseen):1:CLASS=nimisana", "A(veneeseen):1:NUMBER=singular", "A(veneeseen):1:SIJAMUOTO=sisatulento"],
  Karibialla: ["C: Karibialla", "A(Karibialla):1:BASEFORM=Karibia", "A(Karibialla):1:CLASS=paikannimi", "A(Karibialla):1:NUMBER=singular", "A(Karibialla):1:SIJAMUOTO=ulkoolento"],
  Iskussa: ["C: Iskussa", "A(Iskussa):1:BASEFORM=isku", "A(Iskussa):1:CLASS=nimisana", "A(Iskussa):1:NUMBER=singular", "A(Iskussa):1:SIJAMUOTO=sisaolento"],
  tehtiin: ["C: tehtiin", "A(tehtiin):1:BASEFORM=tehdä", "A(tehtiin):1:CLASS=teonsana", "A(tehtiin):1:MOOD=indicative", "A(tehtiin):1:TENSE=past_imperfective", "A(tehtiin):1:PERSON=4"],
  maanantaina: ["C: maanantaina", "A(maanantaina):1:BASEFORM=maanantai", "A(maanantaina):1:CLASS=nimisana", "A(maanantaina):1:NUMBER=singular", "A(maanantaina):1:SIJAMUOTO=olento"],
  alukseen: ["C: alukseen", "A(alukseen):1:BASEFORM=alus", "A(alukseen):1:CLASS=nimisana", "A(alukseen):1:NUMBER=singular", "A(alukseen):1:SIJAMUOTO=sisatulento"],
  tiedustelutietojen: ["C: tiedustelutietojen", "A(tiedustelutietojen):1:BASEFORM=tiedustelutieto", "A(tiedustelutietojen):1:CLASS=nimisana", "A(tiedustelutietojen):1:NUMBER=plural", "A(tiedustelutietojen):1:SIJAMUOTO=omanto"],
  julkaisuun: ["C: julkaisuun", "A(julkaisuun):1:BASEFORM=julkaisu", "A(julkaisuun):1:CLASS=nimisana", "A(julkaisuun):1:NUMBER=singular", "A(julkaisuun):1:SIJAMUOTO=sisatulento"],
  videolla: ["C: videolla", "A(videolla):1:BASEFORM=video", "A(videolla):1:CLASS=nimisana", "A(videolla):1:NUMBER=singular", "A(videolla):1:SIJAMUOTO=ulkoolento"],
  Yhdysvallat: ["C: Yhdysvallat", "A(Yhdysvallat):1:BASEFORM=Yhdysvallat", "A(Yhdysvallat):1:CLASS=paikannimi", "A(Yhdysvallat):1:NUMBER=plural", "A(Yhdysvallat):1:SIJAMUOTO=nimento"],
  lukuisia: ["C: lukuisia", "A(lukuisia):1:BASEFORM=lukuisa", "A(lukuisia):1:CLASS=laatusana", "A(lukuisia):1:NUMBER=plural", "A(lukuisia):1:SIJAMUOTO=osanto"],
  iskuja: ["C: iskuja", "A(iskuja):1:BASEFORM=isku", "A(iskuja):1:CLASS=nimisana", "A(iskuja):1:NUMBER=plural", "A(iskuja):1:SIJAMUOTO=osanto"],
  huumealuksiin: ["C: huumealuksiin", "A(huumealuksiin):1:BASEFORM=huumealus", "A(huumealuksiin):1:CLASS=nimisana", "A(huumealuksiin):1:NUMBER=plural", "A(huumealuksiin):1:SIJAMUOTO=sisatulento"],
  syksystä: ["C: syksystä", "A(syksystä):1:BASEFORM=syksy", "A(syksystä):1:CLASS=nimisana", "A(syksystä):1:NUMBER=singular", "A(syksystä):1:SIJAMUOTO=sisaeronto"],
  Iskuissa: ["C: Iskuissa", "A(Iskuissa):1:BASEFORM=isku", "A(Iskuissa):1:CLASS=nimisana", "A(Iskuissa):1:NUMBER=plural", "A(Iskuissa):1:SIJAMUOTO=sisaolento"],
  laskujen: ["C: laskujen", "A(laskujen):1:BASEFORM=lasku", "A(laskujen):1:CLASS=nimisana", "A(laskujen):1:NUMBER=plural", "A(laskujen):1:SIJAMUOTO=omanto"],

  // Article 8f2ac083ed6c
  lähtöpassit: ["C: lähtöpassit", "A(lähtöpassit):1:BASEFORM=lähtöpassit", "A(lähtöpassit):1:CLASS=nimisana", "A(lähtöpassit):1:NUMBER=plural", "A(lähtöpassit):1:SIJAMUOTO=nimento"],
  kanadalaishyökkääjä: ["C: kanadalaishyökkääjä", "A(kanadalaishyökkääjä):1:BASEFORM=kanadalaishyökkääjä", "A(kanadalaishyökkääjä):1:CLASS=nimisana", "A(kanadalaishyökkääjä):1:NUMBER=singular", "A(kanadalaishyökkääjä):1:SIJAMUOTO=nimento"],
  palaamassa: ["C: palaamassa", "A(palaamassa):1:BASEFORM=palata", "A(palaamassa):1:CLASS=teonsana", "A(palaamassa):1:MOOD=MA-infinitive", "A(palaamassa):1:SIJAMUOTO=sisaolento"],
  Ruotsiin: ["C: Ruotsiin", "A(Ruotsiin):1:BASEFORM=Ruotsi", "A(Ruotsiin):1:CLASS=paikannimi", "A(Ruotsiin):1:NUMBER=singular", "A(Ruotsiin):1:SIJAMUOTO=sisatulento"],
  laiturin: ["C: laiturin", "A(laiturin):1:BASEFORM=laituri", "A(laiturin):1:CLASS=nimisana", "A(laiturin):1:NUMBER=singular", "A(laiturin):1:SIJAMUOTO=omanto"],
  sopimusneuvottelut: ["C: sopimusneuvottelut", "A(sopimusneuvottelut):1:BASEFORM=sopimusneuvottelu", "A(sopimusneuvottelut):1:CLASS=nimisana", "A(sopimusneuvottelut):1:NUMBER=plural", "A(sopimusneuvottelut):1:SIJAMUOTO=nimento"],
  loppusuoralla: ["C: loppusuoralla", "A(loppusuoralla):1:BASEFORM=loppusuora", "A(loppusuoralla):1:CLASS=nimisana", "A(loppusuoralla):1:NUMBER=singular", "A(loppusuoralla):1:SIJAMUOTO=ulkoolento"],
  kolme: ["C: kolme", "A(kolme):1:BASEFORM=kolme", "A(kolme):1:CLASS=lukusana", "A(kolme):1:NUMBER=singular", "A(kolme):1:SIJAMUOTO=nimento"],
  kautta: [
    "C: kautta",
    "A(kautta):1:BASEFORM=kausi", "A(kautta):1:CLASS=nimisana", "A(kautta):1:NUMBER=singular", "A(kautta):1:SIJAMUOTO=osanto",
    "A(kautta):2:BASEFORM=kautta", "A(kautta):2:CLASS=suhdesana",
  ],
  vuosina: ["C: vuosina", "A(vuosina):1:BASEFORM=vuosi", "A(vuosina):1:CLASS=nimisana", "A(vuosina):1:NUMBER=plural", "A(vuosina):1:SIJAMUOTO=olento"],
  kaudella: ["C: kaudella", "A(kaudella):1:BASEFORM=kausi", "A(kaudella):1:CLASS=nimisana", "A(kaudella):1:NUMBER=singular", "A(kaudella):1:SIJAMUOTO=ulkoolento"],
  ottelussa: ["C: ottelussa", "A(ottelussa):1:BASEFORM=ottelu", "A(ottelussa):1:CLASS=nimisana", "A(ottelussa):1:NUMBER=singular", "A(ottelussa):1:SIJAMUOTO=sisaolento"],
  tehopisteet: ["C: tehopisteet", "A(tehopisteet):1:BASEFORM=tehopiste", "A(tehopisteet):1:CLASS=nimisana", "A(tehopisteet):1:NUMBER=plural", "A(tehopisteet):1:SIJAMUOTO=nimento"],
  tehopistettä: ["C: tehopistettä", "A(tehopistettä):1:BASEFORM=tehopiste", "A(tehopistettä):1:CLASS=nimisana", "A(tehopistettä):1:NUMBER=singular", "A(tehopistettä):1:SIJAMUOTO=osanto"],
  pelaajalle: ["C: pelaajalle", "A(pelaajalle):1:BASEFORM=pelaaja", "A(pelaajalle):1:CLASS=nimisana", "A(pelaajalle):1:NUMBER=singular", "A(pelaajalle):1:SIJAMUOTO=ulkotulento"],
  purkaneensa: ["C: purkaneensa", "A(purkaneensa):1:BASEFORM=purkaa", "A(purkaneensa):1:CLASS=teonsana", "A(purkaneensa):1:PARTICIPLE=past_active", "A(purkaneensa):1:POSSESSIVE=3", "A(purkaneensa):1:NUMBER=plural", "A(purkaneensa):1:SIJAMUOTO=nimento"],
  korvaajaa: ["C: korvaajaa", "A(korvaajaa):1:BASEFORM=korvaaja", "A(korvaajaa):1:CLASS=nimisana", "A(korvaajaa):1:NUMBER=singular", "A(korvaajaa):1:SIJAMUOTO=osanto"],
  seurasta: ["C: seurasta", "A(seurasta):1:BASEFORM=seura", "A(seurasta):1:CLASS=nimisana", "A(seurasta):1:NUMBER=singular", "A(seurasta):1:SIJAMUOTO=sisaeronto"],
  seuransa: ["C: seuransa", "A(seuransa):1:BASEFORM=seura", "A(seuransa):1:CLASS=nimisana", "A(seuransa):1:NUMBER=singular", "A(seuransa):1:SIJAMUOTO=nimento", "A(seuransa):1:POSSESSIVE=3"],

  // Article 0aeedcd97e61
  hyödynsi: ["C: hyödynsi", "A(hyödynsi):1:BASEFORM=hyödyntää", "A(hyödynsi):1:CLASS=teonsana", "A(hyödynsi):1:MOOD=indicative", "A(hyödynsi):1:TENSE=past_imperfective", "A(hyödynsi):1:PERSON=3", "A(hyödynsi):1:NUMBER=singular"],
  luvatta: [
    "C: luvatta",
    "A(luvatta):1:BASEFORM=luvatta", "A(luvatta):1:CLASS=seikkasana",
    "A(luvatta):2:BASEFORM=lupa", "A(luvatta):2:CLASS=nimisana", "A(luvatta):2:NUMBER=singular", "A(luvatta):2:SIJAMUOTO=vajanto",
  ],
  pohjaten: ["C: pohjaten", "A(pohjaten):1:BASEFORM=pohjata", "A(pohjaten):1:CLASS=teonsana", "A(pohjaten):1:MOOD=E-infinitive", "A(pohjaten):1:SIJAMUOTO=keinonto"],
  raivostui: ["C: raivostui", "A(raivostui):1:BASEFORM=raivostua", "A(raivostui):1:CLASS=teonsana", "A(raivostui):1:MOOD=indicative", "A(raivostui):1:TENSE=past_imperfective", "A(raivostui):1:PERSON=3", "A(raivostui):1:NUMBER=singular"],
  päättelivät: ["C: päättelivät", "A(päättelivät):1:BASEFORM=päätellä", "A(päättelivät):1:CLASS=teonsana", "A(päättelivät):1:MOOD=indicative", "A(päättelivät):1:TENSE=past_imperfective", "A(päättelivät):1:PERSON=3", "A(päättelivät):1:NUMBER=plural"],
  asiakirja: ["C: asiakirja", "A(asiakirja):1:BASEFORM=asiakirja", "A(asiakirja):1:CLASS=nimisana", "A(asiakirja):1:NUMBER=singular", "A(asiakirja):1:SIJAMUOTO=nimento"],
  Yhdysvaltoja: ["C: Yhdysvaltoja", "A(Yhdysvaltoja):1:BASEFORM=Yhdysvallat", "A(Yhdysvaltoja):1:CLASS=paikannimi", "A(Yhdysvaltoja):1:NUMBER=plural", "A(Yhdysvaltoja):1:SIJAMUOTO=osanto"],
  vastaan: ["C: vastaan", "A(vastaan):1:BASEFORM=vastaan", "A(vastaan):1:CLASS=suhdesana"],
  joissa: ["C: joissa", "A(joissa):1:BASEFORM=joka", "A(joissa):1:CLASS=asemosana", "A(joissa):1:NUMBER=plural", "A(joissa):1:SIJAMUOTO=sisaolento"],
  sotilaskäyttöön: ["C: sotilaskäyttöön", "A(sotilaskäyttöön):1:BASEFORM=sotilaskäyttö", "A(sotilaskäyttöön):1:CLASS=nimisana", "A(sotilaskäyttöön):1:NUMBER=singular", "A(sotilaskäyttöön):1:SIJAMUOTO=sisatulento"],
  tarkoitettu: ["C: tarkoitettu", "A(tarkoitettu):1:BASEFORM=tarkoittaa", "A(tarkoitettu):1:CLASS=teonsana", "A(tarkoitettu):1:PARTICIPLE=past_passive", "A(tarkoitettu):1:NUMBER=singular", "A(tarkoitettu):1:SIJAMUOTO=nimento"],
};

export function createCorpusMockAnalyzer(): VoikkoCliAnalyzer {
  return new VoikkoCliAnalyzer({
    runner: async (req) => {
      if (req.args.includes("--version")) {
        return {
          exitCode: 0,
          stdout: "voikkospell version 4.3.2 (offline-corpus-fixture)\n",
          stderr: "",
          timedOut: false,
        };
      }
      const words = (req.stdin ?? "")
        .split(/\r?\n/)
        .map((w) => w.trim())
        .filter(Boolean);
      const stdout = words
        .flatMap((w) => CORPUS_VOIKKO_FIXTURES[w] ?? [`W: ${w}`])
        .join("\n");
      return {
        exitCode: 0,
        stdout,
        stderr: "",
        timedOut: false,
      };
    },
  });
}
