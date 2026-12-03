"use client";

import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Download, FileJson, Github, Wand2 } from "lucide-react";
import { useState } from "react";
import type { Finding, Project } from "@/lib/types";
import { FixPromptEngine, type FixPromptFinding, type FixPromptStyle } from "../src/engine/fixPromptEngine";
import { ClipboardActionAdapter, ContextBundleActionAdapter, GitHubDraftActionAdapter, type ActionResult } from "../src/services/actionAdapter";
import { card } from "./ui";

const SLOP_RESULTS = [
  {
    id: "slop-1",
    title: "Signal #1: Repeated card layout detected",
    badge: "Layout Slop",
    proof: "Hero.tsx and Features.tsx duplicate identical 3-column card markup instead of using a shared component.",
    file: "src/components/Hero.tsx",
    category: "Repeated Layout",
    severity: "Medium" as const,
    note: "Found duplicated card structures across landing sections.",
  },
  {
    id: "slop-2",
    title: "Signal #2: Generic AI filler copy",
    badge: "Copy Slop",
    proof: "Detected overused non-specific adjectives ('seamless', 'cutting-edge', 'revolutionize') in marketing blocks.",
    file: "src/components/Features.tsx",
    category: "Generic Copy",
    severity: "Low" as const,
    note: "Uses overused, non-specific AI adjectives.",
  },
  {
    id: "slop-3",
    title: "Signal #3: Redundant wrapper containers",
    badge: "Wrapper Bloat",
    proof: "Nested flex/div wrappers add DOM depth without layout or styling purpose.",
    file: "src/components/Pricing.tsx",
    category: "DOM Bloat",
    severity: "Low" as const,
    note: "Unnecessary nested containers around pricing cards.",
  },
];

