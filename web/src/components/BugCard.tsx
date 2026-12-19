"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  FileWarning,
  Link2Off,
  Maximize2,
  ShieldAlert,
  Smartphone,
  TriangleAlert,
} from "lucide-react";
import type { BugFinding, CheckCategory, Severity } from "@/lib/types";
import { CodeBlock } from "./CodeBlock";

interface BugCardProps {
  bug: BugFinding;
  onExpandScreenshot: (bug: BugFinding) => void;
}

const SEVERITY_STYLE: Record<
  Severity,
  { badge: string; border: string; accent: string; icon: typeof ShieldAlert }
> = {
  Critical: {
    badge: "border-rose-500/35 bg-rose-500/10 text-rose-300",
    border: "border-zinc-800 hover:border-rose-500/40",
    accent: "bg-rose-500",
    icon: ShieldAlert,
  },
  UX: {
    badge: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    border: "border-zinc-800 hover:border-amber-500/40",
    accent: "bg-amber-500",
    icon: TriangleAlert,
  },
  Accessibility: {
    badge: "border-violet-500/35 bg-violet-500/10 text-violet-300",
    border: "border-zinc-800 hover:border-violet-500/40",
    accent: "bg-violet-500",
    icon: Eye,
  },
};

const CATEGORY_LABEL: Record<CheckCategory, { label: string; icon: typeof Smartphone }> = {
  "mobile-overflow": { label: "Mobile Viewport", icon: Smartphone },
  "links-errors": { label: "Links & Runtime", icon: Link2Off },
  "form-chaos": { label: "Form Chaos", icon: FileWarning },
  accessibility: { label: "Accessibility", icon: Eye },
};

export function BugCard({ bug, onExpandScreenshot }: BugCardProps) {
  const [showEvidence, setShowEvidence] = useState(false);
  const sev = SEVERITY_STYLE[bug.severity];
  const SevIcon = sev.icon;
  const cat = CATEGORY_LABEL[bug.category];
  const CatIcon = cat.icon;

  return (
    <article
      className={`relative overflow-hidden rounded-xl border bg-zinc-950/90 transition-colors ${sev.border}`}
    >
      {/* Subtle top severity bar */}
      <div className={`h-[2px] w-full ${sev.accent} opacity-75`} />

      <div className="p-5">
        <div className="flex flex-col gap-5 lg:flex-row">
          {/* Screenshot thumbnail */}
          {bug.screenshot && (
            <button
              type="button"
              onClick={() => onExpandScreenshot(bug)}
              className="group relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-[#070709] text-left transition hover:border-zinc-600 lg:w-64"
              aria-label={`Expand screenshot for ${bug.title}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bug.screenshot}
                alt={`Captured evidence for ${bug.title}`}
                className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/45 group-hover:opacity-100">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-600 bg-zinc-900/90 px-3 py-1 text-xs font-medium text-zinc-100 shadow">
                  <Maximize2 className="h-3 w-3" />
                  Expand
                </span>
              </div>
            </button>
          )}

          {/* Content */}
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sev.badge}`}
              >
                <SevIcon className="h-3 w-3" />
                {bug.severity}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                <CatIcon className="h-3 w-3" />
                {cat.label}
              </span>
              {bug.selector && (
                <code className="max-w-[260px] truncate rounded border border-zinc-800/80 bg-zinc-900/80 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                  {bug.selector}
                </code>
              )}
            </div>

            <div>
              <h3 className="text-base font-semibold leading-snug text-zinc-100">
                {bug.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                {bug.description}
              </p>
            </div>

            {/* Collapsible raw evidence */}
            <div>
              <button
                type="button"
                onClick={() => setShowEvidence((prev) => !prev)}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 transition hover:text-zinc-200"
              >
                {showEvidence ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                {showEvidence ? "Hide raw evidence" : "Inspect raw evidence"}
              </button>
              {showEvidence && (
                <div className="mt-2 space-y-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3 font-mono text-[11px] text-zinc-300">
                  <div className="whitespace-pre-wrap break-words text-zinc-300">
                    {bug.evidence}
                  </div>
                  {bug.elementSnippet && (
                    <div className="border-t border-zinc-800/80 pt-2 text-zinc-400">
                      <span className="text-zinc-500">HTML: </span>
                      <span className="break-all text-amber-200/90">
                        {bug.elementSnippet}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Copy-paste fix snippet */}
            <CodeBlock
              code={bug.fixCode}
              language={bug.fixLanguage}
              fixSource={bug.fixSource}
              aiModel={bug.aiModel}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
