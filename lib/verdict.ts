import type { Finding } from "./types";
import type { ScanMode } from "./prefs";

export type VerdictLevel = "red" | "yellow" | "green";

export interface StatusVerdict {
  level: VerdictLevel;
  label: string;
  pillClasses: string;
  dotClass: string;
  remark: string;
}

export function computeStatusVerdict(
  findings: Finding[],
  mode: ScanMode = "security",
): StatusVerdict {
  const confirmed = findings.filter((f) => f.verdict !== "dismissed");
  const highCount = confirmed.filter((f) => f.severity === "high").length;
  const totalConfirmed = confirmed.length;

  if (mode === "zero-slop") {
    if (totalConfirmed >= 4 || highCount >= 2) {
      return {
        level: "red",
        label: "Heavy Slop",
        pillClasses: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
        dotClass: "bg-rose-500",
        remark:
          "Repetitive AI card templates, robotic buzzwords, and hollow interactive triggers detected across multiple files.",
      };
    }
    if (totalConfirmed > 0) {
      return {
        level: "yellow",
        label: "Needs Attention",
        pillClasses: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
        dotClass: "bg-amber-500",
        remark:
          "Noticeable AI styling patterns and generic filler copy detected. Selective human refactoring recommended.",
      };
    }
    return {
      level: "green",
      label: "Authentic",
      pillClasses: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      dotClass: "bg-emerald-500",
      remark:
        "High degree of human craftsmanship. Clean layouts with no repetitive AI boilerplate or hollow components detected.",
    };
  }

  // Security mode
  if (highCount > 0 || totalConfirmed >= 4) {
    return {
      level: "red",
      label: "High Risk",
      pillClasses: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
      dotClass: "bg-rose-500",
      remark:
        "Critical vulnerabilities verified in source logic. Immediate defensive validation and patch application required.",
    };
  }
  if (totalConfirmed > 0) {
    return {
      level: "yellow",
      label: "Needs Attention",
      pillClasses: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
      dotClass: "bg-amber-500",
      remark:
        "Security weaknesses detected that warrant defensive validation and code hardening.",
    };
  }
  return {
    level: "green",
    label: "Clean",
    pillClasses: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    dotClass: "bg-emerald-500",
    remark:
      "All checked files verified clean with zero confirmed vulnerabilities.",
  };
}
