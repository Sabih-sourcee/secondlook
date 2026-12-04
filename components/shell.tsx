"use client";

import { Bot, Home, Settings, X } from "lucide-react";
import type { ReactNode } from "react";
import type { ScanRecord } from "@/lib/prefs";
import type { Screen } from "@/lib/types";
import { LogoMark } from "./ui";

const NAV: { id: Extract<Screen, "home" | "agents" | "settings">; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "agents", label: "Agents", icon: Bot },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Shell({
  screen,
  history,
  activeId,
  onNavigate,
  onOpenScan,
  onDeleteScan,
  onClearHistory,
  children,
  footer,
}: {
  screen: Screen;
  history: ScanRecord[];
  activeId: string | null;
  onNavigate: (screen: Screen) => void;
  onOpenScan: (id: string) => void;
  onDeleteScan: (id: string) => void;
  onClearHistory: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen text-[rgb(var(--fg))] md:pl-72">
      <aside className="flex w-full flex-col border-b border-[rgb(var(--fg)/0.08)] bg-[var(--bg)] md:fixed md:inset-y-0 md:left-0 md:w-72 md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-4 py-4">
          <LogoMark />
          <span className="text-base font-semibold tracking-tight text-[rgb(var(--fg))]">SecondLook</span>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                  active ? "bg-[var(--fill)] text-[var(--on-fill)]" : "text-[rgb(var(--fg))] hover:bg-[rgb(var(--fg)/0.06)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="mt-6 flex items-center justify-between px-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">Scans</p>
          {history.length > 0 && (
            <button type="button" onClick={onClearHistory} className="text-xs font-medium text-[rgb(var(--fg)/0.55)] hover:text-[rgb(var(--fg))]">
              Clear all
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1 px-3 py-2">
          {history.length === 0 && (
            <p className="rounded-xl px-3 py-4 text-[13px] leading-5 text-[rgb(var(--fg)/0.55)]">
              No scans yet. Choose a folder or try the demo project. Finished scans show up here.
            </p>
          )}
          {history.map((item) => {
            const open = item.id === activeId && (screen === "results" || screen === "detail" || screen === "summary");
            return (
              <div key={item.id} className={`flex items-center gap-1 rounded-xl pr-1 ${open ? "bg-[rgb(var(--fg)/0.06)]" : ""}`}>
                <button type="button" onClick={() => onOpenScan(item.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                  <span className="block truncate text-sm font-medium text-[rgb(var(--fg))]">{item.name}</span>
                  <span className="block truncate text-[12px] text-[rgb(var(--fg)/0.55)]">{formatWhen(item.scannedAt)}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => onDeleteScan(item.id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[rgb(var(--fg)/0.55)] hover:bg-[rgb(var(--fg)/0.08)] hover:text-[rgb(var(--fg))]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </aside>
      <div>
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 py-4 md:px-8 lg:px-12">{children}</main>
        <footer className="px-4 py-6 text-center text-[13px] text-[rgb(var(--fg)/0.55)]">
          {footer ?? <p>Agents run on Google Cloud Vertex AI with Gemini.</p>}
        </footer>
      </div>
    </div>
  );
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
