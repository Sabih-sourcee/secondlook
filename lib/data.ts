import type { DebateMessage, Finding, TreeNode } from "./types";

const loginLines = [
  {
    n: 36,
    text: "export async function loginHandler(req: Request, res: Response) {",
  },
  { n: 37, text: "  const { email, password } = req.body;" },
  { n: 38, text: "  if (!email || !password) {" },
  {
    n: 39,
    text: "    return res.status(400).json({ error: 'Missing credentials' });",
  },
  { n: 40, text: "  }" },
  { n: 41, text: "" },
  {
    n: 42,
    text: "  const result = await db.query(`SELECT * FROM users WHERE email = '${email}'`);",
    flag: true,
  },
  { n: 43, text: "  const user = result.rows[0];" },
  {
    n: 44,
    text: "  if (!user || !(await verifyPassword(password, user.passwordHash))) {",
  },
  {
    n: 45,
    text: "    return res.status(401).json({ error: 'Invalid credentials' });",
  },
  { n: 46, text: "  }" },
  { n: 47, text: "" },
  { n: 48, text: "  const token = signSessionToken(user.id);" },
  { n: 49, text: "  return res.status(200).json({ token });" },
  { n: 50, text: "}" },
];

export const INITIAL_FINDINGS: Finding[] = [
  {
    id: "sql",
    title: "SQL injection",
    file: "src/api/login.ts",
    line: 42,
    severity: "high",
    verdict: "confirmed",
    why: "The email typed by a user is pasted directly into the database query. Someone could change the query and read other users' data. Use parameter binding instead.",
    finderNote: "Flagged line 42: user input concatenated into database query.",
    checkerNote:
      "Confirmed: request body email is passed without parameter binding.",
    listNote:
      "Parameterize the login query in src/api/login.ts:42 with a bound placeholder.",
    fixLabel: "SQL injection in login.ts",
    fixDetail: "Parameterized query applied",
    before:
      "const result = await db.query(`SELECT * FROM users WHERE email = '${email}'`);",
    after:
      "const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);",
    lines: loginLines,
    applied: false,
  },
  {
    id: "key",
    title: "Exposed API key",
    file: "src/config/stripe.ts",
    line: 14,
    severity: "high",
    verdict: "confirmed",
    why: "A secret-looking key is written into source. Anyone who can read the repository can copy it. Load it from the environment at runtime instead.",
    finderNote: "Flagged line 14: a secret key literal is committed in source.",
    checkerNote:
      "Confirmed. sk_test_REPLACE_ME is assigned in code, not read from the environment.",
    listNote: "Move the service key in src/config/stripe.ts:14 to process.env.",
    fixLabel: "Exposed API key in stripe.ts",
    fixDetail: "Read from process.env",
    before: 'export const stripeSecret = "sk_test_REPLACE_ME";',
    after: "export const stripeSecret = process.env.STRIPE_SECRET_KEY;",
    lines: [
      { n: 10, text: "import Stripe from 'stripe';" },
      { n: 11, text: "" },
      { n: 12, text: "/** Server-only billing client. */" },
      { n: 13, text: "" },
      {
        n: 14,
        text: 'export const stripeSecret = "sk_test_REPLACE_ME";',
        flag: true,
      },
      { n: 15, text: "" },
      { n: 16, text: "export function createBillingClient() {" },
      { n: 17, text: "  return new Stripe(stripeSecret ?? '');" },
      { n: 18, text: "}" },
    ],
    applied: false,
  },
  {
    id: "auth",
    title: "Missing auth check",
    file: "src/api/users.ts",
    line: 28,
    severity: "high",
    verdict: "confirmed",
    why: "This handler returns the user list without checking who is calling. A session check should run first and answer 401 when nobody is signed in.",
    finderNote: "Flagged line 28: profile handler has no session check.",
    checkerNote:
      "Confirmed. The handler reads the database before any session is verified.",
    listNote:
      "Add a session check that returns 401 before the profile handler in src/api/users.ts:28.",
    fixLabel: "Missing auth check on users route",
    fixDetail: "Session check returns 401",
    before:
      "const users = await db.users.list();\nreturn Response.json(users);",
    after:
      "const session = await getSession();\nif (!session) {\n  return Response.json({ error: 'Unauthorized' }, { status: 401 });\n}\nconst users = await db.users.list();\nreturn Response.json(users);",
    lines: [
      { n: 24, text: "export async function GET() {" },
      { n: 25, text: "  // Profile list for the admin view." },
      { n: 26, text: "" },
      { n: 27, text: "" },
      { n: 28, text: "  const users = await db.users.list();", flag: true },
      { n: 29, text: "  return Response.json(users);" },
      { n: 30, text: "}" },
    ],
    applied: false,
  },
  {
    id: "upload",
    title: "Unsafe file upload",
    file: "src/api/upload.ts",
    line: 65,
    severity: "medium",
    verdict: "confirmed",
    why: "The handler saves whatever file arrives, with the caller's filename. Limit the type and size, and store a safe name, before writing anything.",
    finderNote: "Flagged line 65: upload is saved with no type or size check.",
    checkerNote:
      "Confirmed. The file buffer is written before any allowlist runs.",
    listNote:
      "Enforce a MIME allowlist and a size limit in src/api/upload.ts:65.",
    fixLabel: "Unsafe file upload",
    fixDetail: "MIME type and size validation added",
    before: "await saveUpload(file.name, file.buffer);",
    after:
      "if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_BYTES) {\n  return Response.json({ error: 'File not allowed' }, { status: 400 });\n}\nawait saveUpload(safeName(file.name), file.buffer);",
    lines: [
      { n: 60, text: "export async function POST(req: Request) {" },
      { n: 61, text: "  const form = await req.formData();" },
      { n: 62, text: "  const file = form.get('file');" },
      { n: 63, text: "  if (!(file instanceof File)) {" },
      {
        n: 64,
        text: "    return Response.json({ error: 'Missing file' }, { status: 400 });",
      },
      {
        n: 65,
        text: "  await saveUpload(file.name, Buffer.from(await file.arrayBuffer()));",
        flag: true,
      },
      { n: 66, text: "  return Response.json({ ok: true });" },
      { n: 67, text: "}" },
    ],
    applied: false,
  },
  {
    id: "secret",
    title: "Hard-coded secret",
    file: "config/db.js",
    line: 8,
    severity: "medium",
    verdict: "dismissed",
    spotlight: true,
    why: "Checker rejected this flag. The database string is read from process.env. The other value on the next line, pk_test_REPLACE_ME, is a public publishable test placeholder, not a secret.",
    finderNote: "Flagged line 8: possible hard-coded secret.",
    checkerNote:
      "False alarm. It reads from process.env, no secret in code. pk_test_REPLACE_ME is a public publishable test placeholder.",
    listNote:
      "False alarm. The database URL is read from process.env, and pk_test_REPLACE_ME is a public publishable test placeholder.",
    fixLabel: "Hard-coded secret",
    fixDetail: "No patch. Checker rejected this flag.",
    before: "const connectionString = process.env.DATABASE_URL;",
    after: "const connectionString = process.env.DATABASE_URL;",
    lines: [
      {
        n: 4,
        text: "// Database client. Connection comes from the environment.",
      },
      { n: 5, text: "" },
      { n: 6, text: "const { Pool } = require('pg');" },
      { n: 7, text: "" },
      {
        n: 8,
        text: "const connectionString = process.env.DATABASE_URL;",
        flag: true,
      },
      { n: 9, text: "const publishableKey = 'pk_test_REPLACE_ME';" },
      { n: 10, text: "" },
      { n: 11, text: "module.exports = new Pool({ connectionString });" },
    ],
    applied: false,
  },
  {
    id: "cors",
    title: "Open CORS",
    file: "src/server.ts",
    line: 19,
    severity: "low",
    verdict: "dismissed",
    why: "The allowed origin list is a single trusted production host. It is not open to every site.",
    finderNote: "Flagged line 19: CORS middleware is configured.",
    checkerNote:
      "False alarm. Restricted to trusted production origins in config.",
    listNote:
      "Checker verified the origin list is limited to the production host.",
    fixLabel: "Open CORS",
    fixDetail: "No change. Already restricted.",
    before: "origin: ['https://todo-app.example']",
    after: "origin: ['https://todo-app.example']",
    lines: [
      { n: 15, text: "export const server = createServer({" },
      { n: 16, text: "  cors: {" },
      { n: 17, text: "    credentials: true," },
      { n: 18, text: "" },
      { n: 19, text: "    origin: ['https://todo-app.example'],", flag: true },
      { n: 20, text: "  }," },
      { n: 21, text: "});" },
    ],
    applied: false,
  },
  {
    id: "debug",
    title: "Debug mode on",
    file: "src/config/env.ts",
    line: 5,
    severity: "low",
    verdict: "dismissed",
    why: "The debug flag is true only when NODE_ENV is development. Production builds leave it off.",
    finderNote: "Flagged line 5: a debug flag is present.",
    checkerNote: "False alarm. Disabled in the production build environment.",
    listNote:
      "Checker confirmed the debug flag is gated on NODE_ENV === 'development'.",
    fixLabel: "Debug mode on",
    fixDetail: "No change. Off in production.",
    before: "debug: process.env.NODE_ENV !== 'production'",
    after: "debug: process.env.NODE_ENV !== 'production'",
    lines: [
      { n: 1, text: "export const env = {" },
      { n: 2, text: "  nodeEnv: process.env.NODE_ENV ?? 'development'," },
      { n: 3, text: "" },
      { n: 4, text: "" },
      {
        n: 5,
        text: "  debug: process.env.NODE_ENV !== 'production',",
        flag: true,
      },
      { n: 6, text: "};" },
    ],
    applied: false,
  },
];

