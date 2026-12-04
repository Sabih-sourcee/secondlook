import {
  computeRunRequestCost,
  getFixedRequestBudget,
  MODE_REQUEST_COST,
  FEATURE_REQUEST_COST,
  type RunRequest,
  type StreamEvent,
} from '../secondlook-edge/shared/contracts';
import { packInputUpfront, runFixedBudgetPipeline } from '../secondlook-edge/server/pipeline';
import { consumeRequestQuota, getQuotaStatus } from '../secondlook-edge/server/security';
import {
  packSnapshotUpfront,
  runZeroAiSlopAudit,
  consumeSlopQuota,
  getSlopQuotaStatus,
} from '../src/engine/zeroAiSlopAgent';
import {
  SECURITY_AUDIT_FIXED_BUDGET,
  SECURITY_AUDIT_REQUEST_COST,
  packSecurityFilesUpfront,
} from '../lib/agents';
import { consumeNextRequestQuota, getNextQuotaStatus } from '../lib/quota';
import {
  SLOP_AUDIT_FIXED_BUDGET,
  SLOP_AUDIT_REQUEST_COST,
  type ProjectSnapshot,
} from '../src/types/slopAudit';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function testContractsAndCosts() {
  console.log('Testing contracts and cost computation...');
  // Requirement 1 & 3: Fixed Request Budget & Costs per mode/feature
  assert(MODE_REQUEST_COST['zero-slop'] === 1, 'zero-slop cost must be 1');
  assert(MODE_REQUEST_COST['security'] === 2, 'security cost must be 2');
  assert(getFixedRequestBudget('zero-slop') === 1, 'zero-slop fixed budget must be 1');
  assert(getFixedRequestBudget('security') === 2, 'security fixed budget must be 2');
  assert(SLOP_AUDIT_FIXED_BUDGET === 1, 'SLOP_AUDIT_FIXED_BUDGET must be 1');
  assert(SLOP_AUDIT_REQUEST_COST === 1, 'SLOP_AUDIT_REQUEST_COST must be 1');

  // Feature cost calculation
  assert(computeRunRequestCost('zero-slop', false) === 1, 'zero-slop without OWASP cost is 1');
  assert(computeRunRequestCost('zero-slop', true) === 2, 'zero-slop with OWASP cost adds fixed cost 1 -> 2');
  assert(computeRunRequestCost('security', false) === 2, 'security base cost is 2');
  assert(computeRunRequestCost('security', true) === 2, 'security with OWASP is already 2 (includes full check)');
  console.log('Contracts and costs passed!');
}

async function testQuotaEnforcement() {
  console.log('Testing quota and rate limit pre-flight blocking...');
  const testClient = `test-user-${Date.now()}`;
  const initial = getQuotaStatus(testClient);
  assert(initial.remainingRequests === 20, 'Initial quota should be 20');

  // Spend 19 requests
  const spent = consumeRequestQuota(testClient, 19);
  assert(spent.ok, 'Should consume 19 requests');
  assert(spent.status.remainingRequests === 1, 'Should have 1 request remaining');

  // Attempting a 2-request security run when only 1 remains must be rejected cleanly
  const overCost = 2;
  const blocked = consumeRequestQuota(testClient, overCost);
  assert(!blocked.ok, 'Must block run when remaining quota is insufficient');
  assert(blocked.status.remainingRequests === 1, 'Remaining requests should stay intact at 1');

  // Attempting a 1-request zero-slop run when 1 remains must succeed
  const allowed = consumeRequestQuota(testClient, 1);
  assert(allowed.ok, 'Should succeed for 1 request');
  assert(allowed.status.remainingRequests === 0, 'Remaining requests should now be 0');

  // Now even 1 request is blocked
  const emptyBlocked = consumeRequestQuota(testClient, 1);
  assert(!emptyBlocked.ok, 'Must block when remaining requests is 0');
  console.log('Quota pre-flight blocking passed!');
}

