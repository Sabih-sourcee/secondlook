import JSZip from "jszip";
import type { Finding, Project } from "./types";

function applySnippetFix(
  source: string,
  before: string,
  after: string,
): { updated: string; patched: boolean } {
  const cleanBefore = before.trim();
  const cleanAfter = after.trim();
  if (!cleanBefore || !cleanAfter || cleanBefore === cleanAfter) {
    return { updated: source, patched: false };
  }

  // 1. Direct exact match
  if (source.includes(cleanBefore)) {
    return { updated: source.replace(cleanBefore, cleanAfter), patched: true };
  }

  // 2. Normalized line-trimmed match (handles indentation differences from LLM output)
  const sourceLines = source.split(/\r?\n/);
  const beforeLines = cleanBefore.split(/\r?\n/).map((l) => l.trim());

  for (let i = 0; i <= sourceLines.length - beforeLines.length; i++) {
    let matches = true;
    for (let j = 0; j < beforeLines.length; j++) {
      if (sourceLines[i + j].trim() !== beforeLines[j]) {
        matches = false;
        break;
      }
    }
    if (matches) {
      const leadingIndent = sourceLines[i].match(/^(\s*)/)?.[1] ?? "";
      const indentedAfter = cleanAfter
        .split(/\r?\n/)
        .map((line, idx) =>
          idx === 0 ? leadingIndent + line.trimStart() : leadingIndent + line,
        )
        .join("\n");

      const nextLines = [
        ...sourceLines.slice(0, i),
        indentedAfter,
        ...sourceLines.slice(i + beforeLines.length),
      ];
      return { updated: nextLines.join("\n"), patched: true };
    }
  }

  return { updated: source, patched: false };
}

export async function buildPatchedZip(
  project: Project,
  findings: Finding[],
): Promise<{ blob: Blob; patchedCount: number }> {
  const zip = new JSZip();
  const rootFolder = zip.folder(`${project.name}-patched`) ?? zip;

  const confirmed = findings.filter((f) => f.verdict === "confirmed");
  const patchedContents: Record<string, string> = {
    ...(project.contents ?? {}),
  };
  let patchedCount = 0;
  const changelog: string[] = [
    `# SecondLook Patched Archive — ${project.name}`,
    ``,
    `Generated: ${new Date().toLocaleString()}`,
    `Confirmed issues processed: ${confirmed.length}`,
    ``,
  ];

  // If running on the bundled demo project (which has no local FileReader contents), seed demo files from findings
  if (project.source === "demo" && Object.keys(patchedContents).length === 0) {
    for (const f of confirmed) {
      patchedContents[f.file] = f.before;
    }
  }

  for (const finding of confirmed) {
    const currentText = patchedContents[finding.file];
    if (typeof currentText !== "string") continue;

    const result = applySnippetFix(currentText, finding.before, finding.after);
    if (result.patched) {
      patchedContents[finding.file] = result.updated;
      patchedCount += 1;
      changelog.push(
        `- [PATCHED] **${finding.title}** in \`${finding.file}:${finding.line}\` — ${finding.fixDetail}`,
      );
    } else {
      changelog.push(
        `- [REVIEW] **${finding.title}** in \`${finding.file}:${finding.line}\` — ${finding.fixDetail}`,
      );
    }
  }

  for (const [relPath, content] of Object.entries(patchedContents)) {
    rootFolder.file(relPath, content);
  }

  rootFolder.file("SECONDLOOK_PATCHES.md", changelog.join("\n"));

  const blob = await zip.generateAsync({ type: "blob" });
  return { blob, patchedCount };
}
