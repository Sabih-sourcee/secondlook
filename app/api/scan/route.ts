import { runSecondLookAgents } from "@/lib/agents";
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
        await runSecondLookAgents(files, send, request.signal);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Scan failed unexpectedly.";
        send({ type: "error", message });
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
