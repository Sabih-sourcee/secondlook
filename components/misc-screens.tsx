"use client";

import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  FileCode,
  FolderGit2,
  FolderOpen,
  KeyRound,
  Layers,
  Shield,
  ShieldAlert,
  Sparkles,
  Terminal,
  Wand2,
} from "lucide-react";
import type { Settings, ThemeChoice } from "@/lib/prefs";
import { card } from "./ui";

export function HelpGuideScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto max-w-4xl py-8">
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--fg)/0.12)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[rgb(var(--fg))] transition hover:bg-[rgb(var(--fg)/0.06)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </button>
        <span className="rounded-full bg-[rgb(var(--fg)/0.06)] px-3 py-1 text-xs font-medium text-[rgb(var(--fg)/0.7)]">
          SecondLook Documentation
        </span>
      </div>

      <div className="mb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[rgb(var(--fg)/0.55)]">
          Architecture & Usage Guide
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[rgb(var(--fg))] md:text-4xl">
          How SecondLook Works
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[rgb(var(--fg)/0.65)]">
          SecondLook is a dual-mode engineering audit platform designed to inspect code repositories
          for critical security vulnerabilities and AI-generated code slop before deployment.
          Every finding is verified against actual code context with deterministic proof.
        </p>
      </div>

      <div className="space-y-6">
        {/* Section 1: Modes Overview */}
        <section className={`${card} p-6`}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">
                Dual Verification Modes
              </h2>
              <p className="text-xs text-[rgb(var(--fg)/0.55)]">
                Two purpose-built audit pipelines for distinct codebase challenges
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[rgb(var(--fg)/0.08)] bg-[rgb(var(--fg)/0.02)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[rgb(var(--fg))]">
                <Shield className="h-4 w-4 text-[var(--fill)]" />
                <span>1. Security Audit (Red vs Blue Clash)</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-[rgb(var(--fg)/0.65)]">
                Employs a two-agent debate architecture. The Red Team (Finder) aggressively crawls
                source files looking for attack vectors. The Blue Team (Checker) investigates each
                flagged point, verifies call chains, dismisses false alarms, and produces defensible fixes.
              </p>
              <div className="mt-3 space-y-1.5 text-[11px] text-[rgb(var(--fg)/0.6)]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  <span>Catches SQL injection, exposed API keys, and auth bypasses.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  <span>Eliminates false positives before showing results.</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[rgb(var(--fg)/0.08)] bg-[rgb(var(--fg)/0.02)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[rgb(var(--fg))]">
                <Sparkles className="h-4 w-4 text-[#F2836B]" />
                <span>2. Find AI Slop (Zero AI Slop Engine)</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-[rgb(var(--fg)/0.65)]">
                Specialized single-agent auditor focused on code craftsmanship. Identifies repetitive
                AI templates, hollow handlers, robotic comments, and bloated inline styling while
                preserving product functionality and visual intent intact.
              </p>
              <div className="mt-3 space-y-1.5 text-[11px] text-[rgb(var(--fg)/0.6)]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-[#F2836B]" />
                  <span>Flags hollow click handlers and placeholder logic.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-[#F2836B]" />
                  <span>Flags robotic AI commentary and generic filler copy.</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Ingestion Pipeline */}
        <section className={`${card} p-6`}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">
                Code Ingestion Pipeline
              </h2>
              <p className="text-xs text-[rgb(var(--fg)/0.55)]">
                Ingest code instantly from GitHub or your local workspace
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-xs leading-relaxed text-[rgb(var(--fg)/0.7)]">
            <p>
              <strong>Public GitHub Repositories:</strong> Paste any standard public GitHub repository link
              (for example: <code className="rounded bg-[rgb(var(--fg)/0.06)] px-1.5 py-0.5">https://github.com/owner/repo</code>).
              SecondLook parses the repository tree directly using the official GitHub REST API without requiring
              OAuth credentials or personal tokens.
            </p>
            <p>
              <strong>Local Folder Selection:</strong> Click "Choose project folder" to select a folder from your
              device, or drag and drop a folder directly into the window. Files are processed client-side.
            </p>
            <p>
              <strong>Smart Filtering & Sorting:</strong> SecondLook prioritizes high-signal frontend and backend
              source files (.tsx, .jsx, .ts, .js, .vue, .svelte, .py, .html, .css, package.json) while automatically
              excluding noise and binaries (node_modules, .git, .next, dist, build, coverage, lockfiles, and images).
            </p>
          </div>
        </section>

        {/* Section 3: Prompt to Fix Engine */}
        <section className={`${card} p-6`}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">
                "Prompt to Fix" Engine
              </h2>
              <p className="text-xs text-[rgb(var(--fg)/0.55)]">
                Actionable AI instructions without brittle auto-rewrites
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[rgb(var(--fg)/0.7)]">
            Rather than making automatic edits that could break application state, SecondLook provides a
            deterministic "Prompt to Fix" button on completed scans. It compiles every confirmed vulnerability
            or slop finding into an optimized prompt for Cursor, Windsurf, Claude Code, or Antigravity:
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[rgb(var(--fg)/0.08)] bg-[rgb(var(--fg)/0.03)] p-3 text-xs">
              <div className="font-semibold text-[rgb(var(--fg))]">Concise Coding Prompt</div>
              <p className="mt-1 text-[11px] text-[rgb(var(--fg)/0.6)]">
                Direct, dense instruction set tailored for modern AI code editors. Gives exact files, lines,
                and defensive requirements.
              </p>
            </div>
            <div className="rounded-xl border border-[rgb(var(--fg)/0.08)] bg-[rgb(var(--fg)/0.03)] p-3 text-xs">
              <div className="font-semibold text-[rgb(var(--fg))]">Step by Step Checklist Prompt</div>
              <p className="mt-1 text-[11px] text-[rgb(var(--fg)/0.6)]">
                Numbered execution checklist breaking down each finding with verification criteria and
                preservation rules.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Live AI vs Demo Simulation */}
        <section className={`${card} p-6`}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">
                Live AI vs Offline Demo Mode
              </h2>
              <p className="text-xs text-[rgb(var(--fg)/0.55)]">
                How SecondLook executes scans and connects to models
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-xs leading-relaxed text-[rgb(var(--fg)/0.7)]">
            <div className="flex items-start gap-2.5">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--fg)/0.6)]" />
              <div>
                <strong>Connecting Live Gemini:</strong> To run real-time audits against the Google Cloud
                Gemini 2.5 Flash model, add your key to <code className="rounded bg-[rgb(var(--fg)/0.06)] px-1.5 py-0.5">.env.local</code>:
                <pre className="mt-2 rounded-lg bg-[rgb(var(--fg)/0.05)] p-2.5 font-mono text-[11px] text-[rgb(var(--fg))]">
                  GEMINI_API_KEY="your-google-gemini-api-key"
                </pre>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--fg)/0.6)]" />
              <div>
                <strong>Fixed Request Budget:</strong> Scans run under a strict request cap (1 request for Zero AI Slop,
                2 requests for Security Audit). Upfront data packing gathers repository files before calling the model,
                preventing infinite loop charges or runaway token bills.
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <strong>Built-in Offline & Demo Mode:</strong> You can test every feature immediately without any API key.
                Zero AI Slop runs local deterministic regex and AST checks, and the Security Audit supports full offline
                verification flow.
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="mt-8 text-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-6 py-3 text-sm font-semibold text-[var(--on-fill)] transition hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Workspace
        </button>
      </div>
    </div>
  );
}


