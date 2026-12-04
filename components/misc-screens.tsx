"use client";

import type { Settings, ThemeChoice } from "@/lib/prefs";
import { card } from "./ui";

export function AgentsScreen() {
  return (
    <div className="max-w-3xl py-10">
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
    <div className="max-w-2xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgb(var(--fg)/0.55)]">Settings</p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em] text-[rgb(var(--fg))]">Saved on this browser.</h1>
      <p className="mt-2 text-sm text-[rgb(var(--fg)/0.55)]">These choices stay in localStorage and change the app immediately.</p>
      <div className={`${card} mt-8 divide-y divide-[rgb(var(--fg)/0.08)]`}>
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
