import type { ProjectSnapshot, SlopCategory, SlopSeverity, StaticSignal } from "../types/slopAudit";

interface PatternRule {
  ruleName: string;
  category: SlopCategory;
  severity: SlopSeverity;
  regex: RegExp;
  description: string;
}

const PATTERN_RULES: PatternRule[] = [
  {
    ruleName: "ai-gradient-blob",
    category: "Visual & Layout Slop",
    severity: "medium",
    regex: /(?:bg-gradient-to-[trbl]{1,2}\s+from-(?:purple|pink|indigo)-\d+|blur-3xl)/i,
    description: "Overused AI decorative gradient blob or blur-3xl orb.",
  },
  {
    ruleName: "ai-buzzword-cliche",
    category: "Copy & Cliché Slop",
    severity: "medium",
    regex: /\b(Seamless|Next-Gen|Empower|Elevate|Unlock|Revolutionize|Supercharge|Game-changer|Delve|Cutting-edge|Transform your workflow)\b/i,
    description: "High-density AI marketing buzzword cliché.",
  },
  {
    ruleName: "fake-social-proof",
    category: "Copy & Cliché Slop",
    severity: "high",
    regex: /\b(Trusted by 10,000\+|John Doe|Acme Corp|Jane Doe|10x your productivity)\b/i,
    description: "Placeholder or fabricated social proof copy.",
  },
  {
    ruleName: "hollow-click-handler",
    category: "Hollow / Fake Functionality",
    severity: "high",
    regex: /onClick=\{\(\)\s*=>\s*\{\s*\}\}|href=["']#["']/i,
    description: "Dead or hollow UI control with no-op handler or '#' href.",
  },
  {
    ruleName: "production-todo-or-log",
    category: "Hollow / Fake Functionality",
    severity: "low",
    regex: /\/\/\s*(?:TODO|FIXME)\b|console\.log\(["']test["']\)/i,
    description: "Leftover TODO/FIXME or debug console.log('test') in production view.",
  },
  {
    ruleName: "repetitive-bento-grid",
    category: "Visual & Layout Slop",
    severity: "medium",
    regex: /grid-cols-1\s+(?:md|lg):grid-cols-3\s+gap-\d+/i,
    description: "Repeated 3-column bento/card grid template.",
  },
];

export function extractStaticSlopSignals(snapshot: ProjectSnapshot): StaticSignal[] {
  const signals: StaticSignal[] = [];
  let counter = 1;

  for (const file of snapshot.files) {
    const lines = file.content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i] ?? "";
      // Strip the "123: " line-number prefix added during ingestion
      const lineText = rawLine.replace(/^\d+:\s?/, "");

      for (const rule of PATTERN_RULES) {
        if (rule.regex.test(lineText)) {
          signals.push({
            id: `sig-${counter++}`,
            category: rule.category,
            severity: rule.severity,
            filePath: file.path,
            startLine: i + 1,
            endLine: i + 1,
            evidenceSnippet: lineText.trim().slice(0, 180),
            ruleName: rule.ruleName,
            description: rule.description,
          });
        }
      }
    }
  }

  return signals;
}
