import { z } from 'zod';

export const InputKindSchema = z.enum(['link', 'text', 'folder']);
export type InputKind = z.infer<typeof InputKindSchema>;

export const RunModeSchema = z.enum(['security', 'zero-slop', 'audit', 'refactor', 'performance']);
export type RunMode = z.infer<typeof RunModeSchema>;

export const FEATURE_REQUEST_COST = {
  baseScan: 1,
  zeroAiSlop: 1,
  securityAudit: 2, // Agent A propose (1) + Agent B verify (1)
  owaspDeepCheck: 1,
} as const;

export const MODE_REQUEST_COST: Record<RunMode, number> = {
  'zero-slop': 1,
  security: 2,
  audit: 1,
  refactor: 1,
  performance: 1,
};

export const MODE_FIXED_BUDGET: Record<RunMode, number> = {
  'zero-slop': 1,
  security: 2,
  audit: 1,
  refactor: 1,
  performance: 1,
};

export interface QuotaStatus {
  limit: number;
  remainingRequests: number;
  resetAt: number;
}

export function computeRunRequestCost(mode: RunMode, owaspChecks = false): number {
  const base = MODE_REQUEST_COST[mode] ?? 1;
  const extra = mode !== 'security' && owaspChecks ? FEATURE_REQUEST_COST.owaspDeepCheck : 0;
  return base + extra;
}

export function getFixedRequestBudget(mode: RunMode): number {
  return MODE_FIXED_BUDGET[mode] ?? 1;
}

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
  | {
      type: 'status';
      runId: string;
      phase: 'initializing' | 'agent-a' | 'agent-b' | 'verifying' | 'completed';
      message: string;
      budget?: number | undefined;
    }
  | { type: 'reasoning'; agent: AgentRole; step: string; detail: string; timestamp: number }
  | { type: 'diff'; previousCode: string; changedCode: string; filename: string }
  | { type: 'terminal'; line: string }
  | {
      type: 'done';
      runId: string;
      summary: string;
      requestCost: number;
      remainingRequests: number;
      fixedBudget: number;
    }
  | {
      type: 'error';
      message: string;
      code?: 'INSUFFICIENT_QUOTA' | 'RATE_LIMITED' | 'BAD_REQUEST' | 'EXECUTION_FAILED' | undefined;
      remainingRequests?: number | undefined;
      requestCost?: number | undefined;
      resetAt?: number | undefined;
    };

export interface RunHistoryItem {
  id: string;
  createdAt: number;
  mode: RunMode;
  inputKind: InputKind;
  title: string;
  summary: string;
  previousCode: string;
  changedCode: string;
  requestCost?: number | undefined;
}
