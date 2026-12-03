"use client";

import { ArrowRight, CheckCircle2, FolderOpen, Search, ShieldCheck } from "lucide-react";
import { RECENT } from "@/lib/data";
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
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[rgba(24,24,27,0.55)]">Workspace</p>
        <h1 className="mb-4 text-[32px] font-semibold leading-[40px] tracking-[-0.02em] text-[#18181B] md:text-[40px] md:leading-[48px] md:tracking-[-0.025em]">
          Hi, ready to check your app?
        </h1>
        <p className="mb-10 max-w-xl text-base leading-6 text-[rgba(24,24,27,0.62)]">
          SecondLook scans your project folder. Two AI agents find and double-check security issues, then write the fix.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onChoose}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#18181B] px-6 py-3.5 text-sm font-medium text-[#F7F5FB] shadow-[0_8px_20px_-12px_rgba(24,24,27,0.7)] transition hover:opacity-90"
          >
            <FolderOpen className="h-5 w-5" />
            Choose project folder
          </button>
          <button
            type="button"
            onClick={() => onDemo()}
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(24,24,27,0.1)] bg-[#FFFFFF] px-5 py-3.5 text-sm font-medium text-[#18181B] shadow-[0_4px_14px_-8px_rgba(24,24,27,0.14)] transition hover:border-[rgba(24,24,27,0.2)]"
          >
            Try demo project
          </button>
          <button type="button" onClick={onChoose} className="text-sm text-[rgba(24,24,27,0.55)] transition hover:text-[#18181B]">
            or drag a folder here
          </button>
        </div>
        {hint && (
          <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[rgba(24,24,27,0.08)] bg-[#FFFFFF] px-4 py-3 text-[13px] shadow-[0_4px_14px_-8px_rgba(24,24,27,0.14)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#18181B]" />
            {hint}
          </div>
        )}
      </section>

      <section className="mb-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Recent projects</h2>
          <span className="text-xs font-medium text-[rgba(24,24,27,0.55)]">3 scanned</span>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {RECENT.map((project) => (
            <button
              key={project.name}
              type="button"
              onClick={() => onDemo(project.name, project.path)}
              className={`${card} group flex flex-col justify-between gap-4 p-6 text-left transition hover:shadow-[0_10px_28px_-14px_rgba(24,24,27,0.16)]`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-[#18181B]">{project.name}</h3>
                  <p className="mt-0.5 truncate text-[13px] text-[rgba(24,24,27,0.55)]">{project.path}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-1 text-xs font-medium text-[rgba(24,24,27,0.62)]">
                  {project.fixed}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-[rgba(24,24,27,0.55)]">{project.when}</span>
                <ArrowRight className="h-4 w-4 text-[rgba(24,24,27,0.55)] transition group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Step icon={<Search className="h-4 w-4" />} tone="bg-[#18181B] text-[#F7F5FB]" title="Find:" text="the Finder flags possible weak spots" />
        <Step icon={<ShieldCheck className="h-4 w-4" />} tone="bg-[#F2836B] text-[#18181B]" title="Verify:" text="the Checker reads the real code and rejects false alarms" />
        <Step icon={<CheckCircle2 className="h-4 w-4" />} tone="bg-[#18181B] text-[#F7F5FB]" title="Fix:" text="get a ready patch for every real issue" />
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
      <p className="text-[13px] leading-5 text-[#18181B]">
        <span className="text-sm font-medium">{title}</span> {text}
      </p>
    </div>
  );
}
