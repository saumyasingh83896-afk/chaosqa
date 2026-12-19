"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bug,
  Eye,
  FileWarning,
  Globe,
  Link2Off,
  Loader2,
  Play,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Square,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { BugCard } from "@/components/BugCard";
import { LiveLogPanel } from "@/components/LiveLogPanel";
import { ScreenshotModal } from "@/components/ScreenshotModal";
import { SummaryBar } from "@/components/SummaryBar";
import { LOCAL_SAMPLE_REPORTS } from "@/lib/samples";
import type {
  AuditReport,
  BugFinding,
  CheckCategory,
  CheckStatus,
  LogEntry,
  ProgressEvent,
  Severity,
} from "@/lib/types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const INITIAL_CHECK_STATUSES: Record<CheckCategory, CheckStatus> = {
  "mobile-overflow": "idle",
  "links-errors": "idle",
  accessibility: "idle",
  "form-chaos": "idle",
};

const SEVERITY_ORDER: Severity[] = ["Critical", "UX", "Accessibility"];

const SAMPLE_BUTTONS = [
  {
    id: "nova-saas",
    title: "SaaS Pricing Page",
    meta: "6 bugs · Score 26",
    url: "https://nova-metrics.demo/pricing",
  },
  {
    id: "kinetik-shop",
    title: "E-Commerce Store",
    meta: "4 bugs · Score 52",
    url: "https://kinetik-apparel.demo/",
  },
];

