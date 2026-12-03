import type { MiddlewareHandler } from 'hono';

const ALLOWED_REPO_HOSTS = new Set(['github.com', 'gitlab.com', 'bitbucket.org']);
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1|fc00:|fe80:)/i;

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
export function rateLimit(maxRequests = 30, windowMs = 60_000): MiddlewareHandler {
  const hits = new Map<string, number[]>();

  return async (c, next) => {
    const ip = c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);

    if (recent.length >= maxRequests) {
      return c.json({ error: 'Rate limit exceeded. Please wait before retrying.' }, 429);
    }

    recent.push(now);
    hits.set(ip, recent);
    await next();
  };
}
