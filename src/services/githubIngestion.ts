import type { IngestionOptions, ProjectSnapshot, SnapshotFile } from "../types/slopAudit";

const INCLUDED_EXT_RE = /\.(tsx|jsx|ts|js|vue|svelte|html|css)$/i;
const INCLUDED_EXACT = new Set(["package.json"]);
const TAILWIND_CONFIG_RE = /^tailwind\.config\.(ts|js|mjs|cjs)$/i;

const EXCLUDED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
]);

const EXCLUDED_PATH_PREFIXES = ["public/assets/"];
const LOCKFILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml"]);
const MAX_FILE_BYTES = 120 * 1024;
const DEFAULT_MAX_FILES = 25;
const FETCH_CONCURRENCY = 5;

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  branch?: string;
}

export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL. Please provide a valid GitHub repository URL.");
  }

  if (parsed.protocol !== "https:" || parsed.hostname.toLowerCase() !== "github.com") {
    throw new Error("Only https://github.com/{owner}/{repo} URLs are supported.");
  }

  const parts = parsed.pathname
    .replace(/\.git$/i, "")
    .split("/")
    .filter(Boolean);

  if (parts.length < 2) {
    throw new Error("GitHub URL must include both owner and repository name.");
  }

  const owner = parts[0]!;
  const repo = parts[1]!;
  let branch: string | undefined;

  if (parts[2] === "tree" && parts[3]) {
    branch = parts.slice(3).join("/");
  }

  return { owner, repo, ...(branch ? { branch } : {}) };
}

function isHighSignalPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  const fileName = segments[segments.length - 1] ?? "";

  if (segments.some((seg) => EXCLUDED_DIRS.has(seg))) return false;
  if (EXCLUDED_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return false;
  if (LOCKFILES.has(fileName)) return false;
  if (/\.min\.(js|css)$/i.test(fileName)) return false;

  return (
    INCLUDED_EXT_RE.test(fileName) ||
    INCLUDED_EXACT.has(fileName) ||
    TAILWIND_CONFIG_RE.test(fileName)
  );
}

function rankPathPriority(filePath: string): number {
  const p = filePath.replace(/\\/g, "/").toLowerCase();
  if (p.startsWith("app/") || p.startsWith("src/app/")) return 100;
  if (p.startsWith("pages/") || p.startsWith("src/pages/")) return 95;
  if (p.startsWith("src/components/") || p.startsWith("components/")) return 90;
  if (p.startsWith("src/views/") || p.startsWith("views/")) return 85;
  if (p === "index.html" || p.endsWith("/index.html")) return 80;
  if (p.endsWith(".tsx") || p.endsWith(".jsx") || p.endsWith(".vue") || p.endsWith(".svelte")) return 70;
  if (p.endsWith(".ts") || p.endsWith(".js")) return 50;
  return 30;
}

function detectLanguage(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    tsx: "tsx",
    jsx: "jsx",
    ts: "typescript",
    js: "javascript",
    vue: "vue",
    svelte: "svelte",
    html: "html",
    css: "css",
    json: "json",
  };
  return map[ext] ?? "text";
}

function withLineNumbers(content: string): { numbered: string; lineCount: number } {
  const lines = content.split(/\r?\n/);
  const numbered = lines.map((line, i) => `${i + 1}: ${line}`).join("\n");
  return { numbered, lineCount: lines.length };
}

export class CodeIngestionService {
  static async ingestGitHubRepo(
    repoUrl: string,
    options: IngestionOptions = {}
  ): Promise<ProjectSnapshot> {
    const { owner, repo, branch: requestedBranch } = parseGitHubRepoUrl(repoUrl);
    const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
    };
    if (options.githubToken?.trim()) {
      headers.Authorization = `Bearer ${options.githubToken.trim()}`;
    }

    let branch = requestedBranch;
    if (!branch) {
      const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
      if (repoRes.status === 404) {
        throw new Error("Repository not found or is private. Provide a public repo or add a GitHub token in Settings.");
      }
      if (repoRes.status === 403 && repoRes.headers.get("X-RateLimit-Remaining") === "0") {
        throw new Error("GitHub API rate limit exceeded. Add a personal access token in Settings or try again later.");
      }
      if (!repoRes.ok) {
        throw new Error(`GitHub API error (${repoRes.status}) while resolving repository.`);
      }
      const repoData = (await repoRes.json()) as { default_branch?: string };
      branch = repoData.default_branch ?? "main";
    }

    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers }
    );

    if (treeRes.status === 409) {
      throw new Error("This GitHub repository is empty.");
    }
    if (treeRes.status === 403 && treeRes.headers.get("X-RateLimit-Remaining") === "0") {
      throw new Error("GitHub API rate limit exceeded while fetching file tree.");
    }
    if (!treeRes.ok) {
      throw new Error(`Failed to fetch repository tree (${treeRes.status}).`);
    }

    const treeData = (await treeRes.json()) as {
      tree?: Array<{ path: string; type: string; size?: number }>;
    };

    const candidates = (treeData.tree ?? [])
      .filter(
        (node) =>
          node.type === "blob" &&
          (node.size ?? 0) <= MAX_FILE_BYTES &&
          isHighSignalPath(node.path)
      )
      .sort((a, b) => rankPathPriority(b.path) - rankPathPriority(a.path))
      .slice(0, maxFiles);

    const files: SnapshotFile[] = [];

    for (let i = 0; i < candidates.length; i += FETCH_CONCURRENCY) {
      const batch = candidates.slice(i, i + FETCH_CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map(async (item) => {
          const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${item.path}`;
          const res = await fetch(rawUrl);
          if (!res.ok) {
            throw new Error(`Failed to fetch ${item.path}`);
          }
          const rawText = await res.text();
          if (rawText.length > MAX_FILE_BYTES) return null;
          const { numbered, lineCount } = withLineNumbers(rawText);
          return {
            path: item.path,
            language: detectLanguage(item.path),
            lineCount,
            content: numbered,
          } satisfies SnapshotFile;
        })
      );

      for (const res of results) {
        if (res.status === "fulfilled" && res.value) {
          files.push(res.value);
        }
      }
    }

    return {
      repoName: `${owner}/${repo}`,
      sourceType: "github",
      branch,
      totalFilesScanned: files.length,
      files,
    };
  }

  static async ingestLocalFiles(
    fileList: FileList | File[],
    options: IngestionOptions = {}
  ): Promise<ProjectSnapshot> {
    const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
    const allFiles = Array.from(fileList);

    const filtered = allFiles
      .map((file) => ({
        file,
        relPath: (file.webkitRelativePath || file.name).replace(/\\/g, "/"),
      }))
      .filter(({ file, relPath }) => file.size <= MAX_FILE_BYTES && isHighSignalPath(relPath))
      .sort((a, b) => rankPathPriority(b.relPath) - rankPathPriority(a.relPath))
      .slice(0, maxFiles);

    const files: SnapshotFile[] = [];
    for (const { file, relPath } of filtered) {
      const rawText = await file.text();
      const { numbered, lineCount } = withLineNumbers(rawText);
      files.push({
        path: relPath,
        language: detectLanguage(relPath),
        lineCount,
        content: numbered,
      });
    }

    const firstPath = filtered[0]?.relPath ?? "local-project";
    const repoName = firstPath.includes("/") ? firstPath.split("/")[0]! : "local-project";

    return {
      repoName,
      sourceType: "local",
      totalFilesScanned: files.length,
      files,
    };
  }
}