export const DEBATE: DebateMessage[] = [
  {
    id: "m1",
    agent: "finder",
    findingId: "sql",
    file: "src/api/login.ts",
    text: "line 42: user input goes straight into a database query. Possible SQL injection.",
    time: "14:22:08",
    chip: "checking",
  },
  {
    id: "m2",
    agent: "checker",
    findingId: "sql",
    text: "Confirmed. The value comes from the request body with no parameter binding.",
    time: "14:22:11",
    chip: "real",
  },
  {
    id: "m3",
    agent: "finder",
    findingId: "secret",
    file: "config/db.js",
    text: "line 8: possible hard-coded secret.",
    time: "14:22:15",
  },
  {
    id: "m4",
    agent: "checker",
    findingId: "secret",
    text: "False alarm. It reads from process.env, no secret in code. pk_test_REPLACE_ME is a public publishable test placeholder.",
    time: "14:22:18",
    chip: "false",
    spotlight: true,
  },
  {
    id: "m5",
    agent: "finder",
    findingId: "key",
    file: "src/config/stripe.ts",
    text: "line 14: possible exposed API key literal sk_test_REPLACE_ME.",
    time: "14:22:22",
    chip: "checking",
  },
  {
    id: "m6",
    agent: "checker",
    findingId: "key",
    text: "Confirmed. The key is assigned in source. It should be read from process.env.",
    time: "14:22:25",
    chip: "real",
  },
  {
    id: "m7",
    agent: "finder",
    findingId: "auth",
    file: "src/api/users.ts",
    text: "line 28: profile handler may be missing an auth check.",
    time: "14:22:29",
    chip: "checking",
  },
  {
    id: "m8",
    agent: "checker",
    findingId: "auth",
    text: "Confirmed. The handler lists users before any session check. It should return 401.",
    time: "14:22:32",
    chip: "real",
  },
  {
    id: "m9",
    agent: "finder",
    findingId: "upload",
    file: "src/api/upload.ts",
    text: "line 65: upload is saved without a type or size check.",
    time: "14:22:36",
    chip: "checking",
  },
  {
    id: "m10",
    agent: "checker",
    findingId: "upload",
    text: "Confirmed. Add a MIME allowlist and a size limit before saving.",
    time: "14:22:39",
    chip: "real",
  },
  {
    id: "m11",
    agent: "finder",
    findingId: "cors",
    file: "src/server.ts",
    text: "line 19: CORS middleware might be open.",
    time: "14:22:43",
  },
  {
    id: "m12",
    agent: "checker",
    findingId: "cors",
    text: "False alarm. Restricted to trusted production origins in config.",
    time: "14:22:46",
    chip: "false",
  },
  {
    id: "m13",
    agent: "finder",
    findingId: "debug",
    file: "src/config/env.ts",
    text: "line 5: debug mode looks enabled.",
    time: "14:22:50",
  },
  {
    id: "m14",
    agent: "checker",
    findingId: "debug",
    text: "False alarm. Disabled in the production build environment.",
    time: "14:22:53",
    chip: "false",
  },
];

