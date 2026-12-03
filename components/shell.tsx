"use client";

import { Bot, HelpCircle, History, Home, Settings, User } from "lucide-react";
import type { ReactNode } from "react";
import type { Screen } from "@/lib/types";

const NAV: { id: Screen; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "history", label: "Recent scans", icon: History },
  { id: "agents", label: "Agents", icon: Bot },
  { id: "about", label: "About & Usage", icon: HelpCircle },
  { id: "settings", label: "Settings", icon: Settings },
];

export function Shell({
  screen,
  onNavigate,
  children,
  footer,
}: {
  screen: Screen;
  onNavigate: (screen: Screen) => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen text-[#18181B] dark:text-zinc-100">
      <aside className="fixed bottom-0 left-0 top-0 z-40 hidden w-20 flex-col items-center border-r border-[rgba(24,24,27,0.06)] bg-[#F7F5FB]/80 py-6 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/80 md:flex">
        <nav className="mt-16 flex flex-col items-center gap-4">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={screen === item.id} onNavigate={onNavigate} />
          ))}
        </nav>
      </aside>

      <div className="md:pl-20">
        <header className="fixed left-0 right-0 top-0 z-30 h-16 border-b border-[rgba(24,24,27,0.06)] bg-[#F7F5FB]/80 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/80 md:left-20">
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 md:px-8 lg:px-12">
            <button type="button" onClick={() => onNavigate("home")} className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-[#18181B] dark:text-zinc-100">SecondLook</span>
            </button>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-[#F7F5FB] dark:bg-zinc-800 dark:text-zinc-100"
              title="Local session. Nothing is uploaded."
            >
              <User className="h-4 w-4" />
            </div>
          </div>
        </header>

        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 pb-24 pt-16 md:px-8 md:pb-10 lg:px-12">
          {children}
        </main>
        <footer className="px-4 py-6 text-center text-[13px] text-[rgba(24,24,27,0.55)] dark:text-zinc-500">
          {footer ?? <p>Agents run on Google Cloud Vertex AI with Gemini.</p>}
        </footer>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[rgba(24,24,27,0.08)] bg-[#F7F5FB]/95 px-2 py-2 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/95 md:hidden">
        {NAV.map((item) => (
          <NavButton key={item.id} item={item} active={screen === item.id} onNavigate={onNavigate} compact />
        ))}
      </nav>
    </div>
  );
}

function NavButton({
  item,
  active,
  onNavigate,
  compact = false,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onNavigate: (screen: Screen) => void;
  compact?: boolean;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      title={item.label}
      aria-current={active ? "page" : undefined}
      onClick={() => onNavigate(item.id)}
      className={`flex items-center justify-center rounded-xl transition ${
        compact ? "h-11 w-11" : "h-11 w-11"
      } ${
        active
          ? "bg-[#18181B] text-[#F7F5FB] dark:bg-zinc-100 dark:text-zinc-950"
          : "text-[rgba(24,24,27,0.55)] hover:bg-[rgba(24,24,27,0.06)] hover:text-[#18181B] dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
      }`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
