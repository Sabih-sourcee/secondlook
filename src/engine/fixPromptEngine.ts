export type FixPromptMode = "security" | "zero-slop";
export type FixPromptStyle = "concise" | "checklist";

export interface FixPromptFinding {
  filePath: string;
  startLine: number;
  endLine?: number;
  category: string;
  evidenceSnippet: string;
  reason: string;
}

export interface FixPromptInput {
  repoName: string;
  mode: FixPromptMode;
  style: FixPromptStyle;
  findings: FixPromptFinding[];
}

export class FixPromptEngine {
  static generate(input: FixPromptInput): string {
    const { repoName, mode, style, findings } = input;
    const header =
      mode === "security"
        ? `Security Fix Prompt for ${repoName}`
        : `Humanize and De-Slop Prompt for ${repoName}`;

    const directive =
      mode === "security"
        ? [
            "Fix each verified vulnerability below using proper input validation, authentication checks, or secret handling.",
            "Keep all unrelated code, public interfaces, and formatting intact.",
            "After applying each fix, briefly explain why the change closes the security risk.",
          ]
        : [
            "Remove repetitive AI patterns, placeholder logic, and stiff marketing copy in the findings below.",
            "Preserve the exact same meaning, product intent, color theme, and visual aesthetic.",
            "Do not invent new features or rewrite unrelated components.",
          ];

    const lines: string[] = [header, "", ...directive, "", `Confirmed Findings (${findings.length}):`];

    findings.forEach((f, idx) => {
      const lineRange = f.endLine && f.endLine !== f.startLine ? `${f.startLine}-${f.endLine}` : `${f.startLine}`;
      const location = `${f.filePath}:${lineRange}`;

      if (style === "checklist") {
        lines.push(
          `- [ ] Step ${idx + 1}: [${f.category}] ${location}`,
          `  - Evidence: ${f.evidenceSnippet}`,
          `  - Reason: ${f.reason}`,
          mode === "security"
            ? "  - Action: Apply defensive fix and verify no regression."
            : "  - Action: Refactor to human-crafted code/copy while preserving intent."
        );
      } else {
        lines.push(
          `${idx + 1}. [${f.category}] ${location}`,
          `   Evidence: ${f.evidenceSnippet}`,
          `   Reason: ${f.reason}`
        );
      }
      lines.push("");
    });

    return lines.join("\n").trim();
  }
}