export const DEMO_TREE: TreeNode[] = [
  {
    name: "src",
    path: "src",
    kind: "dir",
    children: [
      {
        name: "api",
        path: "src/api",
        kind: "dir",
        children: [
          { name: "login.ts", path: "src/api/login.ts", kind: "file" },
          { name: "users.ts", path: "src/api/users.ts", kind: "file" },
          { name: "tasks.ts", path: "src/api/tasks.ts", kind: "file" },
          { name: "upload.ts", path: "src/api/upload.ts", kind: "file" },
        ],
      },
      {
        name: "components",
        path: "src/components",
        kind: "dir",
        children: [
          {
            name: "TodoList.tsx",
            path: "src/components/TodoList.tsx",
            kind: "file",
          },
          {
            name: "AuthForm.tsx",
            path: "src/components/AuthForm.tsx",
            kind: "file",
          },
        ],
      },
      {
        name: "config",
        path: "src/config",
        kind: "dir",
        children: [
          { name: "stripe.ts", path: "src/config/stripe.ts", kind: "file" },
          { name: "env.ts", path: "src/config/env.ts", kind: "file" },
        ],
      },
      { name: "server.ts", path: "src/server.ts", kind: "file" },
    ],
  },
  {
    name: "config",
    path: "config",
    kind: "dir",
    children: [
      { name: "db.js", path: "config/db.js", kind: "file" },
      { name: "env.ts", path: "config/env.ts", kind: "file" },
    ],
  },
  { name: "package.json", path: "package.json", kind: "file" },
];

