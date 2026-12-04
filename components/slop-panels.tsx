"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleStop,
  FolderOpen,
  Github,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { Finding, Project } from "@/lib/types";
import { card } from "./ui";

export type SlopLevel = "low" | "medium" | "high";

function severityBadge(severity: string) {
  if (severity === "high") {
    return "bg-red-500/15 text-red-600 dark:text-red-400";
  }
  if (severity === "medium") {
    return "bg-amber-500/15 text-amber-600 dark:text-amber-400";
  }
  return "bg-[rgb(var(--fg)/0.08)] text-[rgb(var(--fg)/0.7)]";
}

function slopLevelBadge(level: SlopLevel) {
  if (level === "high") {
    return "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30";
  }
  if (level === "medium") {
    return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
  }
  return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
}

export function SlopScanScreen({
  project,
  message,
  scanned,
  total,
  liveCount,
  liveFindings = [],
  onStop,
}: {
  project: Project | null;
  message: string;
  scanned: number;
  total: number;
  liveCount: number;
  liveFindings?: Finding[];
  onStop: () => void;
}) {
  const percent = total > 0 ? Math.min(100, Math.round((scanned / total) * 100)) : 8;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 py-6 lg:grid-cols-12">
      {/* Main Area (8 cols) */}
      <div className="flex flex-col gap-5 lg:col-span-8">
        <div className={`${card} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2836B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F2836B]">
                <Sparkles className="h-3 w-3" />
                Zero AI Slop Agent
              </span>
            </div>
            <h1 className="mt-2 truncate text-xl font-semibold text-[rgb(var(--fg))]">
              {project?.name ?? "Reading repository"}
            </h1>
            <p className="truncate text-[13px] text-[rgb(var(--fg)/0.55)]">{project?.path}</p>
          </div>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-fill)] transition hover:opacity-90"
          >
            <CircleStop className="h-4 w-4" />
            Stop scan
          </button>
        </div>

        <div className={`${card} p-6`}>
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-[rgb(var(--fg))]">
              <Loader2 className="h-4 w-4 animate-spin text-[#F2836B]" />
              {message}
            </span>
            <span className="tabular-nums text-xs font-semibold text-[rgb(var(--fg)/0.65)]">
              {scanned}/{total || "..."} files ({percent}%)
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[rgb(var(--fg)/0.08)]">
            <div
              className="h-full rounded-full bg-[#F2836B] transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-4 text-xs text-[rgb(var(--fg)/0.62)]">
            Local CSS theme check. {liveCount} finding{liveCount === 1 ? "" : "s"} so far.
          </p>
        </div>
      </div>

      {/* Right Panel (4 cols) */}
      <div className="lg:col-span-4">
        <div className={`${card} flex h-full flex-col p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[rgb(var(--fg))]">Live Findings</h2>
            <span className="rounded-full bg-[rgb(var(--fg)/0.08)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[rgb(var(--fg)/0.75)]">
              {liveFindings.length}
            </span>
          </div>

          {liveFindings.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <Loader2 className="mb-2 h-5 w-5 animate-spin text-[rgb(var(--fg)/0.35)]" />
              <p className="text-xs text-[rgb(var(--fg)/0.55)]">
                Checking CSS files for generic AI theme patterns...
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto pr-1">
              {liveFindings
                .slice()
                .reverse()
                .map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="rounded-xl border border-[rgb(var(--fg)/0.08)] bg-[rgb(var(--fg)/0.02)] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[rgb(var(--fg))]">{item.title}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${severityBadge(item.severity)}`}>
                        {item.severity}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-[rgb(var(--fg)/0.55)]">
                      {item.file}:{item.line}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[rgb(var(--fg)/0.75)]">
                      {item.why}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SlopResultsScreen({
  project,
  findings,
  summary,
  slopLevel = "low",
  scannedFilesCount,
  score = null,
  onSubmitRepo,
  onChooseFolder,
}: {
  project: Project;
  findings: Finding[];
  summary: string;
  slopLevel?: SlopLevel;
  scannedFilesCount?: number;
  score?: number | null;
  onSubmitRepo: (url: string) => void;
  onChooseFolder: () => void;
}) {
  const [repoInput, setRepoInput] = useState("");
  const fileCount = scannedFilesCount ?? project.files.length;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = repoInput.trim();
    if (!trimmed) return;
    onSubmitRepo(trimmed);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-28 pt-4">
      {/* Summary Strip */}
      <div className={`${card} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2836B]/15 px-3 py-1 text-xs font-semibold text-[#F2836B]">
            <Sparkles className="h-3.5 w-3.5" />
            Zero AI Slop
          </span>
          <h1 className="text-lg font-semibold text-[rgb(var(--fg))]">{project.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-3 py-1 text-[rgb(var(--fg)/0.75)]">
            {fileCount} {fileCount === 1 ? "file" : "files"} scanned
          </span>
          <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-3 py-1 text-[rgb(var(--fg)/0.75)]">
            {findings.length} {findings.length === 1 ? "finding" : "findings"}
          </span>
          {typeof score === "number" && (
            <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-3 py-1 font-semibold tabular-nums text-[rgb(var(--fg))]">
              Score {score}/100
            </span>
          )}
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold uppercase tracking-wide ${slopLevelBadge(slopLevel)}`}>
            {slopLevel === "high" ? (
              <ShieldAlert className="h-3.5 w-3.5" />
            ) : slopLevel === "medium" ? (
              <AlertTriangle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            Slop: {slopLevel}
          </span>
        </div>
      </div>

      {/* Main Area + Right Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Area (7 cols): Agent Reasoning Overview */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className={`${card} p-6`}>
            <h2 className="text-base font-semibold text-[rgb(var(--fg))]">Theme score</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[rgb(var(--fg)/0.8)]">
              {summary || "Single-pass UI craftsmanship audit complete."}
            </p>
          </div>
        </div>

        {/* Right Panel (5 cols): Clean Findings List */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[rgb(var(--fg))]">Findings ({findings.length})</h2>
          </div>

          {findings.length === 0 ? (
            <div className={`${card} px-5 py-8 text-center text-sm text-[rgb(var(--fg)/0.6)]`}>
              {scannedFilesCount === 0
                ? "No CSS files found to check"
                : "No generic AI theme patterns in these CSS files."}
            </div>
          ) : (
            <div className="space-y-3">
              {findings.map((item, index) => (
                <article key={item.id || index} className={`${card} px-4 py-3.5`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[rgb(var(--fg)/0.45)]">#{index + 1}</span>
                      <h3 className="text-sm font-semibold text-[rgb(var(--fg))]">{item.title}</h3>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${severityBadge(item.severity)}`}>
                      {item.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-[rgb(var(--fg)/0.55)]">
                    {item.file}:{item.line}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[rgb(var(--fg)/0.8)]">{item.why}</p>
                  {item.fixDetail && (
                    <p className="mt-2 text-xs leading-relaxed text-[rgb(var(--fg)/0.65)]">
                      <span className="font-semibold text-[rgb(var(--fg)/0.8)]">Fix: </span>
                      {item.fixDetail}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Center Input Bar */}
      <div className="fixed bottom-5 left-1/2 z-20 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 lg:left-[calc(50%+7rem)]">
        <form
          onSubmit={handleFormSubmit}
          className={`${card} flex items-center gap-2 p-2 shadow-lg backdrop-blur-md`}
        >
          <Github className="ml-2 h-4 w-4 shrink-0 text-[rgb(var(--fg)/0.45)]" />
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="Paste another GitHub repo URL for Zero AI Slop..."
            className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-[rgb(var(--fg))] placeholder:text-[rgb(var(--fg)/0.4)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onChooseFolder}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[rgb(var(--fg)/0.12)] px-3 py-1.5 text-xs font-medium text-[rgb(var(--fg)/0.75)] transition hover:bg-[rgb(var(--fg)/0.06)]"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Folder
          </button>
          <button
            type="submit"
            disabled={!repoInput.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--fill)] px-4 py-1.5 text-xs font-semibold text-[var(--on-fill)] transition hover:opacity-90 disabled:opacity-40"
          >
            Scan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
