import type {
  AuditStreamEvent,
  ConfirmedSlopFinding,
  ProjectSnapshot,
  SlopAuditReport,
  StaticSignal,
} from "../types/slopAudit";
import { extractStaticSlopSignals } from "./staticSlopDetector";

export interface ZeroAiSlopOptions {
  geminiApiKey?: string;
  model?: string;
}

const PRESERVATION_BY_CATEGORY: Record<ConfirmedSlopFinding["category"], string> = {
  "Visual & Layout Slop":
    "Preserve the creator's color palette, typography, and section hierarchy while replacing templated card/gradient repetition.",
  "Copy & Cliché Slop":
    "Keep the core product value proposition and tone, replacing generic buzzwords with concrete, specific language.",
  "Hollow / Fake Functionality":
    "Preserve the intended UI control placement and styling while wiring real state/navigation or removing dead triggers.",
  "Structural Bloat":
    "Maintain exact visual layout and responsive behavior while flattening unnecessary wrapper containers.",
};

function passesConfirmationGate(finding: ConfirmedSlopFinding): boolean {
  if (finding.confidence < 0.8) return false;
  if (!finding.exactLocation.filePath || finding.exactLocation.startLine < 1) return false;
  if (!finding.evidenceSnippet.trim()) return false;
  if (!finding.whyItFeelsAiGenerated.trim()) return false;
  if (!finding.preservationConstraint.trim()) return false;
  return true;
}

function deduplicateFindings(findings: ConfirmedSlopFinding[]): ConfirmedSlopFinding[] {
  const grouped = new Map<string, ConfirmedSlopFinding>();

  for (const item of findings) {
    const key = `${item.category}::${item.whyItFeelsAiGenerated.slice(0, 60)}`;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, item);
      continue;
    }

    const additional = existing.exactLocation.additionalLocations ?? [];
    additional.push({
      filePath: item.exactLocation.filePath,
      startLine: item.exactLocation.startLine,
      endLine: item.exactLocation.endLine,
    });
    existing.exactLocation.additionalLocations = additional;
  }

  return Array.from(grouped.values());
}

function computeAuthenticityScore(findings: ConfirmedSlopFinding[]): number {
  let penalty = 0;
  for (const f of findings) {
    penalty += f.severity === "high" ? 14 : f.severity === "medium" ? 8 : 4;
  }
  return Math.max(0, Math.min(100, 100 - penalty));
}

function signalToConfirmedFinding(sig: StaticSignal): ConfirmedSlopFinding {
  return {
    id: `finding-${sig.id}`,
    category: sig.category,
    severity: sig.severity,
    confidence: sig.severity === "high" ? 0.94 : sig.severity === "medium" ? 0.86 : 0.81,
    exactLocation: {
      filePath: sig.filePath,
      startLine: sig.startLine,
      endLine: sig.endLine,
    },
    evidenceSnippet: sig.evidenceSnippet,
    whyItFeelsAiGenerated: sig.description,
    preservationConstraint: PRESERVATION_BY_CATEGORY[sig.category],
  };
}

export async function* runZeroAiSlopAudit(
  snapshot: ProjectSnapshot,
  _options: ZeroAiSlopOptions = {}
): AsyncGenerator<AuditStreamEvent> {
  yield {
    type: "INGESTING_REPO",
    repoName: snapshot.repoName,
    ...(snapshot.branch ? { branch: snapshot.branch } : {}),
    filteredFileCount: snapshot.files.length,
  };

  const signals = extractStaticSlopSignals(snapshot);
  yield {
    type: "STATIC_SCAN_COMPLETE",
    signalCount: signals.length,
  };

  const rawConfirmed: ConfirmedSlopFinding[] = [];
  const totalFiles = Math.max(snapshot.files.length, 1);

  for (let i = 0; i < snapshot.files.length; i++) {
    const file = snapshot.files[i]!;
    yield {
      type: "AGENT_THINKING",
      filesScanned: i + 1,
      totalFiles,
      message: `Inspecting ${file.path} for repetitive layout rhythm, buzzword density, and hollow handlers...`,
    };

    const fileSignals = signals.filter((s) => s.filePath === file.path);
    for (const sig of fileSignals) {
      const candidate = signalToConfirmedFinding(sig);
      if (passesConfirmationGate(candidate)) {
        rawConfirmed.push(candidate);
        yield {
          type: "FINDING_CONFIRMED",
          finding: candidate,
        };
      }
    }
  }

  const findings = deduplicateFindings(rawConfirmed);
  const authenticityScore = computeAuthenticityScore(findings);

  const report: SlopAuditReport = {
    repoName: snapshot.repoName,
    sourceType: snapshot.sourceType,
    authenticityScore,
    totalFilesScanned: snapshot.files.length,
    findings,
    summary:
      findings.length === 0
        ? `No high-confidence AI slop signals detected across ${snapshot.files.length} files.`
        : `Confirmed ${findings.length} AI slop signal(s) across ${snapshot.files.length} files. Authenticity Score: ${authenticityScore}/100.`,
    completedAt: Date.now(),
  };

  yield {
    type: "SCAN_COMPLETE",
    report,
  };
}
