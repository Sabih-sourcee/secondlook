"use client";

import { ExternalLink, KeyRound, Sparkles, X } from "lucide-react";
import { useState } from "react";

export function ApiKeyModal({
  isOpen,
  initialKey = "",
  onClose,
  onSave,
  onContinueOffline,
}: {
  isOpen: boolean;
  initialKey?: string;
  onClose: () => void;
  onSave: (apiKey: string) => void;
  onContinueOffline?: () => void;
}) {
  const [keyInput, setKeyInput] = useState(initialKey);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = keyInput.trim();
    if (!cleanKey) {
      setError("Please enter a valid Gemini API key or choose offline mode.");
      return;
    }
    setError(null);
    onSave(cleanKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md rounded-2xl border border-[rgb(var(--fg)/0.12)] bg-[var(--surface)] p-6 shadow-2xl transition-all">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-[rgb(var(--fg)/0.5)] transition hover:bg-[rgb(var(--fg)/0.08)] hover:text-[rgb(var(--fg))]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2836B]/[0.15] text-[#F2836B]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[rgb(var(--fg))]">
              API Key Required
            </h2>
            <p className="text-xs text-[rgb(var(--fg)/0.55)]">
              Find AI Slop requires a Gemini API key
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[rgb(var(--fg)/0.7)]">
          Find AI Slop uses Google Gemini 2.5 Flash to verify robotic code templates,
          hollow event triggers, and filler copy. Please attach your API key to proceed.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[rgb(var(--fg)/0.8)]">
              Google Gemini API Key
            </label>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="AIzaSy..."
              autoFocus
              className="w-full rounded-xl border border-[rgb(var(--fg)/0.16)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[rgb(var(--fg))] outline-none placeholder:text-[rgb(var(--fg)/0.35)] focus:border-[#F2836B]"
            />
            {error && (
              <p className="mt-1.5 text-[11px] font-medium text-[#F2836B]">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[rgb(var(--fg)/0.55)]">
            <span>Saved securely in your browser</span>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#F2836B] hover:underline"
            >
              Get free key
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="mt-6 flex flex-col gap-2 pt-2">
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[var(--fill)] text-xs font-semibold text-[var(--on-fill)] transition hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F2836B]" />
              Save Key & Start Scan
            </button>

            {onContinueOffline && (
              <button
                type="button"
                onClick={onContinueOffline}
                className="flex h-9 w-full items-center justify-center rounded-xl border border-[rgb(var(--fg)/0.1)] text-xs font-medium text-[rgb(var(--fg)/0.7)] transition hover:bg-[rgb(var(--fg)/0.05)] hover:text-[rgb(var(--fg))]"
              >
                Continue with offline heuristics
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
