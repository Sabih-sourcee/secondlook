import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { streamSSE } from 'hono/streaming';
import { computeRunRequestCost, RunRequestSchema, SettingsSchema } from '../shared/contracts';
import { runFixedBudgetPipeline } from './pipeline';
import { consumeRequestQuota, getClientKey, getQuotaStatus, rateLimit, validateSafeRepoUrl } from './security';
import { addHistoryItem, getHistory, getSettings, saveSettings } from './store';

const app = new Hono();

// OWASP A05: Security headers
app.use('*', secureHeaders());

// OWASP A05: Restrictive CORS for local dev + edge origin
app.use(
  '/api/*',
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'],
    allowMethods: ['GET', 'POST', 'PUT', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  })
);

app.use('/api/*', rateLimit(40, 60_000));

app.get('/api/health', (c) => c.json({ ok: true, runtime: 'edge-ts' }));

app.get('/api/quota', (c) => {
  const status = getQuotaStatus(getClientKey(c));
  return c.json(status);
});

app.get('/api/history', (c) => c.json({ items: getHistory() }));

app.get('/api/settings', (c) => c.json({ settings: getSettings() }));

app.put('/api/settings', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid settings payload', code: 'BAD_REQUEST' }, 400);
  }
  return c.json({ settings: saveSettings(parsed.data) });
});

app.post('/api/run', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = RunRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid run request', code: 'BAD_REQUEST' }, 400);
  }

  const req = parsed.data;
  if (req.inputKind === 'link' && !validateSafeRepoUrl(req.prompt)) {
    return c.json(
      {
        error: 'Only HTTPS URLs from github.com, gitlab.com, or bitbucket.org are allowed.',
        code: 'BAD_REQUEST',
      },
      400
    );
  }

  // Feature cost calculation
  const requestCost = computeRunRequestCost(req.mode, req.settings.owaspChecks);

  // Check remaining quota before spending any requests
  const quotaCheck = consumeRequestQuota(getClientKey(c), requestCost);
  if (!quotaCheck.ok) {
    return c.json(
      {
        error: `Insufficient request quota. This run requires ${requestCost} request(s), but only ${quotaCheck.status.remainingRequests} remain.`,
        code: 'INSUFFICIENT_QUOTA',
        requestCost,
        remainingRequests: quotaCheck.status.remainingRequests,
        resetAt: quotaCheck.status.resetAt,
      },
      429
    );
  }

  const runId = crypto.randomUUID();

  return streamSSE(c, async (stream) => {
    try {
      const result = await runFixedBudgetPipeline(
        runId,
        req,
        { requestCost, remainingRequests: quotaCheck.status.remainingRequests },
        async (event) => {
          await stream.writeSSE({
            event: event.type,
            data: JSON.stringify(event),
          });
        }
      );

      addHistoryItem({
        id: runId,
        createdAt: Date.now(),
        mode: req.mode,
        inputKind: req.inputKind,
        title: req.prompt.slice(0, 60),
        summary: result.summary,
        previousCode: result.previousCode,
        changedCode: result.changedCode,
        requestCost: result.requestCost,
      });
    } catch (err) {
      await stream.writeSSE({
        event: 'error',
        data: JSON.stringify({
          type: 'error',
          code: 'EXECUTION_FAILED',
          message: err instanceof Error ? err.message : 'Pipeline execution failed',
          remainingRequests: quotaCheck.status.remainingRequests,
          requestCost,
        }),
      });
    }
  });
});

export default app;

// Node.js local dev server entrypoint (skipped on Cloudflare Workers / Edge)
if (typeof process !== 'undefined' && process.versions?.node) {
  const { serve } = await import('@hono/node-server');
  const port = Number(process.env.PORT ?? 8787);
  console.log(`SecondLook Edge API listening on http://localhost:${port}`);
  serve({ fetch: app.fetch, port });
}
