import type {
  AlignedSentence,
  AnalyzedArticle,
  AnalyzedToken,
  GrammarAnnotation,
  SentenceLinguisticAnalysis,
  VerificationStatus,
  VocabEntry,
} from "../../../src/types/linguistics.ts";
import { reconstructFinnishSentenceText } from "../../../src/utils/articleSchema.ts";
import { tokenizeFinnishSentence } from "../analyzers/tokenization.ts";
import { evaluateSentenceRules, RULE_SET_VERSION } from "./rules.ts";
import type {
  ArticleVerificationReport,
  ContradictionDetail,
  GrammarAnnotationVerification,
  RuleEvaluationResult,
  VocabEntryVerification,
} from "./types.ts";
import {
  areFinnishPosCompatible,
  mapPosToFinnish,
  resolveVocabMorphology,
} from "./vocabMorphology.ts";

const LOCAL_CASE_LABEL_MAP: Record<string, string> = {
  elatiivi: "Ela",
  illatiivi: "Ill",
  inessiivi: "Ine",
  "monikon inessiivi": "Ine",
  allatiivi: "All",
  adessiivi: "Ade",
  ablatiivi: "Abl",
  essiivi: "Ess",
  "monikon essiivi": "Ess",
};

const PARTITIVE_CLAIM_EXPLANATION_RE =
  /\b(?:partitive(?:\s+(?:case|ending|form|singular|plural))?|partitiivi(?:ssa|n|lla)?|партитив[аеу]?)\b/i;

const PARTITIVE_CLAIM_NOTE_RE =
  /(?:\bpartitiivi(?:ssa|n)?\b|\bpartitive\b|партитив|\b(?:mon|yks)\.\s*part\.|\bpart\.\s*\+|\bpart\.\s+(?!-[a-zäöå]+)[a-zäöå]+)/i;

const PASSIVE_CLAIM_RE = /\b(?:passiivi(?:ssa|n)?|passive|пассив(?:н\w+)?)\b/i;

const THIRD_INFINITIVE_CLAIM_RE =
  /(?:3\.\s*infinitiivi|3rd\s*infinitive|third\s*infinitive|3-й\s*инфинитив|ma-infinitiivi)/i;

function normalizeLower(s: string): string {
  return s.trim().toLowerCase();
}

function findTokensInSpan(
  sentence: AlignedSentence,
  sentenceAnalysis: SentenceLinguisticAnalysis,
  annotation: GrammarAnnotation
): AnalyzedToken[] {
  // Prefer exact UTF-16 segment spans matching annotation.spanId
  const fullText = reconstructFinnishSentenceText(sentence);
  let cursor = 0;
  const spanIntervals: Array<{ start: number; end: number }> = [];

  for (const seg of sentence.fiSegments) {
    const start = cursor;
    const end = cursor + seg.text.length;
    cursor = end;
    if (seg.spanId === annotation.spanId) {
      spanIntervals.push({ start, end });
    }
  }

  if (spanIntervals.length > 0) {
    const matched = sentenceAnalysis.tokens.filter((tok) =>
      spanIntervals.some(
        (iv) => tok.span.start < iv.end && tok.span.end > iv.start
      )
    );
    if (matched.length > 0) return matched;
  }

  // Fallback: match tokenized words from annotation.finnishFeature
  const featureTokens = tokenizeFinnishSentence(annotation.finnishFeature).map((t) =>
    t.text.toLowerCase()
  );
  if (featureTokens.length > 0 && fullText.length > 0) {
    return sentenceAnalysis.tokens.filter((tok) =>
      featureTokens.includes(tok.text.toLowerCase())
    );
  }

  return [];
}

