"use client";

import { CheckCircle2, FolderOpen, Search, ShieldCheck } from "lucide-react";
import { card } from "./ui";

export function HomeScreen({
  onChoose,
  onDemo,
  onDrop,
  hint,
}: {
  onChoose: () => void;
  onDemo: (name?: string, path?: string) => void;
  onDrop: (event: React.DragEvent) => void;
  hint: string | null;
}) {
  return (
    <div className="flex flex-col">
      <section
        className="max-w-3xl rounded-xl py-12 transition md:py-16"
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
      >
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[rgb(var(--fg)/0.55)]">Workspace</p>
        <h1 className="mb-4 text-[32px] font-semibold leading-[40px] tracking-[-0.02em] text-[rgb(var(--fg))] md:text-[40px] md:leading-[48px] md:tracking-[-0.025em]">
          Hi, ready to check your app?
        </h1>
        <p className="mb-10 max-w-xl text-base leading-6 text-[rgb(var(--fg)/0.62)]">
          SecondLook scans your project folder. Two AI agents find and double-check security issues, then write the fix.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onChoose}
            className="inline-flex items-center gap-2.5 rounded-full bg-[var(--fill)] px-6 py-3.5 text-sm font-medium text-[var(--on-fill)] shadow-[0_8px_20px_-12px_rgb(var(--fg)/0.7)] transition hover:opacity-90"
          >
            <FolderOpen className="h-5 w-5" />
            Choose project folder
          </button>
          <button
            type="button"
            onClick={() => onDemo()}
            className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--fg)/0.1)] bg-[var(--surface)] px-5 py-3.5 text-sm font-medium text-[rgb(var(--fg))] shadow-[0_4px_14px_-8px_rgb(var(--fg)/0.14)] transition hover:border-[rgb(var(--fg)/0.2)]"
          >
            Try demo project
          </button>
          <button type="button" onClick={onChoose} className="text-sm text-[rgb(var(--fg)/0.55)] transition hover:text-[rgb(var(--fg))]">
            or drag a folder here
          </button>
        </div>
        {hint && (
          <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[rgb(var(--fg)/0.08)] bg-[var(--surface)] px-4 py-3 text-[13px] shadow-[0_4px_14px_-8px_rgb(var(--fg)/0.14)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--fill)]" />
            {hint}
          </div>
        )}
      </section>

      <p className="mb-6 text-sm text-[rgb(var(--fg)/0.55)]">Scans you run are listed in the sidebar. Nothing is saved until you scan.</p>

      <section className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Step icon={<Search className="h-4 w-4" />} tone="bg-[var(--fill)] text-[var(--on-fill)]" title="Find:" text="the Finder flags possible weak spots" />
        <Step icon={<ShieldCheck className="h-4 w-4" />} tone="bg-[#F2836B] text-[#18181B]" title="Verify:" text="the Checker reads the real code and rejects false alarms" />
        <Step icon={<CheckCircle2 className="h-4 w-4" />} tone="bg-[var(--fill)] text-[var(--on-fill)]" title="Fix:" text="get a ready patch for every real issue" />
      </section>
    </div>
  );
}

function Step({
  icon,
  tone,
  title,
  text,
}: {
  icon: React.ReactNode;
  tone: string;
  title: string;
  text: string;
}) {
  return (
    <div className={`${card} flex items-center gap-4 p-4`}>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>{icon}</div>
      <p className="text-[13px] leading-5 text-[rgb(var(--fg))]">
        <span className="text-sm font-medium">{title}</span> {text}
      </p>
    </div>
  );
}
