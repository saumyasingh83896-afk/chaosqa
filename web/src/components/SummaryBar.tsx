"use client";

import { Clock, ExternalLink, ShieldAlert, Sparkles, TriangleAlert, Eye, CheckCircle2 } from "lucide-react";
import type { AuditSummary } from "@/lib/types";

interface SummaryBarProps {
  summary: AuditSummary;
  isSample?: boolean;
  sampleLabel?: string;
}

export function SummaryBar({ summary, isSample, sampleLabel }: SummaryBarProps) {
  const score = summary.healthScore;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const tone =
    score >= 80
      ? { stroke: "#10b981", text: "text-emerald-400", label: "Healthy", bg: "bg-emerald-500/10 border-emerald-500/25" }
      : score >= 50
      ? { stroke: "#f59e0b", text: "text-amber-400", label: "Needs Work", bg: "bg-amber-500/10 border-amber-500/25" }
      : { stroke: "#f43f5e", text: "text-rose-400", label: "Critical Risk", bg: "bg-rose-500/10 border-rose-500/25" };

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-5 shadow-lg">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Health score gauge + page info */}
        <div className="flex items-center gap-5">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke="#27272a"
                strokeWidth="7"
              />
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke={tone.stroke}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className={`font-mono text-2xl font-bold leading-none tabular-nums ${tone.text}`}>
                {score}
              </span>
              <span className="mt-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                / 100
              </span>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone.bg} ${tone.text}`}
              >
                {score >= 80 && <CheckCircle2 className="h-3 w-3" />}
                {tone.label}
              </span>
              {isSample && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                  Sample Report{sampleLabel ? `: ${sampleLabel}` : ""}
                </span>
              )}
              {summary.aiEnabled && !isSample && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  AI Fixes
                </span>
              )}
            </div>
            <h2 className="mt-2 truncate text-lg font-semibold text-zinc-100">
              {summary.pageTitle || summary.finalUrl}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
              <a
                href={summary.finalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-[340px] items-center gap-1 truncate font-mono hover:text-zinc-200"
              >
                <span className="truncate">{summary.finalUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3 w-3 text-zinc-500" />
                {(summary.durationMs / 1000).toFixed(1)}s
              </span>
              <span className="font-mono text-zinc-500">
                {summary.checksRun} checks · {summary.totalBugs} bug
                {summary.totalBugs === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Severity breakdown tiles */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-rose-300/90">
              <ShieldAlert className="h-3.5 w-3.5" />
              Critical
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-400">
              {summary.criticalCount}
            </div>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-amber-300/90">
              <TriangleAlert className="h-3.5 w-3.5" />
              UX
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-400">
              {summary.uxCount}
            </div>
          </div>

          <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wider text-violet-300/90">
              <Eye className="h-3.5 w-3.5" />
              A11y
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-400">
              {summary.accessibilityCount}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
