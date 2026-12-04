import { NextResponse } from "next/server";
import { isCssThemeFile, projectFromCssGitHub } from "@/src/slop/cssFiles";
import { auditCssTheme } from "@/src/slop/themeAudit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: { repoUrl?: string; files?: Array<{ path?: string; content?: string }> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  try {
    const files = body.repoUrl
      ? Object.entries((await projectFromCssGitHub(body.repoUrl)).contents ?? {})
          .filter(([path]) => isCssThemeFile(path))
          .map(([path, content]) => ({ path, content }))
      : (Array.isArray(body.files) ? body.files : [])
          .filter((file) => typeof file.path === "string" && typeof file.content === "string" && isCssThemeFile(file.path))
          .map((file) => ({ path: file.path as string, content: file.content as string }));

    const report = auditCssTheme(files);
    return NextResponse.json({
      summary: {
        scannedFiles: report.scannedFiles,
        totalFindings: report.findings.length,
        slopLevel: report.slopLevel,
        overview: report.overview,
        score: report.score,
      },
      findings: report.findings.map((finding) => ({
        id: finding.id,
        file: finding.file,
        line: finding.line,
        sectionOrLine: `line ${finding.line}`,
        category: finding.title,
        severity: finding.severity,
        reasoning: finding.why,
        fix: finding.fix,
        evidence: finding.evidence,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Theme check failed." },
      { status: 400 },
    );
  }
}
