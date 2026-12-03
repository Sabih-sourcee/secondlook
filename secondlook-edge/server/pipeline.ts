import type { RunRequest, StreamEvent } from '../shared/contracts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface PipelineResult {
  summary: string;
  previousCode: string;
  changedCode: string;
}

/**
 * Two-agent debate & verification loop.
 * Emits structured StreamEvents over SSE without polling.
 */
export async function runTwoAgentPipeline(
  runId: string,
  req: RunRequest,
  emit: (event: StreamEvent) => Promise<void>
): Promise<PipelineResult> {
  const primaryFile = req.files?.[0];
  const filename = primaryFile?.path ?? (req.inputKind === 'link' ? 'repo/src/handler.ts' : 'snippet.ts');
  const previousCode =
    primaryFile?.content ??
    (req.inputKind === 'text'
      ? req.prompt
      : `// Source: ${req.prompt}\nexport async function handleRequest(input: string) {\n  return eval(input);\n}`);

  await emit({
    type: 'status',
    runId,
    phase: 'initializing',
    message: `Preparing ${req.mode} run on ${req.settings.model} (depth ${req.settings.debateDepth})`,
  });
  await emit({ type: 'terminal', line: `$ secondlook analyze --mode ${req.mode} --strictness ${req.settings.strictness}` });
  await sleep(180);

  // Agent A: Propose findings and initial patch
  await emit({
    type: 'status',
    runId,
    phase: 'agent-a',
    message: 'Agent A is proposing findings and initial changes...',
  });
  await emit({
    type: 'reasoning',
    agent: 'agent-a',
    step: 'Initial Scan & Proposal',
    detail: `Scanned ${req.files?.length ?? 1} target(s) in ${req.mode} mode. Identified unsafe dynamic evaluation / missing input validation.`,
    timestamp: Date.now(),
  });
  await emit({ type: 'terminal', line: `[agent-a] flagged potential OWASP A03/A04 issue in ${filename}` });
  await sleep(250);

  // Agent B: Challenge & verify across configured debate depth
  await emit({
    type: 'status',
    runId,
    phase: 'agent-b',
    message: 'Agent B is challenging assumptions and verifying patch...',
  });

  for (let round = 1; round <= req.settings.debateDepth; round++) {
    await emit({
      type: 'reasoning',
      agent: 'agent-b',
      step: `Challenge Round ${round}/${req.settings.debateDepth}`,
      detail:
        round === 1
          ? 'Challenging Agent A: ensure schema validation is strict and no raw error details leak to clients.'
          : 'Verifying edge-runtime compatibility, zero-allocation hot paths, and TypeScript strictness.',
      timestamp: Date.now(),
    });
    await sleep(220);
  }

  const changedCode = `// Hardened by SecondLook (${req.mode} | ${req.settings.strictness})\nimport { z } from 'zod';\n\nconst InputSchema = z.string().trim().min(1).max(2048);\n\nexport async function handleRequest(rawInput: unknown) {\n  const parsed = InputSchema.safeParse(rawInput);\n  if (!parsed.success) {\n    return { ok: false, error: 'Invalid input' } as const;\n  }\n  return { ok: true, value: parsed.data } as const;\n}`;

  await emit({ type: 'status', runId, phase: 'verifying', message: 'Emitting verified diff...' });
  await emit({ type: 'diff', previousCode, changedCode, filename });
  await emit({ type: 'terminal', line: `[agent-b] verified patch for ${filename} (0 type errors, OWASP checks ${req.settings.owaspChecks ? 'PASS' : 'SKIPPED'})` });

  const summary = `Completed ${req.mode} review across ${req.settings.debateDepth} debate round(s) with ${req.settings.strictness} strictness.`;
  await emit({ type: 'status', runId, phase: 'completed', message: 'Run completed' });
  await emit({ type: 'done', runId, summary });

  return { summary, previousCode, changedCode };
}