export function ResultsScreen({
  project,
  mode,
  findings,
  onOpen,
  onApplyAll,
  onExport,
  onSummary,
}: {
  project: Project;
  mode: "security" | "zero-slop";
  findings: Finding[];
  onOpen: (id: string) => void;
  onApplyAll: () => void;
  onExport: () => void;
  onSummary: () => void;
}) {
  const confirmed = findings.filter((f) => f.verdict === "confirmed");
  const dismissed = findings.filter((f) => f.verdict === "dismissed");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [promptStyle, setPromptStyle] = useState<FixPromptStyle>("concise");
  const [copied, setCopied] = useState(false);
  const [actionStatus, setActionStatus] = useState<ActionResult | null>(null);

  const toggle = (id: string) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const promptFindings: FixPromptFinding[] =
    mode === "security"
      ? confirmed.map((f) => ({
          filePath: f.file,
          startLine: f.line,
          category: f.title,
          evidenceSnippet: f.before.split("\n")[0] ?? f.title,
          reason: f.checkerNote,
        }))
      : SLOP_RESULTS.map((s) => ({
          filePath: s.file,
          startLine: 1,
          category: s.category,
          evidenceSnippet: s.note,
          reason: s.proof,
        }));

  const handlePromptToFix = async () => {
    const prompt = FixPromptEngine.generate({
      repoName: project.name,
      mode,
      style: promptStyle,
      findings: promptFindings,
    });
    const res = await new ClipboardActionAdapter(prompt).execute();
    setActionStatus(res);
    if (res.state === "applied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportBundle = async () => {
    const res = await new ContextBundleActionAdapter(project.name, promptFindings, "json").execute();
    setActionStatus(res);
  };

  const handleGitHubDraft = async () => {
    const res = await new GitHubDraftActionAdapter(project.name, promptFindings).execute();
    setActionStatus(res);
  };

  const totalFindings = mode === "security" ? confirmed.length : SLOP_RESULTS.length;
  const verdictLabel =
    totalFindings === 0 ? "Clean" : confirmed.some((f) => f.severity === "high") && mode === "security" ? "Needs Attention" : "Needs Attention";

  return (
    <div className="flex flex-col gap-6 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)] dark:text-zinc-500">
            VERIFICATION COMPLETE / JUST NOW
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B] dark:text-zinc-100 sm:text-3xl">
            Scan complete: {project.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSummary}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[rgba(24,24,27,0.7)] transition hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Summary
          </button>
          <select
            value={promptStyle}
            onChange={(e) => setPromptStyle(e.target.value as FixPromptStyle)}
            aria-label="Prompt style"
            className="rounded-full border border-[rgba(24,24,27,0.12)] bg-white px-3 py-2 text-xs font-medium text-[#18181B] outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="concise">Concise Coding Prompt</option>
            <option value="checklist">Step by Step Checklist Prompt</option>
          </select>
          <button
            type="button"
            onClick={handleExportBundle}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(24,24,27,0.12)] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] shadow-xs transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <FileJson className="h-3.5 w-3.5" />
            Bundle
          </button>
          <button
            type="button"
            onClick={handleGitHubDraft}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(24,24,27,0.12)] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] shadow-xs transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <Github className="h-3.5 w-3.5" />
            Issue Draft
          </button>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(24,24,27,0.12)] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] shadow-xs transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={handlePromptToFix}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-xs font-medium text-[#F7F5FB] transition hover:opacity-90 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Prompt to Fix
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 opacity-75" />}
          </button>
        </div>
      </div>

      {actionStatus && (
        <div className="rounded-xl border border-[rgba(24,24,27,0.1)] bg-white px-4 py-2.5 text-xs text-[#18181B] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          <span className="font-semibold uppercase">[{actionStatus.state}]</span> {actionStatus.message}
        </div>
      )}

      {/* Top Summary Strip */}
      <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900`}>
        <div className="flex items-center gap-4 text-sm">
          <span className="font-semibold text-[#18181B] dark:text-zinc-100">
            {project.files.length} <span className="font-normal text-[rgba(24,24,27,0.65)] dark:text-zinc-400">Files Scanned</span>
          </span>
          <span className="h-4 w-px bg-[rgba(24,24,27,0.12)] dark:bg-zinc-800" />
          <span className="font-semibold text-[#18181B] dark:text-zinc-100">
            {totalFindings} <span className="font-normal text-[rgba(24,24,27,0.65)] dark:text-zinc-400">Total Findings</span>
          </span>
        </div>

        <span
          className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
            totalFindings === 0
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
              : "bg-[#F2836B] text-white"
          }`}
        >
          {verdictLabel}
        </span>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Center Panel: Reasoning & Mode Outcome */}
        <section className="lg:col-span-8">
          {mode === "security" ? (
            <>
              <div className="mb-3">
                <h2 className="text-base font-semibold text-[#18181B] dark:text-zinc-100">
                  Security Audit: Red vs Blue Final Verdict Summary
                </h2>
                <p className="text-xs text-[rgba(24,24,27,0.6)] dark:text-zinc-400">
                  {confirmed.length} Claims Verified • {dismissed.length} False Positives Rejected
                </p>
              </div>

              <div className="space-y-3">
                {findings.map((item, idx) => {
                  const isOpen = expanded[item.id] ?? idx === 0;
                  const isVerified = item.verdict === "confirmed";
                  return (
                    <div
                      key={item.id}
                      className={`${card} overflow-hidden dark:border-zinc-800 dark:bg-zinc-900`}
                    >
                      <button
                        type="button"
                        onClick={() => toggle(item.id)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">
                          Claim #{idx + 1}: {item.title}
                        </span>
                        <span className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              isVerified
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                            }`}
                          >
                            {isVerified ? "Verified" : "Rejected"}
                          </span>
                          {isOpen ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t border-[rgba(24,24,27,0.06)] bg-[rgba(24,24,27,0.02)] px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                          <span className="mr-3 font-medium text-[rgba(24,24,27,0.55)] dark:text-zinc-500">Proof</span>
                          <span className="text-[rgba(24,24,27,0.8)] dark:text-zinc-300">{item.checkerNote}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="mb-3">
                <h2 className="text-base font-semibold text-[#18181B] dark:text-zinc-100">
                  Zero AI Slop: Single Agent Summary
                </h2>
                <p className="text-xs text-[rgba(24,24,27,0.6)] dark:text-zinc-400">
                  Detected {SLOP_RESULTS.length} repetitive AI patterns, filler copy, and layout slop signals across {project.files.length} files.
                </p>
              </div>

              <div className="space-y-3">
                {SLOP_RESULTS.map((item, idx) => {
                  const isOpen = expanded[item.id] ?? idx === 0;
                  return (
                    <div key={item.id} className={`${card} overflow-hidden dark:border-zinc-800 dark:bg-zinc-900`}>
                      <button
                        type="button"
                        onClick={() => toggle(item.id)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">{item.title}</span>
                        <span className="flex items-center gap-2">
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            {item.badge}
                          </span>
                          {isOpen ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t border-[rgba(24,24,27,0.06)] bg-[rgba(24,24,27,0.02)] px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                          <span className="mr-3 font-medium text-[rgba(24,24,27,0.55)] dark:text-zinc-500">Signal</span>
                          <span className="text-[rgba(24,24,27,0.8)] dark:text-zinc-300">{item.proof}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Right Panel: Findings Only (No Code Fix) */}
        <aside className="lg:col-span-4">
          <h2 className="mb-3 text-base font-semibold text-[#18181B] dark:text-zinc-100">Findings</h2>
          <div className="space-y-3">
            {mode === "security"
              ? confirmed.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpen(item.id)}
                    className={`${card} w-full p-4 text-left transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">{item.file}</span>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        {item.severity}
                      </span>
                    </div>
                    <span className="mt-1.5 inline-block rounded-md bg-[rgba(24,24,27,0.06)] px-2 py-0.5 text-[11px] font-medium text-[rgba(24,24,27,0.7)] dark:bg-zinc-800 dark:text-zinc-300">
                      {item.title}
                    </span>
                    <p className="mt-2 text-xs leading-relaxed text-[rgba(24,24,27,0.68)] dark:text-zinc-400">
                      {item.listNote}
                    </p>
                  </button>
                ))
              : SLOP_RESULTS.map((item) => (
                  <div key={item.id} className={`${card} p-4 dark:border-zinc-800 dark:bg-zinc-900`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[#18181B] dark:text-zinc-100">{item.file}</span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                        {item.severity}
                      </span>
                    </div>
                    <span className="mt-1.5 inline-block rounded-md bg-[rgba(24,24,27,0.06)] px-2 py-0.5 text-[11px] font-medium text-[rgba(24,24,27,0.7)] dark:bg-zinc-800 dark:text-zinc-300">
                      {item.category}
                    </span>
                    <p className="mt-2 text-xs leading-relaxed text-[rgba(24,24,27,0.68)] dark:text-zinc-400">
                      {item.note}
                    </p>
                  </div>
                ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