function selectTargetHeadTokens(
  spanTokens: ReadonlyArray<AnalyzedToken>,
  annotation: GrammarAnnotation
): AnalyzedToken[] {
  const rawLemma = annotation.lemma.trim().toLowerCase();
  if (
    !rawLemma ||
    rawLemma.includes(",") ||
    rawLemma.includes("+") ||
    rawLemma.includes(" ")
  ) {
    return [...spanTokens];
  }

  // 1. Direct candidate lemma match inside span
  const byLemma = spanTokens.filter((tok) =>
    tok.candidates.some((c) => c.lemma.toLowerCase() === rawLemma)
  );
  if (byLemma.length > 0) return byLemma;

  // 2. Direct surface match inside span (e.g. LLM wrote inflected surface as lemma, like "tehopisteet")
  const bySurface = spanTokens.filter(
    (tok) => tok.text.toLowerCase() === rawLemma
  );
  if (bySurface.length > 0) return bySurface;

  // 3. OOV / proper-noun stem match inside span (e.g. lemma "Fortier" -> unknown token "Fortierista")
  if (rawLemma.length >= 3) {
    const stemPrefix = rawLemma.slice(0, Math.max(3, rawLemma.length - 1));
    const byOovStem = spanTokens.filter(
      (tok) =>
        tok.candidates.length === 0 &&
        tok.text.toLowerCase().startsWith(stemPrefix)
    );
    if (byOovStem.length > 0) return byOovStem;
  }

  return [...spanTokens];
}

function hasAnyPartitiveReading(tokens: ReadonlyArray<AnalyzedToken>): boolean {
  return tokens.some((tok) =>
    tok.candidates.some((c) => c.features.Case === "Par")
  );
}

function hasAnyFstCoverage(tokens: ReadonlyArray<AnalyzedToken>): boolean {
  return tokens.some((tok) => tok.candidates.length > 0);
}

function determineStatus(
  contradictions: ReadonlyArray<ContradictionDetail>,
  targetTokens: ReadonlyArray<AnalyzedToken>,
  matchedRule: RuleEvaluationResult | undefined
): VerificationStatus {
  if (contradictions.length > 0) {
    return "contradiction-repaired";
  }
  if (!hasAnyFstCoverage(targetTokens)) {
    return "unverified";
  }
  if (matchedRule?.state === "matched") {
    return "verified";
  }
  if (matchedRule?.state === "ambiguous") {
    return "ambiguous";
  }
  const hasAmbiguousTokens = targetTokens.some((t) => t.candidates.length > 1);
  return hasAmbiguousTokens ? "ambiguous" : "verified";
}