export function AgentsScreen() {
  return (
    <div className="mx-auto max-w-3xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgb(var(--fg)/0.55)]">Two agents</p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em] text-[rgb(var(--fg))]">Finder flags. Checker decides.</h1>
      <p className="mt-3 max-w-xl text-base text-[rgb(var(--fg)/0.62)]">
        Security Audit is a Red vs Blue check. Finder flags a possible weakness. Checker reads the same path and either confirms it or rejects a false alarm.
      </p>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--fill)] text-sm font-semibold text-[var(--on-fill)]">
            F
          </div>
          <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">Finder</h2>
          <p className="mt-2 text-sm leading-6 text-[rgb(var(--fg)/0.62)]">
            Walks the file list and marks a possible weakness with a file, a line, and an issue type.
          </p>
        </article>
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F2836B] text-sm font-semibold text-[#18181B]">
            C
          </div>
          <h2 className="text-lg font-semibold text-[rgb(var(--fg))]">Checker</h2>
          <p className="mt-2 text-sm leading-6 text-[rgb(var(--fg)/0.62)]">
            Verifies the real code path. Real issues get a patch. False alarms are dismissed with a reason.
          </p>
        </article>
      </div>
      <p className="mt-6 text-sm text-[rgb(var(--fg)/0.55)]">
        Live scans send your own files to Gemini Finder and Checker. The demo project stays on this device.
      </p>
    </div>
  );
}

