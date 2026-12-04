import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type { QuotaStatus } from "./quota";
import type {
  CodeLine,
  DebateMessage,
  Finding,
  ScanEvent,
  ScanFilePayload,
  Severity,
} from "./types";

export const SECURITY_AUDIT_FIXED_BUDGET = 2;
export const SECURITY_AUDIT_REQUEST_COST = 2;

export type FinderCandidate = {
  id: string;
  file: string;
  line: number;
  title: string;
  severity: Severity;
  finderMessage: string;
};

type BatchCheckerItem = {
  candidateId: string;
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
    "List of potential security vulnerabilities or misconfigurations discovered across the repository in a single pass.",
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

const batchCheckerSchema: Schema = {
  type: Type.ARRAY,
  description:
    "Verification verdicts and defensive fixes for all candidate vulnerabilities evaluated in a single pass.",
  items: {
    type: Type.OBJECT,
    properties: {
      candidateId: {
        type: Type.STRING,
        description: "The exact candidate ID being evaluated.",
      },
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
          "Safe, defensive replacement snippet (1-5 lines) fixing the vulnerability without full file rewrites.",
      },
    },
    required: [
      "candidateId",
      "verdict",
      "checkerMessage",
      "why",
      "fixDetail",
      "before",
      "after",
    ],
  },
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

export interface PackedSecurityPayload {
  payload: string;
  packedFiles: ScanFilePayload[];
  totalChars: number;
}

/**
 * Requirement 2: Whole-Data Upfront Collection & Single-Pass Completion
 * Gathers and packs the allowed repository code and context into a single structured payload
 * before any model calls are triggered.
 */
export function packSecurityFilesUpfront(
  files: ScanFilePayload[],
  maxFiles = 35,
  maxTotalChars = 100_000,
): PackedSecurityPayload {
  const isHighValue = (path: string) =>
    /(package\.json|\.env|config|middleware|auth|security|api|route|server)/i.test(
      path,
    );

  const sorted = [...files].sort((a, b) => {
    const aVal = isHighValue(a.path) ? 1 : 0;
    const bVal = isHighValue(b.path) ? 1 : 0;
    return bVal - aVal;
  });

  const packedFiles: ScanFilePayload[] = [];
  let totalChars = 0;

  for (const file of sorted) {
    if (packedFiles.length >= maxFiles) break;
    const fileChars = file.content.length;
    if (totalChars + fileChars > maxTotalChars && packedFiles.length > 0) {
      continue;
    }
    packedFiles.push(file);
    totalChars += fileChars;
  }

  const payload = packedFiles
    .map((f) => `=== FILE: ${f.path} ===\n${addLineNumbers(f.content)}`)
    .join("\n\n");

  return { payload, packedFiles, totalChars };
}

/**
 * Requirement 1: Fixed Request Budget Per Run (Strict 2 Requests for Security Audit)
 * Requirement 2: Upfront Packed Data & Single-Pass Completion
 * Requirement 3: Feature Cost & Quota Validation
 */
export async function runSecondLookAgents(
  files: ScanFilePayload[],
  emit: (event: ScanEvent) => void,
  signal?: AbortSignal,
  quotaStatus?: QuotaStatus,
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

  // Whole-data upfront collection
  const packed = packSecurityFilesUpfront(files);

  emit({
    type: "progress",
    scanned: packed.packedFiles.length,
    total: files.length,
    currentFile: "Upfront packed repository payload",
    requestCost: SECURITY_AUDIT_REQUEST_COST,
    remainingRequests: quotaStatus?.remainingRequests,
    fixedBudget: SECURITY_AUDIT_FIXED_BUDGET,
  });

  if (signal?.aborted) return;

  // =========================================================================
  // STAGE 1: FINDER AGENT (Fixed Request 1 of 2 - Single Pass Candidate Discovery)
  // =========================================================================
  const finderResponse = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: `Inspect this repository code and flag potential security weaknesses in a single pass:\n\n${packed.payload}`,
    config: {
      systemInstruction:
        "You are Finder, a fast static-security scanner. You have the entire repository packed upfront. Scan source files for potential security flaws: SQL/command injection, hardcoded API keys or secrets, missing auth checks, unsafe file uploads, XSS/dangerouslySetInnerHTML, open CORS, eval(), insecure HTTP URLs, or target='_blank' without rel='noopener noreferrer'. Flag suspicious patterns even if uncertain so Checker can verify them. Return at most 10 highest-signal candidates in this single response. Use exact file paths and 1-based line numbers.",
      responseMimeType: "application/json",
      responseSchema: finderSchema,
      temperature: 0.2,
    },
  });

  let rawCandidates: Omit<FinderCandidate, "id">[] = [];
  try {
    if (finderResponse.text) {
      rawCandidates = JSON.parse(finderResponse.text);
    }
  } catch {
    rawCandidates = [];
  }

  const candidates: FinderCandidate[] = [];
  for (const item of rawCandidates) {
    if (!fileMap.has(item.file)) continue;
    const id = `finding-${candidates.length + 1}`;
    const candidate: FinderCandidate = { ...item, id };
    candidates.push(candidate);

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

  // If no candidates found, complete immediately without wasting request budget
  if (!candidates.length || signal?.aborted) {
    emit({
      type: "complete",
      durationMs: Date.now() - startTime,
      requestsSpent: 1,
      fixedBudget: SECURITY_AUDIT_FIXED_BUDGET,
      requestCost: SECURITY_AUDIT_REQUEST_COST,
      remainingRequests: quotaStatus?.remainingRequests,
    });
    return;
  }

  // =========================================================================
  // STAGE 2: CHECKER AGENT (Fixed Request 2 of 2 - Single Pass Verification & Patching)
  // Evaluates ALL candidate flags in one single request; never loops per candidate!
  // =========================================================================
  const candidatesSummary = candidates
    .map(
      (c) =>
        `[Candidate ID: ${c.id}]\nFile: ${c.file} (Line ${c.line})\nIssue: ${c.title} (${c.severity})\nFinder observation: ${c.finderMessage}`,
    )
    .join("\n\n");

  const checkerPrompt = `Verify the following candidate flags against the repository in a single pass:\n\n${candidatesSummary}\n\n=== REPOSITORY SOURCE CODE ===\n${packed.payload}`;

  const checkerResponse = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: checkerPrompt,
    config: {
      systemInstruction:
        "You are Checker, a senior blue-team security engineer. Verify all candidate flags in a single pass against the full project context. Dismiss false alarms (such as values read from process.env/import.meta.env, public publishable keys, test placeholders, or already-sanitized inputs) with verdict 'FALSE_ALARM'. Confirm genuine security weaknesses with verdict 'CONFIRMED' and provide a clean, defensive code fix in 'after' (1-5 lines, findings-only, no full file rewrites). Never output exploit payloads or attack steps.",
      responseMimeType: "application/json",
      responseSchema: batchCheckerSchema,
      temperature: 0.1,
    },
  });

  let verdicts: BatchCheckerItem[] = [];
  try {
    if (checkerResponse.text) {
      verdicts = JSON.parse(checkerResponse.text);
    }
  } catch {
    verdicts = [];
  }

  const verdictMap = new Map(verdicts.map((v) => [v.candidateId, v]));

  for (const candidate of candidates) {
    const verdictData = verdictMap.get(candidate.id) ?? {
      candidateId: candidate.id,
      verdict: "FALSE_ALARM" as const,
      checkerMessage:
        "Could not confirm vulnerability; dismissing as precautionary false alarm.",
      why: "No reachable unsafe data flow confirmed.",
      fixDetail: "No change required.",
      before: "",
      after: "",
    };

    const isConfirmed = verdictData.verdict === "CONFIRMED";
    const fullFileContent = fileMap.get(candidate.file) ?? "";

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

  // Exact 2 requests spent completion
  emit({
    type: "complete",
    durationMs: Date.now() - startTime,
    requestsSpent: 2,
    fixedBudget: SECURITY_AUDIT_FIXED_BUDGET,
    requestCost: SECURITY_AUDIT_REQUEST_COST,
    remainingRequests: quotaStatus?.remainingRequests,
  });
}