export function verifyGrammarAnnotation(
  sentence: AlignedSentence,
  sentenceAnalysis: SentenceLinguisticAnalysis,
  annotation: GrammarAnnotation,
  ruleResults?: ReadonlyArray<RuleEvaluationResult>
): GrammarAnnotationVerification {
  const sentenceText = reconstructFinnishSentenceText(sentence);
  const evals = ruleResults ?? evaluateSentenceRules(sentenceAnalysis, sentenceText);
  const spanTokens = findTokensInSpan(sentence, sentenceAnalysis, annotation);
  const headTokens = selectTargetHeadTokens(spanTokens, annotation);
  const contradictions: ContradictionDetail[] = [];
  const diagnostics: string[] = [];

  const labelLower = normalizeLower(annotation.label);
  const combinedExplanation = `${annotation.explanations.en}\n${annotation.explanations.ru}`;

  // Match applicable rule by Finnish label
  const matchingRule = evals.find(
    (r) =>
      normalizeLower(r.label) === labelLower ||
      (labelLower.includes("monikon inessiivi") && r.ruleId === "fi.case.inessiivi.v1") ||
      (labelLower.includes("monikon essiivi") && r.ruleId === "fi.case.essiivi.v1") ||
      (labelLower.includes("partitiivi") &&
        !labelLower.includes("postpositio") &&
        r.ruleId === "fi.case.partitiivi.v1")
  );

  // 1. Check false Partitiivi claim (e.g. aggressionsa, toimet, tehopisteet)
  const claimsPartitive =
    labelLower === "partitiivi" ||
    labelLower === "monikon partitiivi" ||
    PARTITIVE_CLAIM_EXPLANATION_RE.test(combinedExplanation);

  if (claimsPartitive && hasAnyFstCoverage(headTokens)) {
    const targetHasPar = hasAnyPartitiveReading(headTokens);
    // Avoid false positive when annotation explicitly documents "postpositio + partitiivi" on a multi-word span whose complement IS partitive
    const spanHasPar = hasAnyPartitiveReading(spanTokens);
    const isPostpPartitiivi = labelLower.includes("postpositio") && spanHasPar;

    if (!targetHasPar && !isPostpPartitiivi) {
      const actualCases = headTokens
        .flatMap((t) =>
          t.candidates.map(
            (c) => `${t.text}->${c.lemma}(${c.features.Case ?? c.partOfSpeech})`
          )
        )
        .join(", ");
      contradictions.push({
        kind: "false_partitive_claim",
        message: `Annotation claims partitive, but FST finds no Case=Par reading on target token(s): ${actualCases}.`,
        expected: actualCases || "Non-partitive reading",
        actual: annotation.label,
      });
    }
  }

  // 2. Check false Passiivi claim against active connegative / active verbs (e.g. ei avaudu)
  const claimsPassive =
    labelLower === "passiivi" || PASSIVE_CLAIM_RE.test(combinedExplanation);
  if (claimsPassive) {
    const verbTokens = headTokens.filter((t) =>
      t.candidates.some((c) => c.partOfSpeech === "VERB")
    );
    if (verbTokens.length > 0) {
      const anyPassive = verbTokens.some((t) =>
        t.candidates.some((c) => c.features.Voice === "Pass")
      );
      const anyActive = verbTokens.some((t) =>
        t.candidates.some((c) => c.features.Voice === "Act")
      );
      if (!anyPassive && anyActive) {
        contradictions.push({
          kind: "false_passive_claim",
          message: `Annotation claims passive voice, but FST shows active verb form (${verbTokens
            .map((t) => t.text)
            .join(", ")}).`,
          expected: "Voice=Act",
          actual: annotation.label,
        });
      }
    }
  }

  // 3. Check false 3rd infinitive claim on past participle (e.g. purkaneensa)
  if (THIRD_INFINITIVE_CLAIM_RE.test(combinedExplanation)) {
    const verbTokens = headTokens.filter((t) =>
      t.candidates.some((c) => c.partOfSpeech === "VERB")
    );
    if (verbTokens.length > 0) {
      const hasInf = verbTokens.some((t) =>
        t.candidates.some((c) => c.features.VerbForm === "Inf")
      );
      const hasPart = verbTokens.some((t) =>
        t.candidates.some((c) => c.features.VerbForm === "Part")
      );
      if (!hasInf && hasPart) {
        contradictions.push({
          kind: "false_third_infinitive_claim",
          message: "Explanation claims 3rd infinitive, but FST proves a participle (VerbForm=Part).",
          expected: "VerbForm=Part",
          actual: "3. infinitiivi",
        });
      }
    }
  }

  // 4. Check explicit local case mismatch only when target tokens all have FST coverage
  const targetLocalCase = LOCAL_CASE_LABEL_MAP[labelLower];
  const allHeadTokensCovered =
    headTokens.length > 0 && headTokens.every((t) => t.candidates.length > 0);
  if (targetLocalCase && allHeadTokensCovered) {
    const hasExpectedCase = headTokens.some((t) =>
      t.candidates.some((c) => c.features.Case === targetLocalCase)
    );
    if (!hasExpectedCase) {
      contradictions.push({
        kind: "case_mismatch",
        message: `Label "${annotation.label}" requires Case=${targetLocalCase}, which is absent from FST readings in span.`,
        expected: `Case=${targetLocalCase}`,
        actual: annotation.label,
      });
    }
  }

  // 5. Check single-word lemma mismatch (e.g. annotation.lemma = "tehopisteet" instead of "tehopiste")
  const rawLemma = annotation.lemma.trim();
  if (
    rawLemma &&
    !rawLemma.includes(",") &&
    !rawLemma.includes("+") &&
    !rawLemma.includes(" ") &&
    headTokens.length === 1 &&
    headTokens[0].candidates.length > 0
  ) {
    const tok = headTokens[0];
    const tokCands = tok.candidates;
    const matchesAnyFstLemma = tokCands.some(
      (c) => c.lemma.toLowerCase() === rawLemma.toLowerCase()
    );
    if (
      !matchesAnyFstLemma &&
      tok.text.toLowerCase() === rawLemma.toLowerCase()
    ) {
      contradictions.push({
        kind: "lemma_mismatch",
        message: `Annotation lemma "${rawLemma}" uses the inflected surface form instead of FST dictionary baseform "${tokCands[0].lemma}".`,
        expected: tokCands[0].lemma,
        actual: rawLemma,
      });
    }
  }

  // Suggest deterministic repair if contradictions found
  let suggestedRepair: GrammarAnnotationVerification["suggestedRepair"];
  if (contradictions.length > 0) {
    const firstHead = headTokens[0];
    const firstCand = firstHead?.candidates[0];
    const suggestedLemma =
      firstCand &&
      rawLemma &&
      !rawLemma.includes(",") &&
      !rawLemma.includes("+") &&
      !rawLemma.includes(" ") &&
      firstHead.text.toLowerCase() === rawLemma.toLowerCase()
        ? firstCand.lemma
        : undefined;

    let suggestedLabel: string | undefined;
    if (contradictions.some((c) => c.kind === "false_partitive_claim")) {
      if (firstCand?.features.Possessive) {
        suggestedLabel = "Omistusliite";
      } else if (
        firstCand?.features.Case === "Nom" &&
        firstCand.features.Number === "Plur"
      ) {
        suggestedLabel = "Monikon nominatiivi";
      } else if (matchingRule?.state === "matched") {
        suggestedLabel = matchingRule.label;
      }
    } else if (contradictions.some((c) => c.kind === "false_passive_claim")) {
      suggestedLabel = "Kieltolause";
    }

    const repairedRule =
      suggestedLabel
        ? evals.find(
            (r) =>
              normalizeLower(r.label) === normalizeLower(suggestedLabel) &&
              r.state === "matched"
          )
        : undefined;

    suggestedRepair = {
      ...(suggestedLabel ? { label: suggestedLabel } : {}),
      ...(suggestedLemma ? { lemma: suggestedLemma } : {}),
      provenance: "hybrid-verified",
      ...(repairedRule
        ? { ruleId: repairedRule.ruleId, ruleVersion: repairedRule.ruleVersion }
        : {}),
    };
  }

  const labelContradiction = contradictions.some(
    (c) =>
      c.kind === "false_partitive_claim" ||
      c.kind === "false_passive_claim" ||
      c.kind === "case_mismatch"
  );
  const validMatchedRule = labelContradiction ? undefined : matchingRule;
  const status = determineStatus(contradictions, headTokens, validMatchedRule);
  if (validMatchedRule) {
    diagnostics.push(
      `Rule ${validMatchedRule.ruleId}: ${validMatchedRule.state} (${validMatchedRule.diagnostics.join(" ")})`
    );
  }

  const effectiveRuleId =
    suggestedRepair?.ruleId ??
    (validMatchedRule?.state === "matched" ? validMatchedRule.ruleId : undefined);
  const effectiveRuleVersion =
    suggestedRepair?.ruleVersion ??
    (validMatchedRule?.state === "matched"
      ? validMatchedRule.ruleVersion
      : undefined);

  return {
    spanId: annotation.spanId,
    finnishFeature: annotation.finnishFeature,
    label: annotation.label,
    lemma: annotation.lemma,
    status,
    ...(effectiveRuleId
      ? {
          matchedRuleId: effectiveRuleId,
          matchedRuleVersion: effectiveRuleVersion,
        }
      : {}),
    targetTokens: headTokens,
    contradictions,
    diagnostics,
    ...(suggestedRepair ? { suggestedRepair } : {}),
  };
}

