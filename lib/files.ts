import type { Project, ScanFilePayload } from "./types";

type FileHandle = {
  name: string;
  kind: "file";
  getFile: () => Promise<File>;
};

type DirHandle = {
  name: string;
  kind: "directory";
  entries: () => AsyncIterable<[string, FileHandle | DirHandle]>;
};

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "coverage",
  ".vercel",
  "__pycache__",
  ".venv",
  "venv",
]);

const SKIP_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "Cargo.lock",
  "poetry.lock",
  ".DS_Store",
]);

const BINARY_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".svg",
  ".bmp",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".otf",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
  ".7z",
  ".rar",
  ".mp3",
  ".mp4",
  ".mov",
  ".avi",
  ".wav",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".db",
  ".sqlite",
  ".sqlite3",
  ".pyc",
]);

const CAP = 500;
const MAX_FILE_BYTES = 60_000;

function skipPath(path: string) {
  return path.split("/").some((part) => SKIP_DIRS.has(part));
}

function isReadableTextFile(path: string): boolean {
  const fileName = path.split("/").pop() ?? "";
  if (!fileName || SKIP_FILES.has(fileName)) return false;
  const dot = fileName.lastIndexOf(".");
  if (dot !== -1) {
    const ext = fileName.slice(dot).toLowerCase();
    if (BINARY_EXTS.has(ext)) return false;
  }
  return true;
}

async function readTextSafe(file: File): Promise<string | null> {
  if (file.size > MAX_FILE_BYTES) return null;
  try {
    const text = await file.text();
    // Skip binary files that lack a known extension
    if (text.includes("\u0000")) return null;
    return text;
  } catch {
    return null;
  }
}

export async function pickDirectory(): Promise<Project | null | "unsupported"> {
  const picker = (
    window as Window & { showDirectoryPicker?: () => Promise<DirHandle> }
  ).showDirectoryPicker;
  if (!picker) return "unsupported";
  try {
    const handle = await picker.call(window);
    const files: string[] = [];
    const contents: Record<string, string> = {};
    await walkHandle(handle, "", files, contents);
    return {
      name: handle.name,
      path: `~/${handle.name}`,
      files,
      contents,
      source: "local",
      capped: files.length >= CAP,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      return null;
    return "unsupported";
  }
}

async function walkHandle(
  dir: DirHandle,
  prefix: string,
  out: string[],
  contents: Record<string, string>,
) {
  if (out.length >= CAP) return;
  for await (const [name, handle] of dir.entries()) {
    if (SKIP_DIRS.has(name)) continue;
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "file") {
      out.push(path);
      if (isReadableTextFile(path)) {
        const file = await handle.getFile();
        const text = await readTextSafe(file);
        if (text !== null) contents[path] = text;
      }
      if (out.length >= CAP) return;
    } else {
      await walkHandle(handle, path, out, contents);
      if (out.length >= CAP) return;
    }
  }
}

export async function projectFromFileList(list: FileList): Promise<Project> {
  const files: string[] = [];
  const contents: Record<string, string> = {};
  let root = "project";

  for (const file of Array.from(list)) {
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split("/").filter(Boolean);
    if (parts.length > 1) root = parts[0];
    const trimmed = (parts.length > 1 ? parts.slice(1) : parts).join("/");
    if (!trimmed || skipPath(trimmed)) continue;

    files.push(trimmed);
    if (isReadableTextFile(trimmed)) {
      const text = await readTextSafe(file);
      if (text !== null) contents[trimmed] = text;
    }
    if (files.length >= CAP) break;
  }

  return {
    name: root,
    path: `~/${root}`,
    files,
    contents,
    source: "local",
    capped: files.length >= CAP,
  };
}

type FileEntry = {
  name: string;
  isDirectory: false;
  isFile: true;
  file: (cb: (file: File) => void, errCb?: (err: unknown) => void) => void;
};

type DirEntry = {
  name: string;
  isDirectory: true;
  isFile: false;
  createReader: () => { readEntries: (cb: (batch: FsEntry[]) => void) => void };
};

type FsEntry = FileEntry | DirEntry;

export async function projectFromDrop(
  data: DataTransfer,
): Promise<Project | null> {
  const item = data.items?.[0];
  const entry =
    item && "webkitGetAsEntry" in item ? item.webkitGetAsEntry() : null;
  if (!entry || !entry.isDirectory) return null;

  const files: string[] = [];
  const contents: Record<string, string> = {};
  await readDir(entry as unknown as DirEntry, "", files, contents);

  return {
    name: entry.name,
    path: `~/${entry.name}`,
    files,
    contents,
    source: "local",
    capped: files.length >= CAP,
  };
}

function readEntryFile(entry: FileEntry): Promise<File | null> {
  return new Promise((resolve) => {
    entry.file(
      (file) => resolve(file),
      () => resolve(null),
    );
  });
}

function readEntries(reader: {
  readEntries: (cb: (batch: FsEntry[]) => void) => void;
}) {
  return new Promise<FsEntry[]>((resolve) => {
    const all: FsEntry[] = [];
    const pull = () => {
      reader.readEntries((batch) => {
        if (!batch.length) resolve(all);
        else {
          all.push(...batch);
          pull();
        }
      });
    };
    pull();
  });
}

async function readDir(
  dir: DirEntry,
  prefix: string,
  out: string[],
  contents: Record<string, string>,
) {
  if (out.length >= CAP || SKIP_DIRS.has(dir.name)) return;
  const children = await readEntries(dir.createReader());
  for (const child of children) {
    if (SKIP_DIRS.has(child.name)) continue;
    const path = prefix ? `${prefix}/${child.name}` : child.name;
    if (child.isFile) {
      out.push(path);
      if (isReadableTextFile(path)) {
        const file = await readEntryFile(child);
        if (file) {
          const text = await readTextSafe(file);
          if (text !== null) contents[path] = text;
        }
      }
      if (out.length >= CAP) return;
    } else if (child.isDirectory) {
      await readDir(child, path, out, contents);
      if (out.length >= CAP) return;
    }
  }
}

const HIGH_RISK_KEYWORDS = [
  "api/",
  "auth",
  "login",
  "user",
  "admin",
  "db",
  "database",
  "sql",
  "query",
  "config",
  "secret",
  "stripe",
  "payment",
  "upload",
  "middleware",
  "server",
  "route",
  "controller",
  ".env",
  "package.json",
];

function riskScore(path: string): number {
  const lower = path.toLowerCase();
  let score = 0;
  for (const kw of HIGH_RISK_KEYWORDS) {
    if (lower.includes(kw)) score += 10;
  }
  if (/\.(ts|tsx|js|jsx|py|go|php|rb|java|sql)$/.test(lower)) score += 3;
  return score;
}

/**
 * Selects up to `maxFiles` highest-risk readable source files while keeping
 * total payload size bounded (~160 KB) for fast Gemini multi-agent scanning.
 */
export function selectFilesForScan(
  project: Project,
  maxFiles = 30,
): ScanFilePayload[] {
  const contents = project.contents ?? {};
  const candidates = Object.entries(contents)
    .filter(([, content]) => content.trim().length > 0)
    .sort(([a], [b]) => riskScore(b) - riskScore(a) || a.localeCompare(b));

  const selected: ScanFilePayload[] = [];
  let totalChars = 0;
  const MAX_TOTAL_CHARS = 160_000;

  for (const [path, content] of candidates) {
    if (selected.length >= maxFiles) break;
    if (totalChars + content.length > MAX_TOTAL_CHARS) continue;
    selected.push({ path, content });
    totalChars += content.length;
  }

  return selected;
}
