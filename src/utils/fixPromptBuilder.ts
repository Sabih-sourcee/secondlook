import type { SlopAuditReport } from "../types/slopAudit";

export function buildFixPrompt(report: SlopAuditReport): string {
  const lines: string[] = [
    `You are fixing confirmed "AI Slop" findings in "${report.repoName}" (Authenticity Score: ${report.authenticityScore}/100).`,
    "Follow every preservation constraint strictly: do NOT rewrite the site's identity, color theme, or core product message.",
    "",
    `Confirmed Findings (${report.findings.length}):`,
  ];

  report.findings.forEach((f, idx) => {
    const loc = `${f.exactLocation.filePath}:${f.exactLocation.startLine}-${f.exactLocation.endLine}`;
    lines.push(
      `${idx + 1}. [${f.category} | ${f.severity.toUpperCase()}] ${loc}`,
      `   Evidence: \`${f.evidenceSnippet}\``,
      `   Issue: ${f.whyItFeelsAiGenerated}`,
      `   Preservation Constraint: ${f.preservationConstraint}`
    );

    if (f.exactLocation.additionalLocations?.length) {
      const extra = f.exactLocation.additionalLocations
        .map((a) => `${a.filePath}:${a.startLine}-${a.endLine}`)
        .join(", ");
      lines.push(`   Also occurs in: ${extra}`);
    }
    lines.push("");
  });

  lines.push("Apply minimal, targeted edits to resolve each finding while keeping existing functionality intact.");
  return lines.join("\n");
}
