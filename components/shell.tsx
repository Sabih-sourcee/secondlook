"use client";

import { HelpCircle, Home, PanelLeft, PanelLeftClose, Settings, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ScanRecord } from "@/lib/prefs";
import type { Screen } from "@/lib/types";
import { LogoMark } from "./ui";

const NAV: { id: Extract<Screen, "home" | "help" | "settings">; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "help", label: "Help & Guide", icon: HelpCircle },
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
  // Requirement: Sidebar must be always hidden by default, with a button on top to hide/unhide
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleNavigate = (target: Screen) => {
    onNavigate(target);
    setSidebarOpen(false);
  };

  const handleOpenScan = (id: string) => {
    onOpenScan(id);
    setSidebarOpen(false);
  };

  return (
    <div className="relative min-h-screen text-[rgb(var(--fg))]">
      {/* Top Header with Sidebar Toggle Button and Logo */}
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-[rgb(var(--fg)/0.08)] bg-[var(--bg)]/90 px-4 backdrop-blur-md md:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-[rgb(var(--fg)/0.12)] bg-[var(--surface)] px-3 text-xs font-medium text-[rgb(var(--fg))] transition hover:bg-[rgb(var(--fg)/0.06)]"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeft className="h-4 w-4" />
            )}
            <span>{sidebarOpen ? "Hide sidebar" : "Show sidebar"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 transition hover:opacity-85"
          >
            <LogoMark className="h-7 w-7" />
            <span className="text-base font-semibold tracking-tight text-[rgb(var(--fg))]">
              SecondLook
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate("help")}
            aria-label="Help & Guide"
            title="Help & Guide"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgb(var(--fg)/0.08)] text-[rgb(var(--fg)/0.7)] transition hover:bg-[rgb(var(--fg)/0.06)] hover:text-[rgb(var(--fg))]"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNavigate("settings")}
            aria-label="Settings"
            title="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgb(var(--fg)/0.08)] text-[rgb(var(--fg)/0.7)] transition hover:bg-[rgb(var(--fg)/0.06)] hover:text-[rgb(var(--fg))]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Backdrop overlay when sidebar is open */}
      {sidebarOpen && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Close sidebar backdrop"
          onClick={() => setSidebarOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") setSidebarOpen(false);
          }}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity"
        />
      )}

      {/* Collapsible Sidebar Drawer (Hidden by default) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[rgb(var(--fg)/0.08)] bg-[var(--bg)] shadow-2xl transition-transform duration-200 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[rgb(var(--fg)/0.08)] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <LogoMark className="h-7 w-7" />
            <span className="text-base font-semibold tracking-tight text-[rgb(var(--fg))]">
              SecondLook
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[rgb(var(--fg)/0.6)] hover:bg-[rgb(var(--fg)/0.08)] hover:text-[rgb(var(--fg))]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-col gap-1 px-3 py-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                  active
                    ? "bg-[var(--fill)] text-[var(--on-fill)]"
                    : "text-[rgb(var(--fg))] hover:bg-[rgb(var(--fg)/0.06)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 flex items-center justify-between px-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[rgb(var(--fg)/0.55)]">
            Scans
          </p>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs font-medium text-[rgb(var(--fg)/0.55)] hover:text-[rgb(var(--fg))]"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
          {history.length === 0 && (
            <p className="rounded-xl px-3 py-4 text-[13px] leading-5 text-[rgb(var(--fg)/0.55)]">
              No scans yet. Choose a folder or try the demo project. Finished scans show up here.
            </p>
          )}
          {history.map((item) => {
            const open =
              item.id === activeId &&
              (screen === "results" || screen === "detail" || screen === "summary");
            return (
              <div
                key={item.id}
                className={`flex items-center gap-1 rounded-xl pr-1 ${
                  open ? "bg-[rgb(var(--fg)/0.06)]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpenScan(item.id)}
                  className="min-w-0 flex-1 px-3 py-2 text-left"
                >
                  <span className="block truncate text-sm font-medium text-[rgb(var(--fg))]">
                    {item.name}
                  </span>
                  <span className="block truncate text-[12px] text-[rgb(var(--fg)/0.55)]">
                    {formatWhen(item.scannedAt)}
                  </span>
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

      {/* Main Workspace (Full width since sidebar is hidden by default) */}
      <div className="w-full">
        <main className="mx-auto min-h-[calc(100vh-7.5rem)] max-w-7xl px-4 py-4 md:px-8 lg:px-12">
          {children}
        </main>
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
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
