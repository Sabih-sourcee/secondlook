import { Loader2, Search, ShieldCheck } from "lucide-react";
import type { Finding, Severity, Verdict } from "@/lib/types";

export const card =
  "rounded-[20px] border border-[rgba(24,24,27,0.08)] bg-white shadow-[0_8px_28px_-16px_rgba(24,24,27,0.18)]";

export function SeverityChip({ severity }: { severity: Severity }) {
  const label = severity === "high" ? "High" : severity === "medium" ? "Medium" : "Low";
  const tone =
    severity === "high"
      ? "bg-[rgba(242,131,107,0.16)] text-[#F2836B]"
      : "bg-[rgba(24,24,27,0.06)] text-[rgba(24,24,27,0.62)]";
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{label}</span>;
}

export function VerdictChip({ verdict, long = false }: { verdict: Verdict; long?: boolean }) {
  if (verdict === "confirmed") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[rgba(242,131,107,0.16)] px-2.5 py-1 text-xs font-medium text-[#F2836B]">
        {long ? "Confirmed" : "Real"}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-1 text-xs font-medium text-[rgba(24,24,27,0.62)]">
      {long ? "Dismissed as false alarm" : "False alarm"}
    </span>
  );
}

export function CheckingChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(24,24,27,0.06)] px-2.5 py-1 text-xs font-medium text-[rgba(24,24,27,0.7)]">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      Checking
    </span>
  );
}

export function FinderAvatar({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[#F7F5FB] ${className}`}>
      <Search className="h-4 w-4" />
    </div>
  );
}

export function CheckerAvatar({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-[#F2836B] text-[#18181B] ${className}`}>
      <ShieldCheck className="h-4 w-4" />
    </div>
  );
}

export function LogoMark() {
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-[#F7F5FB]">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
        <circle cx="8.2" cy="12" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="15.8" cy="12" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    </div>
  );
}

export function counts(findings: Finding[]) {
  const confirmed = findings.filter((f) => f.verdict === "confirmed");
  const dismissed = findings.filter((f) => f.verdict === "dismissed");
  const applied = confirmed.filter((f) => f.applied);
  return { confirmed, dismissed, applied };
}
