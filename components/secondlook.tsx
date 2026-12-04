"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cloneFindings, reportMarkdown } from "@/lib/data";
import { pickDirectory, projectFromDrop, projectFromFileList } from "@/lib/files";
import { buildPatchedZip } from "@/lib/patcher";
import {
  applyTheme,
  DEFAULT_SETTINGS,
  loadHistory,
  loadSettings,
  saveHistory,
  saveSettings,
  type ScanMode,
  type ScanRecord,
  type Settings,
} from "@/lib/prefs";
import { runZeroAiSlopAudit } from "@/src/engine/zeroAiSlopAgent";
import { CodeIngestionService } from "@/src/services/githubIngestion";
import type { ConfirmedSlopFinding, ProjectSnapshot } from "@/src/types/slopAudit";
import type { Finding, Project, Screen } from "@/lib/types";
import { DetailScreen } from "./detail-screen";
import { HomeScreen } from "./home-screen";
import { AgentsScreen, SettingsScreen } from "./misc-screens";
import { ResultsScreen } from "./results-screen";
import { ScanningScreen } from "./scanning-screen";
import { Shell } from "./shell";
import { SlopAuditResults, SlopScanScreen } from "./slop-panels";
import { SummaryScreen } from "./summary-screen";

function stripLineNumbers(content: string) {
  return content.replace(/^\d+: /gm, "");
}

function snapshotToProject(snapshot: ProjectSnapshot, keepNumbered: boolean): Project {
  const contents: Record<string, string> = {};
  for (const file of snapshot.files) {
    contents[file.path] = keepNumbered ? file.content : stripLineNumbers(file.content);
  }
  return {
    name: snapshot.repoName,
    path: snapshot.sourceType === "github" ? `https://github.com/${snapshot.repoName}` : `~/${snapshot.repoName}`,
    files: snapshot.files.map((file) => file.path),
    contents,
    source: "local",
  };
}

function projectToSnapshot(project: Project): ProjectSnapshot {
  const entries = Object.entries(project.contents ?? {})
    .filter(([path]) => /\.(tsx|jsx|ts|js|vue|svelte|css|html)$/i.test(path) || path.endsWith("package.json"))
    .slice(0, 25);
  return {
    repoName: project.name,
    sourceType: "local",
    totalFilesScanned: entries.length,
    files: entries.map(([path, raw]) => {
      const lines = raw.split(/\r?\n/);
      return {
        path,
        language: "text",
        lineCount: lines.length,
        content: lines.map((line, index) => `${index + 1}: ${line}`).join("\n"),
      };
    }),
  };
}

function slopToFinding(finding: ConfirmedSlopFinding, index: number): Finding {
  return {
    id: finding.id || `slop-${index}`,
    title: finding.category,
    file: finding.exactLocation.filePath,
    line: finding.exactLocation.startLine,
    severity: finding.severity,
    verdict: "confirmed",
    why: finding.whyItFeelsAiGenerated,
    finderNote: finding.evidenceSnippet,
    checkerNote: finding.preservationConstraint,
    listNote: finding.evidenceSnippet,
    fixLabel: finding.category,
    fixDetail: finding.preservationConstraint,
    before: finding.evidenceSnippet,
    after: finding.preservationConstraint,
    lines: [{ n: finding.exactLocation.startLine, text: finding.evidenceSnippet, flag: true }],
    applied: false,
  };
}

