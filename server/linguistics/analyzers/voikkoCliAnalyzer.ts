import { spawn } from "node:child_process";
import type {
  AnalyzedToken,
  AnalyzerMetadata,
  MorphCandidate,
  SentenceLinguisticAnalysis,
} from "../../../src/types/linguistics.ts";
import { isValidTokenSpan } from "../../../src/utils/articleSchema.ts";
import {
  parseColonInflectedAbbreviation,
  tokenizeFinnishSentence,
} from "./tokenization.ts";
import type {
  AnalyzerAvailabilityResult,
  BatchSentenceMorphResult,
  FinnishMorphAnalyzer,
  SentenceMorphInput,
  SentenceMorphResult,
} from "./types.ts";
import {
  mapVoikkoReadingList,
  type VoikkoRawAttributes,
} from "./voikkoTagMapper.ts";

const SAFE_BINARY_PATH_RE = /^[a-zA-Z0-9_./-]+$/;
const DEFAULT_MAX_STDOUT_BYTES = 4 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 5_000;

export interface ProcessRunnerRequest {
  command: string;
  args: string[];
  stdin?: string;
  timeoutMs: number;
  env: NodeJS.ProcessEnv;
}

export interface ProcessRunnerResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  errorCode?: string;
}

export type SafeProcessRunner = (
  req: ProcessRunnerRequest
) => Promise<ProcessRunnerResult>;

/**
 * Constructs a minimal subprocess environment containing zero API keys or
 * repository credentials. Only PATH and UTF-8 locale variables are passed.
 */
export function buildSanitizedSubprocessEnv(
  sourceEnv: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  return {
    PATH: sourceEnv.PATH ?? "/usr/local/bin:/usr/bin:/bin",
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
  };
}

export function isSafeBinarySpecifier(binPath: string): boolean {
  if (!binPath || !SAFE_BINARY_PATH_RE.test(binPath)) return false;
  if (binPath.includes("..")) return false;
  return true;
}

export const defaultSafeProcessRunner: SafeProcessRunner = (req) =>
  new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let stdoutBytes = 0;
    let settled = false;
    let timedOut = false;

    const child = spawn(req.command, req.args, {
      shell: false,
      env: req.env,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const finish = (result: ProcessRunnerResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
      finish({
        exitCode: null,
        stdout,
        stderr: stderr || `Timed out after ${req.timeoutMs}ms`,
        timedOut: true,
        errorCode: "ETIMEDOUT",
      });
    }, req.timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdoutBytes += Buffer.byteLength(chunk, "utf8");
      if (stdoutBytes > DEFAULT_MAX_STDOUT_BYTES) {
        child.kill("SIGKILL");
        finish({
          exitCode: null,
          stdout: "",
          stderr: "voikkospell output exceeded max buffer limit.",
          timedOut: false,
          errorCode: "EMAXBUFFER",
        });
        return;
      }
      stdout += chunk;
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      if (stderr.length < 4096) {
        stderr += chunk.slice(0, 4096 - stderr.length);
      }
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      finish({
        exitCode: null,
        stdout: "",
        stderr: err.message,
        timedOut,
        errorCode: err.code ?? "SPAWN_ERROR",
      });
    });

    child.on("close", (code) => {
      finish({
        exitCode: code,
        stdout,
        stderr,
        timedOut,
      });
    });

    if (req.stdin !== undefined) {
      child.stdin.write(req.stdin, "utf8");
    }
    child.stdin.end();
  });

/**
 * Parses `voikkospell -m` line output:
 * - `C: <word>` / `W: <word>` / `I: <word>`
 * - `A(<word>):<readingIdx>:<KEY>=<VALUE>` (or `A(<word>):<KEY>=<VALUE>`)
 */
export function parseVoikkospellMorphOutput(
  stdout: string
): Map<string, VoikkoRawAttributes[]> {
  const byWord = new Map<string, Map<string, VoikkoRawAttributes>>();
  const lines = stdout.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const statusMatch = line.match(/^[CWIG]:\s*(.+)$/);
    if (statusMatch) {
      const word = statusMatch[1].trim();
      if (word && !byWord.has(word)) {
        byWord.set(word, new Map());
      }
      continue;
    }

    const indexedAttr = line.match(/^A\((.+?)\):(\d+):([A-Z0-9_]+)=(.*)$/);
    if (indexedAttr) {
      const [, word, readingIdx, key, value] = indexedAttr;
      let readingsMap = byWord.get(word);
      if (!readingsMap) {
        readingsMap = new Map();
        byWord.set(word, readingsMap);
      }
      let attrs = readingsMap.get(readingIdx);
      if (!attrs) {
        attrs = {};
        readingsMap.set(readingIdx, attrs);
      }
      attrs[key] = value;
      continue;
    }

    const flatAttr = line.match(/^A\((.+?)\):([A-Z0-9_]+)=(.*)$/);
    if (flatAttr) {
      const [, word, key, value] = flatAttr;
      let readingsMap = byWord.get(word);
      if (!readingsMap) {
        readingsMap = new Map();
        byWord.set(word, readingsMap);
      }
      let attrs = readingsMap.get("0");
      if (!attrs) {
        attrs = {};
        readingsMap.set("0", attrs);
      }
      attrs[key] = value;
    }
  }

  const result = new Map<string, VoikkoRawAttributes[]>();
  for (const [word, readingsMap] of byWord.entries()) {
    const ordered = Array.from(readingsMap.entries())
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([, attrs]) => attrs);
    result.set(word, ordered);
  }
  return result;
}

export interface VoikkoCliAnalyzerOptions {
  cliPath?: string;
  timeoutMs?: number;
  runner?: SafeProcessRunner;
}

