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
  | "about"
  | "settings";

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
