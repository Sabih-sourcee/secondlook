import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type {
  CodeLine,
  DebateMessage,
  Finding,
  ScanEvent,
  ScanFilePayload,
  Severity,
} from "./types";

export type FinderCandidate = {
  id: string;
  file: string;
  line: number;
  title: string;
  severity: Severity;
  finderMessage: string;
};

type CheckerOutput = {
  verdict: "CONFIRMED" | "FALSE_ALARM";
  checkerMessage: string;
  why: string;
  fixDetail: string;
  before: string;
  after: string;
};

const finderSchema: Schema = {
  type: Type.ARRAY,
  description:
    "List of potential security vulnerabilities or misconfigurations found in the batch.",
  items: {
    type: Type.OBJECT,
    properties: {
      file: {
        type: Type.STRING,
        description: "Exact relative file path from the input.",
      },
      line: {
        type: Type.INTEGER,
        description: "1-based line number of the suspicious code.",
      },
      title: {
        type: Type.STRING,
        description:
          "Short 2-4 word vulnerability label (e.g., 'SQL injection', 'Exposed API key', 'Unsafe innerHTML', 'Missing rel noopener').",
      },
      severity: {
        type: Type.STRING,
        enum: ["high", "medium", "low"],
        description: "Estimated severity if the issue is real.",
      },
      finderMessage: {
        type: Type.STRING,
        description:
          "Concise 1-2 sentence red-team observation referencing the file and line.",
      },
    },
    required: ["file", "line", "title", "severity", "finderMessage"],
  },
};

const checkerSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    verdict: {
      type: Type.STRING,
      enum: ["CONFIRMED", "FALSE_ALARM"],
      description:
        "CONFIRMED if genuinely exploitable/unsafe in full file context; FALSE_ALARM if safe, sanitized, or placeholder.",
    },
    checkerMessage: {
      type: Type.STRING,
      description:
        "Concise 1-2 sentence blue-team verification message for the live debate feed.",
    },
    why: {
      type: Type.STRING,
      description:
        "Clear 1-2 sentence explanation of why this code is unsafe (or why it is safe if FALSE_ALARM).",
    },
    fixDetail: {
      type: Type.STRING,
      description:
        "One-line summary of the defensive fix (e.g., 'Use parameterized query placeholders').",
    },
    before: {
      type: Type.STRING,
      description:
        "Exact vulnerable code snippet (1-5 lines) copied from the file.",
    },
    after: {
      type: Type.STRING,
      description:
        "Safe, defensive replacement snippet (1-5 lines) fixing the vulnerability.",
    },
  },
  required: [
    "verdict",
    "checkerMessage",
    "why",
    "fixDetail",
    "before",
    "after",
  ],
};

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function addLineNumbers(content: string): string {
  return content
    .split(/\r?\n/)
    .map((line, idx) => `${idx + 1}: ${line}`)
    .join("\n");
}

function buildCodeLines(content: string, targetLine: number): CodeLine[] {
  const rawLines = content.split(/\r?\n/);
  const safeTarget = Math.max(1, Math.min(targetLine || 1, rawLines.length));
  const start = Math.max(1, safeTarget - 5);
  const end = Math.min(rawLines.length, safeTarget + 5);

  const windowLines: CodeLine[] = [];
  for (let n = start; n <= end; n++) {
    windowLines.push({
      n,
      text: rawLines[n - 1] ?? "",
      flag: n === safeTarget,
    });
  }
  return windowLines;
}