export default function HomePage() {
  const [urlInput, setUrlInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [activeUrl, setActiveUrl] = useState<string | undefined>();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [liveBugs, setLiveBugs] = useState<BugFinding[]>([]);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [checkStatuses, setCheckStatuses] = useState<Record<CheckCategory, CheckStatus>>(
    INITIAL_CHECK_STATUSES
  );
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All");
  const [expandedBug, setExpandedBug] = useState<BugFinding | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const completedRef = useRef(false);

  const stopStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  const pushLog = useCallback(
    (level: LogEntry["level"], message: string, timestamp?: string, check?: CheckCategory) => {
      setLogs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: timestamp || new Date().toISOString(),
          level,
          check,
          message,
        },
      ]);
    },
    []
  );

  const handleRunAudit = (e?: FormEvent) => {
    e?.preventDefault();
    const raw = urlInput.trim();
    if (!raw) {
      setErrorMsg("Enter a public URL (e.g. https://example.com) or click a Sample Report below.");
      return;
    }

    stopStream();
    completedRef.current = false;
    setErrorMsg(null);
    setReport(null);
    setLiveBugs([]);
    setLogs([]);
    setSeverityFilter("All");
    setCheckStatuses(INITIAL_CHECK_STATUSES);

    const normalizedPreview = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setActiveUrl(normalizedPreview);
    setIsRunning(true);
    pushLog("action", `Connecting to ChaosQA agent stream for ${normalizedPreview}...`);

    const streamUrl = `${API_BASE}/api/audit/stream?url=${encodeURIComponent(raw)}`;
    const es = new EventSource(streamUrl);
    eventSourceRef.current = es;

    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as ProgressEvent;

        if (event.type === "check-start" && event.check) {
          setCheckStatuses((prev) => ({ ...prev, [event.check!]: "running" }));
          if (event.message) {
            pushLog(event.level || "action", event.message, event.timestamp, event.check);
          }
        } else if (event.type === "check-done" && event.check) {
          setCheckStatuses((prev) => ({ ...prev, [event.check!]: "done" }));
          if (event.message) {
            pushLog(event.level || "info", event.message, event.timestamp, event.check);
          }
        } else if (event.type === "log" && event.message) {
          pushLog(event.level || "info", event.message, event.timestamp, event.check);
        } else if (event.type === "bug" && event.bug) {
          setLiveBugs((prev) => [...prev, event.bug!]);
        } else if (event.type === "complete" && event.report) {
          completedRef.current = true;
          setReport(event.report);
          setLiveBugs(event.report.bugs);
          setCheckStatuses({
            "mobile-overflow": "done",
            "links-errors": "done",
            accessibility: "done",
            "form-chaos": "done",
          });
          stopStream();
        } else if (event.type === "error") {
          completedRef.current = true;
          const errText = event.error || event.message || "Audit failed.";
          setErrorMsg(errText);
          pushLog("error", errText, event.timestamp);
          stopStream();
        }
      } catch {
        // Ignore malformed SSE chunks
      }
    };

    es.onerror = () => {
      if (!completedRef.current) {
        const fallbackMsg = `Could not reach the Playwright backend at ${API_BASE}. Start it with "npm run dev:server", or click a Try Sample Report button for an instant demo.`;
        setErrorMsg(fallbackMsg);
        pushLog("error", fallbackMsg);
      }
      stopStream();
    };
  };

  const handleLoadSample = async (sampleId: string) => {
    stopStream();
    setErrorMsg(null);
    setSeverityFilter("All");

    let sample: AuditReport | undefined;
    try {
      const res = await fetch(`${API_BASE}/api/samples/${sampleId}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        sample = (await res.json()) as AuditReport;
      }
    } catch {
      // Backend offline — fall back instantly to bundled sample data
    }

    const chosen = sample || LOCAL_SAMPLE_REPORTS[sampleId];
    if (!chosen) return;

    setUrlInput(chosen.targetUrl);
    setActiveUrl(chosen.targetUrl);
    setReport(chosen);
    setLiveBugs(chosen.bugs);
    setCheckStatuses({
      "mobile-overflow": "done",
      "links-errors": "done",
      accessibility: "done",
      "form-chaos": "done",
    });

    const now = new Date().toISOString();
    setLogs([
      {
        id: `s-1-${sampleId}`,
        timestamp: now,
        level: "info",
        message: `Loaded pre-cached sample audit: ${chosen.sampleLabel || chosen.summary.pageTitle}`,
      },
      {
        id: `s-2-${sampleId}`,
        timestamp: now,
        level: "action",
        message: "Mobile 375×812 overflow & layout check completed.",
      },
      {
        id: `s-3-${sampleId}`,
        timestamp: now,
        level: "action",
        message: "Dead links, console.error & failed network requests check completed.",
      },
      {
        id: `s-4-${sampleId}`,
        timestamp: now,
        level: "action",
        message: "Accessibility (alt, button names, contrast) & form chaos checks completed.",
      },
      {
        id: `s-5-${sampleId}`,
        timestamp: now,
        level: "warn",
        message: `Sample report ready — Health Score: ${chosen.summary.healthScore}/100 (${chosen.summary.totalBugs} bugs found).`,
      },
    ]);
  };

  const displayedBugs = useMemo(() => {
    const source = report ? report.bugs : liveBugs;
    if (severityFilter === "All") return source;
    return source.filter((b) => b.severity === severityFilter);
  }, [report, liveBugs, severityFilter]);

  const groupedBugs = useMemo(() => {
    const groups: Record<Severity, BugFinding[]> = {
      Critical: [],
      UX: [],
      Accessibility: [],
    };
    for (const bug of displayedBugs) {
      groups[bug.severity].push(bug);
    }
    return groups;
  }, [displayedBugs]);

  const hasStarted = isRunning || logs.length > 0 || report !== null;
  const activeBugs = report ? report.bugs : liveBugs;

  return (
    <div className="relative min-h-screen bg-[#09090b]">
      {/* Subtle grid + emerald top glow */}
      <div className="bg-grid-pattern pointer-events-none absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,white,transparent)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_60%_60%_at_50%_-10%,rgba(16,185,129,0.16),transparent)]" />

      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-20 pt-6 sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Bug className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold tracking-tight text-zinc-100">
                Chaos<span className="text-emerald-400">QA</span>
              </span>
              <span className="hidden rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
                v1.0 MVP
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-2.5 py-1">
              <Activity className="h-3 w-3 text-emerald-400" />
              Playwright + SSE
            </span>
          </div>
        </header>

        {/* Hero + Zero-friction URL Input */}
        <section className="mx-auto w-full max-w-3xl pt-4 text-center sm:pt-8">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Zap className="h-3 w-3" />
            Autonomous Live QA Bug Hunter
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
            Paste any URL.
            <br />
            <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-zinc-200 bg-clip-text text-transparent">
              Catch real bugs in seconds.
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            A headless Chromium agent audits mobile overflow, dead links &amp; console
            errors, form crashes, and contrast/a11y — streaming screenshots and copy-paste
            fixes live.
          </p>

          {/* Prominent URL Input Form */}
          <form onSubmit={handleRunAudit} className="mt-7">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-zinc-700/80 bg-zinc-900/80 p-2 shadow-2xl shadow-black/50 backdrop-blur sm:flex-row sm:items-center">
              <div className="relative flex flex-1 items-center">
                <Globe className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="https://your-app.com"
                  aria-label="Target website URL"
                  className="w-full rounded-xl bg-transparent py-3 pl-10 pr-3 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>

              {isRunning ? (
                <button
                  type="button"
                  onClick={stopStream}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Scan
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Run Chaos Audit
                </button>
              )}
            </div>
          </form>

          {/* 2 Instant Sample Report Buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <span className="text-xs text-zinc-500">No URL handy?</span>
            {SAMPLE_BUTTONS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:bg-zinc-800/90 hover:text-white"
              >
                <Sparkles className="h-3 w-3 text-emerald-400" />
                <span>Try Sample: {sample.title}</span>
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  {sample.meta}
                </span>
              </button>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-left text-xs leading-relaxed text-rose-200"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>

        {/* Compact 4-check overview cards before a scan starts */}
        {!hasStarted && (
          <section className="mx-auto mt-4 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Smartphone,
                title: "Mobile Overflow",
                desc: "375×812 layout check flagging horizontal scroll & clipping.",
                color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
              },
              {
                icon: Link2Off,
                title: "Links & Errors",
                desc: "console.error, pageerror, failed requests & dead <a> links.",
                color: "text-rose-400 bg-rose-500/10 border-rose-500/20",
              },
              {
                icon: FileWarning,
                title: "Form Chaos",
                desc: "Empty submits & 250-char Unicode/HTML fuzzing payloads.",
                color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
              },
              {
                icon: Eye,
                title: "A11y & Contrast",
                desc: "Missing alt text, unnamed buttons & WCAG contrast ratios.",
                color: "text-violet-400 bg-violet-500/10 border-violet-500/20",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4"
                >
                  <div
                    className={`mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border ${item.color}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-semibold text-zinc-100">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
              );
            })}
          </section>
        )}

        {/* Live Agent SSE Terminal Panel */}
        {hasStarted && (
          <LiveLogPanel
            logs={logs}
            isRunning={isRunning}
            checkStatuses={checkStatuses}
            targetUrl={activeUrl}
          />
        )}

        {/* Summary Health Bar */}
        {report && (
          <SummaryBar
            summary={report.summary}
            isSample={report.isSample}
            sampleLabel={report.sampleLabel}
          />
        )}

        {/* Bug Cards Output */}
        {(activeBugs.length > 0 || (report && report.bugs.length === 0)) && (
          <section className="space-y-6">
            {/* Filter pills header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-zinc-100">Bug Findings</h2>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono text-xs text-zinc-300">
                  {displayedBugs.length}
                </span>
                {isRunning && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-cyan-300">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    streaming findings...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["All", "Critical", "UX", "Accessibility"] as const).map((tab) => {
                  const count =
                    tab === "All"
                      ? activeBugs.length
                      : activeBugs.filter((b) => b.severity === tab).length;
                  const active = severityFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSeverityFilter(tab)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-zinc-500 bg-zinc-800 text-zinc-50"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      <span>{tab}</span>
                      <span className="font-mono text-[10px] opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {report && report.bugs.length === 0 ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
                <p className="text-base font-semibold text-emerald-300">
                  No bugs detected across all 4 autonomous checks.
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  Clean mobile viewport, healthy links &amp; console, safe forms, and solid
                  baseline accessibility.
                </p>
              </div>
            ) : (
              SEVERITY_ORDER.map((severity) => {
                const list = groupedBugs[severity];
                if (list.length === 0) return null;

                const headerMeta =
                  severity === "Critical"
                    ? { icon: ShieldAlert, color: "text-rose-400", desc: "Crashes, dead links & broken network calls" }
                    : severity === "UX"
                    ? { icon: TriangleAlert, color: "text-amber-400", desc: "Mobile overflows, clipping & missing validation" }
                    : { icon: Eye, color: "text-violet-400", desc: "Alt text, accessible names & WCAG contrast" };
                const HIcon = headerMeta.icon;

                return (
                  <div key={severity} className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/70 pb-2">
                      <HIcon className={`h-4 w-4 ${headerMeta.color}`} />
                      <h3 className={`text-sm font-semibold ${headerMeta.color}`}>
                        {severity}
                      </h3>
                      <span className="font-mono text-xs text-zinc-500">
                        ({list.length}) — {headerMeta.desc}
                      </span>
                    </div>
                    <div className="space-y-4">
                      {list.map((bug) => (
                        <BugCard
                          key={bug.id}
                          bug={bug}
                          onExpandScreenshot={(b) => setExpandedBug(b)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}
      </div>

      {/* Screenshot lightbox modal */}
      {expandedBug?.screenshot && (
        <ScreenshotModal
          src={expandedBug.screenshot}
          title={expandedBug.title}
          subtitle={expandedBug.selector || expandedBug.url}
          onClose={() => setExpandedBug(null)}
        />
      )}
    </div>
  );
}
