import { cleanFinnishText } from "../utils/http.ts";

const BOILERPLATE_PATTERNS: ReadonlyArray<RegExp> = [
  /^Lue (?:lisää|myös)(?=$|\s|[:.,!?])/i,
  /^Katso myös(?=$|\s|[:.,!?])/i,
  /^Lisää aiheesta(?=$|\s|[:.,!?])/i,
  /^Aiheesta enemmän(?=$|\s|[:.,!?])/i,
  /^Juttu tiivistettynä(?=$|\s|[:.,!?])/i,
  /^Tiivistelmä(?=$|\s|[:.,!?])/i,
  /^Uutinen päivittyy\.?$/i,
  /^Ohita infografiikka$/i,
  /^(?:Kuva|Video|Grafiikka|Teksti|Kuuntele juttu)\s*:/i,
  /^Mainos(?=$|\s|[:.,!?])/i,
];

export function isEditorialBoilerplate(text: string): boolean {
  const cleaned = cleanFinnishText(text);
  if (!cleaned) return true;
  return BOILERPLATE_PATTERNS.some((re) => re.test(cleaned));
}

export function appendParagraphIfValid(
  target: string[],
  rawText: string,
  minLength = 4
): void {
  const text = cleanFinnishText(rawText);
  if (text.length < minLength) return;
  if (isEditorialBoilerplate(text)) return;
  if (target[target.length - 1] === text) return;
  target.push(text);
}

export function buildArticleBodyParagraphs(
  leadFi: string,
  bodyParagraphs: ReadonlyArray<string>
): string[] {
  const cleanLead = cleanFinnishText(leadFi);
  const seen = new Set<string>();
  const result: string[] = [];

  if (cleanLead && !isEditorialBoilerplate(cleanLead)) {
    seen.add(cleanLead);
    result.push(cleanLead);
  }

  for (const raw of bodyParagraphs) {
    const cleaned = cleanFinnishText(raw);
    if (!cleaned || isEditorialBoilerplate(cleaned) || seen.has(cleaned)) {
      continue;
    }
    seen.add(cleaned);
    result.push(cleaned);
  }

  return result;
}
