import type { FixPromptFinding } from "../engine/fixPromptEngine";

export type ActionState = "idle" | "preparing" | "ready" | "applied" | "failed";

export interface ActionResult {
  state: ActionState;
  message: string;
  payload?: string;
}

export interface ActionAdapter {
  id: string;
  label: string;
  execute(): Promise<ActionResult>;
}

export class ClipboardActionAdapter implements ActionAdapter {
  id = "clipboard";
  label = "Copy Fix Prompt";
  constructor(private readonly promptText: string) {}

  async execute(): Promise<ActionResult> {
    if (!this.promptText.trim()) {
      return { state: "failed", message: "No prompt content available to copy." };
    }
    try {
      await navigator.clipboard.writeText(this.promptText);
      return { state: "applied", message: "Copied fix prompt to clipboard." };
    } catch {
      return { state: "failed", message: "Clipboard access denied by browser." };
    }
  }
}

export class ContextBundleActionAdapter implements ActionAdapter {
  id = "bundle";
  label = "Export Issue Bundle";
  constructor(
    private readonly repoName: string,
    private readonly findings: FixPromptFinding[],
    private readonly format: "json" | "markdown" = "json"
  ) {}

  async execute(): Promise<ActionResult> {
    const payload =
      this.format === "json"
        ? JSON.stringify({ repoName: this.repoName, findings: this.findings }, null, 2)
        : [
            `# Issue Bundle: ${this.repoName}`,
            "",
            ...this.findings.map(
              (f, i) =>
                `## ${i + 1}. ${f.category} (${f.filePath}:${f.startLine})\n- Evidence: \`${f.evidenceSnippet}\`\n- Reason: ${f.reason}\n`
            ),
          ].join("\n");

    return {
      state: "ready",
      message: `Prepared ${this.format.toUpperCase()} bundle with ${this.findings.length} finding(s).`,
      payload,
    };
  }
}

export class GitHubDraftActionAdapter implements ActionAdapter {
  id = "github-draft";
  label = "Preview GitHub Issue Draft";
  constructor(
    private readonly repoName: string,
    private readonly findings: FixPromptFinding[],
    private readonly token?: string
  ) {}

  async execute(): Promise<ActionResult> {
    const title = `[SecondLook] ${this.findings.length} verified finding(s) in ${this.repoName}`;
    const body = this.findings
      .map((f, i) => `${i + 1}. **${f.category}** at \`${f.filePath}:${f.startLine}\` - ${f.reason}`)
      .join("\n");

    const preview = JSON.stringify({ title, body, hasToken: Boolean(this.token?.trim()) }, null, 2);

    if (!this.token?.trim()) {
      return {
        state: "ready",
        message: "Read-only preview ready. Add a GitHub token in Settings to post directly.",
        payload: preview,
      };
    }

    return {
      state: "ready",
      message: "GitHub issue draft payload prepared.",
      payload: preview,
    };
  }
}
