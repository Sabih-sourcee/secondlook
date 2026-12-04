import type { MiddlewareHandler } from 'hono';
import type { QuotaStatus } from '../shared/contracts';

const ALLOWED_REPO_HOSTS = new Set(['github.com', 'gitlab.com', 'bitbucket.org']);
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1|fc00:|fe80:)/i;

const DEFAULT_QUOTA_LIMIT = 20;
const QUOTA_WINDOW_MS = 60 * 60 * 1000;
const quotaBuckets = new Map<string, { remaining: number; resetAt: number }>();

export function getClientKey(c: Parameters<MiddlewareHandler>[0]): string {
  return c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
}

export function getQuotaStatus(clientKey: string): QuotaStatus {
  const now = Date.now();
  const existing = quotaBuckets.get(clientKey);
  if (!existing || now >= existing.resetAt) {
    const fresh = { remaining: DEFAULT_QUOTA_LIMIT, resetAt: now + QUOTA_WINDOW_MS };
    quotaBuckets.set(clientKey, fresh);
    return { limit: DEFAULT_QUOTA_LIMIT, remainingRequests: fresh.remaining, resetAt: fresh.resetAt };
  }
  return { limit: DEFAULT_QUOTA_LIMIT, remainingRequests: existing.remaining, resetAt: existing.resetAt };
}

export function consumeRequestQuota(
  clientKey: string,
  cost: number
): { ok: true; status: QuotaStatus } | { ok: false; status: QuotaStatus } {
  const current = getQuotaStatus(clientKey);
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

/**
 * OWASP A10 (SSRF): Validate repository URLs against an allowlist and block private/loopback ranges.
 */
export function validateSafeRepoUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (PRIVATE_HOST_RE.test(parsed.hostname)) return null;
    if (!ALLOWED_REPO_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * OWASP A04/A05: Lightweight sliding-window rate limiter for edge workers.
 */
export function rateLimit(maxRequests = 40, windowMs = 60_000): MiddlewareHandler {
  const hits = new Map<string, number[]>();

  return async (c, next) => {
    const ip = getClientKey(c);
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);

    if (recent.length >= maxRequests) {
      return c.json(
        {
          error: 'Rate limit exceeded. Please wait before retrying.',
          code: 'RATE_LIMITED',
        },
        429
      );
    }

    recent.push(now);
    hits.set(ip, recent);
    await next();
  };
}
