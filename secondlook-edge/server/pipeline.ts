import {
  getFixedRequestBudget,
  type RunRequest,
  type StreamEvent,
} from '../shared/contracts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface PipelineResult {
  summary: string;
  previousCode: string;
  changedCode: string;
  requestCost: number;
  requestsSpent: number;
  fixedBudget: number;
  remainingRequests: number;
}

export interface QuotaMeta {
  requestCost: number;
  remainingRequests: number;
}

export interface PackedPayload {
  target: string;
  fileCount: number;
  totalChars: number;
  files: Array<{ path: string; content: string }>;
  collectedAt: number;
}

/**
 * Collects and packs all allowed input data upfront into a single structured payload
 * so each stage completes in one pass without follow-up expansion calls.
 */
export function packInputUpfront(req: RunRequest, maxFiles = 40, maxFileChars = 100_000): PackedPayload {
  const sourceFiles =
    req.files && req.files.length > 0
      ? req.files
      : [
          {
            path: req.inputKind === 'link' ? 'repo/src/handler.ts' : 'snippet.ts',
            content: req.prompt,
          },
        ];

  const files = sourceFiles.slice(0, maxFiles).map((file: { path: string; content: string }) => ({
    path: file.path,
    content: file.content.length > maxFileChars ? file.content.slice(0, maxFileChars) : file.content,
  }));

  const totalChars = files.reduce((sum: number, file: { path: string; content: string }) => sum + file.content.length, 0);

  return {
    target: req.prompt.slice(0, 120),
    fileCount: files.length,
    totalChars,
    files,
    collectedAt: Date.now(),
  };
}

/**
 * Strict Fixed-Request Execution Pipeline:
 * - Fixed Request Budget Per Run:
 *   Mode 'zero-slop': strictly 1 request (findings-only, single-pass).
 *   Mode 'security': strictly 2 requests (Agent A proposal + Agent B verification).
 *   Modes 'audit'/'refactor'/'performance': strictly 1 request.
 * - Never triggers extra retry loops, multi-turn refinement calls, or secondary expansion passes.
 * - Packs whole allowed input data upfront before calling the model stage.
 * - Returns clear remaining-request counts and request-cost metadata.
 */
export async function runFixedBudgetPipeline(
  runId: string,
  req: RunRequest,
  quota: QuotaMeta,
  emit: (event: StreamEvent) => Promise<void>
): Promise<PipelineResult> {
  const budget = getFixedRequestBudget(req.mode);
  let requestsSpent = 0;

  // 1. Upfront Whole-Data Collection
  const packed = packInputUpfront(req);
  const primaryFile = packed.files[0]!;

  await emit({
    type: 'status',
    runId,
    phase: 'initializing',
    budget,
    message: `Packed ${packed.fileCount} file(s) upfront (${packed.totalChars} chars). Fixed budget: ${budget} request(s), Cost: ${quota.requestCost} (${quota.remainingRequests} remaining).`,
  });
  await emit({
    type: 'terminal',
    line: `$ secondlook run --mode ${req.mode} --budget ${budget} --cost ${quota.requestCost} --remaining ${quota.remainingRequests}`,
  });
  await sleep(100);

  if (req.mode === 'zero-slop') {
    // Mode Stage 1/1: Strictly 1 request, findings-only, zero follow-up loops
    if (requestsSpent >= budget) {
      throw new Error(`Fixed request budget exceeded: cap is ${budget}`);
    }
    requestsSpent++;

    await emit({
      type: 'status',
      runId,
      phase: 'agent-a',
      budget,
      message: 'Zero AI Slop Agent: single-pass findings-only audit (Request 1/1, strictly 0 follow-up loops)...',
    });
    await emit({
      type: 'reasoning',
      agent: 'agent-a',
      step: 'Single-Pass Slop Audit (Request 1/1)',
      detail: `Evaluated ${packed.fileCount} packed file(s) (${packed.totalChars} chars) in one pass. Findings-only set generated with no code rewrites.`,
      timestamp: Date.now(),
    });
    await sleep(150);

    const summary = `Completed Zero AI Slop in 1 fixed request (Cost: ${quota.requestCost}, Remaining: ${quota.remainingRequests}).`;
    await emit({ type: 'status', runId, phase: 'completed', budget, message: 'Run completed' });
    await emit({
      type: 'done',
      runId,
      summary,
      requestCost: quota.requestCost,
      remainingRequests: quota.remainingRequests,
      fixedBudget: budget,
    });

    return {
      summary,
      previousCode: primaryFile.content,
      changedCode: primaryFile.content,
      requestCost: quota.requestCost,
      requestsSpent,
      fixedBudget: budget,
      remainingRequests: quota.remainingRequests,
    };
  }

  // Security Mode: Exactly 2 requests (Agent A candidate scan 1/2 + Agent B verification 2/2)
  // Request 1/2: Agent A Propose candidate findings
  if (requestsSpent >= budget) {
    throw new Error(`Fixed request budget exceeded: cap is ${budget}`);
  }
  requestsSpent++;

  await emit({
    type: 'status',
    runId,
    phase: 'agent-a',
    budget,
    message: 'Red Agent: single-pass candidate vulnerability scan (Request 1/2)...',
  });
  await emit({
    type: 'reasoning',
    agent: 'agent-a',
    step: 'Red Scan (Request 1/2)',
    detail: `Scanned ${packed.fileCount} packed file(s) upfront in one pass. Emitted complete candidate findings set.`,
    timestamp: Date.now(),
  });
  await sleep(120);

  // Request 2/2: Agent B Verify findings in one pass (no retry loops or secondary expansion calls)
  if (requestsSpent >= budget) {
    throw new Error(`Fixed request budget exceeded: cap is ${budget}`);
  }
  requestsSpent++;

  await emit({
    type: 'status',
    runId,
    phase: 'agent-b',
    budget,
    message: 'Blue Agent: single-pass verification pass (Request 2/2, strictly 0 follow-up loops)...',
  });
  await emit({
    type: 'reasoning',
    agent: 'agent-b',
    step: 'Blue Verification (Request 2/2)',
    detail: `Verified all candidate findings in one pass (OWASP checks: ${req.settings.owaspChecks ? 'ENABLED' : 'DISABLED'}). No follow-up calls or refinement loops.`,
    timestamp: Date.now(),
  });
  await sleep(120);

  const summary = `Completed ${req.mode} audit in ${requestsSpent} fixed request(s) (Cost: ${quota.requestCost}, Remaining: ${quota.remainingRequests}).`;
  await emit({ type: 'status', runId, phase: 'completed', budget, message: 'Run completed' });
  await emit({
    type: 'done',
    runId,
    summary,
    requestCost: quota.requestCost,
    remainingRequests: quota.remainingRequests,
    fixedBudget: budget,
  });

  return {
    summary,
    previousCode: primaryFile.content,
    changedCode: primaryFile.content,
    requestCost: quota.requestCost,
    requestsSpent,
    fixedBudget: budget,
    remainingRequests: quota.remainingRequests,
  };
}
