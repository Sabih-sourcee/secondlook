import type { Project } from "@/lib/types";
import { parseGitHubRepoUrl } from "@/src/services/githubIngestion";

const SKIP_DIRS = new Set(["node_modules", ".next", "dist", "build", ".git"]);
const CSS_EXT = /\.(css|scss|sass|less)$/i;
const MAX_FILES = 80;
const MAX_FILE_BYTES = 200_000;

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

export function isCssThemeFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);
  if (segments.some((segment) => SKIP_DIRS.has(segment))) return false;
  const name = segments[segments.length - 1] ?? "";
  return CSS_EXT.test(name);
}

export async function projectFromCssDirectory(): Promise<Project | null | "unsupported"> {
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
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    return "unsupported";
  }
}

async function walkHandle(
  dir: DirHandle,
  prefix: string,
  files: string[],
  contents: Record<string, string>,
) {
  if (files.length >= MAX_FILES || SKIP_DIRS.has(dir.name)) return;
  for await (const [name, handle] of dir.entries()) {
    if (SKIP_DIRS.has(name)) continue;
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "directory") {
      await walkHandle(handle, path, files, contents);
      if (files.length >= MAX_FILES) return;
      continue;
    }
    if (!isCssThemeFile(path)) continue;
    const file = await handle.getFile();
    if (file.size > MAX_FILE_BYTES) continue;
    const text = await file.text();
    files.push(path);
    contents[path] = text;
    if (files.length >= MAX_FILES) return;
  }
}

export async function projectFromCssFileList(list: FileList | File[]): Promise<Project> {
  const files: string[] = [];
  const contents: Record<string, string> = {};
  let folder = "project";

  for (const file of Array.from(list)) {
    if (files.length >= MAX_FILES) break;
    const rel = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
    const parts = rel.split("/").filter(Boolean);
    if (parts.length > 1) folder = parts[0] || folder;
    const trimmed = (parts.length > 1 ? parts.slice(1) : parts).join("/");
    if (!isCssThemeFile(trimmed) || file.size > MAX_FILE_BYTES) continue;
    contents[trimmed] = await file.text();
    files.push(trimmed);
  }

  return {
    name: folder,
    path: `~/${folder}`,
    files,
    contents,
    source: "local",
  };
}

export async function projectFromCssDrop(data: DataTransfer): Promise<Project | null> {
  const item = data.items?.[0];
  const entry = item && "webkitGetAsEntry" in item ? item.webkitGetAsEntry() : null;
  if (!entry) return null;

  const files: string[] = [];
  const contents: Record<string, string> = {};
  if (entry.isFile) {
    const file = await readEntryFile(entry as unknown as FileEntry);
    if (file && isCssThemeFile(file.name) && file.size <= MAX_FILE_BYTES) {
      contents[file.name] = await file.text();
      files.push(file.name);
    }
  } else if (entry.isDirectory) {
    await readDir(entry as unknown as DirEntry, "", files, contents);
  } else {
    return null;
  }

  return {
    name: entry.name,
    path: `~/${entry.name}`,
    files,
    contents,
    source: "local",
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

function readEntries(reader: { readEntries: (cb: (batch: FsEntry[]) => void) => void }) {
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

async function readDir(dir: DirEntry, prefix: string, files: string[], contents: Record<string, string>) {
  if (files.length >= MAX_FILES || SKIP_DIRS.has(dir.name)) return;
  const children = await readEntries(dir.createReader());
  for (const child of children) {
    if (SKIP_DIRS.has(child.name)) continue;
    const path = prefix ? `${prefix}/${child.name}` : child.name;
    if (child.isDirectory) {
      await readDir(child, path, files, contents);
      if (files.length >= MAX_FILES) return;
      continue;
    }
    if (!isCssThemeFile(path)) continue;
    const file = await readEntryFile(child);
    if (!file || file.size > MAX_FILE_BYTES) continue;
    contents[path] = await file.text();
    files.push(path);
    if (files.length >= MAX_FILES) return;
  }
}

export async function projectFromCssGitHub(repoUrl: string): Promise<Project> {
  const { owner, repo, branch: requestedBranch } = parseGitHubRepoUrl(repoUrl);
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "SecondLook-ThemeSlop",
  };

  let branch = requestedBranch;
  if (!branch) {
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
    if (repoRes.status === 404) {
      throw new Error("Repository not found or is private. Paste a public GitHub repo.");
    }
    if (!repoRes.ok) {
      throw new Error(`GitHub API error (${repoRes.status}) while resolving repository.`);
    }
    const repoData = (await repoRes.json()) as { default_branch?: string };
    branch = repoData.default_branch ?? "main";
  }

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers },
  );
  if (!treeRes.ok) {
    throw new Error(`Failed to fetch repository tree (${treeRes.status}).`);
  }
  const treeData = (await treeRes.json()) as {
    tree?: Array<{ path: string; type: string; size?: number }>;
  };

  const cssPaths = (treeData.tree ?? [])
    .filter(
      (node) =>
        node.type === "blob" &&
        (node.size ?? 0) <= MAX_FILE_BYTES &&
        isCssThemeFile(node.path),
    )
    .slice(0, MAX_FILES);

  const files: string[] = [];
  const contents: Record<string, string> = {};
  const branchPath = branch.split("/").map(encodeURIComponent).join("/");

  for (let index = 0; index < cssPaths.length; index += 6) {
    const batch = cssPaths.slice(index, index + 6);
    const loaded = await Promise.all(
      batch.map(async (item) => {
        const filePath = item.path.split("/").map(encodeURIComponent).join("/");
        const res = await fetch(
          `https://raw.githubusercontent.com/${owner}/${repo}/${branchPath}/${filePath}`,
        );
        if (!res.ok) return null;
        const text = await res.text();
        if (text.length > MAX_FILE_BYTES) return null;
        return { path: item.path, text };
      }),
    );
    for (const item of loaded) {
      if (!item) continue;
      files.push(item.path);
      contents[item.path] = item.text;
    }
  }

  return {
    name: `${owner}/${repo}`,
    path: `https://github.com/${owner}/${repo}`,
    files,
    contents,
    source: "local",
  };
}

export function cssSourcesFromProject(project: Project): Array<{ path: string; content: string }> {
  return Object.entries(project.contents ?? {})
    .filter(([path]) => isCssThemeFile(path))
    .map(([path, content]) => ({ path, content }));
}
