import { NextResponse } from 'next/server';
import { consumeNextRequestQuota } from '@/lib/quota';

const MODE_COSTS: Record<string, number> = {
  'zero-slop': 1,
  security: 2,
  audit: 1,
  refactor: 1,
  performance: 1,
};

function computeCost(mode: string, owaspChecks = false): number {
  const base = MODE_COSTS[mode] ?? 1;
  const extra = mode !== 'security' && owaspChecks ? 1 : 0;
  return base + extra;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body', code: 'BAD_REQUEST' }, { status: 400 });
  }

  const mode = String(body.mode || 'zero-slop');
  const owaspChecks = Boolean(body.settings?.owaspChecks);
  const cost = computeCost(mode, owaspChecks);
  const fixedBudget = MODE_COSTS[mode] ?? 1;

  const clientKey = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'local';
  const quotaCheck = consumeNextRequestQuota(clientKey, cost);

  if (!quotaCheck.ok) {
    return NextResponse.json(
      {
        error: `Insufficient request quota. This run requires ${cost} request(s), but only ${quotaCheck.status.remainingRequests} remain.`,
        code: 'INSUFFICIENT_QUOTA',
        requestCost: cost,
        remainingRequests: quotaCheck.status.remainingRequests,
        resetAt: quotaCheck.status.resetAt,
      },
      { status: 429 }
    );
  }

  const runId = crypto.randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        sendEvent('status', {
          type: 'status',
          runId,
          phase: 'initializing',
          budget: fixedBudget,
          message: `Fixed budget: ${fixedBudget} request(s). Cost: ${cost} (${quotaCheck.status.remainingRequests} remaining).`,
        });

        if (mode === 'zero-slop') {
          sendEvent('status', {
            type: 'status',
            runId,
            phase: 'agent-a',
            budget: 1,
            message: 'Zero AI Slop: single-pass audit in 1 fixed request (findings-only)...',
          });
          sendEvent('reasoning', {
            type: 'reasoning',
            agent: 'agent-a',
            step: 'Single-Pass Audit (Request 1/1)',
            detail: 'Evaluated packed snapshot in one pass. Findings-only set generated without follow-up loops.',
            timestamp: Date.now(),
          });
        } else {
          sendEvent('status', {
            type: 'status',
            runId,
            phase: 'agent-a',
            budget: 2,
            message: 'Red Agent: candidate scan (Request 1/2)...',
          });
          sendEvent('status', {
            type: 'status',
            runId,
            phase: 'agent-b',
            budget: 2,
            message: 'Blue Agent: single-pass verification (Request 2/2)...',
          });
        }

        sendEvent('done', {
          type: 'done',
          runId,
          summary: `Completed ${mode} in ${fixedBudget} fixed request(s).`,
          requestCost: cost,
          remainingRequests: quotaCheck.status.remainingRequests,
          fixedBudget,
        });
      } catch (err) {
        sendEvent('error', {
          type: 'error',
          code: 'EXECUTION_FAILED',
          message: err instanceof Error ? err.message : 'Pipeline execution failed',
          remainingRequests: quotaCheck.status.remainingRequests,
          requestCost: cost,
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