function findVocabSentenceAnalysis(
  entry: VocabEntry,
  article: AnalyzedArticle,
  analysesBySentenceId: ReadonlyMap<string, SentenceLinguisticAnalysis>
): SentenceLinguisticAnalysis | undefined {
  const normContext = entry.contextFi.trim().toLowerCase();
  if (normContext) {
    for (const s of article.sentences) {
      const text = reconstructFinnishSentenceText(s).trim().toLowerCase();
      if (text === normContext || text.includes(normContext) || normContext.includes(text)) {
        const found = analysesBySentenceId.get(s.id);
        if (found) return found;
      }
    }
  }

  const targetForm = entry.formInArticle.trim().toLowerCase();
  for (const s of article.sentences) {
    const analysis = analysesBySentenceId.get(s.id);
    if (!analysis) continue;
    if (
      analysis.tokens.some(
        (t) =>
          t.text.toLowerCase() === targetForm ||
          t.text.toLowerCase().replace(/[.,!?;:"'()]+$/g, "") === targetForm
      )
    ) {
      return analysis;
    }
  }

  return undefined;
}

export function verifyVocabEntry(
  entry: VocabEntry,
  sentenceAnalysis: SentenceLinguisticAnalysis | undefined
): VocabEntryVerification {
  if (!sentenceAnalysis) {
    return {
      vocabId: entry.id,
      formInArticle: entry.formInArticle,
      status: "unverified",
      resolution: {
        formInArticle: entry.formInArticle,
        status: "unsupported",
        sharedFeatures: {},
        candidates: [],
        diagnostics: ["No matching sentence analysis found for vocabulary entry."],
      },
      contradictions: [],
      diagnostics: ["No matching sentence analysis available."],
    };
  }

  const resolution = resolveVocabMorphology(sentenceAnalysis, entry.formInArticle);
  if (resolution.status === "unsupported" || resolution.candidates.length === 0) {
    return {
      vocabId: entry.id,
      formInArticle: entry.formInArticle,
      status: "unverified",
      resolution,
      contradictions: [],
      diagnostics: resolution.diagnostics,
    };
  }

  const cands = resolution.candidates;
  const contradictions: ContradictionDetail[] = [];

  // 1. Lemma check
  const actualLemma = entry.lemma.trim().toLowerCase();
  const matchesCandidateLemma = cands.some(
    (c) => c.lemma.toLowerCase() === actualLemma
  );
  if (!matchesCandidateLemma) {
    contradictions.push({
      kind: "lemma_mismatch",
      message: `Vocab lemma "${entry.lemma}" disagrees with FST candidate baseform(s): ${Array.from(
        new Set(cands.map((c) => c.lemma))
      ).join(" | ")}.`,
      expected: cands[0].lemma,
      actual: entry.lemma,
    });
  }

  // 2. POS check (skip multi-word expression POS like "verbi + adverbi")
  if (!entry.partOfSpeech.includes("+") && entry.partOfSpeech.trim().toLowerCase() !== "ilmaus") {
    const matchesPos = cands.some((c) =>
      areFinnishPosCompatible(mapPosToFinnish(c.partOfSpeech), entry.partOfSpeech)
    );
    if (!matchesPos) {
      contradictions.push({
        kind: "pos_mismatch",
        message: `Vocab POS "${entry.partOfSpeech}" disagrees with FST POS (${cands
          .map((c) => mapPosToFinnish(c.partOfSpeech))
          .join(" | ")}).`,
        expected: mapPosToFinnish(cands[0].partOfSpeech),
        actual: entry.partOfSpeech,
      });
    }
  }

  // 3. morphologyNote contradiction checks
  const note = entry.morphologyNote;
  if (PARTITIVE_CLAIM_NOTE_RE.test(note)) {
    const anyPar = cands.some((c) => c.features.Case === "Par");
    if (!anyPar) {
      contradictions.push({
        kind: "false_partitive_claim",
        message: `morphologyNote "${note}" claims partitive, but FST has no Case=Par candidate.`,
        expected: resolution.morphologyNote ?? "Non-partitive form",
        actual: note,
      });
    }
  }

  if (PASSIVE_CLAIM_RE.test(note)) {
    const anyPass = cands.some((c) => c.features.Voice === "Pass");
    const anyAct = cands.some((c) => c.features.Voice === "Act");
    if (!anyPass && anyAct) {
      contradictions.push({
        kind: "false_passive_claim",
        message: `morphologyNote "${note}" claims passive, but FST shows active voice.`,
        expected: resolution.morphologyNote ?? "Voice=Act",
        actual: note,
      });
    }
  }

  if (THIRD_INFINITIVE_CLAIM_RE.test(note)) {
    const anyInf = cands.some((c) => c.features.VerbForm === "Inf");
    const anyPart = cands.some((c) => c.features.VerbForm === "Part");
    if (!anyInf && anyPart) {
      contradictions.push({
        kind: "false_third_infinitive_claim",
        message: `morphologyNote "${note}" claims 3rd infinitive, but FST shows a participle (VerbForm=Part).`,
        expected: resolution.morphologyNote ?? "Participle",
        actual: note,
      });
    }
  }

  // Plural/singular check when unambiguous and no Possessive syncretism
  if (!resolution.sharedFeatures.Possessive) {
    const allSing = cands.every((c) => c.features.Number === "Sing");
    const allPlur = cands.every((c) => c.features.Number === "Plur");
    if (allSing && /\bmon\.\b|\bmonikko\b/i.test(note) && !/\byks\.\b/i.test(note)) {
      contradictions.push({
        kind: "number_mismatch",
        message: `morphologyNote "${note}" claims plural, while all FST readings are singular.`,
        expected: "Sing",
        actual: note,
      });
    } else if (allPlur && /\byks\.\b|\byksikkö\b/i.test(note) && !/\bmon\.\b/i.test(note)) {
      contradictions.push({
        kind: "number_mismatch",
        message: `morphologyNote "${note}" claims singular, while all FST readings are plural.`,
        expected: "Plur",
        actual: note,
      });
    }
  }

  let status: VerificationStatus;
  if (contradictions.length > 0) {
    status = "contradiction-repaired";
  } else if (resolution.status === "ambiguous") {
    status = "ambiguous";
  } else {
    status = "verified";
  }

  const suggestedRepair =
    contradictions.length > 0
      ? {
          ...(resolution.lemma ? { lemma: resolution.lemma } : {}),
          ...(resolution.partOfSpeech ? { partOfSpeech: resolution.partOfSpeech } : {}),
          ...(resolution.morphologyNote ? { morphologyNote: resolution.morphologyNote } : {}),
          provenance: "hybrid-verified" as const,
        }
      : undefined;

  return {
    vocabId: entry.id,
    formInArticle: entry.formInArticle,
    status,
    resolution,
    contradictions,
    diagnostics: resolution.diagnostics,
    ...(suggestedRepair ? { suggestedRepair } : {}),
  };
}

export function verifyAnalyzedArticle(
  article: AnalyzedArticle,
  analysesBySentenceId: ReadonlyMap<string, SentenceLinguisticAnalysis>
): ArticleVerificationReport {
  const ruleMatchesBySentence: Record<string, RuleEvaluationResult[]> = {};
  const grammarVerifications: ArticleVerificationReport["grammarVerifications"] = [];

  let grammarVerified = 0;
  let grammarAmbiguous = 0;
  let grammarContradictions = 0;
  let grammarUnverified = 0;

  for (const sentence of article.sentences) {
    const analysis = analysesBySentenceId.get(sentence.id) ?? {
      sentenceId: sentence.id,
      tokens: [],
    };
    const text = reconstructFinnishSentenceText(sentence);
    const ruleResults = evaluateSentenceRules(analysis, text);
    ruleMatchesBySentence[sentence.id] = ruleResults;

    for (const ann of sentence.grammarAnnotations) {
      const verification = verifyGrammarAnnotation(
        sentence,
        analysis,
        ann,
        ruleResults
      );
      grammarVerifications.push({ sentenceId: sentence.id, verification });
      if (verification.status === "verified") grammarVerified += 1;
      else if (verification.status === "ambiguous") grammarAmbiguous += 1;
      else if (verification.status === "contradiction-repaired") grammarContradictions += 1;
      else grammarUnverified += 1;
    }
  }

  const vocabVerifications: VocabEntryVerification[] = [];
  let vocabVerified = 0;
  let vocabAmbiguous = 0;
  let vocabContradictions = 0;
  let vocabUnverified = 0;

  for (const vocab of article.vocabulary) {
    const sentenceAnalysis = findVocabSentenceAnalysis(
      vocab,
      article,
      analysesBySentenceId
    );
    const verification = verifyVocabEntry(vocab, sentenceAnalysis);
    vocabVerifications.push(verification);
    if (verification.status === "verified") vocabVerified += 1;
    else if (verification.status === "ambiguous") vocabAmbiguous += 1;
    else if (verification.status === "contradiction-repaired") vocabContradictions += 1;
    else vocabUnverified += 1;
  }

  return {
    articleId: article.id,
    ruleSetVersion: RULE_SET_VERSION,
    ruleMatchesBySentence,
    grammarVerifications,
    vocabVerifications,
    totals: {
      grammarChecked: grammarVerifications.length,
      grammarVerified,
      grammarAmbiguous,
      grammarContradictions,
      grammarUnverified,
      vocabChecked: vocabVerifications.length,
      vocabVerified,
      vocabAmbiguous,
      vocabContradictions,
      vocabUnverified,
    },
  };
}
