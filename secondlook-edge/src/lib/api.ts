import type { AppSettings, FileEntry, RunHistoryItem, RunRequest, StreamEvent } from '@shared/contracts';

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.turbo']);
const ALLOWED_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|md|css|html|py|go|rs)$/i;

/**
 * Filters heavy/irrelevant folders early on the client to keep edge payloads small and fast.
 */
export async function filterFolderFiles(fileList: FileList): Promise<FileEntry[]> {
  const entries: FileEntry[] = [];
  for (const file of Array.from(fileList)) {
    const relPath = file.webkitRelativePath || file.name;
    const segments = relPath.split('/');
    if (segments.some((seg) => IGNORED_DIRS.has(seg))) continue;
    if (!ALLOWED_EXT.test(file.name)) continue;
    if (file.size > 100_000) continue;

    entries.push({
      path: relPath,
      content: await file.text(),
    });
    if (entries.length >= 40) break;
  }
  return entries;
}

export async function fetchHistory(): Promise<RunHistoryItem[]> {
  const res = await fetch('/api/history');
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: RunHistoryItem[] };
  return data.items ?? [];
}

export async function syncSettings(settings: AppSettings): Promise<void> {
  await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  }).catch(() => undefined);
}

export async function streamRun(
  payload: RunRequest,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    ...(signal ? { signal } : {}),
  });

  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => ({ error: 'Request failed' }))) as { error?: string };
    onEvent({ type: 'error', message: err.error ?? 'Request failed' });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const dataLine = chunk.split('\n').find((line) => line.startsWith('data: '));
      if (!dataLine) continue;
      try {
        const parsed = JSON.parse(dataLine.slice(6)) as StreamEvent;
        onEvent(parsed);
      } catch {
        // Ignore malformed SSE frame
      }
    }
  }
}