export const RECENT = [
  {
    name: "todo-app",
    path: "~/code/todo-app",
    when: "Last scan 2 days ago",
    fixed: "3 fixed",
  },
  {
    name: "billing-api",
    path: "~/code/billing-api",
    when: "Last scan 5 days ago",
    fixed: "1 fixed",
  },
  {
    name: "auth-portal",
    path: "~/code/auth-portal",
    when: "Last scan 1 week ago",
    fixed: "2 fixed",
  },
];

export function cloneFindings(): Finding[] {
  return INITIAL_FINDINGS.map((finding) => ({
    ...finding,
    lines: finding.lines.map((line) => ({ ...line })),
    applied: false,
    verdict: finding.verdict,
  }));
}

export function buildDemoFiles(): string[] {
  const named = [
    "src/api/login.ts",
    "src/api/users.ts",
    "src/api/tasks.ts",
    "src/api/upload.ts",
    "src/components/TodoList.tsx",
    "src/components/AuthForm.tsx",
    "src/config/stripe.ts",
    "src/config/env.ts",
    "src/server.ts",
    "src/lib/session.ts",
    "config/db.js",
    "config/env.ts",
    "package.json",
    "README.md",
  ];
  const extra: string[] = [];
  const buckets = [
    "src/lib",
    "src/hooks",
    "src/app",
    "src/styles",
    "tests/unit",
    "public/icons",
  ];
  let n = 0;
  while (named.length + extra.length < 240) {
    const bucket = buckets[n % buckets.length];
    extra.push(`${bucket}/file-${String(n + 1).padStart(3, "0")}.ts`);
    n += 1;
  }
  return [...named, ...extra];
}

export function demoProject(name = "todo-app", path = "~/code/todo-app") {
  return {
    name,
    path,
    files: buildDemoFiles(),
    source: "demo" as const,
  };
}

export function scoreFor(applied: number, confirmed: number) {
  if (confirmed === 0) return 100;
  return 82 + Math.round((18 * applied) / confirmed);
}

export function reportMarkdown(input: {
  name: string;
  path: string;
  files: number;
  findings: Finding[];
  scannedAt: string;
}) {
  const confirmed = input.findings.filter((f) => f.verdict === "confirmed");
  const dismissed = input.findings.filter((f) => f.verdict === "dismissed");
  const applied = confirmed.filter((f) => f.applied);
  const score = scoreFor(applied.length, confirmed.length);
  const baseline =
    confirmed.length === 0 ? 100 : Math.max(38, 82 - confirmed.length * 7);

  const lines = [
    `# SecondLook Security Report — ${input.name}`,
    "",
    `Path: ${input.path}`,
    `Scanned: ${input.scannedAt}`,
    `Files checked: ${input.files}`,
    `Security score: ${score}/100 (baseline ${baseline}/100 before remediation)`,
    "",
    "Defensive review only. Finder flagged candidate weaknesses; Checker verified each against the full code path and rejected false alarms. No exploit payloads are included.",
    "",
    `## Confirmed (${confirmed.length})`,
    "",
    ...(confirmed.length
      ? confirmed.map(
          (f) =>
            `- **${f.severity.toUpperCase()}** ${f.title} — \`${f.file}:${f.line}\` — ${f.applied ? "patch applied" : "patch ready"}`,
        )
      : ["- No confirmed security issues found."]),
    "",
    `## Dismissed as false alarm (${dismissed.length})`,
    "",
    ...(dismissed.length
      ? dismissed.map(
          (f) => `- **${f.title}** — \`${f.file}:${f.line}\`: ${f.checkerNote}`,
        )
      : ["- None."]),
    "",
    "## Verified Patches",
    "",
    ...(confirmed.length
      ? confirmed.map((f) =>
          [
            `### ${f.title} (\`${f.file}:${f.line}\`)`,
            "",
            `${f.why}`,
            "",
            "Before:",
            "```",
            f.before,
            "```",
            "",
            "After:",
            "```",
            f.after,
            "```",
            "",
          ].join("\n"),
        )
      : ["No patches required."]),
    "",
    "Powered by SecondLook Two-Agent Security Review (Finder & Checker) on Google Gemini.",
  ];
  return lines.join("\n");
}
