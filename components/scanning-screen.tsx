"use client";

import { ArrowUpRight, CheckCircle2, CircleStop, Clock, FileCode, Folder, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { DEBATE } from "@/lib/data";
import type { Project } from "@/lib/types";
import { card } from "./ui";

const DURATION = 13000;

const SLOP_STEPS = [
  {
    file: "Hero.tsx",
    reasoning: "Checking repeated card blocks and filler copy in Hero.tsx",
    finding: { file: "Hero.tsx", tag: "Repeated layout", note: "Found duplicated card structures." },
  },
  {
    file: "Features.tsx",
    reasoning: "Scanning marketing copy for generic AI adjectives in Features.tsx",
    finding: { file: "Features.tsx", tag: "Generic copy", note: "Uses overused, non-specific AI adjectives." },
  },
  {
    file: "Pricing.tsx",
    reasoning: "Checking redundant wrapper divs and inline style bloat in Pricing.tsx",
    finding: { file: "Pricing.tsx", tag: "Wrapper bloat", note: "Unnecessary nested containers around cards." },
  },
];

export function ScanningScreen({
  project,
  mode,
  onStop,
  onDone,
  onSubmitNew,
}: {
  project: Project;
  mode: "security" | "zero-slop";
  onStop: () => void;
  onDone: () => void;
  onSubmitNew: (value: string) => void;
}) {
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState(0);
  const [newInput, setNewInput] = useState("");

  useEffect(() => {
    const started = performance.now();
    let frame = 0;
    let timer = 0;
    let stopped = false;
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / DURATION);
      setProgress(p);
      setShown(Math.min(DEBATE.length, Math.ceil(p * DEBATE.length)));
      if (p < 1) frame = requestAnimationFrame(tick);
      else
        timer = window.setTimeout(() => {
          if (!stopped) onDone();
        }, 700);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [onDone, project.name, project.path]);

  const totalFiles = Math.max(project.files.length, 1);
  const scanned = Math.min(totalFiles, Math.max(1, Math.round(progress * totalFiles)));
  const activeIdx = Math.min(totalFiles - 1, Math.floor(progress * totalFiles));
  const currentFile = project.files[activeIdx] ?? project.files[0] ?? "src/api/login.ts";
  const percent = Math.round(progress * 100);

  const visibleDebate = DEBATE.slice(0, shown);
  const confirmedCount = visibleDebate.filter((m) => m.chip === "real").length;
  const latestDebate = visibleDebate[visibleDebate.length - 1];
  const isRedActive = !latestDebate || latestDebate.agent === "finder";

  const stepIndex = progress < 0.2 ? 0 : progress < 0.55 ? 1 : progress < 0.85 ? 2 : 3;
  const securitySteps = ["Reading files", "Red checking", "Blue verifying", "Patching"];

  const slopCount = Math.min(SLOP_STEPS.length, Math.max(1, Math.ceil(progress * SLOP_STEPS.length)));
  const slopIdx = Math.min(SLOP_STEPS.length - 1, Math.max(0, Math.floor(progress * SLOP_STEPS.length)));
  const currentSlop = SLOP_STEPS[slopIdx] ?? SLOP_STEPS[0]!;
  const visibleSlopFindings = SLOP_STEPS.slice(0, slopCount).map((s) => s.finding);

  return (
    <div className="flex flex-col gap-5 py-6">
      {/* Top Project Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[rgba(24,24,27,0.08)] bg-white px-5 py-4 shadow-[0_8px_28px_-16px_rgba(24,24,27,0.18)] dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(24,24,27,0.06)] text-[#18181B] dark:bg-zinc-800 dark:text-zinc-100">
            <Folder className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-lg font-semibold dark:text-zinc-100">{project.name}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-0.5 text-[11px] font-medium text-[rgba(24,24,27,0.7)] dark:bg-zinc-800 dark:text-zinc-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#18181B] dark:bg-zinc-100" />
                {percent >= 100 ? "Finishing" : "Scanning"}
              </span>
            </div>
            <p className="truncate text-[13px] text-[rgba(24,24,27,0.55)] dark:text-zinc-400">{project.path}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex w-44 items-center gap-3 sm:w-60">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgba(24,24,27,0.08)] dark:bg-zinc-800">
              <div className="h-full rounded-full bg-[#F2836B] transition-all" style={{ width: `${percent}%` }} />
            </div>
            <span className="w-10 text-sm font-medium tabular-nums dark:text-zinc-200">{percent}%</span>
          </div>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 rounded-full bg-[#18181B] px-4 py-2 text-xs font-medium text-[#F7F5FB] transition hover:opacity-90 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <CircleStop className="h-3.5 w-3.5" />
            Stop scan
          </button>
        </div>
      </div>

      {/* 3-Column Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Project Files */}
        <aside className={`${card} p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold dark:text-zinc-100">Project files</h2>
            <span className="text-xs text-[rgba(24,24,27,0.55)] dark:text-zinc-400">{totalFiles} total</span>
          </div>
          <div className="space-y-1.5">
            {project.files.slice(0, 8).map((file, idx) => {
              const done = idx < activeIdx || percent >= 100;
              const active = idx === activeIdx && percent < 100;
              return (
                <div
                  key={`${file}-${idx}`}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                    active
                      ? "bg-[rgba(24,24,27,0.06)] font-medium text-[#18181B] dark:bg-zinc-800 dark:text-zinc-100"
                      : "text-[rgba(24,24,27,0.7)] dark:text-zinc-400"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <FileCode className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{file}</span>
                  </span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : active ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#18181B] dark:text-zinc-200" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0 opacity-40" />
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center: Agent Response */}
        <section className={`${card} flex flex-col gap-4 p-5 dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-6`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold dark:text-zinc-100">Agent response</h2>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Live
              </span>
            </div>
            {mode === "zero-slop" && (
              <span className="text-xs text-[rgba(24,24,27,0.55)] dark:text-zinc-400">
                {scanned}/{totalFiles} files scanned
              </span>
            )}
          </div>

          {mode === "security" ? (
            <>
              {/* Current Step / Status */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Current Step / Status</p>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
                  <p className="text-xs font-medium text-[#18181B] dark:text-zinc-100">
                    Checking {currentFile} • {isRedActive ? "Red Agent is Active" : "Blue Agent is Active"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {securitySteps.map((label, i) => {
                      const active = i === stepIndex;
                      return (
                        <span key={label} className="inline-flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 font-medium ${
                              active
                                ? i === 1
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                                  : i === 2
                                    ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                                    : "bg-[#18181B] text-white dark:bg-zinc-100 dark:text-zinc-950"
                                : "bg-black/5 text-[rgba(24,24,27,0.6)] dark:bg-zinc-800 dark:text-zinc-400"
                            }`}
                          >
                            {label}
                            {active ? " [Active]" : ""}
                          </span>
                          {i < securitySteps.length - 1 && <span className="text-zinc-400">→</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2 Agent Clash Indicator */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">2 Agent Clash Indicator</p>
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[rgba(24,24,27,0.04)] p-2.5 text-xs dark:bg-zinc-800/60">
                  <span className="rounded-full bg-rose-100 px-3 py-1 font-medium text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                    Red Agent ({isRedActive ? "Attacking" : "Verified"})
                  </span>
                  <span className="text-zinc-400">vs</span>
                  <span className="rounded-full bg-sky-100 px-3 py-1 font-medium text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                    Blue Agent ({isRedActive ? "Verifying" : "Deflected"})
                  </span>
                </div>
              </div>

              {/* Short Reasoning Line */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Short Reasoning Line</p>
                <div className="rounded-xl bg-[rgba(24,24,27,0.04)] px-3 py-2.5 text-xs text-[rgba(24,24,27,0.78)] dark:bg-zinc-800/60 dark:text-zinc-300">
                  {latestDebate?.text ?? `Analysing ${currentFile} for potential security vulnerabilities.`}
                </div>
              </div>

              {/* Progress Counter */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Progress Counter</p>
                <div className="rounded-xl bg-[rgba(24,24,27,0.04)] px-3 py-2.5 text-xs font-medium text-[rgba(24,24,27,0.75)] dark:bg-zinc-800/60 dark:text-zinc-300">
                  {scanned}/{totalFiles} files scanned • {confirmedCount} verified issues found
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Zero AI Slop: Single Agent Status */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Current Step / Status</p>
                <div className="rounded-xl bg-[rgba(24,24,27,0.04)] p-2.5 dark:bg-zinc-800/60">
                  <span className="inline-flex rounded-full bg-[rgba(24,24,27,0.08)] px-3 py-1 text-xs font-medium text-[#18181B] dark:bg-zinc-700 dark:text-zinc-100">
                    Slop Agent: Scanning...
                  </span>
                </div>
              </div>

              {/* Reasoning / Action */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Reasoning / Action</p>
                <div className="rounded-xl bg-[rgba(24,24,27,0.04)] px-3 py-2.5 text-xs text-[rgba(24,24,27,0.78)] dark:bg-zinc-800/60 dark:text-zinc-300">
                  {currentSlop.reasoning}
                </div>
              </div>

              {/* Progress Counter */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#18181B] dark:text-zinc-200">Progress Counter</p>
                <div className="rounded-xl bg-[rgba(24,24,27,0.04)] px-3 py-2.5 text-xs font-medium text-[rgba(24,24,27,0.75)] dark:bg-zinc-800/60 dark:text-zinc-300">
                  {scanned}/{totalFiles} files scanned • {slopCount} slop issues found
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right: Live Findings / Slop Findings */}
        <aside className={`${card} p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold dark:text-zinc-100">
              {mode === "security" ? "Live findings" : "Slop Findings"}
            </h2>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
              High
            </span>
          </div>

          {mode === "security" ? (
            <div className="space-y-2.5">
              {visibleDebate
                .filter((m) => m.chip === "real")
                .slice(-3)
                .map((m, idx) => (
                  <div key={idx} className="rounded-xl bg-[rgba(24,24,27,0.04)] p-3 dark:bg-zinc-800/60">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[rgba(24,24,27,0.6)] dark:text-zinc-400">Verified</span>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        High
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#18181B] dark:text-zinc-100">{m.text}</p>
                  </div>
                ))}
              {confirmedCount === 0 && (
                <p className="text-xs text-[rgba(24,24,27,0.5)] dark:text-zinc-500">Waiting for verified findings...</p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleSlopFindings.map((item, idx) => (
                <div key={idx} className="rounded-xl bg-[rgba(24,24,27,0.04)] p-3 dark:bg-zinc-800/60">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#18181B] dark:text-zinc-100">{item.file}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      {item.tag}
                    </span>
                  </div>
                  <p className="text-xs text-[rgba(24,24,27,0.68)] dark:text-zinc-400">{item.note}</p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Center Input Bar (Zero AI Slop mode) */}
      {mode === "zero-slop" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newInput.trim()) return;
            onSubmitNew(newInput.trim());
            setNewInput("");
          }}
          className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-full border border-[rgba(24,24,27,0.14)] bg-white p-1.5 pl-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <input
            type="text"
            value={newInput}
            onChange={(e) => setNewInput(e.target.value)}
            placeholder="Paste new link, code, or folder path..."
            className="flex-1 bg-transparent text-xs text-[#18181B] outline-none placeholder:text-[rgba(24,24,27,0.45)] dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            aria-label="Run new target"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-white transition hover:opacity-90 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
}
