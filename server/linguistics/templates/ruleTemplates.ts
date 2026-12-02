import type { TargetLanguage } from "../../../src/types/linguistics.ts";
import type { RuleEvaluationResult } from "../grammar/types.ts";
import type {
  RenderedTemplateResult,
  RuleTemplateAuthor,
  TemplateRenderInput,
  TemplateRenderKey,
  TemplateStructureCheck,
} from "./types.ts";

const JARGON_BLOCKLIST = [
  "genitive-accusative",
  "morphological realization",
  "syntactic valence",
  "clitic particle",
  "participial modifier",
  "генитив-аккузатив",
  "тотальный объект",
  "препозиционное управление",
];

const NUMBERED_TERM_PREFIX_RE = /\b[1-3]\.\s*(?=[a-zäöåа-яё])/gi;

export function countPlainSentences(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const normalized = cleaned
    .replace(/\.{2,}|…/g, "⋯")
    .replace(NUMBERED_TERM_PREFIX_RE, (m) => m.replace(".", "·"))
    .replace(
      /\b(?:e\.g|i\.e|etc|mon|yks|gen|part|illat|elat|iness|adess|allat|instr|inf)\./gi,
      (m) => m.replace(".", "·")
    );
  const parts = normalized
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.length;
}

export function validateTwoSentenceTemplate(
  en: string,
  ru: string
): TemplateStructureCheck {
  const issues: string[] = [];
  const enTrim = en.trim();
  const ruTrim = ru.trim();

  if (!enTrim || !ruTrim) {
    issues.push("Rendered explanation must be non-empty in both en and ru.");
  }

  if (/\{[a-zA-Z0-9_]+\}/.test(enTrim) || /\{[a-zA-Z0-9_]+\}/.test(ruTrim)) {
    issues.push("Rendered explanation contains unresolved placeholder braces.");
  }

  const enSentenceCount = countPlainSentences(enTrim);
  const ruSentenceCount = countPlainSentences(ruTrim);
  if (enSentenceCount !== 2) {
    issues.push(`English template has ${enSentenceCount} sentence(s), expected 2.`);
  }
  if (ruSentenceCount !== 2) {
    issues.push(`Russian template has ${ruSentenceCount} sentence(s), expected 2.`);
  }

  const bracketRe = /\([a-zäöåA-ZÄÖÅа-яёА-ЯЁ0-9.+\-\s]{3,45}\)/;
  const hasEnBracketTerm = bracketRe.test(enTrim);
  const hasRuBracketTerm = bracketRe.test(ruTrim);
  if (!hasEnBracketTerm) {
    issues.push("English template is missing the Finnish grammar term in brackets.");
  }
  if (!hasRuBracketTerm) {
    issues.push("Russian template is missing the Finnish grammar term in brackets.");
  }

  const combinedLower = `${enTrim}\n${ruTrim}`.toLowerCase();
  const jargonHit = JARGON_BLOCKLIST.find((term) => combinedLower.includes(term));
  if (jargonHit) {
    issues.push(`Template contains disallowed academic jargon "${jargonHit}".`);
  }

  if (/\b(?:CEFR|A1|A2|B1|B2|C1|C2)\b/.test(`${enTrim}\n${ruTrim}`)) {
    issues.push("Template must not contain CEFR proficiency levels.");
  }

  return {
    valid: issues.length === 0,
    enSentenceCount,
    ruSentenceCount,
    hasEnBracketTerm,
    hasRuBracketTerm,
    issues,
  };
}

export function buildTemplateCacheSignature(key: TemplateRenderKey): string {
  const parts = [key.ruleId, key.ruleVersion, key.targetLanguage];
  if (key.contextSignature) {
    parts.push(key.contextSignature);
  }
  return parts.join("::");
}

function getPrimaryWord(result: RuleEvaluationResult): {
  surface: string;
  lemma: string;
  isPlural: boolean;
} {
  const first = result.bindings[0];
  return {
    surface: first?.text ?? "",
    lemma: first?.lemma ?? "",
    isPlural: first?.features.Number === "Plur",
  };
}