async function testUpfrontPackingAndEdgePipeline() {
  console.log('Testing upfront packing and edge fixed-budget pipeline...');
  const req: RunRequest = {
    inputKind: 'folder',
    mode: 'zero-slop',
    prompt: 'Check repository',
    files: [
      { path: 'src/a.ts', content: 'export const a = 1;' },
      { path: 'src/b.ts', content: 'export const b = 2;' },
    ],
    settings: {
      theme: 'dark',
      model: 'gemini-2.5-flash',
      debateDepth: 2,
      strictness: 'balanced',
      autoOpenTerminal: false,
      owaspChecks: false,
    },
  };

  // Whole data upfront collection
  const packed = packInputUpfront(req);
  assert(packed.fileCount === 2, 'Must pack both files upfront');
  assert(packed.files.length === 2, 'Must preserve packed files');

  // Run Zero AI Slop in 1 fixed request
  const events: StreamEvent[] = [];
  const result = await runFixedBudgetPipeline(
    'run-123',
    req,
    { requestCost: 1, remainingRequests: 19 },
    async (ev) => {
      events.push(ev);
    }
  );

  assert(result.fixedBudget === 1, 'Budget must be exactly 1 request');
  assert(result.requestsSpent === 1, 'Requests spent must be exactly 1');
  assert(result.requestCost === 1, 'Cost metadata returned must be 1');

  const doneEvent = events.find((e) => e.type === 'done');
  assert(doneEvent !== undefined, 'Must emit done event');
  if (doneEvent && doneEvent.type === 'done') {
    assert(doneEvent.requestCost === 1, 'Done event must contain requestCost');
    assert(doneEvent.remainingRequests === 19, 'Done event must contain remainingRequests');
    assert(doneEvent.fixedBudget === 1, 'Done event must contain fixedBudget');
  }

  // Run Security Audit in 2 fixed requests
  const secReq: RunRequest = {
    ...req,
    mode: 'security',
  };
  const secEvents: StreamEvent[] = [];
  const secResult = await runFixedBudgetPipeline(
    'run-456',
    secReq,
    { requestCost: 2, remainingRequests: 17 },
    async (ev) => {
      secEvents.push(ev);
    }
  );

  assert(secResult.fixedBudget === 2, 'Security fixed budget must be exactly 2 requests');
  assert(secResult.requestsSpent === 2, 'Security requests spent must be exactly 2');
  console.log('Upfront packing and edge pipeline passed!');
}

