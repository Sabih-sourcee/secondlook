"use client";

import {
  Check,
  Copy,
  FolderGit2,
  FolderUp,
  History,
  ScanSearch,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { runZeroAiSlopAudit } from "../engine/zeroAiSlopAgent";
import { CodeIngestionService } from "../services/githubIngestion";
import type {
  ConfirmedSlopFinding,
  SlopAuditReport,
  SlopCategory,
} from "../types/slopAudit";
import { buildFixPrompt } from "../utils/fixPromptBuilder";

type WorkspaceView = "idle" | "scanning" | "results";

const CATEGORIES: Array<"All" | SlopCategory> = [
  "All",
  "Visual & Layout Slop",
  "Copy & Cliché Slop",
  "Hollow / Fake Functionality",
  "Structural Bloat",
];

export function ZeroAiSlopWorkspace() {
  const [view, setView] = useState<WorkspaceView>("idle");
  const [repoUrl, setRepoUrl] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  const [filesScanned, setFilesScanned] = useState(0);
  const [totalFiles, setTotalFiles] = useState(0);
  const [thinkingLine, setThinkingLine] = useState("Initializing Zero AI Slop Agent...");
  const [liveFindings, setLiveFindings] = useState<ConfirmedSlopFinding[]>([]);
  const [report, setReport] = useState<SlopAuditReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<"All" | SlopCategory>("All");
  const [copied, setCopied] = useState(false);

  const folderInputRef = useRef<HTMLInputElement>(null);

  const executeAudit = async (loadSnapshot: () => Promise<Parameters<typeof runZeroAiSlopAudit>[0]>) => {
    setErrorMsg(null);
    setLiveFindings([]);
    setReport(null);
    setFilesScanned(0);
    setTotalFiles(0);
    setThinkingLine("Ingesting repository files...");
    setView("scanning");

    try {
      const snapshot = await loadSnapshot();
      for await (const event of runZeroAiSlopAudit(snapshot)) {
        if (event.type === "INGESTING_REPO") {
          setTotalFiles(event.filteredFileCount);
          setThinkingLine(`Loaded ${event.filteredFileCount} high-signal files from ${event.repoName}`);
        } else if (event.type === "PACKING_UPFRONT") {
          setThinkingLine(
            `Packed ${event.totalFiles} files upfront (${event.totalChars} chars). Fixed Budget: ${event.fixedBudget} request (Remaining Quota: ${event.remainingRequests})`
          );
        } else if (event.type === "STATIC_SCAN_COMPLETE") {
          setThinkingLine(`Extracted ${event.signalCount} deterministic slop signals. Starting single-pass audit...`);
        } else if (event.type === "AGENT_THINKING") {
          setFilesScanned(event.filesScanned);
          setTotalFiles(event.totalFiles);
          setThinkingLine(event.message);
        } else if (event.type === "FINDING_CONFIRMED") {
          setLiveFindings((prev) => [...prev, event.finding]);
        } else if (event.type === "SCAN_COMPLETE") {
          setReport(event.report);
          setView("results");
        } else if (event.type === "ERROR") {
          setErrorMsg(event.message);
          setView("idle");
          return;
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Audit failed.");
      setView("idle");
    }
  };

  const handleGitHubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim()) return;
    void executeAudit(() =>
      CodeIngestionService.ingestGitHubRepo(repoUrl, {
        ...(githubToken.trim() ? { githubToken: githubToken.trim() } : {}),
      })
    );
  };

  const handleFolderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    void executeAudit(() => CodeIngestionService.ingestLocalFiles(list));
    e.target.value = "";
  };

  const handleCopyFixPrompt = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(buildFixPrompt(report));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const filteredFindings =
    report?.findings.filter((f) => activeCategory === "All" || f.category === activeCategory) ?? [];

  return (
    <div className="flex min-h-screen bg-[#050507] text-zinc-100">
      {/* Collapsed Left Icon Rail */}
      <aside className="flex w-14 shrink-0 flex-col items-center gap-4 border-r border-[#1F242D] bg-[#0E1116] py-5">
        <button
          type="button"
          onClick={() => setView("idle")}
          title="New Audit"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00E5A0]/15 text-[#00E5A0]"
        >
          <FolderGit2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => report && setView("results")}
          title="Latest Report"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#1F242D] hover:text-zinc-100"
        >
          <History className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowSettings((s) => !s)}
          title="Filters & Rules"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#1F242D] hover:text-zinc-100"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowSettings((s) => !s)}
          title="Settings"
          className="mt-auto flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#1F242D] hover:text-zinc-100"
        >
          <Settings className="h-4 w-4" />
        </button>
      </aside>

      {/* Main Canvas */}
      <main className="relative flex flex-1 flex-col p-6">
        {showSettings && (
          <div className="mb-6 rounded-xl border border-[#1F242D] bg-[#0E1116] p-4">
            <label className="block text-xs font-medium text-zinc-400">
              Optional GitHub Personal Access Token (for higher rate limits)
              <input
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_..."
                className="mt-1.5 w-full rounded-lg border border-[#1F242D] bg-[#050507] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#00E5A0]"
              />
            </label>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* IDLE STATE */}
        {view === "idle" && (
          <div className="flex flex-1 flex-col items-center justify-end pb-10">
            <div className="my-auto text-center">
              <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#1F242D] bg-[#0E1116] px-3 py-1 text-xs text-[#00E5A0]">
                <Sparkles className="h-3.5 w-3.5" />
                Zero AI Slop Engine
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
                Detect templated UI &amp; hollow code
              </h1>
              <p className="mt-2 max-w-md text-sm text-zinc-400">
                Paste a public GitHub repository URL or upload a local project folder.
              </p>
            </div>

            <form
              onSubmit={handleGitHubSubmit}
              className="flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-[#1F242D] bg-[#0E1116] p-3 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="flex-1 bg-transparent px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
              />
              <div className="flex items-center gap-2">
                <input
                  ref={folderInputRef}
                  type="file"
                  multiple
                  onChange={handleFolderUpload}
                  className="hidden"
                  {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
                />
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F242D] bg-[#050507] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600"
                >
                  <FolderUp className="h-3.5 w-3.5" />
                  Folder
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5A0] px-4 py-2 text-xs font-semibold text-[#050507] hover:opacity-90"
                >
                  <ScanSearch className="h-3.5 w-3.5" />
                  Audit
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ACTIVE SINGLE-AGENT SCANNING STATE */}
        {view === "scanning" && (
          <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="flex flex-col justify-center rounded-2xl border border-[#1F242D] bg-[#0E1116] p-6 lg:col-span-7">
              <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-[#00E5A0]/30 bg-[#00E5A0]/10 px-3 py-1 text-xs font-medium text-[#00E5A0]">
                <ScanSearch className="h-3.5 w-3.5" />
                Slop Agent: Scanning...
              </div>

              <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                <span>Progress</span>
                <span>
                  {filesScanned} / {totalFiles} files
                </span>
              </div>
              <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-[#050507]">
                <div
                  className="h-full bg-[#00E5A0] transition-all duration-300"
                  style={{ width: `${totalFiles ? Math.round((filesScanned / totalFiles) * 100) : 10}%` }}
                />
              </div>

              <p className="rounded-xl border border-[#1F242D] bg-[#050507] px-4 py-3 text-sm text-zinc-300">
                {thinkingLine}
              </p>
            </section>

            <aside className="flex flex-col rounded-2xl border border-[#1F242D] bg-[#0E1116] p-5 lg:col-span-5">
              <h2 className="mb-3 text-sm font-semibold text-zinc-200">
                Confirmed Findings ({liveFindings.length})
              </h2>
              <div className="flex-1 space-y-3 overflow-y-auto">
                {liveFindings.map((f) => (
                  <SlopFindingCard key={f.id} finding={f} />
                ))}
              </div>
            </aside>
          </div>
        )}

        {/* COMPLETED RESULTS STATE */}
        {view === "results" && report && (
          <div className="flex flex-1 flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1F242D] bg-[#0E1116] p-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-zinc-400">{report.repoName}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      report.findings.length === 0
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                        : report.findings.some((f) => f.severity === "high")
                        ? "border-rose-500/30 bg-rose-500/15 text-rose-400"
                        : "border-amber-500/30 bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        report.findings.length === 0
                          ? "bg-emerald-400"
                          : report.findings.some((f) => f.severity === "high")
                          ? "bg-rose-400"
                          : "bg-amber-400"
                      }`}
                    />
                    {report.findings.length === 0
                      ? "Authentic"
                      : report.findings.some((f) => f.severity === "high")
                      ? "Heavy Slop"
                      : "Needs Attention"}
                  </span>
                  <span className="text-sm text-zinc-400">
                    {report.findings.length} confirmed findings across {report.totalFilesScanned} files
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyFixPrompt}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00E5A0] px-4 py-2.5 text-xs font-semibold text-[#050507] hover:opacity-90"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied Fix Prompt" : "Copy Fix Prompt"}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${
                    activeCategory === cat
                      ? "border-[#00E5A0] bg-[#00E5A0]/15 text-[#00E5A0]"
                      : "border-[#1F242D] bg-[#0E1116] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredFindings.map((f) => (
                <SlopFindingCard key={f.id} finding={f} />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function SlopFindingCard({ finding }: { finding: ConfirmedSlopFinding }) {
  return (
    <div className="rounded-xl border border-[#1F242D] bg-[#050507] p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-zinc-200">
          {finding.exactLocation.filePath}:{finding.exactLocation.startLine}-{finding.exactLocation.endLine}
        </span>
        <span className="shrink-0 rounded-full border border-[#1F242D] bg-[#0E1116] px-2.5 py-0.5 text-[10px] font-medium text-[#00E5A0]">
          {finding.category}
        </span>
      </div>
      <pre className="mb-2 overflow-x-auto rounded-lg border border-[#1F242D] bg-[#0E1116] p-2 text-[11px] text-zinc-300">
        {finding.evidenceSnippet}
      </pre>
      <p className="text-xs text-zinc-300">{finding.whyItFeelsAiGenerated}</p>
      <p className="mt-2 text-[11px] text-zinc-500">
        Preserve: {finding.preservationConstraint}
      </p>
    </div>
  );
}
