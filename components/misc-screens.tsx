"use client";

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
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)]">
        Recent scans
      </p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em]">
        Pick up where you left off.
      </h1>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {RECENT.map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={() => onOpenDemo(item.name, item.path)}
            className={`${card} p-6 text-left`}
          >
            <p className="text-base font-semibold text-[#18181B]">
              {item.name}
            </p>
            <p className="mt-1 text-[13px] text-[rgba(24,24,27,0.55)]">
              {item.path}
            </p>
            <p className="mt-4 text-xs font-medium text-[rgba(24,24,27,0.55)]">
              {item.when}
            </p>
          </button>
        ))}
      </div>
      {project && (
        <button
          type="button"
          onClick={onResults}
          className="mt-6 text-sm font-medium text-[#18181B]"
        >
          Open the latest {project.name} report
        </button>
      )}
    </div>
  );
}

export function AgentsScreen() {
  return (
    <div className="max-w-3xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)]">
        Two agents
      </p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em]">
        Finder flags. Checker decides.
      </h1>
      <p className="mt-3 max-w-xl text-base text-[rgba(24,24,27,0.62)]">
        SecondLook never treats a first guess as a finding. The Checker reads
        the same path and either agrees or throws the flag out.
      </p>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#18181B] text-sm font-semibold text-[#F7F5FB]">
            F
          </div>
          <h2 className="text-lg font-semibold">Finder</h2>
          <p className="mt-2 text-sm leading-6 text-[rgba(24,24,27,0.62)]">
            Walks the file list and marks a possible weakness with a file, a
            line, and an issue type.
          </p>
        </article>
        <article className={`${card} p-6`}>
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#F2836B] text-sm font-semibold text-[#18181B]">
            C
          </div>
          <h2 className="text-lg font-semibold">Checker</h2>
          <p className="mt-2 text-sm leading-6 text-[rgba(24,24,27,0.62)]">
            Verifies the real code path. Real issues get a patch. False alarms
            are dismissed with a reason.
          </p>
        </article>
      </div>
    </div>
  );
}

export function SettingsScreen() {
  return (
    <div className="max-w-2xl py-10">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(24,24,27,0.55)]">
        Settings
      </p>
      <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.02em]">
        In-memory review. Zero code storage.
      </h1>
      <div className={`${card} mt-8 divide-y divide-[rgba(24,24,27,0.06)]`}>
        <Row
          title="Folder read & analysis"
          body="Source files are read locally in your browser and analyzed in memory by Gemini Finder & Checker agents. Your code is never stored on a server."
        />
        <Row
          title="Defensive only"
          body="SecondLook writes defensive patches. It never generates attack payloads or exploit steps."
        />
        <Row
          title="Demo project"
          body="Try demo project loads a bundled file tree and reviewed findings for instant offline walkthroughs."
        />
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
