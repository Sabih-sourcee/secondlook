import type { Finding, Project } from "./types";

export type ThemeChoice = "light" | "dark" | "system";
export type SeverityFilter = "all" | "high" | "medium" | "low";
export type Density = "comfortable" | "compact";

export type Settings = {
  theme: ThemeChoice;
  severityFilter: SeverityFilter;
  showFalseAlarms: boolean;
  density: Density;
  geminiApiKey?: string;
};

export type ScanMode = "security" | "zero-slop";

export type ScanRecord = {
  id: string;
  name: string;
  path: string;
  scannedAt: string;
  files: string[];
  source: Project["source"];
  capped?: boolean;
  findings: Finding[];
  mode?: ScanMode;
};

export const SETTINGS_KEY = "secondlook-settings";
export const HISTORY_KEY = "secondlook-history";

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  severityFilter: "all",
  showFalseAlarms: true,
  density: "comfortable",
  geminiApiKey: "",
};

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: parsed.theme === "light" || parsed.theme === "dark" || parsed.theme === "system" ? parsed.theme : "light",
      severityFilter:
        parsed.severityFilter === "high" || parsed.severityFilter === "medium" || parsed.severityFilter === "low"
          ? parsed.severityFilter
          : "all",
      showFalseAlarms: parsed.showFalseAlarms !== false,
      density: parsed.density === "compact" ? "compact" : "comfortable",
      geminiApiKey: typeof parsed.geminiApiKey === "string" ? parsed.geminiApiKey : "",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadHistory(): ScanRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScanRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.id === "string" && typeof item.name === "string");
  } catch {
    return [];
  }
}

export function saveHistory(history: ScanRecord[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export function resolveTheme(choice: ThemeChoice) {
  if (choice === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return choice;
}

export function applyTheme(choice: ThemeChoice) {
  document.documentElement.dataset.theme = resolveTheme(choice);
}