async function testAgentRunnerFixedBudget() {
  console.log('Testing Zero AI Slop agent runner fixed-budget single-pass...');
  const snapshot: ProjectSnapshot = {
    repoName: 'test-app',
    sourceType: 'local',
    totalFilesScanned: 2,
    files: [
      {
        path: 'src/components/Hero.tsx',
        language: 'typescript',
        lineCount: 15,
        content: `export function Hero() {
          return <div>Revolutionize your workflow with magical seamless AI.</div>;
        }`,
      },
      {
        path: 'src/components/Features.tsx',
        language: 'typescript',
        lineCount: 10,
        content: `export function Features() {
          return <button onClick={() => {}}>Next-gen experience</button>;
        }`,
      },
    ],
  };

  // Upfront packing verification
  const packed = packSnapshotUpfront(snapshot);
  assert(packed.totalFiles === 2, 'Upfront packing must contain all files');
  assert(packed.files.length === 2, 'Upfront packing array intact');

  // Audit stream execution with strict 1 request budget
  const session = `slop-test-${Date.now()}`;
  const auditEvents = [];
  for await (const event of runZeroAiSlopAudit(snapshot, { sessionKey: session })) {
    auditEvents.push(event);
  }

  const packingEvent = auditEvents.find((e) => e.type === 'PACKING_UPFRONT');
  assert(packingEvent !== undefined, 'Must emit PACKING_UPFRONT event before model stage');
  if (packingEvent && packingEvent.type === 'PACKING_UPFRONT') {
    assert(packingEvent.fixedBudget === 1, 'Fixed budget in event must be 1');
    assert(packingEvent.requestCost === 1, 'Request cost in event must be 1');
  }

  const scanComplete = auditEvents.find((e) => e.type === 'SCAN_COMPLETE');
  assert(scanComplete !== undefined, 'Must complete scan');
  if (scanComplete && scanComplete.type === 'SCAN_COMPLETE') {
    assert(scanComplete.report.fixedBudget === 1, 'Report must have fixedBudget = 1');
    assert(scanComplete.report.requestCost === 1, 'Report must have requestCost = 1');
    assert(scanComplete.report.requestsSpent === 1, 'Report must have requestsSpent = 1');
    assert(scanComplete.report.singlePass === true, 'Report must indicate singlePass = true');
  }

  // Quota blocking test on agent runner
  const drainedSession = `drained-${Date.now()}`;
  consumeSlopQuota(drainedSession, 20); // drain all 20 requests
  const blockedAuditEvents = [];
  for await (const event of runZeroAiSlopAudit(snapshot, { sessionKey: drainedSession })) {
    blockedAuditEvents.push(event);
  }
  assert(blockedAuditEvents.length === 1, 'Should emit exactly 1 event (ERROR) and stop');
  assert(blockedAuditEvents[0].type === 'ERROR', 'Should emit ERROR event');
  if (blockedAuditEvents[0].type === 'ERROR') {
    assert(blockedAuditEvents[0].code === 'INSUFFICIENT_QUOTA', 'Error code must be INSUFFICIENT_QUOTA');
  }

  console.log('Agent runner fixed-budget single-pass passed!');
}

async function testSecurityAgentsFixedBudget() {
  console.log('Testing Security agents fixed-budget upfront packing and quota...');
  assert(SECURITY_AUDIT_FIXED_BUDGET === 2, 'SECURITY_AUDIT_FIXED_BUDGET must be 2');
  assert(SECURITY_AUDIT_REQUEST_COST === 2, 'SECURITY_AUDIT_REQUEST_COST must be 2');

  const files = [
    { path: 'package.json', content: '{"name": "test", "dependencies": {}}' },
    { path: 'src/api/auth.ts', content: 'export function login(user, pass) { const q = `SELECT * FROM users WHERE u="${user}"`; }' },
    { path: 'src/utils.ts', content: 'export const helper = 42;' },
  ];

  const packed = packSecurityFilesUpfront(files);
  assert(packed.packedFiles.length === 3, 'Must pack all 3 files upfront');
  assert(packed.payload.includes('=== FILE: package.json ==='), 'Must include package.json header');
  assert(packed.payload.includes('=== FILE: src/api/auth.ts ==='), 'Must include auth.ts header');

  // Test Next.js quota pre-flight blocking
  const clientKey = `client-${Date.now()}`;
  const initialQuota = getNextQuotaStatus(clientKey);
  assert(initialQuota.remainingRequests === 20, 'Initial quota should be 20');

  // Consume 19 requests
  const consumed19 = consumeNextRequestQuota(clientKey, 19);
  assert(consumed19.ok, 'Should consume 19 requests');
  assert(consumed19.status.remainingRequests === 1, 'Should have 1 request remaining');

  // Security audit costs 2 requests; since only 1 is left, pre-flight check must reject
  const rejected = consumeNextRequestQuota(clientKey, SECURITY_AUDIT_REQUEST_COST);
  assert(!rejected.ok, 'Must block security audit when remaining < 2 requests');
  assert(rejected.status.remainingRequests === 1, 'Remaining requests should stay 1');

  console.log('Security agents fixed-budget upfront packing and quota passed!');
}

async function runAll() {
  await testContractsAndCosts();
  await testQuotaEnforcement();
  await testUpfrontPackingAndEdgePipeline();
  await testAgentRunnerFixedBudget();
  await testSecurityAgentsFixedBudget();
  console.log('\nAll strict fixed-request execution tests passed successfully!');
}

void runAll();
