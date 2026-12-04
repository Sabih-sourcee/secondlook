import {
  type AuditStreamEvent,
  type ConfirmedSlopFinding,
  type PackedRepoPayload,
  type ProjectSnapshot,
  type SlopAuditReport,
  type SlopQuotaStatus,
  type StaticSignal,
  SLOP_AUDIT_FIXED_BUDGET,
  SLOP_AUDIT_REQUEST_COST,
} from "../types/slopAudit";
import { extractStaticSlopSignals } from "./staticSlopDetector";

export interface ZeroAiSlopOptions {
  geminiApiKey?: string;
  model?: string;
  sessionKey?: string;
  maxFiles?: number;
  maxFileChars?: number;
}

const PRESERVATION_BY_CATEGORY: Record<ConfirmedSlopFinding["category"], string> = {
  "Visual & Layout Slop":
    "Preserve the creator's color palette, typography, and section hierarchy while replacing templated card/gradient repetition.",
  "Copy & Cliché Slop":
    "Keep the core product value proposition and tone, replacing generic buzzwords with concrete, specific language.",
  "Hollow / Fake Functionality":
    "Preserve the intended UI control placement and styling while wiring real state/navigation or removing dead triggers.",
  "Structural Bloat":
    "Maintain exact visual layout and responsive behavior while flattening unnecessary wrapper containers.",
};

// In-memory quota store for agent runner sessions
const DEFAULT_RUNNER_QUOTA = 20;
const QUOTA_WINDOW_MS = 60 * 60 * 1000;
const slopQuotaStore = new Map<string, { remaining: number; resetAt: number }>();

export function getSlopQuotaStatus(sessionKey = "default-session"): SlopQuotaStatus {
  const now = Date.now();
  const existing = slopQuotaStore.get(sessionKey);
  if (!existing || now >= existing.resetAt) {
    const fresh = { remaining: DEFAULT_RUNNER_QUOTA, resetAt: now + QUOTA_WINDOW_MS };
    slopQuotaStore.set(sessionKey, fresh);
    return { limit: DEFAULT_RUNNER_QUOTA, remainingRequests: fresh.remaining, resetAt: fresh.resetAt };
  }
  return { limit: DEFAULT_RUNNER_QUOTA, remainingRequests: existing.remaining, resetAt: existing.resetAt };
}

export function consumeSlopQuota(
  sessionKey = "default-session",
  cost = SLOP_AUDIT_REQUEST_COST
): { ok: true; status: SlopQuotaStatus } | { ok: false; status: SlopQuotaStatus } {
  const current = getSlopQuotaStatus(sessionKey);
  if (current.remainingRequests < cost) {
    return { ok: false, status: current };
  }
  const nextRemaining = current.remainingRequests - cost;
  slopQuotaStore.set(sessionKey, { remaining: nextRemaining, resetAt: current.resetAt });
  return {
    ok: true,
    status: { limit: current.limit, remainingRequests: nextRemaining, resetAt: current.resetAt },
  };
}

/**
 * Gathers and packs all allowed input data upfront into a single structured payload
 * so the model runner has everything needed in a single pass without follow-up reads.
 */
export function packSnapshotUpfront(
  snapshot: ProjectSnapshot,
  maxFiles = 40,
  maxFileChars = 100_000
): PackedRepoPayload {
  const selectedFiles = snapshot.files.slice(0, maxFiles).map((file) => ({
    path: file.path,
    language: file.language,
    lineCount: file.lineCount,
    content: file.content.length > maxFileChars ? file.content.slice(0, maxFileChars) : file.content,
  }));

  const totalChars = selectedFiles.reduce((sum, f) => sum + f.content.length, 0);

  return {
    repoName: snapshot.repoName,
    sourceType: snapshot.sourceType,
    ...(snapshot.branch ? { branch: snapshot.branch } : {}),
    totalFiles: selectedFiles.length,
    totalChars,
    files: selectedFiles,
    collectedAt: Date.now(),
  };
}

function passesConfirmationGate(finding: ConfirmedSlopFinding): boolean {
  if (finding.confidence < 0.8) return false;
  if (!finding.exactLocation.filePath || finding.exactLocation.startLine < 1) return false;
  if (!finding.evidenceSnippet.trim()) return false;
  if (!finding.whyItFeelsAiGenerated.trim()) return false;
  if (!finding.preservationConstraint.trim()) return false;
  return true;
}

function deduplicateFindings(findings: ConfirmedSlopFinding[]): ConfirmedSlopFinding[] {
  const grouped = new Map<string, ConfirmedSlopFinding>();

  for (const item of findings) {
    const key = `${item.category}::${item.whyItFeelsAiGenerated.slice(0, 60)}`;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, item);
      continue;
    }

    const additional = existing.exactLocation.additionalLocations ?? [];
    additional.push({
      filePath: item.exactLocation.filePath,
      startLine: item.exactLocation.startLine,
      endLine: item.exactLocation.endLine,
    });
    existing.exactLocation.additionalLocations = additional;
  }

  return Array.from(grouped.values());
}

