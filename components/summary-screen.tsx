"use client";

import {
  ArrowRight,
  Download,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { scoreFor } from "@/lib/data";
import type { Finding, Project } from "@/lib/types";
import type { ScanMode } from "@/lib/prefs";
import { computeStatusVerdict } from "@/lib/verdict";
import { card, counts } from "./ui";

export function SummaryScreen({
  project,
  findings,
  scannedAt,
  mode = "security",
  showFalseAlarms,
  onScanAgain,
  onDownload,
  onApplyAll,
}: {
  project: Project;
  findings: Finding[];
  scannedAt: string;
  mode?: ScanMode;
  showFalseAlarms: boolean;
  onScanAgain: () => void;
  onDownload: () => void;
  onApplyAll: () => void;
}) {
  const { confirmed, dismissed, applied } = counts(findings);
  const open = confirmed.filter((f) => !f.applied);
  const score = scoreFor(applied.length, confirmed.length);
  const baseline =
    confirmed.length === 0 ? 100 : Math.max(38, 82 - confirmed.length * 7);
  const gain = Math.max(0, score - baseline);
  const statusVerdict = computeStatusVerdict(findings, mode);

  return (
    <div className="flex flex-col py-8">
      <section className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
            Summary report
          </p>
          <h1 className="mt-2 text-[32px] font-semibold leading-10 tracking-[-0.025em] md:text-[40px] md:leading-[48px]">
            {mode === "zero-slop"
              ? confirmed.length === 0
                ? "No AI slop detected."
                : "AI slop review complete."
              : confirmed.length === 0
                ? "No vulnerabilities found."
                : "Your app is safer."}
          </h1>
          <p className="mt-2 text-base text-[rgb(var(--fg)/0.6)]">
            {project.name}, scanned today at {scannedAt}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onScanAgain}
            className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--fg)/0.08)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium shadow-[0_4px_14px_-8px_rgb(var(--fg)/0.14)]"
          >
            <RefreshCw className="h-4 w-4" />
            Scan again
          </button>
          {confirmed.length > 0 && mode === "security" && (
            <button
              type="button"
              onClick={onApplyAll}
              className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--fg)/0.12)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium text-[rgb(var(--fg))]"
            >
              <ShieldCheck className="h-4 w-4" />
              Download patched .zip
            </button>
          )}
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-fill)]"
          >
            <Download className="h-4 w-4" />
            Download report
          </button>
        </div>
      </section>

      {/* Main Status & Verdict Section */}
      {mode === "zero-slop" ? (
        <section className={`${card} mb-8 flex flex-col gap-6 p-6 md:p-8`}>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
                Craftsmanship Status & Verdict
              </p>
              <div className="mt-2 flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${statusVerdict.pillClasses}`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${statusVerdict.dotClass}`} />
                  {statusVerdict.label}
                </span>
              </div>
            </div>
            <div className="flex gap-8">
              <div className="text-right">
                <p className="text-xs font-medium text-[rgb(var(--fg)/0.55)]">
                  Files audited
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {project.files.length}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[rgb(var(--fg)/0.55)]">
                  Slop signals confirmed
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {confirmed.length}
                </p>
              </div>
            </div>
          </div>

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
              <span className="font-semibold">{statusVerdict.label} Verdict: </span>
              {statusVerdict.remark}
            </div>
          </div>
        </section>
      ) : (
        <section className={`${card} mb-8 flex flex-col gap-6 p-6 md:p-8`}>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
                Security posture score
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-[32px] font-semibold text-[rgb(var(--fg)/0.55)] tabular-nums">
                  {baseline}
                </span>
                <ArrowRight className="h-5 w-5 text-[rgb(var(--fg)/0.55)]" />
                <span className="text-[40px] font-semibold leading-none tabular-nums">
                  {score}
                </span>
                <span className="rounded-full bg-[#F2836B]/[0.16] px-2 py-1 text-xs font-medium text-[#F2836B]">
                  +{gain} pts
                </span>
                <span
                  className={`ml-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusVerdict.pillClasses}`}
                >
                  <span className={`h-2 w-2 rounded-full ${statusVerdict.dotClass}`} />
                  {statusVerdict.label}
                </span>
              </div>
            </div>
            <div className="flex gap-8">
              <div className="text-right">
                <p className="text-xs font-medium text-[rgb(var(--fg)/0.55)]">
                  Issues resolved
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {applied.length} of {confirmed.length}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-[rgb(var(--fg)/0.55)]">
                  False alarms filtered
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {dismissed.length}
                </p>
              </div>
            </div>
          </div>
          <div>
            <div className="relative h-3 overflow-hidden rounded-full bg-[rgb(var(--fg)/0.08)]">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[rgb(var(--fg)/0.18)]"
                style={{ width: `${baseline}%` }}
              />
              <div
                className="relative h-full rounded-full bg-[var(--fill)]"
                style={{ width: `${score}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
              <span>0</span>
              <span>Before fix: {baseline}</span>
              <span className="text-[rgb(var(--fg))]">Current: {score} / 100</span>
            </div>
          </div>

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
              <span className="font-semibold">{statusVerdict.label} Verdict: </span>
              {statusVerdict.remark}
            </div>
          </div>
        </section>
      )}

      <section className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className={`${card} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Fixed ({applied.length})</h2>
            <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-2.5 py-1 text-xs font-medium text-[rgb(var(--fg)/0.62)]">
              Verified
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {applied.map((finding) => (
              <div
                key={finding.id}
                className="flex items-start gap-3 rounded-xl bg-[rgb(var(--fg)/0.03)] p-3"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-sm">{finding.fixLabel}</p>
                  <p className="text-[13px] text-[rgb(var(--fg)/0.55)]">
                    {finding.fixDetail}
                  </p>
                </div>
              </div>
            ))}
            {open.map((finding) => (
              <div
                key={finding.id}
                className="rounded-xl bg-[rgb(var(--fg)/0.03)] p-3"
              >
                <p className="text-sm">{finding.fixLabel}</p>
                <p className="text-[13px] text-[rgb(var(--fg)/0.55)]">
                  Still open. Patch is ready.
                </p>
              </div>
            ))}
            {open.length > 0 && (
              <button
                type="button"
                onClick={onApplyAll}
                className="self-start text-sm font-medium text-[rgb(var(--fg))]"
              >
                Apply remaining fixes
              </button>
            )}
            {applied.length === 0 && open.length === 0 && (
              <p className="text-sm text-[rgb(var(--fg)/0.55)]">
                No confirmed issues in this scan.
              </p>
            )}
          </div>
        </div>

        <div className={`${card} flex flex-col gap-4 p-6`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Dismissed as false alarm ({showFalseAlarms ? dismissed.length : 0})
            </h2>
            <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-2.5 py-1 text-xs font-medium text-[rgb(var(--fg)/0.55)]">
              Cleared
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {!showFalseAlarms && (
              <p className="text-sm text-[rgb(var(--fg)/0.55)]">
                False alarms are hidden. Turn them on in Settings to read the Checker notes.
              </p>
            )}
            {showFalseAlarms && dismissed.map((finding) => (
              <div
                key={finding.id}
                className={`rounded-xl p-3 ${finding.spotlight ? "bg-[rgb(var(--fg)/0.05)] outline outline-1 outline-[rgb(var(--fg)/0.1)]" : "bg-[rgb(var(--fg)/0.03)]"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{finding.title}</p>
                  {finding.spotlight && (
                    <span className="rounded-full bg-[rgb(var(--fg)/0.08)] px-2 py-0.5 text-[11px] font-medium text-[rgb(var(--fg)/0.62)]">
                      False alarm
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] text-[rgb(var(--fg)/0.55)]">
                  Checker: {finding.checkerNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className={`${card} mb-8 flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center`}
      >
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {mode === "zero-slop" ? (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fill)] text-[var(--on-fill)]">
                <Sparkles className="h-4 w-4 text-[#F2836B]" />
              </span>
            ) : (
              <>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--fill)] text-[var(--on-fill)]">
                  <Search className="h-4 w-4" />
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2836B] text-[#18181B]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
              </>
            )}
          </div>
          <p className="text-sm">
            How it was checked:{" "}
            <span className="text-[rgb(var(--fg)/0.55)]">
              {mode === "zero-slop"
                ? `Audited ${project.files.length} files using hybrid heuristics and deep LLM verification for robotic copy, hollow logic, and repetitive templates.`
                : `Finder flagged ${findings.length}, Checker verified each against the real code path.`}
            </span>
          </p>
        </div>
        <span className="text-xs font-medium text-[rgb(var(--fg)/0.55)]">
          {mode === "zero-slop" ? "Code craftsmanship audit" : "Defensive review only"}
        </span>
      </section>

      <p className="pb-4 text-center text-[13px] text-[rgb(var(--fg)/0.55)]">
        Powered by Gemini on Google Cloud Vertex AI. Defensive scanning only.
      </p>
    </div>
  );
}
