export type Severity = "high" | "medium" | "low";
export type Verdict = "confirmed" | "dismissed";
export type Screen =
  | "home"
  | "scanning"
  | "results"
  | "detail"
  | "summary"
  | "history"
  | "agents"
  | "settings"
  | "help";

export type CodeLine = { n: number; text: string; flag?: boolean };

export type Finding = {
  id: string;
  title: string;
  file: string;
  line: number;
  severity: Severity;
  verdict: Verdict;
  why: string;
  finderNote: string;
  checkerNote: string;
  listNote: string;
  fixLabel: string;
  fixDetail: string;
  before: string;
  after: string;
  lines: CodeLine[];
  applied: boolean;
  /** The false-alarm demo moment. */
  spotlight?: boolean;
};

export type Project = {
  name: string;
  path: string;
  files: string[];
  source: "demo" | "local";
  capped?: boolean;
  /** Map of relative file path -> raw UTF-8 source text for local folder scans. */
  contents?: Record<string, string>;
};

export type DebateMessage = {
  id: string;
  agent: "finder" | "checker";
  findingId: string;
  file?: string;
  text: string;
  time: string;
  chip?: "checking" | "real" | "false";
  spotlight?: boolean;
};

export type TreeNode = {
  name: string;
  path: string;
  kind: "dir" | "file";
  children?: TreeNode[];
};

export type ScanFilePayload = {
  path: string;
  content: string;
};

export type ScanEvent =
  | {
      type: "progress";
      scanned: number;
      total: number;
      currentFile: string;
      requestCost?: number;
      remainingRequests?: number;
      fixedBudget?: number;
    }
  | { type: "finder_flag"; message: DebateMessage }
  | { type: "checker_verdict"; message: DebateMessage; finding: Finding }
  | {
      type: "complete";
      durationMs: number;
      requestsSpent?: number;
      fixedBudget?: number;
      requestCost?: number;
      remainingRequests?: number;
    }
  | {
      type: "error";
      message: string;
      code?: string;
      requestCost?: number;
      remainingRequests?: number;
    };