function chunkFiles<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function runSecondLookAgents(
  files: ScanFilePayload[],
  emit: (event: ScanEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured in environment variables.",
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const startTime = Date.now();
  const fileMap = new Map(files.map((f) => [f.path, f.content]));

  // Shared context files (package.json, config, env templates) to help Checker avoid false alarms
  const contextFiles = files
    .filter((f) =>
      /(package\.json|\.env|config|middleware|next\.config|vite\.config)/i.test(
        f.path,
      ),
    )
    .slice(0, 4)
    .map((f) => `--- CONTEXT FILE: ${f.path} ---\n${f.content.slice(0, 3000)}`)
    .join("\n\n");

  const batches = chunkFiles(files, 6);
  const allCandidates: FinderCandidate[] = [];
  let scannedCount = 0;

  // STAGE 1: FINDER AGENT (Candidate Discovery)
  for (const batch of batches) {
    if (signal?.aborted) return;

    const batchPayload = batch
      .map((f) => `=== FILE: ${f.path} ===\n${addLineNumbers(f.content)}`)
      .join("\n\n");

    const finderResponse = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: `Inspect these project files and flag potential security weaknesses:\n\n${batchPayload}`,
      config: {
        systemInstruction:
          "You are Finder, a fast static-security scanner. Scan source files for potential security flaws: SQL/command injection, hardcoded API keys or secrets, missing auth checks, unsafe file uploads, XSS/dangerouslySetInnerHTML, open CORS, eval(), insecure HTTP URLs, or target='_blank' without rel='noopener noreferrer'. Flag suspicious patterns even if uncertain so Checker can verify them. Return at most 6 highest-signal candidates for this batch. Use exact file paths and 1-based line numbers.",
        responseMimeType: "application/json",
        responseSchema: finderSchema,
        temperature: 0.2,
      },
    });

    for (const file of batch) {
      scannedCount += 1;
      emit({
        type: "progress",
        scanned: scannedCount,
        total: files.length,
        currentFile: file.path,
      });
    }

    let parsed: Omit<FinderCandidate, "id">[] = [];
    try {
      if (finderResponse.text) {
        parsed = JSON.parse(finderResponse.text);
      }
    } catch {
      parsed = [];
    }

    for (const item of parsed) {
      if (!fileMap.has(item.file)) continue;
      const id = `finding-${allCandidates.length + 1}`;
      const candidate: FinderCandidate = { ...item, id };
      allCandidates.push(candidate);

      const finderMsg: DebateMessage = {
        id: `msg-finder-${id}`,
        agent: "finder",
        findingId: id,
        file: candidate.file,
        text: `${candidate.file} line ${candidate.line}: ${candidate.finderMessage}`,
        time: formatTime(),
        chip: "checking",
      };

      emit({ type: "finder_flag", message: finderMsg });
    }
  }

  // STAGE 2: CHECKER AGENT (Bounded 1-turn verification & defensive patching)
  for (const candidate of allCandidates.slice(0, 12)) {
    if (signal?.aborted) return;

    const fullFileContent = fileMap.get(candidate.file) ?? "";
    const numberedTarget = addLineNumbers(fullFileContent);

    const checkerPrompt = [
      `CANDIDATE FLAG:`,
      `- File: ${candidate.file}`,
      `- Line: ${candidate.line}`,
      `- Issue: ${candidate.title} (${candidate.severity})`,
      `- Finder Note: ${candidate.finderMessage}`,
      ``,
      `FULL TARGET FILE (${candidate.file}):`,
      numberedTarget,
      contextFiles ? `\nSUPPORTING PROJECT CONTEXT:\n${contextFiles}` : "",
    ].join("\n");

    const checkerResponse = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: checkerPrompt,
      config: {
        systemInstruction:
          "You are Checker, a senior blue-team security engineer. Verify Finder's flag against the full file and project context. Dismiss false alarms (such as values read from process.env/import.meta.env, public publishable keys, test placeholders like REPLACE_ME, or already-sanitized inputs) with verdict 'FALSE_ALARM'. Confirm genuine security weaknesses with verdict 'CONFIRMED' and provide a clean, defensive code fix in 'after'. Never output exploit payloads or attack steps.",
        responseMimeType: "application/json",
        responseSchema: checkerSchema,
        temperature: 0.1,
      },
    });

    let verdictData: CheckerOutput = {
      verdict: "FALSE_ALARM",
      checkerMessage:
        "Could not verify exploit path; dismissing as precautionary false alarm.",
      why: "No reachable unsafe data flow confirmed.",
      fixDetail: "No change required.",
      before: "",
      after: "",
    };

    try {
      if (checkerResponse.text) {
        verdictData = JSON.parse(checkerResponse.text);
      }
    } catch {
      // Keep fallback FALSE_ALARM
    }

    const isConfirmed = verdictData.verdict === "CONFIRMED";

    const checkerMsg: DebateMessage = {
      id: `msg-checker-${candidate.id}`,
      agent: "checker",
      findingId: candidate.id,
      file: candidate.file,
      text: verdictData.checkerMessage,
      time: formatTime(),
      chip: isConfirmed ? "real" : "false",
      spotlight: !isConfirmed,
    };

    const finding: Finding = {
      id: candidate.id,
      title: candidate.title,
      file: candidate.file,
      line: candidate.line,
      severity: candidate.severity,
      verdict: isConfirmed ? "confirmed" : "dismissed",
      why: verdictData.why,
      finderNote: candidate.finderMessage,
      checkerNote: verdictData.checkerMessage,
      listNote: !isConfirmed
        ? `False alarm. ${verdictData.checkerMessage}`
        : "",
      fixLabel: isConfirmed ? "Fix ready" : "Dismissed as false alarm",
      fixDetail: verdictData.fixDetail,
      before: verdictData.before,
      after: verdictData.after,
      lines: buildCodeLines(fullFileContent, candidate.line),
      applied: false,
      spotlight: !isConfirmed,
    };

    emit({ type: "checker_verdict", message: checkerMsg, finding });
  }

  emit({ type: "complete", durationMs: Date.now() - startTime });
}