export function SecondLook() {
  const inputRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef<Project | null>(null);
  const findingsRef = useRef<Finding[]>([]);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>("home");
  const [project, setProject] = useState<Project | null>(null);
  const [findings, setFindings] = useState<Finding[]>(() => cloneFindings());
  const [selectedId, setSelectedId] = useState<string>("sql");
  const [hint, setHint] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState("");
  const [durationLabel, setDurationLabel] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>("security");
  const [slopSummary, setSlopSummary] = useState("");
  const [slopProgress, setSlopProgress] = useState({ message: "Reading files...", scanned: 0, total: 0, live: 0 });
  const slopCancel = useRef(false);
  const modeRef = useRef<ScanMode>("security");

  useEffect(() => {
    const stored = loadSettings();
    setSettings(stored);
    setHistory(loadHistory());
    applyTheme(stored.theme);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveSettings(settings);
    applyTheme(settings.theme);
  }, [settings, ready]);

  useEffect(() => {
    if (!ready) return;
    saveHistory(history);
  }, [history, ready]);

  useEffect(() => {
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [settings.theme]);

  projectRef.current = project;
  findingsRef.current = findings;
  modeRef.current = scanMode;

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const commitFindings = (id: string | null, next: Finding[]) => {
    if (!id) return;
    setHistory((current) => current.map((item) => (item.id === id ? { ...item, findings: next } : item)));
  };

  const begin = (next: Project) => {
    const files = next.files.length ? next.files : ["(no source files)"];
    setProject({ ...next, files, contents: next.contents });
    if (next.source === "demo") {
      setFindings(cloneFindings());
      setSelectedId("sql");
      setDurationLabel("2m 14s");
    } else {
      setFindings([]);
      setSelectedId("");
      setDurationLabel(undefined);
    }
    setHint(null);
    setActiveId(null);
    setScreen("scanning");
  };

  const finishScan = useCallback((liveFindings?: Finding[], durationMs?: number) => {
    const currentProject = projectRef.current;
    const sourceFindings = liveFindings ?? findingsRef.current;
    const nextFindings = sourceFindings.map((finding) => ({
      ...finding,
      lines: (finding.lines ?? []).map((line) => ({ ...line })),
    }));
    const when = new Date().toISOString();
    setScannedAt(new Date(when).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    setFindings(nextFindings);
    setSelectedId(nextFindings[0]?.id ?? "");
    if (typeof durationMs === "number" && durationMs > 0) {
      const secs = Math.max(1, Math.round(durationMs / 1000));
      setDurationLabel(`${secs}s`);
    }
    if (currentProject) {
      const record: ScanRecord = {
        id: crypto.randomUUID(),
        name: currentProject.name,
        path: currentProject.path,
        scannedAt: when,
        files: currentProject.files,
        source: currentProject.source,
        capped: currentProject.capped,
        findings: nextFindings,
        mode: "security",
      };
      setHistory((current) => [record, ...current]);
      setActiveId(record.id);
    }
    setScreen("results");
  }, []);

  function openScan(id: string) {
    const record = history.find((item) => item.id === id);
    if (!record) return;
    setProject({
      name: record.name,
      path: record.path,
      files: record.files,
      source: record.source,
      capped: record.capped,
    });
    setFindings(record.findings.map((finding) => ({ ...finding, lines: (finding.lines ?? []).map((line) => ({ ...line })) })));
    setSelectedId(record.findings[0]?.id ?? "");
    setActiveId(record.id);
    setScanMode(record.mode ?? "security");
    setSlopSummary(
      record.mode === "zero-slop"
        ? `Confirmed ${record.findings.length} AI slop signal(s) across ${record.files.length} files.`
        : "",
    );
    setScannedAt(new Date(record.scannedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    setScreen("results");
  }

  function deleteScan(id: string) {
    setHistory((current) => current.filter((item) => item.id !== id));
    if (activeId === id) setActiveId(null);
  }

  function clearHistory() {
    setHistory([]);
    setActiveId(null);
    flash("History cleared");
  }

  function remember(nextProject: Project, nextFindings: Finding[], mode: ScanMode) {
    const when = new Date().toISOString();
    const record: ScanRecord = {
      id: crypto.randomUUID(),
      name: nextProject.name,
      path: nextProject.path,
      scannedAt: when,
      files: nextProject.files,
      source: nextProject.source,
      capped: nextProject.capped,
      findings: nextFindings,
      mode,
    };
    setHistory((current) => [record, ...current]);
    setActiveId(record.id);
    setScannedAt(new Date(when).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  }

  async function runSlop(snapshot: ProjectSnapshot) {
    slopCancel.current = false;
    const nextProject = snapshotToProject(snapshot, true);
    setProject(nextProject);
    setFindings([]);
    setSlopSummary("");
    setSlopProgress({ message: `Loaded ${snapshot.files.length} files from ${snapshot.repoName}`, scanned: 0, total: snapshot.files.length, live: 0 });
    setScreen("scanning");
    const collected: Finding[] = [];
    for await (const event of runZeroAiSlopAudit(snapshot)) {
      if (slopCancel.current) return;
      if (event.type === "AGENT_THINKING") {
        setSlopProgress((current) => ({ ...current, scanned: event.filesScanned, total: event.totalFiles, message: event.message }));
      } else if (event.type === "FINDING_CONFIRMED") {
        collected.push(slopToFinding(event.finding, collected.length));
        setSlopProgress((current) => ({ ...current, live: collected.length }));
      } else if (event.type === "SCAN_COMPLETE") {
        const nextFindings = event.report.findings.map((finding, index) => slopToFinding(finding, index));
        setFindings(nextFindings);
        setSlopSummary(event.report.summary);
        remember(nextProject, nextFindings, "zero-slop");
        setScreen("results");
      }
    }
  }

  async function submitRepo(url: string) {
    setHint("Reading the GitHub repository...");
    try {
      const snapshot = await CodeIngestionService.ingestGitHubRepo(url);
      setHint(null);
      if (modeRef.current === "zero-slop") {
        await runSlop(snapshot);
        return;
      }
      begin(snapshotToProject(snapshot, false));
    } catch (error) {
      setHint(error instanceof Error ? error.message : "Could not read that GitHub repository.");
      setScreen("home");
    }
  }

  async function startFromLocal(next: Project) {
    if (modeRef.current === "zero-slop") {
      try {
        await runSlop(projectToSnapshot(next));
      } catch (error) {
        setHint(error instanceof Error ? error.message : "Could not audit that folder.");
        setScreen("home");
      }
      return;
    }
    begin(next);
  }

  async function chooseFolder() {
    const picked = await pickDirectory();
    if (picked && picked !== "unsupported") {
      await startFromLocal(picked);
      return;
    }
    if (picked === null) return;
    setHint("This browser opened the file dialog instead.");
    inputRef.current?.click();
  }

  async function onDrop(event: React.DragEvent) {
    event.preventDefault();
    const dropped = await projectFromDrop(event.dataTransfer);
    if (!dropped) {
      setHint("Drop a project folder, or paste a GitHub repository link.");
      return;
    }
    await startFromLocal(dropped);
  }

  function download() {
    if (!project) return;
    const markdown = reportMarkdown({
      name: project.name,
      path: project.path,
      files: project.files.length,
      findings,
      scannedAt,
    });
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `secondlook-${project.name}.md`;
    link.click();
    URL.revokeObjectURL(url);
    flash("Report downloaded");
  }

  async function applyAndDownloadZip(goToSummary = false) {
    if (!project) return;
    const updated = findings.map((finding) => (finding.verdict === "confirmed" ? { ...finding, applied: true } : finding));
    setFindings(updated);
    commitFindings(activeId, updated);
    if (goToSummary) setScreen("summary");

    const confirmedCount = updated.filter((finding) => finding.verdict === "confirmed").length;
    if (!confirmedCount) {
      flash("No confirmed issues to patch");
      return;
    }

    try {
      const { blob, patchedCount } = await buildPatchedZip(project, updated);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${project.name}-patched.zip`;
      link.click();
      URL.revokeObjectURL(url);
      flash(
        patchedCount > 0
          ? `Downloaded ${project.name}-patched.zip (${patchedCount} patched)`
          : `Downloaded ${project.name}-patched.zip`,
      );
    } catch {
      flash("Patches marked applied, but zip export failed.");
    }
  }

  const selected = findings.find((finding) => finding.id === selectedId) ?? findings[0];

  return (
    <Shell
      screen={screen}
      history={history}
      activeId={activeId}
      onNavigate={setScreen}
      onOpenScan={openScan}
      onDeleteScan={deleteScan}
      onClearHistory={clearHistory}
      footer={screen === "summary" ? <p>Agents run on Google Cloud Vertex AI with Gemini.</p> : undefined}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple
        onChange={async (event) => {
          const list = event.target.files;
          if (list && list.length) await startFromLocal(await projectFromFileList(list));
          event.target.value = "";
        }}
        {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
      />

      {screen === "home" && (
        <HomeScreen mode={scanMode} onModeChange={setScanMode} onChoose={chooseFolder} onSubmitRepo={(url) => void submitRepo(url)} onDrop={onDrop} hint={hint} />
      )}
      {screen === "scanning" && scanMode === "security" && project && (
        <ScanningScreen project={project} onStop={() => setScreen("home")} onDone={finishScan} />
      )}
      {screen === "scanning" && scanMode === "zero-slop" && (
        <SlopScanScreen
          project={project}
          message={slopProgress.message}
          scanned={slopProgress.scanned}
          total={slopProgress.total}
          liveCount={slopProgress.live}
          onStop={() => {
            slopCancel.current = true;
            setScreen("home");
          }}
        />
      )}
      {screen === "results" && project && scanMode === "zero-slop" && (
        <SlopAuditResults project={project} findings={findings} summary={slopSummary} />
      )}
      {screen === "results" && project && scanMode === "security" && (
        <ResultsScreen
          project={project}
          findings={findings}
          durationLabel={durationLabel}
          defaultFilter={settings.severityFilter}
          showFalseAlarms={settings.showFalseAlarms}
          compact={settings.density === "compact"}
          onOpen={(id) => {
            setSelectedId(id);
            setScreen("detail");
          }}
          onApplyAll={() => void applyAndDownloadZip(true)}
          onExport={download}
          onSummary={() => setScreen("summary")}
        />
      )}
      {screen === "detail" && selected && (
        <DetailScreen
          finding={selected}
          onBack={() => setScreen("results")}
          onApply={() => {
            const next = findings.map((finding) => (finding.id === selected.id ? { ...finding, applied: true } : finding));
            setFindings(next);
            commitFindings(activeId, next);
            flash("Patch marked as applied");
          }}
          onCopy={async () => {
            try {
              await navigator.clipboard.writeText(selected.after);
              flash("Patch copied");
            } catch {
              flash("Could not copy. Select the patch and copy it manually.");
            }
          }}
          onDismiss={() => {
            const next = findings.map((finding) =>
              finding.id === selected.id ? { ...finding, verdict: "dismissed" as const, applied: false } : finding,
            );
            setFindings(next);
            commitFindings(activeId, next);
            flash("Marked as a false alarm");
          }}
        />
      )}
      {screen === "summary" && project && (
        <SummaryScreen
          project={project}
          findings={findings}
          scannedAt={scannedAt}
          showFalseAlarms={settings.showFalseAlarms}
          onScanAgain={() => setScreen("home")}
          onDownload={download}
          onApplyAll={() => void applyAndDownloadZip(false)}
        />
      )}
      {screen === "agents" && <AgentsScreen />}
      {screen === "settings" && (
        <SettingsScreen settings={settings} historyCount={history.length} onChange={setSettings} onClearHistory={clearHistory} />
      )}

      {toast && (
        <div className="fixed bottom-6 right-4 z-50 rounded-full bg-[var(--fill)] px-4 py-2 text-sm font-medium text-[var(--on-fill)]">
          {toast}
        </div>
      )}
    </Shell>
  );
}
