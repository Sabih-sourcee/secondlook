import { DEFAULT_SETTINGS, type AppSettings, type RunHistoryItem } from '../shared/contracts';

const historyStore: RunHistoryItem[] = [];
let settingsStore: AppSettings = { ...DEFAULT_SETTINGS };

export function getHistory(): RunHistoryItem[] {
  return historyStore.slice(0, 50);
}

export function addHistoryItem(item: RunHistoryItem): void {
  historyStore.unshift(item);
  if (historyStore.length > 50) historyStore.pop();
}

export function getSettings(): AppSettings {
  return settingsStore;
}

export function saveSettings(next: AppSettings): AppSettings {
  settingsStore = next;
  return settingsStore;
}
