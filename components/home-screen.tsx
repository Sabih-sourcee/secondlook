"use client";

import { FolderOpen, Github, Send } from "lucide-react";
import { useRef, useState } from "react";

type HomeMode = "security" | "zero-slop";

const COPY: Record<HomeMode, { heading: string; subtitle: string }> = {
  security: {
    heading: "Security Audit",
    subtitle: "Catches real vulnerabilities with verified proof and gives clear steps to close security gaps fast.",
  },
  "zero-slop": {
    heading: "Find AI Slop",
    subtitle: "Spots robotic AI patterns, hollow logic, and filler copy while keeping your original vibe and meaning intact.",
  },
};

export function HomeScreen({
  mode,
  onModeChange,
  onChoose,
  onDemo,
  onDrop,
  hint,
}: {
  mode: HomeMode;
  onModeChange: (mode: HomeMode) => void;
  onChoose: () => void;
  onDemo: (name?: string, path?: string) => void;
  onDrop: (event: React.DragEvent) => void;
  hint: string | null;
}) {
  const [repoUrl, setRepoUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleRepoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    const repoName = trimmed.split("/").filter(Boolean).pop() || "github-repo";
    onDemo(repoName, trimmed);
  };

  return (
    <div
      className="flex min-h-[calc(100vh-11rem)] flex-col items-center justify-center px-4 text-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <div className="flex w-full max-w-2xl flex-col items-center">
        {/* Mode Switcher: Security Fix / Zero AI Slop */}
        <div className="mb-6 inline-flex rounded-full bg-[rgba(24,24,27,0.08)] p-1 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800">
          {(
            [
              { id: "security", label: "Security Audit" },
              { id: "zero-slop", label: "Find AI Slop" },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onModeChange(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-200 ${
                  active
                    ? "bg-white text-[#18181B] shadow-sm dark:bg-zinc-800 dark:text-zinc-100"
                    : "text-[rgba(24,24,27,0.62)] hover:text-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[rgba(24,24,27,0.55)] dark:text-zinc-500">
          Workspace
        </p>

        {/* Animated Heading & Subtitle */}
        <div key={mode} className="animate-fade-slide">
          <h1 className="mb-3 text-[32px] font-semibold leading-[40px] tracking-[-0.02em] text-[#18181B] dark:text-zinc-100 md:text-[40px] md:leading-[48px] md:tracking-[-0.025em]">
            {COPY[mode].heading}
          </h1>
          <p className="mx-auto mb-8 max-w-xl text-base leading-6 text-[rgba(24,24,27,0.62)] dark:text-zinc-400">
            {COPY[mode].subtitle}
          </p>
        </div>

        {/* Rounded GitHub Repo Input with Send Button */}
        <form onSubmit={handleRepoSubmit} className="relative w-full max-w-lg">
          <Github className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgba(24,24,27,0.45)] dark:text-zinc-500" />
          <input
            ref={inputRef}
            type="text"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="paste your github repo link"
            className="w-full rounded-full border border-[rgba(24,24,27,0.16)] bg-white py-3.5 pl-11 pr-14 text-sm text-[#18181B] shadow-[0_6px_20px_-10px_rgba(24,24,27,0.18)] outline-none transition placeholder:text-[rgba(24,24,27,0.45)] focus:border-[#18181B] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-600"
          />
          <button
            type="submit"
            aria-label="Send GitHub repository link"
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#18181B] text-[#F7F5FB] transition hover:opacity-90 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        {/* Action Button */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onChoose}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#18181B] px-6 py-3 text-sm font-medium text-[#F7F5FB] shadow-[0_8px_20px_-12px_rgba(24,24,27,0.7)] transition hover:opacity-90 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <FolderOpen className="h-4 w-4" />
            Choose project folder
          </button>
        </div>

        {hint && (
          <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[rgba(24,24,27,0.08)] bg-white px-4 py-3 text-[13px] shadow-[0_4px_14px_-8px_rgba(24,24,27,0.14)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#18181B] dark:bg-zinc-100" />
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}
