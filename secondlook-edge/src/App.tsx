import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Folder,
  History,
  Home,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Swords,
  Terminal as TerminalIcon,
  User,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  computeRunRequestCost,
  getFixedRequestBudget,
  type AppSettings,
  type FileEntry,
  type InputKind,
  type QuotaStatus,
  type RunHistoryItem,
  type RunMode,
  type StreamEvent,
} from '@shared/contracts';
import { fetchHistory, fetchQuota, filterFolderFiles, streamRun, syncSettings } from '@/lib/api';

type ViewState = 'idle' | 'history' | 'rules' | 'active' | 'settings';
type HomeTab = 'security' | 'zero-slop';

const SETTINGS_KEY = 'secondlook.settings.v1';

const HOME_COPY: Record<HomeTab, { heading: string; subtitle: string }> = {
  security: {
    heading: 'Hi, ready to check your app?',
    subtitle: 'SecondLook scans your project folder. Two AI agents find and double-check security issues, then write the fix.',
  },
  'zero-slop': {
    heading: 'Hi, ready to clean your code?',
    subtitle: 'SecondLook scans your project folder. Two AI agents detect and challenge AI slop, then write clean code.',
  },
};

export default function App() {
  const [view, setView] = useState<ViewState>('idle');
  const [homeTab, setHomeTab] = useState<HomeTab>('security');
  const [inputKind, setInputKind] = useState<InputKind>('link');
  const [prompt, setPrompt] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [history, setHistory] = useState<RunHistoryItem[]>([]);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState('Ready');
  const [phase, setPhase] = useState<string>('initializing');
  const [reasoning, setReasoning] = useState<Array<{ agent: string; step: string; detail: string }>>([]);
  const [diff, setDiff] = useState<{ previousCode: string; changedCode: string; filename: string } | null>(null);
  const [terminalLines, setTerminalLines] = useState<string[]>([]);
  const [showTerminal, setShowTerminal] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const repoInputRef = useRef<HTMLInputElement | null>(null);

  const isDark = settings.theme === 'dark';

  useEffect(() => {
    fetchHistory().then(setHistory).catch(() => undefined);
    fetchQuota().then(setQuota).catch(() => undefined);
  }, []);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      void syncSettings(next);
      return next;
    });
  };

  const triggerRun = async (kind: InputKind, runPrompt: string, runFiles?: FileEntry[]) => {
    if (!runPrompt.trim() || isRunning) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const mode: RunMode = homeTab;
    const currentRunCost = computeRunRequestCost(mode, settings.owaspChecks);

    // Pre-flight quota check in UI
    if (quota && quota.remainingRequests < currentRunCost) {
      setView('active');
      setPhase('completed');
      setStatusMessage(
        `Insufficient request quota: ${mode} requires ${currentRunCost} request(s), but only ${quota.remainingRequests} remain.`
      );
      setReasoning([
        {
          agent: 'system',
          step: 'Quota Exceeded',
          detail: `Run blocked cleanly before making model calls. Remaining requests: ${quota.remainingRequests}, Required: ${currentRunCost}.`,
        },
      ]);
      return;
    }

    setView('active');
    setIsRunning(true);
    setReasoning([]);
    setDiff(null);
    setTerminalLines([]);
    setShowTerminal(settings.autoOpenTerminal);
    setStatusMessage('Starting fixed-budget execution...');

    await streamRun(
      {
        inputKind: kind,
        mode,
        prompt: runPrompt.trim(),
        files: kind === 'folder' ? runFiles : undefined,
        settings,
      },
      (ev: StreamEvent) => {
        if (ev.type === 'status') {
          setPhase(ev.phase);
          setStatusMessage(ev.message);
        } else if (ev.type === 'reasoning') {
          setReasoning((prev) => [...prev, { agent: ev.agent, step: ev.step, detail: ev.detail }]);
        } else if (ev.type === 'diff') {
          setDiff({ previousCode: ev.previousCode, changedCode: ev.changedCode, filename: ev.filename });
        } else if (ev.type === 'terminal') {
          setTerminalLines((prev) => [...prev, ev.line]);
        } else if (ev.type === 'error') {
          setStatusMessage(ev.message);
          if (ev.remainingRequests !== undefined) {
            setQuota((prev) => (prev ? { ...prev, remainingRequests: ev.remainingRequests! } : null));
          }
        } else if (ev.type === 'done') {
          setStatusMessage(ev.summary);
          setQuota((prev) =>
            prev
              ? { ...prev, remainingRequests: ev.remainingRequests }
              : { limit: 20, remainingRequests: ev.remainingRequests, resetAt: Date.now() + 3600000 }
          );
          fetchHistory().then(setHistory).catch(() => undefined);
        }
      },
      controller.signal
    );

    setIsRunning(false);
  };

  const handleFolderPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const filtered = await filterFolderFiles(e.target.files);
    setFiles(filtered);
    setInputKind('folder');
    const summaryPrompt = `Uploaded ${filtered.length} filtered source file(s)`;
    setPrompt(summaryPrompt);
    await triggerRun('folder', summaryPrompt, filtered);
  };

  const handleRepoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setInputKind('link');
    void triggerRun('link', prompt);
  };

  const loadHistoryItem = (item: RunHistoryItem) => {
    setView('active');
    setPhase('completed');
    setStatusMessage(item.summary);
    setDiff({ previousCode: item.previousCode, changedCode: item.changedCode, filename: item.title });
    setReasoning([{ agent: 'system', step: 'Loaded from history', detail: item.summary }]);
  };

  const navItems: Array<{ id: ViewState; icon: typeof Home; label: string }> = [
    { id: 'idle', icon: Home, label: 'Home' },
    { id: 'history', icon: History, label: 'History' },
    { id: 'rules', icon: Bot, label: 'Agents' },
    { id: 'settings', icon: SettingsIcon, label: 'Settings' },
  ];

  return (
    <div
      className={`flex h-dvh w-full flex-col transition-colors duration-200 ${
        isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-[#FAFAFB] text-zinc-900'
      }`}
    >
      {/* Top Header (No icon on top left) */}
      <header
        className={`flex h-14 shrink-0 items-center justify-between border-b px-6 ${
          isDark ? 'border-zinc-800/80 bg-zinc-950' : 'border-zinc-200/80 bg-white'
        }`}
      >
        <button
          onClick={() => setView('idle')}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight hover:opacity-80"
        >
          <img src="/secondlook%20logo.png" alt="SecondLook" className="h-6 w-6 object-contain rounded-md" />
          <span>SecondLook</span>
        </button>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium border ${
              quota && quota.remainingRequests <= 2
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                : isDark
                  ? 'border-zinc-800 bg-zinc-900 text-zinc-300'
                  : 'border-zinc-200 bg-zinc-100 text-zinc-700'
            }`}
            title="Hourly request quota balance"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                quota && quota.remainingRequests <= 2 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
            <span>
              Quota: {quota ? `${quota.remainingRequests}/${quota.limit} reqs` : 'Checking...'}
            </span>
          </div>

          <button
            onClick={() => setView('settings')}
            aria-label="Account & Settings"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
              isDark ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700' : 'bg-zinc-900 text-white hover:bg-zinc-800'
            }`}
          >
            <User className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Narrow Icon Rail */}
        <aside
          className={`flex w-14 shrink-0 flex-col items-center gap-3 border-r py-4 ${
            isDark ? 'border-zinc-800/80 bg-zinc-950' : 'border-zinc-200/80 bg-white'
          }`}
        >
          {navItems.map(({ id, icon: Icon, label }) => {
            const active = view === id;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                title={label}
                aria-label={label}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  active
                    ? isDark
                      ? 'bg-zinc-100 text-zinc-950 shadow-sm'
                      : 'bg-zinc-900 text-white shadow-sm'
                    : isDark
                      ? 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200'
                      : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700'
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <main className="relative flex flex-1 flex-col overflow-hidden">
          {view === 'idle' && (
            <div className="flex flex-1 flex-col items-center justify-center px-4">
              <div className="flex w-full max-w-xl flex-col items-center text-center">
                {/* Segmented Switcher: Security Fix / Zero AI Slop */}
                <div
                  className={`mb-5 inline-flex rounded-full p-1 ${
                    isDark ? 'bg-zinc-900 ring-1 ring-zinc-800' : 'bg-zinc-200/75'
                  }`}
                >
                  {(
                    [
                      { id: 'security', label: 'Security Fix' },
                      { id: 'zero-slop', label: 'Zero AI Slop' },
                    ] as const
                  ).map((tab) => {
                    const active = homeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHomeTab(tab.id)}
                        className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-200 ${
                          active
                            ? isDark
                              ? 'bg-zinc-800 text-white shadow-sm'
                              : 'bg-white text-zinc-900 shadow-sm'
                            : isDark
                              ? 'text-zinc-400 hover:text-zinc-200'
                              : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* WORKSPACE label */}
                <span
                  className={`mb-2 text-[11px] font-medium uppercase tracking-[0.18em] ${
                    isDark ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  WORKSPACE
                </span>

                {/* Animated Heading & Subtitle */}
                <div key={homeTab} className="animate-fade-slide">
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    {HOME_COPY[homeTab].heading}
                  </h1>
                  <p
                    className={`mx-auto mt-3 max-w-md text-sm leading-relaxed ${
                      isDark ? 'text-zinc-400' : 'text-zinc-500'
                    }`}
                  >
                    {HOME_COPY[homeTab].subtitle}
                  </p>
                </div>

                {/* Rounded Pill Input */}
                <form onSubmit={handleRepoSubmit} className="mt-7 w-full max-w-lg">
                  <input
                    ref={repoInputRef}
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="paste your github repo link"
                    className={`w-full rounded-full border px-5 py-3 text-sm outline-none transition ${
                      isDark
                        ? 'border-zinc-800 bg-zinc-900/90 text-zinc-100 placeholder-zinc-500 shadow-lg shadow-black/30 focus:border-zinc-600'
                        : 'border-zinc-300 bg-white text-zinc-900 placeholder-zinc-400 shadow-sm focus:border-zinc-500'
                    }`}
                  />
                </form>

                {/* Two Action Buttons Below Input */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <input
                    ref={folderInputRef}
                    type="file"
                    multiple
                    webkitdirectory=""
                    className="hidden"
                    onChange={handleFolderPick}
                  />
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition ${
                      isDark
                        ? 'bg-zinc-100 text-zinc-950 hover:bg-white'
                        : 'bg-zinc-900 text-white hover:bg-zinc-800'
                    }`}
                  >
                    <Folder className="h-3.5 w-3.5" />
                    Choose project folder
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (prompt.trim()) {
                        void triggerRun('link', prompt);
                      } else {
                        repoInputRef.current?.focus();
                      }
                    }}
                    className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition ${
                      isDark
                        ? 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                        : 'border-zinc-200 bg-white text-zinc-800 shadow-xs hover:bg-zinc-50'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                    </svg>
                    Connect Github
                  </button>
                </div>

                {/* Fixed Request Budget & Quota indicator */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-3 py-1 font-mono text-[11px] ${
                      isDark ? 'bg-zinc-900 text-zinc-400 border border-zinc-800' : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                    }`}
                  >
                    Fixed Budget: {getFixedRequestBudget(homeTab)} {getFixedRequestBudget(homeTab) === 1 ? 'req' : 'reqs'}
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span
                    className={`rounded-full px-3 py-1 font-mono text-[11px] ${
                      isDark ? 'bg-zinc-900 text-zinc-400 border border-zinc-800' : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                    }`}
                  >
                    Run Cost: {computeRunRequestCost(homeTab, settings.owaspChecks)} req{computeRunRequestCost(homeTab, settings.owaspChecks) > 1 ? 's' : ''}
                  </span>
                  {quota && quota.remainingRequests < computeRunRequestCost(homeTab, settings.owaspChecks) && (
                    <span className="font-medium text-amber-500">
                      ⚠️ Insufficient Quota ({quota.remainingRequests} remaining)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {view === 'history' && (
            <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
              <h2 className="mb-4 text-lg font-semibold">Run History</h2>
              {history.length === 0 ? (
                <p className={`text-sm ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>No runs recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => loadHistoryItem(item)}
                      className={`w-full rounded-xl border p-3.5 text-left transition ${
                        isDark
                          ? 'border-zinc-800 bg-zinc-900/60 hover:bg-zinc-900'
                          : 'border-zinc-200 bg-white hover:bg-zinc-50'
                      }`}
                    >
                      <div className="text-xs font-medium uppercase text-zinc-500">{item.mode}</div>
                      <div className="mt-0.5 text-sm font-medium">{item.title}</div>
                      <div className={`mt-1 text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{item.summary}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'rules' && (
            <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
              <h2 className="mb-2 text-lg font-semibold">Two-Agent Pipeline</h2>
              <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Agent A proposes findings and patches. Agent B challenges assumptions, enforces OWASP Top 10 checks, and emits the verified diff.
              </p>
            </div>
          )}

          {view === 'active' && (
            <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-2">
              <section
                className={`flex flex-col overflow-y-auto border-b p-4 lg:border-b-0 lg:border-r ${
                  isDark ? 'border-zinc-800' : 'border-zinc-200'
                }`}
              >
                <div
                  className={`mb-4 flex items-center justify-between rounded-xl border p-3 ${
                    isDark
                      ? 'border-indigo-500/30 bg-indigo-500/10'
                      : 'border-zinc-200 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Swords className="h-5 w-5 text-indigo-500" />
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-indigo-500">
                        Two-Agent Clash · {phase}
                      </div>
                      <div className="text-sm">{statusMessage}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-mono text-indigo-400">
                      Budget: {getFixedRequestBudget(homeTab)} req{getFixedRequestBudget(homeTab) > 1 ? 's' : ''}
                    </span>
                    {isRunning && <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-indigo-500" />}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {reasoning.map((item, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 ${
                        isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-zinc-200 bg-white'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span
                          className={`font-semibold uppercase ${
                            item.agent === 'agent-a'
                              ? 'text-amber-500'
                              : item.agent === 'agent-b'
                                ? 'text-emerald-500'
                                : 'text-zinc-500'
                          }`}
                        >
                          {item.agent}
                        </span>
                        <span className="text-zinc-500">{item.step}</span>
                      </div>
                      <p className={`text-sm ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{item.detail}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="flex flex-col overflow-hidden p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    {diff ? diff.filename : 'Awaiting diff...'}
                  </span>
                  <button
                    onClick={() => setShowTerminal((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                      showTerminal
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                        : isDark
                          ? 'border-zinc-700 bg-zinc-900 text-zinc-300'
                          : 'border-zinc-200 bg-white text-zinc-700'
                    }`}
                  >
                    <TerminalIcon className="h-3.5 w-3.5" />
                    Terminal
                  </button>
                </div>

                <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
                  <div
                    className={`rounded-xl border p-3 ${
                      isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-zinc-200 bg-white'
                    }`}
                  >
                    <div className="mb-2 text-[11px] font-semibold uppercase text-rose-500">Previous Code</div>
                    <pre className={`overflow-x-auto text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                      {diff?.previousCode ?? '// Waiting...'}
                    </pre>
                  </div>
                  <div
                    className={`rounded-xl border p-3 ${
                      isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-zinc-200 bg-white'
                    }`}
                  >
                    <div className="mb-2 text-[11px] font-semibold uppercase text-emerald-500">Changed Code</div>
                    <pre className={`overflow-x-auto text-xs ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                      {diff?.changedCode ?? '// Waiting...'}
                    </pre>
                  </div>
                </div>

                {showTerminal && (
                  <div className="mt-3 h-40 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-emerald-400">
                    {terminalLines.length === 0 ? (
                      <div className="text-zinc-600">$ waiting for output...</div>
                    ) : (
                      terminalLines.map((line, i) => <div key={i}>{line}</div>)
                    )}
                  </div>
                )}
              </section>
            </div>
          )}

          {view === 'settings' && (
            <div className="mx-auto w-full max-w-xl flex-1 overflow-y-auto p-6">
              <div className="mb-6 flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-indigo-500" />
                <h2 className="text-lg font-semibold">Workspace &amp; Agent Settings</h2>
              </div>

              <div
                className={`space-y-4 rounded-2xl border p-5 text-sm ${
                  isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-zinc-200 bg-white shadow-xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>Theme</span>
                  <div
                    className={`inline-flex rounded-full p-1 ${
                      isDark ? 'bg-zinc-950 ring-1 ring-zinc-800' : 'bg-zinc-100'
                    }`}
                  >
                    {(['light', 'dark'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => updateSettings({ theme: t })}
                        className={`rounded-full px-3 py-1 text-xs capitalize transition ${
                          settings.theme === t
                            ? isDark
                              ? 'bg-zinc-800 text-white'
                              : 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-500'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-500">Model Selection</span>
                  <select
                    value={settings.model}
                    onChange={(e) => updateSettings({ model: e.target.value as AppSettings['model'] })}
                    className={`w-full rounded-lg border px-3 py-2 ${
                      isDark ? 'border-zinc-700 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'
                    }`}
                  >
                    <option value="gemini-2.5-flash">Gemini 2.5 Flash (Fast Edge)</option>
                    <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
                    <option value="claude-sonnet-4">Claude Sonnet 4</option>
                    <option value="gpt-4o-mini">GPT-4o Mini</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-500">
                    Debate Depth ({settings.debateDepth} rounds)
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={settings.debateDepth}
                    onChange={(e) => updateSettings({ debateDepth: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-500">Strictness</span>
                  <select
                    value={settings.strictness}
                    onChange={(e) => updateSettings({ strictness: e.target.value as AppSettings['strictness'] })}
                    className={`w-full rounded-lg border px-3 py-2 ${
                      isDark ? 'border-zinc-700 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'
                    }`}
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="balanced">Balanced</option>
                    <option value="strict">Strict</option>
                  </select>
                </label>

                <label className="flex items-center justify-between pt-2">
                  <span>Enforce OWASP Top 10 Checks</span>
                  <input
                    type="checkbox"
                    checked={settings.owaspChecks}
                    onChange={(e) => updateSettings({ owaspChecks: e.target.checked })}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Auto-open Terminal on Run</span>
                  <input
                    type="checkbox"
                    checked={settings.autoOpenTerminal}
                    onChange={(e) => updateSettings({ autoOpenTerminal: e.target.checked })}
                    className="h-4 w-4 accent-indigo-500"
                  />
                </label>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
