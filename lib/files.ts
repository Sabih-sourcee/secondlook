import type { Project } from "./types";

type DirHandle = {
  name: string;
  kind?: string;
  entries: () => AsyncIterable<[string, DirHandle]>;
};

const SKIP = new Set(["node_modules", ".git", ".next", "dist", "coverage"]);
const CAP = 500;

function skipPath(path: string) {
  return path.split("/").some((part) => SKIP.has(part));
}

export async function pickDirectory(): Promise<Project | null | "unsupported"> {
  const picker = (window as Window & { showDirectoryPicker?: () => Promise<DirHandle> }).showDirectoryPicker;
  if (!picker) return "unsupported";
  try {
    const handle = await picker.call(window);
    const files: string[] = [];
    await walkHandle(handle, "", files);
    return {
      name: handle.name,
      path: `~/${handle.name}`,
      files,
      source: "local",
      capped: files.length >= CAP,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    return "unsupported";
  }
}

async function walkHandle(dir: DirHandle, prefix: string, out: string[]) {
  if (out.length >= CAP) return;
  for await (const [name, handle] of dir.entries()) {
    if (SKIP.has(name)) continue;
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "file") {
      out.push(path);
      if (out.length >= CAP) return;
    } else {
      await walkHandle(handle, path, out);
      if (out.length >= CAP) return;
    }
  }
}

export function projectFromFileList(list: FileList): Project {
  const files: string[] = [];
  let root = "project";
  for (const file of Array.from(list)) {
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split("/").filter(Boolean);
    if (parts.length > 1) root = parts[0];
    const trimmed = (parts.length > 1 ? parts.slice(1) : parts).join("/");
    if (!trimmed || skipPath(trimmed)) continue;
    files.push(trimmed);
    if (files.length >= CAP) break;
  }
  return {
    name: root,
    path: `~/${root}`,
    files,
    source: "local",
    capped: files.length >= CAP,
  };
}

type DirEntry = {
  name: string;
  isDirectory: boolean;
  isFile: boolean;
  createReader: () => { readEntries: (cb: (batch: DirEntry[]) => void) => void };
};

export async function projectFromDrop(data: DataTransfer): Promise<Project | null> {
  const item = data.items?.[0];
  const entry = item && "webkitGetAsEntry" in item ? item.webkitGetAsEntry() : null;
  if (!entry || !entry.isDirectory) return null;
  const files: string[] = [];
  await readDir(entry as unknown as DirEntry, "", files);
  return {
    name: entry.name,
    path: `~/${entry.name}`,
    files,
    source: "local",
    capped: files.length >= CAP,
  };
}

function readEntries(reader: { readEntries: (cb: (batch: DirEntry[]) => void) => void }) {
  return new Promise<DirEntry[]>((resolve) => {
    const all: DirEntry[] = [];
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

async function readDir(dir: DirEntry, prefix: string, out: string[]) {
  if (out.length >= CAP || SKIP.has(dir.name)) return;
  const children = await readEntries(dir.createReader());
  for (const child of children) {
    if (SKIP.has(child.name)) continue;
    const path = prefix ? `${prefix}/${child.name}` : child.name;
    if (child.isFile) {
      out.push(path);
      if (out.length >= CAP) return;
    } else if (child.isDirectory) {
      await readDir(child, path, out);
      if (out.length >= CAP) return;
    }
  }
}
