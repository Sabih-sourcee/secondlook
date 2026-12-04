"use client";

import {
  AlertCircle,
  CheckCircle2,
  CircleStop,
  Clock,
  FileCode,
  FileText,
  Flag,
  Folder,
  FolderOpen,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DEBATE, DEMO_TREE } from "@/lib/data";
import { selectFilesForScan } from "@/lib/files";
import type {
  DebateMessage,
  Finding,
  Project,
  ScanEvent,
  TreeNode,
} from "@/lib/types";
import { CheckerAvatar, CheckingChip, FinderAvatar, card } from "./ui";

const DURATION = 13000;

export function ScanningScreen({
  project,
  onStop,
  onDone,
}: {
  project: Project;
  onStop: () => void;
  onDone: (findings?: Finding[], durationMs?: number) => void;
}) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Demo simulation state
  const [demoProgress, setDemoProgress] = useState(0);
  const [demoShown, setDemoShown] = useState(0);

  // Live AI scan state
  const [scannedCount, setScannedCount] = useState(0);
  const [totalToScan, setTotalToScan] = useState(() =>
    project.source === "local"
      ? Math.max(1, selectFilesForScan(project).length)
      : project.files.length,
  );
  const [currentFile, setCurrentFile] = useState<string>(
    project.files[0] ?? "",
  );
  const [liveDebate, setLiveDebate] = useState<DebateMessage[]>([]);
  const [liveFindings, setLiveFindings] = useState<Finding[]>([]);
  const [scanDone, setScanDone] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // 3-second startup processing
  const [processStep, setProcessStep] = useState(1);
  const [isScanningStarted, setIsScanningStarted] = useState(false);

  useEffect(() => {
    let step = 1;
    const interval = window.setInterval(() => {
      step += 1;
      if (step > 3) {
        window.clearInterval(interval);
        setIsScanningStarted(true);
      } else {
        setProcessStep(step);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  // Demo mode timer (preserves offline fallback)
  useEffect(() => {
    if (project.source !== "demo" || !isScanningStarted) return;
    const started = performance.now();
    let frame = 0;
    let timer = 0;
    let stopped = false;

    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / DURATION);
      setDemoProgress(p);
      setDemoShown(Math.min(DEBATE.length, Math.ceil(p * DEBATE.length)));
      if (p < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        timer = window.setTimeout(() => {
          if (!stopped) onDoneRef.current();
        }, 700);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [project, isScanningStarted]);

  // Live SSE scan stream for uploaded local folders
  useEffect(() => {
    if (project.source !== "local" || !isScanningStarted) return;

    const controller = new AbortController();
    let finishTimer = 0;
    const collectedFindings: Finding[] = [];

    const runLiveScan = async () => {
      const scanFiles = selectFilesForScan(project);
      if (!scanFiles.length) {
        setScanDone(true);
        finishTimer = window.setTimeout(() => onDoneRef.current([], 0), 500);
        return;
      }

      setTotalToScan(scanFiles.length);
      setCurrentFile(scanFiles[0].path);

      try {
        const response = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: scanFiles }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(
            errJson.error || `Scan request failed (${response.status})`,
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame
              .split("\n")
              .find((entry) => entry.startsWith("data: "));
            if (!line) continue;

            const event = JSON.parse(line.slice(6)) as ScanEvent;

            if (event.type === "progress") {
              setScannedCount(event.scanned);
              setTotalToScan(event.total);
              setCurrentFile(event.currentFile);
            } else if (event.type === "finder_flag") {
              setLiveDebate((prev) => [...prev, event.message]);
            } else if (event.type === "checker_verdict") {
              collectedFindings.push(event.finding);
              setLiveFindings([...collectedFindings]);
              setLiveDebate((prev) =>
                prev
                  .map((m) =>
                    m.agent === "finder" && m.findingId === event.finding.id
                      ? { ...m, chip: undefined }
                      : m,
                  )
                  .concat(event.message),
              );
            } else if (event.type === "error") {
              setScanError(event.message);
            } else if (event.type === "complete") {
              setScannedCount(scanFiles.length);
              setScanDone(true);
              finishTimer = window.setTimeout(() => {
                if (!controller.signal.aborted) {
                  onDoneRef.current(collectedFindings, event.durationMs);
                }
              }, 750);
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setScanError(
          err instanceof Error
            ? err.message
            : "Failed to connect to AI scan service.",
        );
      }
    };

    runLiveScan();

    return () => {
      controller.abort();
      window.clearTimeout(finishTimer);
    };
  }, [project, isScanningStarted]);

  const isDemo = project.source === "demo";
  const progress = isDemo
    ? demoProgress
    : scanDone
      ? 1
      : Math.min(0.96, scannedCount / Math.max(1, totalToScan));

  const visible = isDemo ? DEBATE.slice(0, demoShown) : liveDebate;
  const flagged = visible.filter((m) => m.agent === "finder").length;
  const confirmed = visible.filter((m) => m.chip === "real").length;
  const dismissed = visible.filter((m) => m.chip === "false").length;

  const displayedScanned = isDemo
    ? Math.min(
        project.files.length,
        Math.round(progress * project.files.length),
      )
    : scannedCount;
  const displayedTotal = isDemo ? project.files.length : totalToScan;

  const cursor = isDemo
    ? (project.files[
        Math.min(
          project.files.length - 1,
          Math.floor(progress * Math.max(project.files.length - 1, 0)),
        )
      ] ?? project.files[0])
    : currentFile;

  const percent = Math.round(progress * 100);
  const demoLatest = visible
    .filter((m) => m.chip === "real" || m.chip === "false")
    .slice(-4)
    .reverse();
  const liveLatest = liveFindings.slice(-4).reverse();

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[rgb(var(--fg)/0.08)] bg-[var(--surface)] px-5 py-4 shadow-[0_8px_28px_-16px_rgb(var(--fg)/0.18)]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]">
            <Folder className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-lg font-semibold">
                {project.name}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgb(var(--fg)/0.06)] px-2.5 py-0.5 text-[11px] font-medium text-[rgb(var(--fg)/0.7)]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--fill)]" />
                {!isScanningStarted
                  ? `Processing ${processStep} of 3`
                  : percent >= 100
                    ? "Finishing"
                    : "Scanning"}
              </span>
            </div>
            <p className="truncate text-[13px] text-[rgb(var(--fg)/0.55)]">
              {project.path}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex w-48 items-center gap-3 sm:w-64">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgb(var(--fg)/0.08)]">
              <div
                className="h-full rounded-full bg-[#F2836B] transition-all duration-300"
                style={{ width: isScanningStarted ? `${percent}%` : `${(processStep / 3) * 20}%` }}
              />
            </div>
            <span className="w-10 text-sm font-medium tabular-nums">
              {isScanningStarted ? `${percent}%` : "0%"}
            </span>
          </div>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-fill)] transition hover:opacity-90"
          >
            <CircleStop className="h-4 w-4" />
            Stop scan
          </button>
        </div>
      </div>

      {scanError && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#F2836B]/40 bg-[#F2836B]/[0.1] px-4 py-3 text-sm text-[#18181B]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#F2836B]" />
          <span>{scanError}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Counter
          label="Files scanned"
          icon={<FileText className="h-5 w-5" />}
          value={String(displayedScanned)}
          suffix={`/${displayedTotal}`}
        />
        <Counter
          label="Flagged"
          icon={<Flag className="h-5 w-5" />}
          value={String(flagged)}
        />
        <Counter
          label="Confirmed"
          icon={<ShieldAlert className="h-5 w-5" />}
          value={String(confirmed)}
          accent
        />
        <Counter
          label="Dismissed"
          icon={<CheckCircle2 className="h-5 w-5" />}
          value={String(dismissed)}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <div className={`${card} p-5 xl:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[rgb(var(--fg))]">
              Project files
            </h2>
            <span className="text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
              {project.files.length} total
            </span>
          </div>
          {isDemo ? (
            <DemoTree progress={progress} />
          ) : (
            <LocalList files={project.files} progress={progress} />
          )}
          {project.capped && (
            <p className="mt-3 text-[11px] text-[rgb(var(--fg)/0.55)]">
              Stopped at 500 files. node_modules and .git are skipped.
            </p>
          )}
        </div>

        <div className={`${card} flex flex-col gap-4 p-5 xl:col-span-6`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[rgb(var(--fg))]">
                Agent debate
              </h2>
              <span className="rounded-full bg-[rgb(var(--fg)/0.05)] px-2.5 py-0.5 text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
                Live
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--fill)]" />
                Finder
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F2836B]" />
                Checker
              </span>
            </div>
          </div>

          <div className="flex max-h-[560px] flex-col gap-4 overflow-y-auto pr-1">
            {!isScanningStarted && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgb(var(--fg)/0.12)] p-10 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#F2836B]" />
                <p className="mt-3 text-sm font-semibold text-[rgb(var(--fg))]">
                  Processing {processStep} of 3
                </p>
                <p className="mt-1 text-xs text-[rgb(var(--fg)/0.55)]">
                  Loading project files and initializing Gemini Flash-Lite agents.
                </p>
              </div>
            )}
            {isScanningStarted && visible.length === 0 && !isDemo && (
              <p className="py-6 text-center text-[13px] text-[rgb(var(--fg)/0.55)]">
                Finder is scanning your source files for security weaknesses...
              </p>
            )}
            {visible.map((message) => {
              const finder = message.agent === "finder";
              return (
                <div
                  key={message.id}
                  className={`rise flex max-w-[92%] items-start gap-3 ${finder ? "" : "flex-row-reverse self-end"}`}
                >
                  {finder ? <FinderAvatar /> : <CheckerAvatar />}
                  <div
                    className={`flex flex-col gap-1.5 ${finder ? "" : "items-end"}`}
                  >
                    <div className="flex items-center gap-2 text-xs">
                      {finder ? (
                        <>
                          <span className="font-medium">Finder</span>
                          <span className="text-[rgb(var(--fg)/0.55)]">
                            {message.time}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[rgb(var(--fg)/0.55)]">
                            {message.time}
                          </span>
                          <span className="font-medium">Checker</span>
                        </>
                      )}
                    </div>
                    <div
                      className={`flex flex-col gap-2 rounded-2xl p-4 ${
                        message.chip === "real"
                          ? "bg-[#F2836B]/[0.12]"
                          : "bg-[rgb(var(--fg)/0.04)]"
                      } ${finder ? "rounded-tl-sm" : "rounded-tr-sm"} ${message.spotlight ? "outline outline-1 outline-[rgb(var(--fg)/0.18)]" : ""}`}
                    >
                      <p className="text-sm leading-[22px]">
                        {message.file && isDemo && (
                          <span className="font-medium">{message.file} </span>
                        )}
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
                          <span className="rounded-full bg-[rgb(var(--fg)/0.08)] px-2.5 py-1 text-xs font-medium text-[rgb(var(--fg)/0.62)]">
                            False alarm
                          </span>
                        </div>
                      )}
                      {message.spotlight && (
                        <p className="text-xs font-medium text-[rgb(var(--fg)/0.62)]">
                          Checker rejected this flag. Nothing to patch.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1 text-[rgb(var(--fg)/0.55)]">
            <div className="flex items-center gap-1 rounded-full bg-[rgb(var(--fg)/0.05)] px-3 py-1.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--fill)]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--fill)] [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--fill)] [animation-delay:300ms]" />
            </div>
            <span className="truncate text-[13px]">
              {percent >= 100
                ? "Checker is closing the report..."
                : flagged > confirmed + dismissed
                  ? "Checker is verifying Finder's flagged code..."
                  : `Finder is inspecting ${cursor ?? "files"}...`}
            </span>
          </div>
        </div>

        <div className={`${card} p-5 xl:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[rgb(var(--fg))]">
              Live findings
            </h2>
            <span className="rounded-full bg-[#F2836B]/[0.16] px-2 py-0.5 text-[11px] font-medium text-[#F2836B]">
              {confirmed} real
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {(isDemo ? demoLatest.length === 0 : liveLatest.length === 0) && (
              <p className="text-[13px] text-[rgb(var(--fg)/0.55)]">
                Confirmed issues will land here.
              </p>
            )}
            {isDemo
              ? demoLatest.map((message) => {
                  const file =
                    DEBATE.find(
                      (d) => d.findingId === message.findingId && d.file,
                    )?.file ?? "";
                  const high =
                    message.findingId === "sql" ||
                    message.findingId === "key" ||
                    message.findingId === "auth";
                  return (
                    <div
                      key={message.id}
                      className="rise flex flex-col gap-1.5 rounded-xl bg-[rgb(var(--fg)/0.03)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
                          {file}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            message.chip === "false"
                              ? "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg)/0.55)]"
                              : high
                                ? "bg-[#F2836B]/[0.16] text-[#F2836B]"
                                : "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg)/0.62)]"
                          }`}
                        >
                          {message.chip === "false"
                            ? "False alarm"
                            : high
                              ? "High"
                              : "Medium"}
                        </span>
                      </div>
                      <span className="text-sm font-medium">
                        {titleFor(message.findingId)}
                      </span>
                    </div>
                  );
                })
              : liveLatest.map((finding) => (
                  <div
                    key={finding.id}
                    className="rise flex flex-col gap-1.5 rounded-xl bg-[rgb(var(--fg)/0.03)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-medium text-[rgb(var(--fg)/0.55)]">
                        {finding.file}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          finding.verdict === "dismissed"
                            ? "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg)/0.55)]"
                            : finding.severity === "high"
                              ? "bg-[#F2836B]/[0.16] text-[#F2836B]"
                              : "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg)/0.62)]"
                        }`}
                      >
                        {finding.verdict === "dismissed"
                          ? "False alarm"
                          : finding.severity[0].toUpperCase() +
                            finding.severity.slice(1)}
                      </span>
                    </div>
                    <span className="text-sm font-medium">{finding.title}</span>
                  </div>
                ))}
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
      {accent && (
        <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[#F2836B]/[0.18]" />
      )}
      <div className="relative flex items-center justify-between">
        <span
          className={`text-xs font-medium ${accent ? "text-[#F2836B]" : "text-[rgb(var(--fg)/0.55)]"}`}
        >
          {label}
        </span>
        <span
          className={accent ? "text-[#F2836B]" : "text-[rgb(var(--fg)/0.55)]"}
        >
          {icon}
        </span>
      </div>
      <div className="relative mt-2 flex items-baseline gap-1">
        <span
          className={`text-[32px] font-semibold leading-10 tabular-nums ${accent ? "text-[#F2836B]" : "text-[rgb(var(--fg))]"}`}
        >
          {value}
        </span>
        {suffix && (
          <span className="text-base text-[rgb(var(--fg)/0.55)] tabular-nums">
            {suffix}
          </span>
        )}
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

function TreeBranch({
  node,
  progress,
  depth,
}: {
  node: TreeNode;
  progress: number;
  depth: number;
}) {
  if (node.kind === "dir") {
    return (
      <div className={depth ? "pl-4" : ""}>
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
          <FolderOpen className="h-4 w-4 text-[rgb(var(--fg)/0.55)]" />
          <span className="text-sm font-medium">{node.name}</span>
        </div>
        <div className="flex flex-col gap-1">
          {node.children?.map((child) => (
            <TreeBranch
              key={child.path}
              node={child}
              progress={progress}
              depth={depth + 1}
            />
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
            ? "bg-[rgb(var(--fg)/0.06)] text-[rgb(var(--fg))]"
            : state === "pending"
              ? "text-[rgb(var(--fg)/0.55)]"
              : "text-[rgb(var(--fg))]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileCode className="h-4 w-4 shrink-0" />
          <span className="truncate">{node.name}</span>
        </div>
        {state === "current" && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[rgb(var(--fg))]" />
        )}
        {state === "done" && (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[rgb(var(--fg))]" />
        )}
        {state === "pending" && <Clock className="h-3.5 w-3.5 shrink-0" />}
      </div>
    </div>
  );
}

function LocalList({ files, progress }: { files: string[]; progress: number }) {
  if (!files.length) {
    return (
      <p className="text-[13px] text-[rgb(var(--fg)/0.55)]">
        No source files in this folder.
      </p>
    );
  }
  const cursor = Math.min(
    files.length - 1,
    Math.floor(progress * files.length),
  );
  const start = Math.max(0, cursor - 6);
  const slice = files.slice(start, start + 14);
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      {slice.map((file, index) => {
        const absolute = start + index;
        const state =
          absolute < cursor
            ? "done"
            : absolute === cursor
              ? "current"
              : "pending";
        return (
          <div
            key={file}
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${
              state === "current"
                ? "bg-[rgb(var(--fg)/0.06)]"
                : state === "pending"
                  ? "text-[rgb(var(--fg)/0.55)]"
                  : ""
            }`}
          >
            <span className="truncate">{file}</span>
            {state === "current" && (
              <Loader2 className="h-4 w-4 animate-spin text-[rgb(var(--fg))]" />
            )}
            {state === "done" && <CheckCircle2 className="h-4 w-4" />}
            {state === "pending" && <Clock className="h-3.5 w-3.5" />}
          </div>
        );
      })}
    </div>
  );
}
