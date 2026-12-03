"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { RECENT } from "@/lib/data";
import type { Project } from "@/lib/types";
import { card } from "./ui";

export function HistoryScreen({
  project,
  onOpenDemo,
  onResults,
}: {
  project: Project | null;
  onOpenDemo: (name: string, path: string) => void;
  onResults: () => void;
}) {
  return (
    <div className="py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)]">Recent scans</p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em]">Pick up where you left off.</h1>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {RECENT.map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={() => onOpenDemo(item.name, item.path)}
            className={`${card} p-6 text-left`}
          >
            <p className="text-base font-semibold text-[#18181B]">{item.name}</p>
            <p className="mt-1 text-[13px] text-[rgba(24,24,27,0.55)]">{item.path}</p>
            <p className="mt-4 text-xs font-medium text-[rgba(24,24,27,0.55)]">{item.when}</p>
          </button>
        ))}
      </div>
      {project && (
        <button type="button" onClick={onResults} className="mt-6 text-sm font-medium text-[#18181B]">
          Open the latest {project.name} report
        </button>
      )}
    </div>
  );
}

export function AgentsScreen() {
  return (
    <div className="max-w-3xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)]">Two agents</p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em]">Finder flags. Checker decides.</h1>
      <p className="mt-3 max-w-xl text-base text-[rgba(24,24,27,0.62)]">
        SecondLook never treats a first guess as a finding. The Checker reads the same path and either agrees or throws the flag out.
      </p>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#18181B] text-sm font-semibold text-[#F7F5FB]">
            F
          </div>
          <h2 className="text-lg font-semibold">Finder</h2>
          <p className="mt-2 text-sm leading-6 text-[rgba(24,24,27,0.62)]">
            Walks the file list and marks a possible weakness with a file, a line, and an issue type.
          </p>
        </article>
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F2836B] text-sm font-semibold text-[#18181B]">
            C
          </div>
          <h2 className="text-lg font-semibold">Checker</h2>
          <p className="mt-2 text-sm leading-6 text-[rgba(24,24,27,0.62)]">
            Verifies the real code path. Real issues get a patch. False alarms are dismissed with a reason.
          </p>
        </article>
      </div>
    </div>
  );
}

export function AboutScreen({ onBack }: { onBack?: () => void }) {
  return (
    <div className="max-w-2xl py-10">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[rgba(24,24,27,0.65)] hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      )}
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)] dark:text-zinc-500">
        About &amp; Usage
      </p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em] dark:text-zinc-100">
        How SecondLook works.
      </h1>
      <div className={`${card} mt-8 divide-y divide-[rgba(24,24,27,0.06)] dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70`}>
        <Row
          title="Public GitHub & Local Folder Ingestion"
          body="Paste any public GitHub repository URL or upload a local project folder. Heavy build directories, lockfiles, and binaries are filtered out automatically."
        />
        <Row
          title="Security Audit (Red vs Blue Verification)"
          body="Two-agent clash where the Red Agent flags potential vulnerabilities and the Blue Agent verifies real code paths, rejecting false positives and keeping only confirmed issues."
        />
        <Row
          title="Find AI Slop (Single-Agent Audit)"
          body="Detects repetitive AI layout templates, buzzword clichés, fake social proof, and hollow handlers while preserving your original vibe, theme, and meaning."
        />
        <Row
          title="Prompt to Fix & Action Adapters"
          body="Generates a Concise Coding Prompt or Step by Step Checklist Prompt for Cursor, Windsurf, Antigravity, or Claude Code, plus JSON issue bundles and GitHub issue draft previews."
        />
        <Row
          title="Light & Dark Theme"
          body="Defaults to a clean Light theme and can be switched to Dark mode anytime in Settings."
        />
      </div>
    </div>
  );
}

export function SettingsScreen() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = localStorage.getItem("secondlook.theme") === "dark" ? "dark" : "light";
    setTheme(saved);
    document.documentElement.classList.toggle("dark", saved === "dark");
  }, []);

  const selectTheme = (next: "light" | "dark") => {
    setTheme(next);
    localStorage.setItem("secondlook.theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  return (
    <div className="max-w-2xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)] dark:text-zinc-500">Settings</p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em] dark:text-zinc-100">This review stays in the browser.</h1>
      <div className={`${card} mt-8 divide-y divide-[rgba(24,24,27,0.06)] dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70`}>
        <div className="flex items-center justify-between px-6 py-5">
          <div>
            <p className="text-sm font-semibold dark:text-zinc-100">Appearance</p>
            <p className="mt-1 text-sm text-[rgba(24,24,27,0.58)] dark:text-zinc-400">Switch between Light and Dark theme.</p>
          </div>
          <div className="inline-flex rounded-full bg-[rgba(24,24,27,0.06)] p-1 dark:bg-zinc-950 dark:ring-1 dark:ring-zinc-800">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => selectTheme(t)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium capitalize transition ${
                  theme === t
                    ? "bg-white text-[#18181B] shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                    : "text-[rgba(24,24,27,0.58)] dark:text-zinc-400"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Row title="Folder read" body="File names are read locally to drive the scan. File contents are not uploaded." />
        <Row title="Defensive only" body="SecondLook writes fixes. It does not produce attack steps." />
        <Row title="Demo project" body="Try demo project loads a bundled file tree and the same reviewed findings." />
      </div>
    </div>
  );
}

function Row({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-6 py-5">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 text-sm text-[rgba(24,24,27,0.58)]">{body}</p>
    </div>
  );
}
