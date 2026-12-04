"use client";

import { FolderOpen, Github, Send } from "lucide-react";
import { useRef, useState } from "react";
import type { ScanMode } from "@/lib/prefs";
import { LogoMark } from "./ui";

const COPY: Record<ScanMode, { heading: string; subtitle: string }> = {
  security: {
    heading: "Security Audit",
    subtitle:
      "Catches real vulnerabilities with verified proof and gives clear steps to close security gaps fast.",
  },
  "zero-slop": {
    heading: "Find AI Slop",
    subtitle:
      "Checks your CSS theme for generic AI styling: purple gradients, default fonts, weak contrast, and missing design tokens.",
  },
};

export function HomeScreen({
  mode,
  onModeChange,
  onChoose,
  onSubmitRepo,
  onDrop,
  hint,
  apiKeyAttached = false,
  onOpenApiKeyModal,
}: {
  mode: ScanMode;
  onModeChange: (mode: ScanMode) => void;
  onChoose: () => void;
  onSubmitRepo: (url: string) => void;
  onDrop: (event: React.DragEvent) => void;
  hint: string | null;
  apiKeyAttached?: boolean;
  onOpenApiKeyModal?: () => void;
}) {
  const [repoUrl, setRepoUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="flex min-h-[calc(100vh-11rem)] flex-col items-center justify-center px-4 py-10 text-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <div className="flex w-full max-w-2xl flex-col items-center">
        <div className="mb-6 flex items-center justify-center gap-3">
          <LogoMark className="h-12 w-12 drop-shadow-md transition-transform hover:scale-105 md:h-14 md:w-14" />
          <span className="text-3xl font-extrabold tracking-tight text-[rgb(var(--fg))] md:text-4xl">
            SecondLook
          </span>
        </div>

        <div className="mb-4 inline-flex rounded-full bg-[rgb(var(--fg)/0.08)] p-1">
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
                className={`rounded-full px-4 py-1.5 text-xs font-medium ${
                  active ? "bg-[var(--surface)] text-[rgb(var(--fg))] shadow-[0_1px_2px_rgb(var(--fg)/0.08)]" : "text-[rgb(var(--fg)/0.62)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>


        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[rgb(var(--fg)/0.55)]">Workspace</p>
        <h1 className="mb-3 text-[32px] font-semibold leading-[40px] tracking-[-0.02em] text-[rgb(var(--fg))] md:text-[40px] md:leading-[48px] md:tracking-[-0.025em]">
          {COPY[mode].heading}
        </h1>
        <p className="mx-auto mb-8 max-w-xl text-base leading-6 text-[rgb(var(--fg)/0.62)]">{COPY[mode].subtitle}</p>

        <form
          className="relative w-full max-w-lg"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = repoUrl.trim();
            if (!trimmed) {
              inputRef.current?.focus();
              return;
            }
            onSubmitRepo(trimmed);
          }}
        >
          <Github className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgb(var(--fg)/0.55)]" />
          <input
            ref={inputRef}
            type="text"
            value={repoUrl}
            onChange={(event) => setRepoUrl(event.target.value)}
            placeholder="paste your github repo link"
            className="w-full rounded-full border border-[rgb(var(--fg)/0.16)] bg-[var(--surface)] py-3.5 pl-11 pr-14 text-sm text-[rgb(var(--fg))] outline-none placeholder:text-[rgb(var(--fg)/0.55)] focus:border-[rgb(var(--fg))]"
          />
          <button
            type="submit"
            aria-label="Send GitHub repository link"
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--fill)] text-[var(--on-fill)] transition hover:opacity-90"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5">
          <button
            type="button"
            onClick={onChoose}
            className="inline-flex items-center gap-2.5 rounded-full bg-[var(--fill)] px-6 py-3 text-sm font-medium text-[var(--on-fill)] transition hover:opacity-90"
          >
            <FolderOpen className="h-4 w-4" />
            Choose project folder
          </button>
        </div>

        {hint && (
          <div className="mt-6 inline-flex max-w-lg items-center gap-2 rounded-xl border border-[rgb(var(--fg)/0.08)] bg-[var(--surface)] px-4 py-3 text-left text-[13px] text-[rgb(var(--fg))]">
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[var(--fill)]" />
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}