export function SettingsScreen({
  settings,
  historyCount,
  onChange,
  onClearHistory,
}: {
  settings: Settings;
  historyCount: number;
  onChange: (next: Settings) => void;
  onClearHistory: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center py-10">
      <div className="w-full text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgb(var(--fg)/0.55)]">Settings</p>
        <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em] text-[rgb(var(--fg))]">Saved on this browser.</h1>
        <p className="mt-2 text-sm text-[rgb(var(--fg)/0.55)]">These choices stay in localStorage and change the app immediately.</p>
      </div>
      <div className={`${card} mt-8 w-full divide-y divide-[rgb(var(--fg)/0.08)]`}>
        <Row title="Theme" body="Light, dark, or match this device.">
          <div className="flex flex-wrap gap-2">
            {(["light", "dark", "system"] as ThemeChoice[]).map((choice) => (
              <Pill key={choice} active={settings.theme === choice} onClick={() => onChange({ ...settings, theme: choice })}>
                {choice}
              </Pill>
            ))}
          </div>
        </Row>
        <Row title="Results filter" body="The filter selected when a scan opens.">
          <div className="flex flex-wrap gap-2">
            {(["all", "high", "medium", "low"] as const).map((choice) => (
              <Pill
                key={choice}
                active={settings.severityFilter === choice}
                onClick={() => onChange({ ...settings, severityFilter: choice })}
              >
                {choice}
              </Pill>
            ))}
          </div>
        </Row>
        <Row
          title="False alarms"
          body={settings.showFalseAlarms ? "Checker rejections are listed." : "Checker rejections are hidden on Results and Summary."}
        >
          <Pill active={settings.showFalseAlarms} onClick={() => onChange({ ...settings, showFalseAlarms: !settings.showFalseAlarms })}>
            {settings.showFalseAlarms ? "Shown" : "Hidden"}
          </Pill>
        </Row>
        <Row title="List density" body={settings.density === "compact" ? "Results rows are tight." : "Results rows have comfortable padding."}>
          <div className="flex gap-2">
            {(["comfortable", "compact"] as const).map((choice) => (
              <Pill key={choice} active={settings.density === choice} onClick={() => onChange({ ...settings, density: choice })}>
                {choice}
              </Pill>
            ))}
          </div>
        </Row>
        <Row
          title="Google Gemini API Key"
          body="Used for Find AI Slop and live neural verification. Stored locally."
        >
          <div className="flex w-full max-w-xs items-center gap-2">
            <input
              type="password"
              value={settings.geminiApiKey || ""}
              onChange={(e) => onChange({ ...settings, geminiApiKey: e.target.value.trim() })}
              placeholder="Paste GEMINI_API_KEY"
              className="w-full rounded-xl border border-[rgb(var(--fg)/0.15)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[rgb(var(--fg))] outline-none placeholder:text-[rgb(var(--fg)/0.4)] focus:border-[#F2836B]"
            />
            {settings.geminiApiKey && (
              <button
                type="button"
                onClick={() => onChange({ ...settings, geminiApiKey: "" })}
                className="shrink-0 rounded-lg bg-[rgb(var(--fg)/0.06)] px-2.5 py-1.5 text-xs font-medium text-[rgb(var(--fg)/0.7)] hover:text-[rgb(var(--fg))]"
              >
                Clear
              </button>
            )}
          </div>
        </Row>
        <Row title="Scan history" body={historyCount === 0 ? "No saved scans." : `${historyCount} saved scan${historyCount === 1 ? "" : "s"}.`}>
          <button
            type="button"
            onClick={onClearHistory}
            disabled={historyCount === 0}
            className="rounded-full bg-[var(--fill)] px-4 py-2 text-sm font-medium text-[var(--on-fill)] disabled:opacity-40"
          >
            Clear history
          </button>
        </Row>
      </div>
    </div>
  );
}

function Row({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold text-[rgb(var(--fg))]">{title}</p>
        <p className="mt-1 text-sm text-[rgb(var(--fg)/0.55)]">{body}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${
        active ? "bg-[var(--fill)] text-[var(--on-fill)]" : "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]"
      }`}
    >
      {children}
    </button>
  );
}
