import { NextResponse } from "next/server";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { consumeNextRequestQuota, getClientKey } from "@/lib/quota";

export const runtime = "nodejs";
export const maxDuration = 60;

export type SlopCategory =
  | "Repetitive Layout"
  | "Generic AI Copy"
  | "Visual Clutter"
  | "Stub / Placeholder";

export type SlopSeverity = "low" | "medium" | "high";

export interface SlopFinding {
  id: string;
  file: string;
  sectionOrLine: string;
  category: SlopCategory;
  severity: SlopSeverity;
  reasoning: string;
}

export interface SlopSummary {
  scannedFiles: number;
  totalFindings: number;
  slopLevel: "low" | "medium" | "high";
  overview: string;
}

export interface SlopApiResponse {
  summary: SlopSummary;
  findings: SlopFinding[];
  quota: {
    limit: number;
    remainingRequests: number;
    resetAt: number;
  };
}

const UI_EXTENSION_REGEX = /\.(tsx|jsx|html|css|vue|svelte)$/i;
const EXCLUDED_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage"]);
const LOCKFILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml"]);
const MAX_SCAN_FILES = 25;
const MAX_TOTAL_CHARS = 100_000;

interface RawFilePayload {
  path: string;
  content: string;
}

function isFrontendUIPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  const fileName = segments[segments.length - 1] ?? "";

  if (segments.some((seg) => EXCLUDED_DIRS.has(seg))) return false;
  if (LOCKFILES.has(fileName)) return false;
  if (/\.min\.(js|css)$/i.test(fileName)) return false;

  return UI_EXTENSION_REGEX.test(fileName);
}

// ---------------------------------------------------------------------------
// 2. Lightweight Static Pre-Check (Zero AI Calls)
// ---------------------------------------------------------------------------
interface StaticPreCheckSignal {
  file: string;
  line: number;
  category: SlopCategory;
  severity: SlopSeverity;
  rule: string;
  evidence: string;
}

const PRECHECK_PATTERNS: Array<{
  category: SlopCategory;
  severity: SlopSeverity;
  rule: string;
  regex: RegExp;
}> = [
  {
    category: "Visual Clutter",
    severity: "medium",
    rule: "gradient-blob",
    regex: /(?:bg-gradient-to-[trbl]{1,2}\s+from-(?:purple|pink|indigo)-\d+|blur-3xl)/i,
  },
  {
    category: "Generic AI Copy",
    severity: "medium",
    rule: "ai-buzzword",
    regex: /\b(Seamless|Next-Gen|Empower|Elevate|Unlock|Revolutionize|Supercharge|Game-changer|Delve|Cutting-edge|Transform your workflow)\b/i,
  },
  {
    category: "Generic AI Copy",
    severity: "high",
    rule: "fabricated-proof",
    regex: /\b(Trusted by 10,000\+|John Doe|Acme Corp|Jane Doe|10x your productivity)\b/i,
  },
  {
    category: "Stub / Placeholder",
    severity: "high",
    rule: "hollow-click-handler",
    regex: /onClick=\{\(\)\s*=>\s*\{\s*\}\}|href=["']#["']/i,
  },
  {
    category: "Stub / Placeholder",
    severity: "low",
    rule: "leftover-todo",
    regex: /\/\/\s*(?:TODO|FIXME)\b|console\.log\(["']test["']\)/i,
  },
  {
    category: "Repetitive Layout",
    severity: "medium",
    rule: "repetitive-grid",
    regex: /grid-cols-1\s+(?:md|lg):grid-cols-3\s+gap-\d+/i,
  },
];

function runStaticPreCheck(files: RawFilePayload[]): StaticPreCheckSignal[] {
  const signals: StaticPreCheckSignal[] = [];
  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i] ?? "";
      for (const pat of PRECHECK_PATTERNS) {
        if (pat.regex.test(lineText)) {
          signals.push({
            file: file.path,
            line: i + 1,
            category: pat.category,
            severity: pat.severity,
            rule: pat.rule,
            evidence: lineText.trim().slice(0, 160),
          });
        }
      }
    }
  }
  return signals;
}

