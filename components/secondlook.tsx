"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cloneFindings, demoProject, reportMarkdown } from "@/lib/data";
import { pickDirectory, projectFromDrop, projectFromFileList } from "@/lib/files";
import { buildPatchedZip } from "@/lib/patcher";
import {
  applyTheme,
  DEFAULT_SETTINGS,
  loadHistory,
  loadSettings,
  saveHistory,
  saveSettings,
  type ScanRecord,
  type Settings,
} from "@/lib/prefs";
import type { Finding, Project, Screen } from "@/lib/types";
import { DetailScreen } from "./detail-screen";
import { HomeScreen } from "./home-screen";
import { AgentsScreen, SettingsScreen } from "./misc-screens";
import { ResultsScreen } from "./results-screen";
import { ScanningScreen } from "./scanning-screen";
import { Shell } from "./shell";
import { SummaryScreen } from "./summary-screen";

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

  async function chooseFolder() {
    const picked = await pickDirectory();
    if (picked && picked !== "unsupported") {
      begin(picked);
      return;
    }
    if (picked === null) return;
    setHint("This browser opened the file dialog instead. You can also try the demo project.");
    inputRef.current?.click();
  }

  async function onDrop(event: React.DragEvent) {
    event.preventDefault();
    const dropped = await projectFromDrop(event.dataTransfer);
    if (!dropped) {
      setHint("Drop a project folder, or use Try demo project.");
      return;
    }
    begin(dropped);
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
          if (list && list.length) begin(await projectFromFileList(list));
          event.target.value = "";
        }}
        {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
      />

      {screen === "home" && <HomeScreen onChoose={chooseFolder} onDemo={() => begin(demoProject())} onDrop={onDrop} hint={hint} />}
      {screen === "scanning" && project && <ScanningScreen project={project} onStop={() => setScreen("home")} onDone={finishScan} />}
      {screen === "results" && project && (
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
