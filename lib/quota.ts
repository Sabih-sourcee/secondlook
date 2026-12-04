export interface QuotaStatus {
  limit: number;
  remainingRequests: number;
  resetAt: number;
}

const DEFAULT_QUOTA_LIMIT = 20;
const QUOTA_WINDOW_MS = 60 * 60 * 1000;
const quotaBuckets = new Map<string, { remaining: number; resetAt: number }>();

export function getClientKey(req: Request): string {
  return req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'local';
}

export function getNextQuotaStatus(clientKey: string): QuotaStatus {
  const now = Date.now();
  const existing = quotaBuckets.get(clientKey);
  if (!existing || now >= existing.resetAt) {
    const fresh = { remaining: DEFAULT_QUOTA_LIMIT, resetAt: now + QUOTA_WINDOW_MS };
    quotaBuckets.set(clientKey, fresh);
    return { limit: DEFAULT_QUOTA_LIMIT, remainingRequests: fresh.remaining, resetAt: fresh.resetAt };
  }
  return { limit: DEFAULT_QUOTA_LIMIT, remainingRequests: existing.remaining, resetAt: existing.resetAt };
}

export function consumeNextRequestQuota(
  clientKey: string,
  cost: number
): { ok: true; status: QuotaStatus } | { ok: false; status: QuotaStatus } {
  const current = getNextQuotaStatus(clientKey);
  if (current.remainingRequests < cost) {
    return { ok: false, status: current };
  }
  const nextRemaining = current.remainingRequests - cost;
  quotaBuckets.set(clientKey, { remaining: nextRemaining, resetAt: current.resetAt });
  return {
    ok: true,
    status: { limit: current.limit, remainingRequests: nextRemaining, resetAt: current.resetAt },
  };
}
