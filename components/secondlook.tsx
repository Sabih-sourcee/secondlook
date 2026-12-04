"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cloneFindings, reportMarkdown } from "@/lib/data";
import { pickDirectory, projectFromDrop, projectFromFileList } from "@/lib/files";
import {
  cssSourcesFromProject,
  projectFromCssDirectory,
  projectFromCssDrop,
  projectFromCssFileList,
  projectFromCssGitHub,
} from "@/src/slop/cssFiles";
import { auditCssTheme } from "@/src/slop/themeAudit";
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
import { CodeIngestionService, parseGitHubRepoUrl } from "@/src/services/githubIngestion";
import type { ProjectSnapshot } from "@/src/types/slopAudit";
import type { Finding, Project, Screen } from "@/lib/types";
import { DetailScreen } from "./detail-screen";
import { HomeScreen } from "./home-screen";
import { AgentsScreen, HelpGuideScreen, SettingsScreen } from "./misc-screens";
import { ResultsScreen } from "./results-screen";
import { ScanningScreen } from "./scanning-screen";
import { Shell } from "./shell";
import { SlopResultsScreen, SlopScanScreen, type SlopLevel } from "./slop-panels";
import { SummaryScreen } from "./summary-screen";
import { ApiKeyModal } from "./api-key-modal";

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
  const [slopLevel, setSlopLevel] = useState<SlopLevel>("low");
  const [slopScannedFiles, setSlopScannedFiles] = useState<number | undefined>(undefined);
  const [slopScore, setSlopScore] = useState<number | null>(null);
  const [slopProgress, setSlopProgress] = useState({ message: "Reading files...", scanned: 0, total: 0, live: 0 });
  const slopCancel = useRef(false);
  const modeRef = useRef<ScanMode>("security");
  const offlineApprovedRef = useRef(false);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    const stored = loadSettings();
    setSettings(stored);
    setHistory(loadHistory());
    applyTheme(stored.theme);
    setReady(true);

    fetch("/api/quota")
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.hasServerKey === "boolean") {
          setHasServerKey(data.hasServerKey);
        }
      })
      .catch(() => {});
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

  const isApiKeyAttached = useCallback(() => {
    return Boolean(
      (settings.geminiApiKey && settings.geminiApiKey.trim()) ||
        hasServerKey ||
        offlineApprovedRef.current,
    );
  }, [settings.geminiApiKey, hasServerKey]);

  const handleSaveApiKey = (newKey: string) => {
    const updated = { ...settings, geminiApiKey: newKey };
    setSettings(updated);
    saveSettings(updated);
    setShowApiKeyModal(false);
    flash("API key saved");
    if (pendingAction) {
      const action = pendingAction;
      setPendingAction(null);
      action();
    }
  };

  const handleContinueOffline = () => {
    offlineApprovedRef.current = true;
    setShowApiKeyModal(false);
    if (pendingAction) {
      const action = pendingAction;
      setPendingAction(null);
      action();
    }
  };

  const handleCloseModal = () => {
    setShowApiKeyModal(false);
    setPendingAction(null);
  };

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
        ? record.files.length === 0
          ? "No CSS files found to check"
          : `Theme check saved ${record.findings.length} finding${record.findings.length === 1 ? "" : "s"} across ${record.files.length} CSS file${record.files.length === 1 ? "" : "s"}.`
        : "",
    );
    setSlopScannedFiles(record.mode === "zero-slop" ? record.files.length : undefined);
    setSlopScore(null);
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

  async function runSlop(nextProject: Project) {
    slopCancel.current = false;
    const cssFiles = cssSourcesFromProject(nextProject);
    setProject({ ...nextProject, files: cssFiles.map((file) => file.path) });
    setFindings([]);
    setSlopSummary("");
    setSlopScore(null);
    setScreen("scanning");
    setSlopProgress({
      message: cssFiles.length
        ? `Checking ${cssFiles.length} CSS file${cssFiles.length === 1 ? "" : "s"}...`
        : "Looking for CSS files...",
      scanned: 0,
      total: cssFiles.length,
      live: 0,
    });

    await new Promise((resolve) => setTimeout(resolve, 200));
    if (slopCancel.current) return;

    const report = auditCssTheme(cssFiles);
    if (slopCancel.current) return;

    const nextFindings: Finding[] = report.findings.map((finding) => ({
      id: finding.id,
      title: finding.title,
      file: finding.file,
      line: finding.line,
      severity: finding.severity,
      verdict: "confirmed",
      why: finding.why,
      finderNote: finding.evidence,
      checkerNote: finding.fix,
      listNote: `${finding.file}:${finding.line}`,
      fixLabel: finding.title,
      fixDetail: finding.fix,
      before: finding.evidence,
      after: finding.fix,
      lines: [{ n: finding.line, text: finding.evidence, flag: true }],
      applied: false,
    }));

    setFindings(nextFindings);
    setSlopSummary(report.overview);
    setSlopLevel(report.slopLevel);
    setSlopScannedFiles(report.scannedFiles);
    setSlopScore(report.score);
    setSlopProgress({
      message: report.overview,
      scanned: report.scannedFiles,
      total: report.scannedFiles,
      live: nextFindings.length,
    });
    remember({ ...nextProject, files: cssFiles.map((file) => file.path) }, nextFindings, "zero-slop");
    setScreen("results");
  }

  async function submitRepo(url: string) {
    let repoTitle = "GitHub Repository";
    try {
      const parsed = parseGitHubRepoUrl(url);
      repoTitle = `${parsed.owner}/${parsed.repo}`;
    } catch {
      // url might be raw
    }

    const tentativeProject: Project = {
      name: repoTitle,
      path: url,
      files: ["Connecting to repository..."],
      source: "local",
      contents: {},
    };
    setProject(tentativeProject);
    setFindings([]);
    setScreen("scanning");

    try {
      if (modeRef.current === "zero-slop") {
        setSlopProgress({ message: "Listing CSS files...", scanned: 0, total: 0, live: 0 });
        const cssProject = await projectFromCssGitHub(url);
        setHint(null);
        await runSlop(cssProject);
        return;
      }
      const snapshot = await CodeIngestionService.ingestGitHubRepo(url);
      setHint(null);
      begin(snapshotToProject(snapshot, false));
    } catch (error) {
      setHint(error instanceof Error ? error.message : "Could not read that GitHub repository.");
      setScreen("home");
    }
  }

  async function startFromLocal(next: Project) {
    if (modeRef.current === "zero-slop") {
      try {
        await runSlop(next);
      } catch (error) {
        setHint(error instanceof Error ? error.message : "Could not audit that folder.");
        setScreen("home");
      }
      return;
    }
    begin(next);
  }

  async function chooseFolder() {
    if (modeRef.current === "zero-slop") {
      const picked = await projectFromCssDirectory();
      if (picked && picked !== "unsupported") {
        await startFromLocal(picked);
        return;
      }
      if (picked === null) return;
      setHint("This browser opened the file dialog instead.");
      inputRef.current?.click();
      return;
    }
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
    const dropped =
      modeRef.current === "zero-slop"
        ? await projectFromCssDrop(event.dataTransfer)
        : await projectFromDrop(event.dataTransfer);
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
          if (list && list.length) {
            const next =
              modeRef.current === "zero-slop"
                ? await projectFromCssFileList(list)
                : await projectFromFileList(list);
            await startFromLocal(next);
          }
          event.target.value = "";
        }}
        {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
      />

      {screen === "home" && (
        <HomeScreen
          mode={scanMode}
          onModeChange={setScanMode}
          onChoose={chooseFolder}
          onSubmitRepo={(url) => void submitRepo(url)}
          onDrop={onDrop}
          hint={hint}
          apiKeyAttached={isApiKeyAttached()}
          onOpenApiKeyModal={() => setShowApiKeyModal(true)}
        />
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
          liveFindings={findings}
          onStop={() => {
            slopCancel.current = true;
            setScreen("home");
          }}
        />
      )}
      {screen === "results" && project && scanMode === "zero-slop" && (
        <SlopResultsScreen
          project={project}
          findings={findings}
          summary={slopSummary}
          slopLevel={slopLevel}
          scannedFilesCount={slopScannedFiles}
          score={slopScore}
          onSubmitRepo={(url) => void submitRepo(url)}
          onChooseFolder={() => void chooseFolder()}
        />
      )}
      {screen === "results" && project && scanMode === "security" && (
        <ResultsScreen
          project={project}
          findings={findings}
          mode={scanMode}
          durationLabel={durationLabel}
          geminiApiKey={settings.geminiApiKey}
          onOpen={(id) => {
            setSelectedId(id);
            setScreen("detail");
          }}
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
          mode={scanMode}
          showFalseAlarms={settings.showFalseAlarms}
          onScanAgain={() => setScreen("home")}
          onDownload={download}
          onApplyAll={() => void applyAndDownloadZip(false)}
        />
      )}
      {screen === "agents" && <AgentsScreen />}
      {screen === "help" && <HelpGuideScreen onBack={() => setScreen("home")} />}
      {screen === "settings" && (
        <SettingsScreen settings={settings} historyCount={history.length} onChange={setSettings} onClearHistory={clearHistory} />
      )}

      {toast && (
        <div className="fixed bottom-6 right-4 z-50 rounded-full bg-[var(--fill)] px-4 py-2 text-sm font-medium text-[var(--on-fill)]">
          {toast}
        </div>
      )}
      <ApiKeyModal
        isOpen={showApiKeyModal}
        initialKey={settings.geminiApiKey ?? ""}
        onClose={handleCloseModal}
        onSave={handleSaveApiKey}
        onContinueOffline={handleContinueOffline}
      />
    </Shell>
  );
}