export class VoikkoCliAnalyzer implements FinnishMorphAnalyzer {
  public readonly id = "voikko-cli";
  private readonly cliPath: string;
  private readonly timeoutMs: number;
  private readonly runner: SafeProcessRunner;
  private cachedVersion: string | null = null;

  public constructor(options: VoikkoCliAnalyzerOptions = {}) {
    this.cliPath = options.cliPath ?? "voikkospell";
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.runner = options.runner ?? defaultSafeProcessRunner;
  }

  public async version(): Promise<string> {
    if (this.cachedVersion) return this.cachedVersion;
    const avail = await this.checkAvailability();
    return avail.status === "available" ? avail.analyzer.version : "unavailable";
  }

  public async checkAvailability(): Promise<AnalyzerAvailabilityResult> {
    if (!isSafeBinarySpecifier(this.cliPath)) {
      return {
        status: "unavailable",
        analyzerId: this.id,
        reason: `Rejected unsafe voikkospell path: "${this.cliPath}"`,
      };
    }

    const res = await this.runner({
      command: this.cliPath,
      args: ["--version"],
      timeoutMs: this.timeoutMs,
      env: buildSanitizedSubprocessEnv(),
    });

    if (res.timedOut || res.exitCode !== 0) {
      return {
        status: "unavailable",
        analyzerId: this.id,
        reason:
          res.errorCode === "ENOENT"
            ? `Binary "${this.cliPath}" not found in PATH.`
            : res.stderr || `Exited with status ${String(res.exitCode)}`,
      };
    }

    const firstLine =
      res.stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find(Boolean) ?? "voikkospell";
    this.cachedVersion = firstLine;

    return {
      status: "available",
      analyzer: {
        id: this.id,
        version: firstLine,
      },
    };
  }

  public async analyzeSentence(
    sentenceId: string,
    sentenceText: string
  ): Promise<SentenceMorphResult> {
    const batch = await this.analyzeSentences([{ sentenceId, text: sentenceText }]);
    if (batch.status === "unavailable") {
      return batch;
    }
    const analysis = batch.analysesBySentenceId.get(sentenceId);
    if (!analysis) {
      return {
        status: "unavailable",
        analyzerId: this.id,
        reason: `No analysis produced for sentence ${sentenceId}.`,
      };
    }
    return {
      status: "available",
      analyzer: batch.analyzer,
      analysis,
    };
  }

  public async analyzeSentences(
    sentences: ReadonlyArray<SentenceMorphInput>
  ): Promise<BatchSentenceMorphResult> {
    const availability = await this.checkAvailability();
    if (availability.status === "unavailable") {
      return availability;
    }

    const tokensBySentenceId = new Map<
      string,
      Array<{ id: string; text: string; span: { start: number; end: number } }>
    >();
    const uniqueWords: string[] = [];
    const seenWords = new Set<string>();

    for (const s of sentences) {
      const toks = tokenizeFinnishSentence(s.text);
      tokensBySentenceId.set(s.sentenceId, toks);
      for (const tok of toks) {
        if (!seenWords.has(tok.text)) {
          seenWords.add(tok.text);
          uniqueWords.push(tok.text);
        }
      }
    }

    let parsedReadings = new Map<string, VoikkoRawAttributes[]>();
    if (uniqueWords.length > 0) {
      const res = await this.runner({
        command: this.cliPath,
        args: ["-m"],
        stdin: `${uniqueWords.join("\n")}\n`,
        timeoutMs: this.timeoutMs,
        env: buildSanitizedSubprocessEnv(),
      });

      if (res.timedOut || res.exitCode !== 0) {
        return {
          status: "unavailable",
          analyzerId: this.id,
          reason: res.timedOut
            ? `voikkospell -m timed out after ${this.timeoutMs}ms`
            : res.stderr || `voikkospell -m failed with status ${String(res.exitCode)}`,
        };
      }

      parsedReadings = parseVoikkospellMorphOutput(res.stdout);
      // Verify at least one input word yielded a status/reading header when words were sent
      if (parsedReadings.size === 0) {
        return {
          status: "unavailable",
          analyzerId: this.id,
          reason: "voikkospell -m returned malformed or empty morphological output.",
        };
      }
    }

    const candidatesByWord = new Map<string, MorphCandidate[]>();
    for (const word of uniqueWords) {
      const rawReadings = parsedReadings.get(word) ?? [];
      let mapped = mapVoikkoReadingList(rawReadings);
      if (mapped.length === 0) {
        mapped = parseColonInflectedAbbreviation(word);
      }
      candidatesByWord.set(word, mapped);
    }

    const analysesBySentenceId = new Map<string, SentenceLinguisticAnalysis>();
    for (const s of sentences) {
      const toks = tokensBySentenceId.get(s.sentenceId) ?? [];
      const analyzedTokens: AnalyzedToken[] = [];
      for (const tok of toks) {
        if (!isValidTokenSpan(tok.span, s.text, tok.text)) {
          return {
            status: "unavailable",
            analyzerId: this.id,
            reason: `Token offset validation failed for "${tok.text}" in sentence ${s.sentenceId}.`,
          };
        }
        analyzedTokens.push({
          id: tok.id,
          text: tok.text,
          span: tok.span,
          candidates: candidatesByWord.get(tok.text) ?? [],
        });
      }
      analysesBySentenceId.set(s.sentenceId, {
        sentenceId: s.sentenceId,
        tokens: analyzedTokens,
      });
    }

    const analyzer: AnalyzerMetadata = availability.analyzer;
    return {
      status: "available",
      analyzer,
      analysesBySentenceId,
    };
  }
}
