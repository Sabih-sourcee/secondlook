"use client";

import { useCallback, useRef, useState } from "react";
import { cloneFindings, demoProject, reportMarkdown } from "@/lib/data";
import {
  pickDirectory,
  projectFromDrop,
  projectFromFileList,
} from "@/lib/files";
import { buildPatchedZip } from "@/lib/patcher";
import type { Finding, Project, Screen } from "@/lib/types";
import { DetailScreen } from "./detail-screen";
import { HomeScreen } from "./home-screen";
import { AgentsScreen, HistoryScreen, SettingsScreen } from "./misc-screens";
import { ResultsScreen } from "./results-screen";
import { ScanningScreen } from "./scanning-screen";
import { Shell } from "./shell";
import { SummaryScreen } from "./summary-screen";

export function SecondLook() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [screen, setScreen] = useState<Screen>("home");
  const [project, setProject] = useState<Project | null>(null);
  const [findings, setFindings] = useState<Finding[]>(() => cloneFindings());
  const [selectedId, setSelectedId] = useState<string>("sql");
  const [hint, setHint] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState("1:42 PM");
  const [durationLabel, setDurationLabel] = useState<string | undefined>(
    undefined,
  );
  const [toast, setToast] = useState<string | null>(null);

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const begin = (next: Project) => {
    const files = next.files.length ? next.files : ["(no source files)"];
    setProject({ ...next, files });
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
    setScreen("scanning");
  };

  const finishScan = useCallback(
    (liveFindings?: Finding[], durationMs?: number) => {
      const time = new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
      setScannedAt(time);
      if (liveFindings) {
        setFindings(liveFindings);
        setSelectedId(liveFindings[0]?.id ?? "");
      }
      if (typeof durationMs === "number" && durationMs > 0) {
        const secs = Math.max(1, Math.round(durationMs / 1000));
        setDurationLabel(`${secs}s`);
      }
      setScreen("results");
    },
    [],
  );

  async function chooseFolder() {
    const picked = await pickDirectory();
    if (picked && picked !== "unsupported") {
      begin(picked);
      return;
    }
    if (picked === null) return;
    setHint(
      "This browser opened the file dialog instead. You can also try the demo project.",
    );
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
    const updated = findings.map((f) =>
      f.verdict === "confirmed" ? { ...f, applied: true } : f,
    );
    setFindings(updated);
    if (goToSummary) setScreen("summary");

    const confirmedCount = updated.filter(
      (f) => f.verdict === "confirmed",
    ).length;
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

  const selected =
    findings.find((finding) => finding.id === selectedId) ?? findings[0];

  return (
    <Shell
      screen={screen}
      onNavigate={(next) => {
        if (
          (next === "results" || next === "summary" || next === "detail") &&
          !project
        ) {
          setScreen("home");
          return;
        }
        setScreen(next);
      }}
      footer={
        screen === "summary" ? (
          <p>Agents run on Google Cloud Vertex AI with Gemini.</p>
        ) : undefined
      }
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
        {...({
          webkitdirectory: "",
          directory: "",
        } as React.InputHTMLAttributes<HTMLInputElement>)}
      />

      {screen === "home" && (
        <HomeScreen
          onChoose={chooseFolder}
          onDemo={(name, path) => begin(demoProject(name, path))}
          onDrop={onDrop}
          hint={hint}
        />
      )}
      {screen === "scanning" && project && (
        <ScanningScreen
          project={project}
          onStop={() => setScreen("home")}
          onDone={finishScan}
        />
      )}
      {screen === "results" && project && (
        <ResultsScreen
          project={project}
          findings={findings}
          durationLabel={durationLabel}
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
            setFindings((current) =>
              current.map((finding) =>
                finding.id === selected.id
                  ? { ...finding, applied: true }
                  : finding,
              ),
            );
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
            setFindings((current) =>
              current.map((finding) =>
                finding.id === selected.id
                  ? { ...finding, verdict: "dismissed", applied: false }
                  : finding,
              ),
            );
            flash("Marked as a false alarm");
          }}
        />
      )}
      {screen === "summary" && project && (
        <SummaryScreen
          project={project}
          findings={findings}
          scannedAt={scannedAt}
          onScanAgain={() => setScreen("home")}
          onDownload={download}
          onApplyAll={() => void applyAndDownloadZip(false)}
        />
      )}
      {screen === "history" && (
        <HistoryScreen
          project={project}
          onOpenDemo={(name, path) => begin(demoProject(name, path))}
          onResults={() => setScreen(project ? "results" : "home")}
        />
      )}
      {screen === "agents" && <AgentsScreen />}
      {screen === "settings" && <SettingsScreen />}

      {toast && (
        <div className="fixed bottom-20 right-4 z-50 rounded-full bg-[#18181B] px-4 py-2 text-sm font-medium text-[#F7F5FB] md:bottom-6">
          {toast}
        </div>
      )}
    </Shell>
  );
}
