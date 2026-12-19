"use client";

import { useEffect, useRef } from "react";
import {
  CheckCircle2,
  Circle,
  Loader2,
  Smartphone,
  Link2Off,
  FileWarning,
  Eye,
  Terminal,
} from "lucide-react";
import type { CheckCategory, CheckStatus, LogEntry, LogLevel } from "@/lib/types";

interface LiveLogPanelProps {
  logs: LogEntry[];
  isRunning: boolean;
  checkStatuses: Record<CheckCategory, CheckStatus>;
  targetUrl?: string;
}

const CHECK_META: {
  id: CheckCategory;
  label: string;
  icon: typeof Smartphone;
}[] = [
  { id: "mobile-overflow", label: "Mobile 375×812", icon: Smartphone },
  { id: "links-errors", label: "Links & Errors", icon: Link2Off },
  { id: "accessibility", label: "A11y & Contrast", icon: Eye },
  { id: "form-chaos", label: "Form Chaos", icon: FileWarning },
];

const LEVEL_STYLES: Record<LogLevel, { badge: string; text: string; label: string }> = {
  info: {
    badge: "text-zinc-400 bg-zinc-800/80 border-zinc-700/60",
    text: "text-zinc-300",
    label: "INFO",
  },
  action: {
    badge: "text-cyan-300 bg-cyan-500/10 border-cyan-500/25",
    text: "text-cyan-100",
    label: "STEP",
  },
  warn: {
    badge: "text-amber-300 bg-amber-500/10 border-amber-500/25",
    text: "text-amber-200",
    label: "WARN",
  },
  error: {
    badge: "text-rose-300 bg-rose-500/10 border-rose-500/25",
    text: "text-rose-200",
    label: "FAIL",
  },
  success: {
    badge: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
    text: "text-emerald-200",
    label: "PASS",
  },
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

export function LiveLogPanel({
  logs,
  isRunning,
  checkStatuses,
  targetUrl,
}: LiveLogPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs]);

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-[#0b0b0e] shadow-xl">
      {/* Terminal header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/90 bg-zinc-900/50 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <div className="flex items-center gap-1.5 pl-1 font-mono text-xs text-zinc-300">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            <span>live-agent-stream</span>
            {targetUrl && (
              <span className="hidden max-w-[260px] truncate text-zinc-500 sm:inline">
                — {targetUrl}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isRunning ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              SSE LIVE
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/70 px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
              IDLE
            </span>
          )}
        </div>
      </div>

      {/* 4 autonomous check status pills */}
      <div className="grid grid-cols-2 gap-2 border-b border-zinc-800/70 bg-zinc-950/60 px-4 py-2.5 md:grid-cols-4">
        {CHECK_META.map(({ id, label, icon: Icon }) => {
          const status = checkStatuses[id];
          return (
            <div
              key={id}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                status === "running"
                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                  : status === "done"
                  ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-300"
                  : "border-zinc-800/80 bg-zinc-900/40 text-zinc-500"
              }`}
            >
              {status === "running" ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" />
              ) : status === "done" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
              )}
              <Icon className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="truncate font-medium">{label}</span>
            </div>
          );
        })}
      </div>

      {/* Scrolling log output */}
      <div
        ref={scrollRef}
        className="max-h-56 space-y-1.5 overflow-y-auto px-4 py-3 font-mono text-[12px] leading-relaxed"
      >
        {logs.length === 0 ? (
          <p className="text-zinc-500">
            Waiting for target URL... agent actions will stream here in real time.
          </p>
        ) : (
          logs.map((entry) => {
            const st = LEVEL_STYLES[entry.level] || LEVEL_STYLES.info;
            return (
              <div key={entry.id} className="flex items-start gap-2.5">
                <span className="shrink-0 text-[11px] tabular-nums text-zinc-600">
                  {formatTime(entry.timestamp)}
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-px text-[10px] font-semibold tracking-wide ${st.badge}`}
                >
                  {st.label}
                </span>
                <span className={`min-w-0 break-words ${st.text}`}>{entry.message}</span>
              </div>
            );
          })
        )}
        {isRunning && (
          <div className="flex items-center gap-2 pt-1 text-zinc-500">
            <span className="inline-block h-3.5 w-1.5 animate-pulse bg-emerald-400" />
            <span>Autonomous Playwright agent working...</span>
          </div>
        )}
      </div>
    </section>
  );
}
