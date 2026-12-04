"use client";

import {
  ChevronDown,
  ChevronUp,
  Download,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import type { ScanMode } from "@/lib/prefs";
import type { Finding, Project } from "@/lib/types";
import { computeStatusVerdict } from "@/lib/verdict";
import { card } from "./ui";
import { FixPromptModal } from "./fix-prompt-modal";

export function ResultsScreen({
  project,
  findings,
  mode = "security",
  durationLabel,
  summaryText,
  geminiApiKey,
  onOpen,
  onExport,
  onSummary,
}: {
  project: Project;
  findings: Finding[];
  mode?: ScanMode;
  durationLabel?: string;
  summaryText?: string;
  geminiApiKey?: string;
  onOpen?: (id: string) => void;
  onExport: () => void;
  onSummary: () => void;
}) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [isPromptModalOpen, setIsPromptModalOpen] = useState(false);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const statusVerdict = computeStatusVerdict(findings, mode);

  const confirmedFindings = findings.filter((f) => f.verdict !== "dismissed");
  const dismissedFindings = findings.filter((f) => f.verdict === "dismissed");

  return (
    <div className="flex flex-col gap-6 py-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
            Verification complete <span className="px-1">/</span>{" "}
            {durationLabel ?? (project.source === "demo" ? "2m 14s" : "just now")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[rgb(var(--fg))] sm:text-3xl">
            Scan complete: {project.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSummary}
            className="rounded-full px-4 py-2 text-sm font-medium text-[rgb(var(--fg)/0.65)] transition hover:text-[rgb(var(--fg))]"
          >
            Summary
          </button>

          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--fg)/0.12)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[rgb(var(--fg))] shadow-sm transition hover:bg-[rgb(var(--fg)/0.04)]"
          >
            <Download className="h-4 w-4" />
            Export report
          </button>

          <button
            type="button"
            onClick={() => setIsPromptModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-5 py-2 text-sm font-semibold text-[var(--on-fill)] shadow transition hover:opacity-90"
          >
            <Wand2 className="h-4 w-4 text-[#F2836B]" />
            Prompt for fix
          </button>
        </div>
      </div>

      {/* Top Summary Strip */}
      <div className={`${card} flex flex-wrap items-center justify-between gap-4 px-6 py-3.5`}>
        <div className="flex items-center gap-6 text-sm font-semibold text-[rgb(var(--fg))]">
          <span>{project.files.length} Files Scanned</span>
          <span className="text-[rgb(var(--fg)/0.25)]">|</span>
          <span>{findings.length} Total Findings</span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusVerdict.pillClasses}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusVerdict.dotClass}`} />
            {statusVerdict.label}
          </span>
        </div>
      </div>

      {/* Main Two-Column Body */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left / Center Panel (Reasoning & Mode Outcome) */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          <div>
            <h2 className="text-base font-bold text-[rgb(var(--fg))]">
              {mode === "zero-slop"
                ? "Find AI Slop: Single Agent Verdict Summary"
                : "Security Audit: Red vs Blue Final Verdict Summary"}
            </h2>
            <p className="mt-0.5 text-xs text-[rgb(var(--fg)/0.6)]">
              {mode === "zero-slop"
                ? `${confirmedFindings.length} AI Slop Signals Confirmed • All Key Pages Audited`
                : `${confirmedFindings.length} Claims Verified • ${dismissedFindings.length} False Positives Rejected`}
            </p>
          </div>

          {/* Color-Coded Verdict Remark Banner */}
          <div
            className={`flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${statusVerdict.pillClasses}`}
          >
            {statusVerdict.level === "green" ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : statusVerdict.level === "yellow" ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            )}
            <div>
              <span className="font-semibold">{statusVerdict.label} Remark: </span>
              {statusVerdict.remark}
            </div>
          </div>

          {summaryText && (
            <p className="text-xs text-[rgb(var(--fg)/0.65)]">{summaryText}</p>
          )}

          {/* List of Claims / Signals */}
          <div className="flex flex-col gap-3">
            {findings.length === 0 ? (
              <div className={`${card} p-6 text-center text-xs text-[rgb(var(--fg)/0.55)]`}>
                No findings or suspicious signals detected. All inspected files passed cleanly.
              </div>
            ) : (
              findings.map((item, idx) => {
                const isExpanded = expandedIds[item.id] ?? true;
                const isReal = item.verdict === "confirmed";
                return (
                  <div
                    key={item.id || idx}
                    className={`${card} overflow-hidden transition-all`}
                  >
                    {/* Header Row */}
                    <div
                      className="flex cursor-pointer items-center justify-between px-5 py-3.5 transition hover:bg-[rgb(var(--fg)/0.02)]"
                      onClick={() => toggleExpand(item.id)}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-[rgb(var(--fg))]">
                          {mode === "zero-slop" ? "Signal" : "Claim"} #{idx + 1}: {item.title}{" "}
                          {isReal ? "verified" : "reviewed"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isReal
                              ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                              : "bg-[rgb(var(--fg)/0.08)] text-[rgb(var(--fg)/0.65)]"
                          }`}
                        >
                          {isReal ? "Verified" : "Dismissed"}
                        </span>
                        <button
                          type="button"
                          aria-label="Toggle proof"
                          className="text-[rgb(var(--fg)/0.45)] hover:text-[rgb(var(--fg))]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Proof Section */}
                    {isExpanded && (
                      <div className="border-t border-[rgb(var(--fg)/0.06)] bg-[rgb(var(--fg)/0.015)] px-5 py-3 text-xs">
                        <div className="flex items-start gap-2 text-[rgb(var(--fg)/0.75)]">
                          <span className="font-semibold text-[rgb(var(--fg))]">Proof</span>
                          <span className="text-[rgb(var(--fg)/0.3)]">|</span>
                          <span className="leading-relaxed">
                            {item.finderNote || item.why || item.before || "Pattern matched in source code context."}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel (Findings Only - No Code Fix) */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <div>
            <h2 className="text-base font-bold text-[rgb(var(--fg))]">Findings</h2>
            <p className="mt-0.5 text-xs text-[rgb(var(--fg)/0.6)]">
              {findings.length} issue{findings.length === 1 ? "" : "s"} identified
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {findings.length === 0 ? (
              <div className={`${card} p-6 text-center text-xs text-[rgb(var(--fg)/0.55)]`}>
                Zero findings. Clean codebase.
              </div>
            ) : (
              findings.map((f, idx) => {
                const isHigh = f.severity === "high";
                const isMed = f.severity === "medium";
                return (
                  <div
                    key={f.id || idx}
                    onClick={() => onOpen?.(f.id)}
                    className={`${card} flex cursor-pointer flex-col gap-2 p-4 transition hover:border-[rgb(var(--fg)/0.2)]`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs font-semibold text-[rgb(var(--fg))]">
                        {f.file}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          isHigh
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                            : isMed
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-[rgb(var(--fg)/0.08)] text-[rgb(var(--fg)/0.6)]"
                        }`}
                      >
                        {f.severity}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-md bg-[rgb(var(--fg)/0.06)] px-2 py-0.5 text-[11px] font-medium text-[rgb(var(--fg)/0.75)]">
                        {f.title}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-[rgb(var(--fg)/0.65)]">
                      {f.finderNote || f.why || f.checkerNote || "Potential defect located in this block."}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* AI Fix Prompt Modal */}
      <FixPromptModal
        isOpen={isPromptModalOpen}
        repoName={project.name}
        mode={mode}
        findings={findings}
        geminiApiKey={geminiApiKey}
        onClose={() => setIsPromptModalOpen(false)}
      />
    </div>
  );
}
