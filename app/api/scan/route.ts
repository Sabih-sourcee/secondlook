import {
  runSecondLookAgents,
  SECURITY_AUDIT_REQUEST_COST,
} from "@/lib/agents";
import { consumeNextRequestQuota, getClientKey } from "@/lib/quota";
import type { ScanEvent, ScanFilePayload } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  let files: ScanFilePayload[] = [];
  try {
    const body = (await request.json()) as { files?: ScanFilePayload[] };
    files = Array.isArray(body.files) ? body.files : [];
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!files.length) {
    return new Response(
      JSON.stringify({ error: "No readable source files provided." }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  // Requirement 3: Pre-flight Quota & Rate Limit Check
  const clientKey = getClientKey(request);
  const quotaCheck = consumeNextRequestQuota(clientKey, SECURITY_AUDIT_REQUEST_COST);
  if (!quotaCheck.ok) {
    const minutesLeft = Math.max(
      1,
      Math.ceil((quotaCheck.status.resetAt - Date.now()) / (60 * 1000)),
    );
    return new Response(
      JSON.stringify({
        error: `Insufficient request quota. Security Audit requires ${SECURITY_AUDIT_REQUEST_COST} requests, but you have ${quotaCheck.status.remainingRequests} remaining. Reset in ${minutesLeft}m.`,
        code: "INSUFFICIENT_QUOTA",
        requestCost: SECURITY_AUDIT_REQUEST_COST,
        remainingRequests: quotaCheck.status.remainingRequests,
        resetAt: quotaCheck.status.resetAt,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil((quotaCheck.status.resetAt - Date.now()) / 1000)),
        },
      },
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ScanEvent) => {
        if (request.signal.aborted) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
          );
        } catch {
          // Stream already closed by client
        }
      };

      try {
        await runSecondLookAgents(
          files,
          send,
          request.signal,
          quotaCheck.status,
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Scan failed unexpectedly.";
        send({
          type: "error",
          message,
          code: "EXECUTION_ERROR",
          requestCost: SECURITY_AUDIT_REQUEST_COST,
          remainingRequests: quotaCheck.status.remainingRequests,
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