// ---------------------------------------------------------------------------
// Read-Only Public GitHub Extractor
// ---------------------------------------------------------------------------
async function fetchPublicGitHubFiles(rawUrl: string): Promise<RawFilePayload[]> {
  const parsed = new URL(rawUrl.trim());
  const parts = parsed.pathname.replace(/\.git$/i, "").split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error("Invalid GitHub repository link.");
  }
  const owner = parts[0]!;
  const repo = parts[1]!;
  let branch: string | undefined = parts[2] === "tree" && parts[3] ? parts.slice(3).join("/") : undefined;

  const repoMetaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: { Accept: "application/vnd.github.v3+json", "User-Agent": "SecondLook-ZeroSlop/1.0" },
  });
  if (!repoMetaRes.ok) {
    throw new Error(`Could not access repository: ${repoMetaRes.statusText}`);
  }
  const repoMeta = (await repoMetaRes.json()) as { default_branch: string };
  if (!branch) branch = repoMeta.default_branch || "main";

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    {
      headers: { Accept: "application/vnd.github.v3+json", "User-Agent": "SecondLook-ZeroSlop/1.0" },
    }
  );
  if (!treeRes.ok) {
    throw new Error(`Could not fetch file tree: ${treeRes.statusText}`);
  }
  const treeData = (await treeRes.json()) as {
    tree: Array<{ path: string; type: string; size?: number }>;
  };

  const uiFiles = treeData.tree
    .filter((entry) => entry.type === "blob" && isFrontendUIPath(entry.path))
    .slice(0, MAX_SCAN_FILES);

  const results: RawFilePayload[] = [];
  let totalChars = 0;

  for (const item of uiFiles) {
    if (totalChars >= MAX_TOTAL_CHARS) break;
    try {
      const rawRes = await fetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${item.path}`
      );
      if (!rawRes.ok) continue;
      const text = await rawRes.text();
      const remainingChars = MAX_TOTAL_CHARS - totalChars;
      const clipped = text.length > remainingChars ? text.slice(0, remainingChars) : text;
      totalChars += clipped.length;
      results.push({ path: item.path, content: clipped });
    } catch {
      // ignore individual file fetch errors
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Gemini Schema for Fixed-Request Slop Output
// ---------------------------------------------------------------------------
const slopResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.OBJECT,
      properties: {
        scannedFiles: { type: Type.INTEGER },
        totalFindings: { type: Type.INTEGER },
        slopLevel: { type: Type.STRING, enum: ["low", "medium", "high"] },
        overview: { type: Type.STRING },
      },
      required: ["scannedFiles", "totalFindings", "slopLevel", "overview"],
    },
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          file: { type: Type.STRING },
          sectionOrLine: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ["Repetitive Layout", "Generic AI Copy", "Visual Clutter", "Stub / Placeholder"],
          },
          severity: { type: Type.STRING, enum: ["low", "medium", "high"] },
          reasoning: { type: Type.STRING },
        },
        required: ["id", "file", "sectionOrLine", "category", "severity", "reasoning"],
      },
    },
  },
  required: ["summary", "findings"],
};

// ---------------------------------------------------------------------------
// POST Handler
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  let body: {
    repoUrl?: string;
    files?: RawFilePayload[];
    code?: string;
    fileName?: string;
  } = {};

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  // 1. Quota Check (Strict Fixed Request Cost: 1)
  const clientKey = getClientKey(req);
  const quotaCheck = consumeNextRequestQuota(clientKey, 1);
  if (!quotaCheck.ok) {
    const minutesLeft = Math.max(1, Math.ceil((quotaCheck.status.resetAt - Date.now()) / (60 * 1000)));
    return NextResponse.json(
      {
        error: `Insufficient request quota. Zero AI Slop requires 1 request, but you have 0 remaining. Quota resets in ${minutesLeft}m.`,
        code: "INSUFFICIENT_QUOTA",
        remainingRequests: quotaCheck.status.remainingRequests,
        resetAt: quotaCheck.status.resetAt,
      },
      { status: 429 }
    );
  }

  // 2. Input Intake & Filtering (Zero AI Calls)
  let candidateFiles: RawFilePayload[] = [];
  try {
    if (body.repoUrl && typeof body.repoUrl === "string") {
      candidateFiles = await fetchPublicGitHubFiles(body.repoUrl);
    } else if (Array.isArray(body.files) && body.files.length > 0) {
      candidateFiles = body.files.filter((f) => isFrontendUIPath(f.path)).slice(0, MAX_SCAN_FILES);
    } else if (body.code && typeof body.code === "string") {
      candidateFiles = [{ path: body.fileName || "Component.tsx", content: body.code }];
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load files." },
      { status: 400 }
    );
  }

  if (candidateFiles.length === 0) {
    return NextResponse.json(
      { error: "No frontend UI files found (.tsx, .jsx, .html, .css, .vue, .svelte)." },
      { status: 400 }
    );
  }

  // Enforce character cap
  let totalChars = 0;
  const packedFiles: RawFilePayload[] = [];
  for (const file of candidateFiles) {
    if (totalChars >= MAX_TOTAL_CHARS) break;
    const remaining = MAX_TOTAL_CHARS - totalChars;
    const content = file.content.length > remaining ? file.content.slice(0, remaining) : file.content;
    totalChars += content.length;
    packedFiles.push({ path: file.path, content });
  }

  // 3. Lightweight Static Pre-Check (Zero AI Calls)
  const preCheckSignals = runStaticPreCheck(packedFiles);

  // 4. Single-Pass Slop Agent Execution (1 Fixed Request)
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && apiKey.trim()) {
    try {
      const ai = new GoogleGenAI({ apiKey });

      const filesContent = packedFiles
        .map((f) => `=== FILE: ${f.path} ===\n${f.content}`)
        .join("\n\n");

      const hintsText =
        preCheckSignals.length > 0
          ? preCheckSignals
              .slice(0, 15)
              .map(
                (s) =>
                  `- [${s.category}] in ${s.file} (line ${s.line}): ${s.rule} (evidence: "${s.evidence}")`
              )
              .join("\n")
          : "No immediate static clichés detected in pre-check.";

      const prompt = `You are the Zero AI Slop Agent, an expert frontend engineer focused on code craftsmanship.
This is a strictly read-only, findings-only audit. Do NOT generate code rewrites, replacement patches, or diffs.

STATIC PRE-CHECK SIGNALS:
${hintsText}

REPOSITORY SOURCE FILES:
${filesContent}

Evaluate all files in this single pass. Identify verified AI slop patterns in four categories:
1. "Repetitive Layout": identical card grids, repetitive bento boxes, boilerplate section containers.
2. "Generic AI Copy": cliché buzzwords ("seamless", "next-gen", "elevate", "unlock", "supercharge"), placeholder testimonials, fake social proof.
3. "Visual Clutter": overused gradients, blur-3xl decorative orbs, unneeded emoji icons.
4. "Stub / Placeholder": hollow onClick handlers (() => {}), href="#", empty form triggers, leftover TODOs.

Return a strict JSON object with:
- summary: { scannedFiles: number, totalFindings: number, slopLevel: "low" | "medium" | "high", overview: string }
- findings: Array<{ id: string, file: string, sectionOrLine: string, category: "Repetitive Layout" | "Generic AI Copy" | "Visual Clutter" | "Stub / Placeholder", severity: "low" | "medium" | "high", reasoning: string }>

Keep reasoning concise and direct.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt,
        config: {
          systemInstruction:
            "You are the Zero AI Slop Agent. Deliver a strictly findings-only evaluation of frontend code craftsmanship in JSON format.",
          responseMimeType: "application/json",
          responseSchema: slopResponseSchema,
          temperature: 0.15,
        },
      });

      if (response.text) {
        const parsed = JSON.parse(response.text) as {
          summary: SlopSummary;
          findings: SlopFinding[];
        };

        const result: SlopApiResponse = {
          summary: {
            scannedFiles: packedFiles.length,
            totalFindings: parsed.findings.length,
            slopLevel: parsed.summary.slopLevel || (parsed.findings.length > 3 ? "high" : parsed.findings.length > 0 ? "medium" : "low"),
            overview: parsed.summary.overview,
          },
          findings: parsed.findings.map((f, idx) => ({
            id: f.id || `slop-${idx + 1}`,
            file: f.file || packedFiles[0]?.path || "Unknown",
            sectionOrLine: f.sectionOrLine || "lines 1-10",
            category: f.category,
            severity: f.severity || "medium",
            reasoning: f.reasoning,
          })),
          quota: {
            limit: quotaCheck.status.limit,
            remainingRequests: quotaCheck.status.remainingRequests,
            resetAt: quotaCheck.status.resetAt,
          },
        };

        return NextResponse.json(result);
      }
    } catch {
      // Fallback to static pre-check if model call hits unexpected error
    }
  }

  // Deterministic Fallback using Static Pre-Check
  const fallbackFindings: SlopFinding[] = preCheckSignals.map((sig, idx) => ({
    id: `slop-${idx + 1}`,
    file: sig.file,
    sectionOrLine: `line ${sig.line}`,
    category: sig.category,
    severity: sig.severity,
    reasoning: `Static pattern check detected ${sig.rule}: "${sig.evidence}".`,
  }));

  const slopLevel: SlopSeverity =
    fallbackFindings.length >= 4 ? "high" : fallbackFindings.length > 0 ? "medium" : "low";

  const overview =
    fallbackFindings.length === 0
      ? `Audit complete across ${packedFiles.length} file(s). No repetitive templates or AI clichés detected.`
      : `Audit complete across ${packedFiles.length} file(s). Located ${fallbackFindings.length} AI-generated pattern(s) across layout, copy, and UI stubs.`;

  const fallbackResult: SlopApiResponse = {
    summary: {
      scannedFiles: packedFiles.length,
      totalFindings: fallbackFindings.length,
      slopLevel,
      overview,
    },
    findings: fallbackFindings,
    quota: {
      limit: quotaCheck.status.limit,
      remainingRequests: quotaCheck.status.remainingRequests,
      resetAt: quotaCheck.status.resetAt,
    },
  };

  return NextResponse.json(fallbackResult);
}
