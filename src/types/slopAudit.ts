export type SourceType = "github" | "local";

export type SlopCategory =
  | "Visual & Layout Slop"
  | "Copy & Cliché Slop"
  | "Hollow / Fake Functionality"
  | "Structural Bloat";

export type SlopSeverity = "high" | "medium" | "low";

/** Fixed budget and cost configurations */
export const SLOP_AUDIT_FIXED_BUDGET = 1;
export const SLOP_AUDIT_REQUEST_COST = 1;

export interface SlopQuotaStatus {
  limit: number;
  remainingRequests: number;
  resetAt: number;
}

export interface SnapshotFile {
  path: string;
  language: string;
  lineCount: number;
  content: string;
}

export interface ProjectSnapshot {
  repoName: string;
  sourceType: SourceType;
  branch?: string;
  totalFilesScanned: number;
  files: SnapshotFile[];
}

/** Structured payload packed upfront before calling the model */
export interface PackedRepoPayload {
  repoName: string;
  sourceType: SourceType;
  branch?: string;
  totalFiles: number;
  totalChars: number;
  files: Array<{
    path: string;
    language: string;
    lineCount: number;
    content: string;
  }>;
  collectedAt: number;
}

export interface StaticSignal {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  filePath: string;
  startLine: number;
  endLine: number;
  evidenceSnippet: string;
  ruleName: string;
  description: string;
}

export interface ConfirmedSlopFinding {
  id: string;
  category: SlopCategory;
  severity: SlopSeverity;
  confidence: number;
  exactLocation: {
    filePath: string;
    startLine: number;
    endLine: number;
    additionalLocations?: Array<{ filePath: string; startLine: number; endLine: number }>;
  };
  evidenceSnippet: string;
  whyItFeelsAiGenerated: string;
  preservationConstraint: string;
}

export interface SlopAuditReport {
  repoName: string;
  sourceType: SourceType;
  authenticityScore: number;
  totalFilesScanned: number;
  findings: ConfirmedSlopFinding[];
  summary: string;
  completedAt: number;
  /** Fixed request budget execution metadata */
  fixedBudget: number;
  requestCost: number;
  requestsSpent: number;
  singlePass: boolean;
  remainingRequests?: number;
}

export type AuditStreamEvent =
  | {
      type: "INGESTING_REPO";
      repoName: string;
      branch?: string;
      filteredFileCount: number;
    }
  | {
      type: "PACKING_UPFRONT";
      totalFiles: number;
      totalChars: number;
      fixedBudget: number;
      requestCost: number;
      remainingRequests: number;
    }
  | {
      type: "STATIC_SCAN_COMPLETE";
      signalCount: number;
    }
  | {
      type: "AGENT_THINKING";
      filesScanned: number;
      totalFiles: number;
      message: string;
    }
  | {
      type: "FINDING_CONFIRMED";
      finding: ConfirmedSlopFinding;
    }
  | {
      type: "SCAN_COMPLETE";
      report: SlopAuditReport;
    }
  | {
      type: "ERROR";
      message: string;
      code?: "INSUFFICIENT_QUOTA" | "RATE_LIMITED" | "EXECUTION_ERROR";
      remainingRequests?: number;
      requestCost?: number;
    };

export interface IngestionOptions {
  maxFiles?: number;
  githubToken?: string;
}
