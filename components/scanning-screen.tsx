"use client";

import { CheckCircle2, CircleStop, Clock, FileCode, FileText, Flag, Folder, FolderOpen, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { DEBATE, DEMO_TREE } from "@/lib/data";
import type { Project, TreeNode } from "@/lib/types";
import { CheckerAvatar, CheckingChip, FinderAvatar, card } from "./ui";

const DURATION = 13000;

export function ScanningScreen({
  project,
  onStop,
  onDone,
}: {
  project: Project;
  onStop: () => void;
  onDone: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const started = performance.now();
    let frame = 0;
    let timer = 0;
    let stopped = false;
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / DURATION);
      setProgress(p);
      setShown(Math.min(DEBATE.length, Math.ceil(p * DEBATE.length)));
      if (p < 1) frame = requestAnimationFrame(tick);
      else timer = window.setTimeout(() => {
        if (!stopped) onDone();
      }, 700);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [onDone, project.name]);

  const visible = DEBATE.slice(0, shown);
  const flagged = visible.filter((m) => m.agent === "finder").length;
  const confirmed = visible.filter((m) => m.chip === "real").length;
  const dismissed = visible.filter((m) => m.chip === "false").length;
  const scanned = Math.min(project.files.length, Math.round(progress * project.files.length));
  const cursor =
    project.files[Math.min(project.files.length - 1, Math.floor(progress * Math.max(project.files.length - 1, 0)))] ??
    project.files[0];
  const percent = Math.round(progress * 100);
  const latest = visible.filter((m) => m.chip === "real" || m.chip === "false").slice(-4).reverse();

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[rgba(24,24,27,0.08)] bg-[#FFFFFF] px-5 py-4 shadow-[0_8px_28px_-16px_rgba(24,24,27,0.18)]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgba(24,24,27,0.06)] text-[#18181B]">
            <Folder className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-lg font-semibold">{project.name}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-0.5 text-[11px] font-medium text-[rgba(24,24,27,0.7)]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#18181B]" />
                {percent >= 100 ? "Finishing" : "Scanning"}
              </span>
            </div>
            <p className="truncate text-[13px] text-[rgba(24,24,27,0.55)]">{project.path}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex w-48 items-center gap-3 sm:w-64">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgba(24,24,27,0.08)]">
              <div className="h-full rounded-full bg-[#F2836B] transition-all" style={{ width: `${percent}%` }} />
            </div>
            <span className="w-10 text-sm font-medium tabular-nums">{percent}%</span>
          </div>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 rounded-full bg-[#18181B] px-5 py-2.5 text-sm font-medium text-[#F7F5FB] transition hover:opacity-90"
          >
            <CircleStop className="h-4 w-4" />
            Stop scan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Counter label="Files scanned" icon={<FileText className="h-5 w-5" />} value={String(scanned)} suffix={`/${project.files.length}`} />
        <Counter label="Flagged" icon={<Flag className="h-5 w-5" />} value={String(flagged)} />
        <Counter label="Confirmed" icon={<ShieldAlert className="h-5 w-5" />} value={String(confirmed)} accent />
        <Counter label="Dismissed" icon={<CheckCircle2 className="h-5 w-5" />} value={String(dismissed)} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <div className={`${card} p-5 xl:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#18181B]">Project files</h2>
            <span className="text-[11px] font-medium text-[rgba(24,24,27,0.55)]">{project.files.length} total</span>
          </div>
          {project.source === "demo" ? <DemoTree progress={progress} /> : <LocalList files={project.files} progress={progress} />}
          {project.capped && (
            <p className="mt-3 text-[11px] text-[rgba(24,24,27,0.55)]">Stopped at 500 files. node_modules and .git are skipped.</p>
          )}
        </div>

        <div className={`${card} flex flex-col gap-4 p-5 xl:col-span-6`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#18181B]">Agent debate</h2>
              <span className="rounded-full bg-[rgba(24,24,27,0.05)] px-2.5 py-0.5 text-[11px] font-medium text-[rgba(24,24,27,0.55)]">
                Live
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-[rgba(24,24,27,0.55)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#18181B]" />
                Finder
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F2836B]" />
                Checker
              </span>
            </div>
          </div>

          <div className="flex max-h-[560px] flex-col gap-4 overflow-y-auto pr-1">
            {visible.map((message) => {
              const finder = message.agent === "finder";
              return (
                <div key={message.id} className={`rise flex max-w-[92%] items-start gap-3 ${finder ? "" : "flex-row-reverse self-end"}`}>
                  {finder ? <FinderAvatar /> : <CheckerAvatar />}
                  <div className={`flex flex-col gap-1.5 ${finder ? "" : "items-end"}`}>
                    <div className="flex items-center gap-2 text-xs">
                      {finder ? (
                        <>
                          <span className="font-medium">Finder</span>
                          <span className="text-[rgba(24,24,27,0.55)]">{message.time}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-[rgba(24,24,27,0.55)]">{message.time}</span>
                          <span className="font-medium">Checker</span>
                        </>
                      )}
                    </div>
                    <div
                      className={`flex flex-col gap-2 rounded-2xl p-4 ${
                        message.chip === "real"
                          ? "bg-[#F2836B]/[0.12]"
                          : "bg-[rgba(24,24,27,0.04)]"
                      } ${finder ? "rounded-tl-sm" : "rounded-tr-sm"} ${message.spotlight ? "outline outline-1 outline-[rgba(24,24,27,0.18)]" : ""}`}
                    >
                      <p className="text-sm leading-[22px]">
                        {message.file && <span className="font-medium">{message.file} </span>}
                        {message.text}
                      </p>
                      {message.chip === "checking" && <CheckingChip />}
                      {message.chip === "real" && (
                        <div className={finder ? "" : "flex justify-end"}>
                          <span className="rounded-full bg-[#F2836B]/[0.2] px-2.5 py-1 text-xs font-medium text-[#F2836B]">
                            Real
                          </span>
                        </div>
                      )}
                      {message.chip === "false" && (
                        <div className="flex justify-end">
                          <span className="rounded-full bg-[rgba(24,24,27,0.08)] px-2.5 py-1 text-xs font-medium text-[rgba(24,24,27,0.62)]">
                            False alarm
                          </span>
                        </div>
                      )}
                      {message.spotlight && (
                        <p className="text-xs font-medium text-[rgba(24,24,27,0.62)]">Checker rejected this flag. Nothing to patch.</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1 text-[rgba(24,24,27,0.55)]">
            <div className="flex items-center gap-1 rounded-full bg-[rgba(24,24,27,0.05)] px-3 py-1.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#18181B]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#18181B] [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#18181B] [animation-delay:300ms]" />
            </div>
            <span className="truncate text-[13px]">
              {percent >= 100 ? "Checker is closing the report..." : `Finder is inspecting ${cursor ?? "files"}...`}
            </span>
          </div>
        </div>

        <div className={`${card} p-5 xl:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#18181B]">Live findings</h2>
            <span className="rounded-full bg-[#F2836B]/[0.16] px-2 py-0.5 text-[11px] font-medium text-[#F2836B]">
              {confirmed} real
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {latest.length === 0 && <p className="text-[13px] text-[rgba(24,24,27,0.55)]">Confirmed issues will land here.</p>}
            {latest.map((message) => {
              const file = DEBATE.find((d) => d.findingId === message.findingId && d.file)?.file ?? "";
              const high = message.findingId === "sql" || message.findingId === "key" || message.findingId === "auth";
              return (
                <div key={message.id} className="rise flex flex-col gap-1.5 rounded-xl bg-[rgba(24,24,27,0.03)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-medium text-[rgba(24,24,27,0.55)]">{file}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        message.chip === "false"
                          ? "bg-[rgba(24,24,27,0.06)] text-[rgba(24,24,27,0.55)]"
                          : high
                            ? "bg-[#F2836B]/[0.16] text-[#F2836B]"
                            : "bg-[rgba(24,24,27,0.06)] text-[rgba(24,24,27,0.62)]"
                      }`}
                    >
                      {message.chip === "false" ? "False alarm" : high ? "High" : "Medium"}
                    </span>
                  </div>
                  <span className="text-sm font-medium">{titleFor(message.findingId)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function titleFor(id: string) {
  const map: Record<string, string> = {
    sql: "SQL injection in login query",
    key: "Exposed API key",
    auth: "Missing auth check on profile",
    upload: "Unsafe file upload",
    secret: "Hard-coded secret",
    cors: "Open CORS",
    debug: "Debug mode on",
  };
  return map[id] ?? id;
}

function Counter({
  label,
  icon,
  value,
  suffix,
  accent = false,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  suffix?: string;
  accent?: boolean;
}) {
  return (
    <div className={`${card} relative overflow-hidden p-5`}>
      {accent && <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[#F2836B]/[0.18]" />}
      <div className="relative flex items-center justify-between">
        <span className={`text-xs font-medium ${accent ? "text-[#F2836B]" : "text-[rgba(24,24,27,0.55)]"}`}>{label}</span>
        <span className={accent ? "text-[#F2836B]" : "text-[rgba(24,24,27,0.55)]"}>{icon}</span>
      </div>
      <div className="relative mt-2 flex items-baseline gap-1">
        <span className={`text-[32px] font-semibold leading-10 tabular-nums ${accent ? "text-[#F2836B]" : "text-[#18181B]"}`}>
          {value}
        </span>
        {suffix && <span className="text-base text-[rgba(24,24,27,0.55)] tabular-nums">{suffix}</span>}
      </div>
    </div>
  );
}

function fileState(path: string, progress: number) {
  const flat = flatten(DEMO_TREE);
  const index = flat.findIndex((file) => file.path === path);
  if (index < 0) return "pending" as const;
  const cursor = Math.floor(progress * flat.length);
  if (index < cursor) return "done" as const;
  if (index === cursor) return "current" as const;
  return "pending" as const;
}

function flatten(nodes: TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  for (const node of nodes) {
    if (node.kind === "file") out.push(node);
    if (node.children) out.push(...flatten(node.children));
  }
  return out;
}

function DemoTree({ progress }: { progress: number }) {
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      {DEMO_TREE.map((node) => (
        <TreeBranch key={node.path} node={node} progress={progress} depth={0} />
      ))}
    </div>
  );
}

function TreeBranch({ node, progress, depth }: { node: TreeNode; progress: number; depth: number }) {
  if (node.kind === "dir") {
    return (
      <div className={depth ? "pl-4" : ""}>
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
          <FolderOpen className="h-4 w-4 text-[rgba(24,24,27,0.55)]" />
          <span className="text-sm font-medium">{node.name}</span>
        </div>
        <div className="flex flex-col gap-1">
          {node.children?.map((child) => (
            <TreeBranch key={child.path} node={child} progress={progress} depth={depth + 1} />
          ))}
        </div>
      </div>
    );
  }
  const state = fileState(node.path, progress);
  return (
    <div className={depth ? "pl-4" : ""}>
      <div
        className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${
          state === "current"
            ? "bg-[rgba(24,24,27,0.06)] text-[#18181B]"
            : state === "pending"
              ? "text-[rgba(24,24,27,0.55)]"
              : "text-[#18181B]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileCode className="h-4 w-4 shrink-0" />
          <span className="truncate">{node.name}</span>
        </div>
        {state === "current" && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#18181B]" />}
        {state === "done" && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#18181B]" />}
        {state === "pending" && <Clock className="h-3.5 w-3.5 shrink-0" />}
      </div>
    </div>
  );
}

function LocalList({ files, progress }: { files: string[]; progress: number }) {
  if (!files.length) {
    return <p className="text-[13px] text-[rgba(24,24,27,0.55)]">No source files in this folder. The demo findings still run.</p>;
  }
  const cursor = Math.min(files.length - 1, Math.floor(progress * files.length));
  const start = Math.max(0, cursor - 6);
  const slice = files.slice(start, start + 14);
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      {slice.map((file, index) => {
        const absolute = start + index;
        const state = absolute < cursor ? "done" : absolute === cursor ? "current" : "pending";
        return (
          <div
            key={file}
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${
              state === "current" ? "bg-[rgba(24,24,27,0.06)]" : state === "pending" ? "text-[rgba(24,24,27,0.55)]" : ""
            }`}
          >
            <span className="truncate">{file}</span>
            {state === "current" && <Loader2 className="h-4 w-4 animate-spin text-[#18181B]" />}
            {state === "done" && <CheckCircle2 className="h-4 w-4" />}
            {state === "pending" && <Clock className="h-3.5 w-3.5" />}
          </div>
        );
      })}
    </div>
  );
}
