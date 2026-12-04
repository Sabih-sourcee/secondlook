"use client";

import { Code2, Copy, ShieldCheck } from "lucide-react";
import type { Finding } from "@/lib/types";
import { FinderAvatar, SeverityChip, VerdictChip, card } from "./ui";

export function DetailScreen({
  finding,
  onBack,
  onApply,
  onCopy,
  onDismiss,
}: {
  finding: Finding;
  onBack: () => void;
  onApply: () => void;
  onCopy: () => void;
  onDismiss: () => void;
}) {
  const real = finding.verdict === "confirmed";
  const start = finding.lines[0]?.n ?? finding.line;
  const end = finding.lines[finding.lines.length - 1]?.n ?? finding.line;

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-col gap-3">
        <nav className="flex items-center gap-2 text-xs font-medium text-[rgb(var(--fg)/0.55)]">
          <button
            type="button"
            onClick={onBack}
            className="hover:text-[rgb(var(--fg))]"
          >
            Results
          </button>
          <span>/</span>
          <span className="text-[rgb(var(--fg))]">
            {finding.title} in {finding.file}
          </span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.02em] md:text-[32px] md:leading-10">
            {finding.title} in {finding.file}
          </h1>
          <div className="flex items-center gap-2">
            <SeverityChip severity={finding.severity} />
            <VerdictChip verdict={finding.verdict} long />
          </div>
        </div>
      </div>

      {finding.spotlight && (
        <div className="rounded-[20px] border border-[rgb(var(--fg)/0.1)] bg-[rgb(var(--fg)/0.04)] px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
            False alarm
          </p>
          <p className="mt-1 text-base font-semibold text-[rgb(var(--fg))]">
            Checker rejected this flag.
          </p>
          <p className="mt-1 text-sm text-[rgb(var(--fg)/0.62)]">
            {finding.checkerNote}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className={`${card} flex flex-col gap-4 p-6 lg:col-span-7`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Code2 className="h-4 w-4 text-[rgb(var(--fg)/0.55)]" />
              <span className="truncate text-base font-semibold text-[rgb(var(--fg))]">
                {finding.file}
              </span>
            </div>
            <span className="rounded-full bg-[rgb(var(--fg)/0.05)] px-2.5 py-1 text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
              Lines {start}-{end}
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl bg-[rgb(var(--fg)/0.03)] p-3 font-mono text-[13px] leading-6">
            {finding.lines.map((line) => (
              <div
                key={line.n}
                className={`relative flex items-start gap-4 rounded px-2 ${
                  line.flag ? "bg-[#F2836B]/[0.18]" : ""
                }`}
              >
                {line.flag && (
                  <span className="absolute bottom-0 left-0 top-0 w-1 rounded bg-[#F2836B]" />
                )}
                <span
                  className={`w-6 shrink-0 select-none text-right ${line.flag ? "font-medium text-[#F2836B]" : "text-[rgb(var(--fg)/0.55)]"}`}
                >
                  {line.n}
                </span>
                <pre className="whitespace-pre text-[rgb(var(--fg))]">
                  {line.text || " "}
                </pre>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className={`${card} p-6`}>
            <h2 className="text-lg font-semibold">
              {real ? "Why this is unsafe" : "Why this is a false alarm"}
            </h2>
            <p className="mt-2 text-sm leading-[22px] text-[rgb(var(--fg)/0.62)]">
              {finding.why}
            </p>
          </div>
          <div className={`${card} flex flex-col gap-3 p-6`}>
            <h2 className="text-lg font-semibold">Agent debate summary</h2>
            <div className="flex items-start gap-3 rounded-xl bg-[rgb(var(--fg)/0.04)] p-3">
              <FinderAvatar />
              <div>
                <p className="text-sm font-medium">Finder</p>
                <p className="text-[13px] text-[rgb(var(--fg)/0.6)]">
                  {finding.finderNote}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[rgb(var(--fg)/0.04)] p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2836B] text-[#18181B]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium">Checker</p>
                <p className="text-[13px] text-[rgb(var(--fg)/0.65)]">
                  {finding.checkerNote}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`${card} flex flex-col gap-4 p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {real ? "Patch" : "No patch"}
          </h2>
          {real ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onApply}
                className="rounded-full bg-[var(--fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-fill)]"
              >
                {finding.applied ? "Applied" : "Apply patch"}
              </button>
              <button
                type="button"
                onClick={onCopy}
                className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--fg)/0.05)] px-5 py-2.5 text-sm font-medium"
              >
                <Copy className="h-4 w-4" />
                Copy patch
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="px-3 py-2 text-sm font-medium text-[rgb(var(--fg)/0.55)] hover:text-[rgb(var(--fg))]"
              >
                Mark as false alarm
              </button>
            </div>
          ) : (
            <p className="text-sm text-[rgb(var(--fg)/0.55)]">
              Checker left the code as it is.
            </p>
          )}
        </div>
        {real && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <DiffPane label="Before" tone="before" text={finding.before} />
            <DiffPane label="After" tone="after" text={finding.after} />
          </div>
        )}
      </div>
    </div>
  );
}

function DiffPane({
  label,
  tone,
  text,
}: {
  label: string;
  tone: "before" | "after";
  text: string;
}) {
  const mark = tone === "before" ? "- " : "+ ";
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-[rgb(var(--fg)/0.55)]">
        {label}
      </p>
      <pre
        className={`overflow-x-auto whitespace-pre-wrap rounded-xl p-4 font-mono text-[13px] leading-6 ${
          tone === "before"
            ? "bg-[#F2836B]/[0.14] text-[#18181B]"
            : "bg-[rgb(var(--fg)/0.04)] text-[rgb(var(--fg))]"
        }`}
      >
        {(text || "")
          .split("\n")
          .map((line) => mark + line)
          .join("\n")}
      </pre>
    </div>
  );
}
