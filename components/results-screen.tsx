"use client";

import {
  ChevronRight,
  Download,
  Search,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { scoreFor } from "@/lib/data";
import type { Finding, Project } from "@/lib/types";
import { SeverityChip, VerdictChip, card, counts } from "./ui";

const FILTERS = [
  "All",
  "Confirmed",
  "Dismissed",
  "High",
  "Medium",
  "Low",
] as const;

export function ResultsScreen({
  project,
  findings,
  durationLabel,
  onOpen,
  onApplyAll,
  onExport,
  onSummary,
}: {
  project: Project;
  findings: Finding[];
  durationLabel?: string;
  onOpen: (id: string) => void;
  onApplyAll: () => void;
  onExport: () => void;
  onSummary: () => void;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [query, setQuery] = useState("");
  const { confirmed, dismissed, applied } = counts(findings);
  const rawScore =
    confirmed.length === 0 ? 100 : scoreFor(applied.length, confirmed.length);
  const score = Number.isFinite(rawScore) ? rawScore : 100;
  const ready = confirmed.filter((f) => !f.applied).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (filter === "Confirmed" && f.verdict !== "confirmed") return false;
      if (filter === "Dismissed" && f.verdict !== "dismissed") return false;
      if (filter === "High" && f.severity !== "high") return false;
      if (filter === "Medium" && f.severity !== "medium") return false;
      if (filter === "Low" && f.severity !== "low") return false;
      if (!q) return true;
      return `${f.title} ${f.file} ${f.line}`.toLowerCase().includes(q);
    });
  }, [filter, findings, query]);

  const r = 52;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - score / 100);

  return (
    <div className="flex flex-col gap-8 py-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgba(24,24,27,0.55)]">
            Verification complete <span className="px-1">/</span>{" "}
            {durationLabel ??
              (project.source === "demo" ? "2m 14s" : "just now")}
          </p>
          <h1 className="mt-1 text-[32px] font-semibold leading-10 tracking-[-0.02em]">
            Scan complete: {project.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSummary}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-[rgba(24,24,27,0.62)] hover:text-[#18181B]"
          >
            Summary
          </button>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(24,24,27,0.08)] bg-[#FFFFFF] px-5 py-2.5 text-sm font-medium shadow-[0_4px_14px_-8px_rgba(24,24,27,0.14)]"
          >
            <Download className="h-4 w-4" />
            Export report
          </button>
          <button
            type="button"
            onClick={onApplyAll}
            className="inline-flex items-center gap-2 rounded-full bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#F7F5FB]"
          >
            <Wand2 className="h-4 w-4" />
            Apply all fixes
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <div
          className={`${card} flex flex-col items-center gap-6 p-6 sm:flex-row lg:col-span-8`}
        >
          <div className="relative h-32 w-32 shrink-0">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke="rgba(24,24,27,0.08)"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke="#F2836B"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums">
                {score}
                <span className="text-[13px] font-normal text-[rgba(24,24,27,0.55)]">
                  /100
                </span>
              </span>
              <span className="text-[11px] font-medium text-[#F2836B]">
                Safer
              </span>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-4">
            <div>
              <p className="text-xs font-medium text-[rgba(24,24,27,0.55)]">
                Posture summary
              </p>
              <p className="mt-1 text-base font-semibold text-[#18181B]">
                {confirmed.length} real issues found, {dismissed.length} false
                alarms dismissed, {project.files.length} files checked
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg bg-[#F2836B]/[0.14] px-3 py-2 text-xs font-medium text-[#18181B]">
                <span className="h-2 w-2 rounded-full bg-[#F2836B]" />
                {confirmed.length} Confirmed
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg bg-[rgba(24,24,27,0.05)] px-3 py-2 text-xs font-medium text-[rgba(24,24,27,0.62)]">
                <span className="h-2 w-2 rounded-full bg-[rgba(24,24,27,0.35)]" />
                {dismissed.length} Dismissed
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg bg-[rgba(24,24,27,0.05)] px-3 py-2 text-xs font-medium">
                <ShieldCheck className="h-4 w-4 text-[#18181B]" />
                {ready} fixes ready
              </span>
            </div>
          </div>
        </div>

        <div
          className={`${card} flex flex-col justify-between gap-4 p-6 lg:col-span-4`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[rgba(24,24,27,0.55)]">
              Agent triage
            </span>
            <span className="rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-1 text-[11px] font-medium text-[rgba(24,24,27,0.62)]">
              Verified
            </span>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-medium text-[#F7F5FB]">
                  F
                </span>
                <span className="text-sm">Finder</span>
              </div>
              <span className="text-[13px] text-[rgba(24,24,27,0.55)]">
                {findings.length} candidates flagged
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F2836B] text-[11px] font-medium text-[#18181B]">
                  C
                </span>
                <span className="text-sm">Checker</span>
              </div>
              <span className="text-[13px] text-[rgba(24,24,27,0.55)]">
                {dismissed.length} false alarms filtered
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                filter === item
                  ? "bg-[#18181B] text-[#F7F5FB]"
                  : "border border-[rgba(24,24,27,0.08)] bg-[#FFFFFF] text-[rgba(24,24,27,0.62)]"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgba(24,24,27,0.55)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search findings or files..."
            className="w-full rounded-full border border-[rgba(24,24,27,0.08)] bg-[#FFFFFF] py-2 pl-10 pr-4 text-sm outline-none focus:border-[#18181B]"
          />
        </div>
      </div>

      <div className={`${card} flex flex-col p-2`}>
        {rows.length === 0 && (
          <p className="px-4 py-8 text-sm text-[rgba(24,24,27,0.55)]">
            No findings match that filter.
          </p>
        )}
        {rows.map((finding) => (
          <button
            key={finding.id}
            type="button"
            onClick={() => onOpen(finding.id)}
            className="flex w-full flex-col gap-2 rounded-2xl px-4 py-4 text-left transition hover:bg-[rgba(24,24,27,0.03)]"
          >
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <SeverityChip severity={finding.severity} />
                <span className="truncate text-base font-semibold text-[#18181B]">
                  {finding.title}
                </span>
                <span className="hidden truncate text-[13px] text-[rgba(24,24,27,0.55)] md:inline">
                  {finding.file}:{finding.line}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <VerdictChip
                  verdict={finding.verdict}
                  long={finding.verdict === "dismissed"}
                />
                {finding.verdict === "confirmed" && (
                  <span className="rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-1 text-[11px] font-medium text-[rgba(24,24,27,0.62)]">
                    {finding.applied ? "Applied" : "Fix ready"}
                  </span>
                )}
                <ChevronRight className="h-5 w-5 text-[rgba(24,24,27,0.55)]" />
              </div>
            </div>
            {finding.spotlight && (
              <p className="text-[13px] text-[rgba(24,24,27,0.55)] sm:pl-[4.5rem]">
                False alarm. {finding.checkerNote}
              </p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