const RULE_TEMPLATES: Record<string, RuleTemplateAuthor> = {
  "fi.case.elatiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}word ${surface} uses the -sta/-stä ending on ${lemma} (elatiivi) to show coming out of, from, or about something. Where English relies on prepositions like 'from' or 'about', Finnish attaches this ending directly to the word.`,
      ru: `Слово ${surface} от основы ${lemma} ${pluralHintRu}имеет окончание элатива -sta/-stä (elatiivi), которое обозначает направление «из» или тему «о чём-то». В русском эту роль выполняют предлоги «из» или «о», а финский добавляет окончание прямо к слову.`,
    };
  },

  "fi.case.illatiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}form ${surface} adds an "into" ending to ${lemma} (illatiivi) to show movement into or toward a target. Instead of a separate preposition like 'into' or 'to', Finnish stretches the vowel or adds -seen/-siin at the end.`,
      ru: `Форма ${surface} от слова ${lemma} ${pluralHintRu}стоит в иллативе (illatiivi), показывая движение внутрь или направление к цели. Вместо предлогов «в» или «к» с винительным падежом финский язык меняет окончание самого слова.`,
    };
  },

  "fi.case.inessiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}word ${surface} attaches the -ssa/-ssä ending to ${lemma} (inessiivi) to mean inside or within something. English places 'in' or 'inside' before the noun, whereas Finnish builds that location directly into the word ending.`,
      ru: `Слово ${surface} от основы ${lemma} ${pluralHintRu}имеет окончание -ssa/-ssä (inessiivi), означающее нахождение внутри чего-либо. В русском для этого используется предлог «в» с предложным падежом, а в финском — окончание на конце слова.`,
    };
  },

  "fi.case.allatiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}form ${surface} uses the -lle ending on ${lemma} (allatiivi) to mark movement onto a surface or a recipient ('to' or 'for'). Finnish uses this single ending where English needs 'to', 'for', or 'onto' in front of the noun.`,
      ru: `Форма ${surface} от слова ${lemma} ${pluralHintRu}оканчивается на -lle (allatiivi), обозначая направление «на поверхность» или адресата «кому/для кого». Там, где в русском нужен дательный падеж или предлог «на», финский ставит окончание -lle.`,
    };
  },

  "fi.case.adessiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}word ${surface} carries the -lla/-llä ending on ${lemma} (adessiivi) to show being on a place, at an event, or using a means. English expresses this with 'on', 'at', or 'by', while Finnish folds it into one ending.`,
      ru: `Слово ${surface} от основы ${lemma} ${pluralHintRu}имеет окончание -lla/-llä (adessiivi), которое указывает на место «на/у» или способ действия. В русском это передаётся предлогами «на», «у» или творительным падежом, а в финском — одним окончанием.`,
    };
  },

  "fi.case.ablatiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}form ${surface} adds the -lta/-ltä ending to ${lemma} (ablatiivi) to mean moving off a surface or receiving from someone. Finnish packs 'from' or 'off' into the noun ending rather than using a separate preposition.`,
      ru: `Форма ${surface} от слова ${lemma} ${pluralHintRu}с окончанием -lta/-ltä (ablatiivi) обозначает движение с поверхности или получение «от кого-то». В русском здесь стоят предлоги «с» или «от», а финский выражает это окончанием.`,
    };
  },

  "fi.rection.postpositio-genetiivi.v1": (result) => {
    const gov = result.bindings[0];
    const postp = result.bindings[1];
    if (!gov || !postp) return null;
    return {
      en: `The linking word ${postp.text} comes after ${gov.text} and requires the -n possessive-like ending on it (postpositio + genetiivi). While English puts words like 'according to' or 'with' before the noun, Finnish places ${postp.text} afterward.`,
      ru: `Служебное слово ${postp.text} стоит после ${gov.text} и требует от него формы на -n (postpositio + genetiivi). В отличие от русского, где предлоги ставятся перед существительным, финский ставит слово ${postp.text} после него.`,
    };
  },

  "fi.case.partitiivi.v1": (result) => {
    const { surface, lemma, isPlural } = getPrimaryWord(result);
    if (!surface || !lemma) return null;
    const pluralHintEn = isPlural ? "plural " : "";
    const pluralHintRu = isPlural ? "во множественном числе " : "";
    return {
      en: `The ${pluralHintEn}word ${surface} uses an open/incomplete ending on ${lemma} (partitiivi) for an ongoing action, an unspecified amount, or a noun counted after a number. English relies on context or 'some', whereas Finnish marks that openness on the word itself.`,
      ru: `Слово ${surface} от основы ${lemma} ${pluralHintRu}стоит в форме партитива (partitiivi) для незавершённого действия, части целого или счёта после числительного. Как и родительный падеж при количестве в русском, финский партитив показывает неполный охват предмета.`,
    };
  },

  "fi.clause.kieltolause-aktiivi.v1": (result) => {
    const negTok = result.bindings[0];
    const verbTok = result.bindings[1];
    if (!negTok || !verbTok) return null;
    return {
      en: `Finnish builds the negative with the helper ${negTok.text} paired with the stripped active verb stem ${verbTok.text} from ${verbTok.lemma} (kieltolause). Instead of putting 'not' next to a full tense form like English, Finnish changes ${negTok.text} and drops the person ending from ${verbTok.text}.`,
      ru: `Отрицание строится с помощью отрицательного глагола ${negTok.text} и краткой активной основы ${verbTok.text} от глагола ${verbTok.lemma} (kieltolause). В отличие от русского, где частица «не» не меняется, финский спрягает слово ${negTok.text}, а основной глагол ${verbTok.text} оставляет без личного окончания.`,
    };
  },

  "fi.clause.passiivi.v1": (result) => {
    const primary = result.bindings[1] ?? result.bindings[0];
    if (!primary) return null;
    return {
      en: `The verb form ${primary.text} from ${primary.lemma} uses the impersonal passive pattern (passiivi) to show an action done by an unnamed people group. Where English uses 'was/is done' or 'they', Finnish expresses the same idea with a single passive verb form.`,
      ru: `Глагол ${primary.text} от основы ${primary.lemma} стоит в безличном пассиве (passiivi), показывая действие без указания конкретного исполнителя. В русском этому обычно соответствует неопределённо-личное «делают/сделали», а в финском используется одна пассивная форма.`,
    };
  },

  "fi.clause.perfekti.v1": (result) => {
    const aux = result.bindings[0];
    const part = result.bindings[1];
    if (!aux || !part) return null;
    return {
      en: `The pair ${aux.text} + ${part.text} combines the present helper 'olla' with the past participle of ${part.lemma} (perfekti) for a past event tied to the present. It works just like English 'has/have done' to connect what happened earlier to now.`,
      ru: `Связка ${aux.text} + ${part.text} соединяет глагол olla в настоящем времени с причастием от ${part.lemma} (perfekti) для результата к настоящему моменту. В русском это передаётся обычным прошедшим временем, а финский подчёркивает связь с текущим моментом.`,
    };
  },

  "fi.clause.ehtolause.v1": (result) => {
    const conj = result.bindings[0];
    const verb = result.bindings[1];
    if (!conj) return null;
    const verbHint = verb ? ` paired with ${verb.text}` : "";
    return {
      en: `The word ${conj.text}${verbHint} opens a conditional 'if' clause (ehtolause) stating what must happen for the main action to follow. Just like English 'if', ${conj.text} introduces the condition while keeping the clause's verb in present or conditional form.`,
      ru: `Слово ${conj.text}${verbHint ? ` со сказуемым ${verb.text}` : ""} открывает условное придаточное (ehtolause), задающее условие для главного действия. Как и русский союз «если», слово ${conj.text} вводит условие, сохраняя глагол в настоящем или условном наклонении.`,
    };
  },
};

