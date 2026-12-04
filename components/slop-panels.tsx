"use client";

import { CircleStop, Loader2 } from "lucide-react";
import type { Finding, Project } from "@/lib/types";
import { card } from "./ui";

export function SlopScanScreen({
  project,
  message,
  scanned,
  total,
  liveCount,
  onStop,
}: {
  project: Project | null;
  message: string;
  scanned: number;
  total: number;
  liveCount: number;
  onStop: () => void;
}) {
  const percent = total > 0 ? Math.min(100, Math.round((scanned / total) * 100)) : 8;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-8">
      <div className={`${card} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">Find AI Slop</p>
          <h1 className="text-2xl font-semibold text-[rgb(var(--fg))]">{project?.name ?? "Reading repository"}</h1>
          <p className="text-[13px] text-[rgb(var(--fg)/0.55)]">{project?.path}</p>
        </div>
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-fill)]"
        >
          <CircleStop className="h-4 w-4" />
          Stop scan
        </button>
      </div>
      <div className={`${card} p-6`}>
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="inline-flex items-center gap-2 font-medium text-[rgb(var(--fg))]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {message}
          </span>
          <span className="tabular-nums text-[rgb(var(--fg)/0.55)]">
            {scanned}/{total || "…"}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[rgb(var(--fg)/0.08)]">
          <div className="h-full rounded-full bg-[#F2836B]" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-4 text-sm text-[rgb(var(--fg)/0.62)]">{liveCount} signals confirmed so far.</p>
      </div>
    </div>
  );
}

export function SlopAuditResults({
  project,
  findings,
  summary,
}: {
  project: Project;
  findings: Finding[];
  summary: string;
}) {
  return (
    <div className="flex flex-col gap-6 py-6">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">Find AI Slop</p>
        <h1 className="mt-1 text-[32px] font-semibold leading-10 tracking-[-0.02em] text-[rgb(var(--fg))]">
          Audit: {project.name}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[rgb(var(--fg)/0.62)]">{summary}</p>
      </div>
      <div className={`${card} px-5 py-4 text-sm text-[rgb(var(--fg))]`}>
        {project.files.length} files scanned. {findings.length} confirmed signals.
      </div>
      <section>
        <h2 className="mb-1 text-base font-semibold text-[rgb(var(--fg))]">Zero AI Slop: Single Agent Summary</h2>
        <p className="mb-3 text-xs text-[rgb(var(--fg)/0.55)]">
          Detected {findings.length} repetitive patterns, filler copy, and layout signals.
        </p>
        <div className="space-y-3">
          {findings.length === 0 && (
            <p className={`${card} px-4 py-6 text-sm text-[rgb(var(--fg)/0.55)]`}>No high-confidence AI slop signals in this snapshot.</p>
          )}
          {findings.map((item, index) => (
            <article key={item.id} className={`${card} px-4 py-3`}>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-[rgb(var(--fg))]">
                  Signal #{index + 1}: {item.title}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    item.severity === "high"
                      ? "bg-[#F2836B]/[0.16] text-[#F2836B]"
                      : "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg)/0.62)]"
                  }`}
                >
                  {item.severity}
                </span>
              </div>
              <p className="mt-2 text-xs text-[rgb(var(--fg)/0.55)]">
                {item.file}:{item.line}
              </p>
              <p className="mt-2 text-sm text-[rgb(var(--fg)/0.8)]">{item.why}</p>
              <p className="mt-2 text-xs text-[rgb(var(--fg)/0.55)]">{item.finderNote}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
