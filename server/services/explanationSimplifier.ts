import type { AnalyzedArticle } from "../../src/types/linguistics.ts";
import {
  LinguisticAnalyzer,
  type ExplanationRewriteInput,
} from "../ai/linguisticAnalyzer.ts";
import { EditionRepository } from "../repositories/editionRepository.ts";

export interface SimplifySummary {
  articlesScanned: number;
  articlesUpdated: number;
  annotationsTotal: number;
  annotationsUpdated: number;
  dryRun: boolean;
}

interface AnnotationPointer {
  fileName: string;
  sentenceIdx: number;
  annotationIdx: number;
  input: ExplanationRewriteInput;
}

export class ExplanationSimplifier {
  private readonly repository: EditionRepository;

  public constructor(repository = new EditionRepository()) {
    this.repository = repository;
  }

  public async simplifyExistingArchive(options?: {
    dryRun?: boolean;
    onProgress?: (msg: string) => void;
  }): Promise<SimplifySummary> {
    const dryRun = Boolean(options?.dryRun);
    const log = options?.onProgress ?? (() => {});

    await this.repository.ensureDirs();
    const files = (await this.repository.listArticleFiles()).sort();

    const articlesByFile = new Map<string, AnalyzedArticle>();
    const pointers: AnnotationPointer[] = [];

    for (const fileName of files) {
      const article = await this.repository.readArticleFile(fileName);
      if (!article) continue;

      articlesByFile.set(fileName, article);

      article.sentences.forEach((sentence, sentenceIdx) => {
        const sentenceFi = sentence.fiSegments.map((seg) => seg.text).join("");
        sentence.grammarAnnotations.forEach((ann, annotationIdx) => {
          pointers.push({
            fileName,
            sentenceIdx,
            annotationIdx,
            input: {
              idx: pointers.length,
              finnishFeature: ann.finnishFeature,
              label: ann.label,
              lemma: ann.lemma,
              sentenceFi,
              mappings: ann.mappings,
              currentExplanations: ann.explanations,
            },
          });
        });
      });
    }

    log(
      `Collected ${pointers.length} grammar annotation(s) across ${articlesByFile.size} archived article(s).`
    );

    if (dryRun || pointers.length === 0) {
      return {
        articlesScanned: articlesByFile.size,
        articlesUpdated: 0,
        annotationsTotal: pointers.length,
        annotationsUpdated: 0,
        dryRun,
      };
    }

    log(
      `Sending all ${pointers.length} explanation(s) in a single Gemini burst request...`
    );

    const analyzer = LinguisticAnalyzer.getInstance();
    const updatedMap = await analyzer.simplifyExplanationsBurst(
      pointers.map((p) => p.input),
      log
    );

    const touchedFiles = new Set<string>();
    let annotationsUpdated = 0;

    for (const ptr of pointers) {
      const next = updatedMap.get(ptr.input.idx);
      if (!next) continue;
      const article = articlesByFile.get(ptr.fileName);
      if (!article) continue;
      const annotation =
        article.sentences[ptr.sentenceIdx]?.grammarAnnotations[ptr.annotationIdx];
      if (!annotation) continue;

      annotation.explanations = {
        en: next.en,
        ru: next.ru,
      };
      touchedFiles.add(ptr.fileName);
      annotationsUpdated += 1;
    }

    for (const fileName of touchedFiles) {
      const article = articlesByFile.get(fileName);
      if (article) {
        await this.repository.writeArticle(article);
      }
    }

    return {
      articlesScanned: articlesByFile.size,
      articlesUpdated: touchedFiles.size,
      annotationsTotal: pointers.length,
      annotationsUpdated,
      dryRun: false,
    };
  }
}

export const explanationSimplifier = new ExplanationSimplifier();