export function renderRuleTemplateExplanations(
  input: TemplateRenderInput
): RenderedTemplateResult {
  const fallback: Record<TargetLanguage, string> = input.fallbackExplanations ?? {
    en: "",
    ru: "",
  };
  const { ruleResult, sentenceText } = input;

  if (ruleResult.state !== "matched") {
    return {
      rendered: false,
      explanations: fallback,
      reason: `Rule ${ruleResult.ruleId} state is "${ruleResult.state}"; retaining LLM fallback.`,
    };
  }

  const author = RULE_TEMPLATES[ruleResult.ruleId];
  if (!author) {
    return {
      rendered: false,
      explanations: fallback,
      reason: `No static template registered for rule "${ruleResult.ruleId}".`,
    };
  }

  const rendered = author(ruleResult, sentenceText);
  if (!rendered) {
    return {
      rendered: false,
      explanations: fallback,
      reason: `Template bindings incomplete for rule "${ruleResult.ruleId}".`,
    };
  }

  const check = validateTwoSentenceTemplate(rendered.en, rendered.ru);
  if (!check.valid) {
    return {
      rendered: false,
      explanations: fallback,
      reason: `Template validation failed for "${ruleResult.ruleId}": ${check.issues.join("; ")}`,
    };
  }

  const contextSig = ruleResult.bindings.map((b) => b.lemma).join("+") || undefined;
  return {
    rendered: true,
    explanations: rendered,
    usedRuleId: ruleResult.ruleId,
    usedRuleVersion: ruleResult.ruleVersion,
    cacheSignatures: {
      en: buildTemplateCacheSignature({
        ruleId: ruleResult.ruleId,
        ruleVersion: ruleResult.ruleVersion,
        targetLanguage: "en",
        contextSignature: contextSig,
      }),
      ru: buildTemplateCacheSignature({
        ruleId: ruleResult.ruleId,
        ruleVersion: ruleResult.ruleVersion,
        targetLanguage: "ru",
        contextSignature: contextSig,
      }),
    },
    reason: "rendered-static-template",
  };
}

