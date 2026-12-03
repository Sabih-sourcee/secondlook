import { z } from 'zod';

export const InputKindSchema = z.enum(['link', 'text', 'folder']);
export type InputKind = z.infer<typeof InputKindSchema>;

export const RunModeSchema = z.enum(['security', 'zero-slop', 'audit', 'refactor', 'performance']);
export type RunMode = z.infer<typeof RunModeSchema>;

export const StrictnessSchema = z.enum(['relaxed', 'balanced', 'strict']);
export type Strictness = z.infer<typeof StrictnessSchema>;

export const FileEntrySchema = z.object({
  path: z.string().min(1).max(260),
  content: z.string().max(100_000),
});
export type FileEntry = z.infer<typeof FileEntrySchema>;

export const SettingsSchema = z.object({
  theme: z.enum(['light', 'dark']),
  model: z.enum(['gemini-2.5-flash', 'gemini-2.5-pro', 'claude-sonnet-4', 'gpt-4o-mini']),
  debateDepth: z.number().int().min(1).max(5),
  strictness: StrictnessSchema,
  autoOpenTerminal: z.boolean(),
  owaspChecks: z.boolean(),
});
export type AppSettings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  model: 'gemini-2.5-flash',
  debateDepth: 2,
  strictness: 'balanced',
  autoOpenTerminal: false,
  owaspChecks: true,
};

export const RunRequestSchema = z.object({
  inputKind: InputKindSchema,
  mode: RunModeSchema,
  prompt: z.string().trim().min(1).max(20_000),
  files: z.array(FileEntrySchema).max(40).optional(),
  settings: SettingsSchema,
});
export type RunRequest = z.infer<typeof RunRequestSchema>;

export type AgentRole = 'agent-a' | 'agent-b' | 'system';

export type StreamEvent =
  | { type: 'status'; runId: string; phase: 'initializing' | 'agent-a' | 'agent-b' | 'verifying' | 'completed'; message: string }
  | { type: 'reasoning'; agent: AgentRole; step: string; detail: string; timestamp: number }
  | { type: 'diff'; previousCode: string; changedCode: string; filename: string }
  | { type: 'terminal'; line: string }
  | { type: 'done'; runId: string; summary: string }
  | { type: 'error'; message: string };

export interface RunHistoryItem {
  id: string;
  createdAt: number;
  mode: RunMode;
  inputKind: InputKind;
  title: string;
  summary: string;
  previousCode: string;
  changedCode: string;
}