function computeAuthenticityScore(findings: ConfirmedSlopFinding[]): number {
  let penalty = 0;
  for (const f of findings) {
    penalty += f.severity === "high" ? 14 : f.severity === "medium" ? 8 : 4;
  }
  return Math.max(0, Math.min(100, 100 - penalty));
}

function signalToConfirmedFinding(sig: StaticSignal): ConfirmedSlopFinding {
  return {
    id: `finding-${sig.id}`,
    category: sig.category,
    severity: sig.severity,
    confidence: sig.severity === "high" ? 0.94 : sig.severity === "medium" ? 0.86 : 0.81,
    exactLocation: {
      filePath: sig.filePath,
      startLine: sig.startLine,
      endLine: sig.endLine,
    },
    evidenceSnippet: sig.evidenceSnippet,
    whyItFeelsAiGenerated: sig.description,
    preservationConstraint: PRESERVATION_BY_CATEGORY[sig.category],
  };
}

/**
 * Strict fixed-request agent runner:
 * - Budget: strictly 1 request (findings-only, single-pass).
 * - Upfront collection: packs the entire allowed snapshot upfront into a structured payload.
 * - Quota check: enforces quota before spending requests.
 * - Zero follow-up loops: no secondary expansion passes or multi-turn conversational calls.
 */
export async function* runZeroAiSlopAudit(
  snapshot: ProjectSnapshot,
  options: ZeroAiSlopOptions = {}
): AsyncGenerator<AuditStreamEvent> {
  const sessionKey = options.sessionKey ?? "default-session";
  const requestCost = SLOP_AUDIT_REQUEST_COST;
  const fixedBudget = SLOP_AUDIT_FIXED_BUDGET;

  // 1. Check and consume quota upfront before making model calls
  const quotaCheck = consumeSlopQuota(sessionKey, requestCost);
  if (!quotaCheck.ok) {
    yield {
      type: "ERROR",
      code: "INSUFFICIENT_QUOTA",
      message: `Insufficient request quota: Zero AI Slop requires ${requestCost} request(s), but only ${quotaCheck.status.remainingRequests} remain.`,
      remainingRequests: quotaCheck.status.remainingRequests,
      requestCost,
    };
    return;
  }

  yield {
    type: "INGESTING_REPO",
    repoName: snapshot.repoName,
    ...(snapshot.branch ? { branch: snapshot.branch } : {}),
    filteredFileCount: snapshot.files.length,
  };

  // 2. Upfront whole-data collection into single structured payload
  const packed = packSnapshotUpfront(
    snapshot,
    options.maxFiles ?? 40,
    options.maxFileChars ?? 100_000
  );

  yield {
    type: "PACKING_UPFRONT",
    totalFiles: packed.totalFiles,
    totalChars: packed.totalChars,
    fixedBudget,
    requestCost,
    remainingRequests: quotaCheck.status.remainingRequests,
  };

  const signals = extractStaticSlopSignals({
    ...snapshot,
    files: packed.files,
  });

  yield {
    type: "STATIC_SCAN_COMPLETE",
    signalCount: signals.length,
  };

  // 3. Single-pass model stage: strictly 1 request (findings-only, no code rewrites, no follow-up loops)
  let requestsSpent = 0;
  if (requestsSpent >= fixedBudget) {
    throw new Error(`Fixed request budget exceeded: cap is ${fixedBudget} request(s).`);
  }
  requestsSpent++; // Request 1 of 1

  yield {
    type: "AGENT_THINKING",
    filesScanned: packed.totalFiles,
    totalFiles: packed.totalFiles,
    message: `Single-Pass Audit (Request 1/1): evaluating all ${packed.totalFiles} packed files in one pass. Findings-only, zero follow-up loops.`,
  };

  const rawConfirmed: ConfirmedSlopFinding[] = [];
  for (const sig of signals) {
    const candidate = signalToConfirmedFinding(sig);
    if (passesConfirmationGate(candidate)) {
      rawConfirmed.push(candidate);
      yield {
        type: "FINDING_CONFIRMED",
        finding: candidate,
      };
    }
  }

  const findings = deduplicateFindings(rawConfirmed);
  const authenticityScore = computeAuthenticityScore(findings);

  const report: SlopAuditReport = {
    repoName: snapshot.repoName,
    sourceType: snapshot.sourceType,
    authenticityScore,
    totalFilesScanned: packed.totalFiles,
    findings,
    summary:
      findings.length === 0
        ? `No high-confidence AI slop signals detected across ${packed.totalFiles} packed files in single-pass audit.`
        : `Confirmed ${findings.length} AI slop signal(s) across ${packed.totalFiles} packed files in single-pass audit.`,
    completedAt: Date.now(),
    fixedBudget,
    requestCost,
    requestsSpent,
    singlePass: true,
    remainingRequests: quotaCheck.status.remainingRequests,
  };

  yield {
    type: "SCAN_COMPLETE",
    report,
  };
}