export function renderContradictionRepairExplanations(params: {
  repairedLabel: string;
  surface: string;
  lemma: string;
  isPlural?: boolean;
}): RenderedTemplateResult | null {
  const { repairedLabel, surface, lemma, isPlural } = params;
  const labelLower = repairedLabel.trim().toLowerCase();
  if (!surface || !lemma) return null;

  let candidate: { en: string; ru: string; ruleId: string } | null = null;
  if (labelLower === "omistusliite") {
    candidate = {
      ruleId: "fi.repair.omistusliite.v1",
      en: `The word ${surface} attaches the -nsa/-nsä ending to ${lemma} (omistusliite) to show ownership by the subject. Instead of placing a separate word like 'its' or 'their' before the noun, Finnish adds this possessive ending directly to the word.`,
      ru: `Слово ${surface} от основы ${lemma} имеет притяжательный суффикс -nsa/-nsä (omistusliite), указывающий на принадлежность подлежащему. В отличие от русского, где перед словом ставится «свой» или «его», финский язык добавляет это значение суффиксом на конце слова.`,
    };
  } else if (labelLower === "monikon nominatiivi" || labelLower === "nominatiivi") {
    const pluralNoteEn = isPlural ? "plural -t " : "";
    const pluralNoteRu = isPlural ? "множественного числа -t " : "";
    candidate = {
      ruleId: "fi.repair.nominatiivi.v1",
      en: `The word ${surface} uses the ${pluralNoteEn}nominative form of ${lemma} (monikon nominatiivi) to mark a complete noun or total object. Just like a standard English plural noun, this basic ending presents the whole item or group rather than an open part.`,
      ru: `Слово ${surface} от основы ${lemma} стоит в форме ${pluralNoteRu}(monikon nominatiivi), обозначая цельный предмет или полный объект действия. Как и именительный множественного числа в русском, эта форма называет весь набор объектов целиком.`,
    };
  } else if (labelLower === "partisiippilause" || labelLower === "referatiivirakenne") {
    candidate = {
      ruleId: "fi.repair.partisiippi.v1",
      en: `The form ${surface} is a past participle of ${lemma} with a possessive ending (partisiippilause) expressing what someone said they had done. Where English needs a full 'that they had...' clause, Finnish compresses that reported action into one participle form.`,
      ru: `Форма ${surface} — это причастие прошедшего времени от глагола ${lemma} с притяжательным суффиксом (partisiippilause), передающее сообщение о совершённом действии. Там, где в русском нужно придаточное «что он/она сделали...», финский использует одно причастие.`,
    };
  }

  if (!candidate) return null;

  const check = validateTwoSentenceTemplate(candidate.en, candidate.ru);
  if (!check.valid) return null;

  return {
    rendered: true,
    explanations: { en: candidate.en, ru: candidate.ru },
    usedRuleId: candidate.ruleId,
    usedRuleVersion: "1.0.0",
    cacheSignatures: {
      en: buildTemplateCacheSignature({
        ruleId: candidate.ruleId,
        ruleVersion: "1.0.0",
        targetLanguage: "en",
        contextSignature: lemma,
      }),
      ru: buildTemplateCacheSignature({
        ruleId: candidate.ruleId,
        ruleVersion: "1.0.0",
        targetLanguage: "ru",
        contextSignature: lemma,
      }),
    },
    reason: "rendered-contradiction-repair-template",
  };
}

export function getRegisteredTemplateRuleIds(): string[] {
  return Object.keys(RULE_TEMPLATES);
}

