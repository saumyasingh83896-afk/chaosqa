export type Severity = "Critical" | "UX" | "Accessibility";

export type CheckCategory =
  | "mobile-overflow"
  | "links-errors"
  | "form-chaos"
  | "accessibility";

export type LogLevel = "info" | "action" | "warn" | "error" | "success";

export interface BugFinding {
  id: string;
  title: string;
  severity: Severity;
  category: CheckCategory;
  description: string;
  evidence: string;
  selector?: string;
  elementSnippet?: string;
  url?: string;
  screenshot?: string;
  fixCode: string;
  fixLanguage: "css" | "html" | "js" | "tsx";
  fixSource: "ai" | "heuristic";
  aiModel?: string;
}

export interface AuditSummary {
  healthScore: number;
  totalBugs: number;
  criticalCount: number;
  uxCount: number;
  accessibilityCount: number;
  checksRun: number;
  durationMs: number;
  pageTitle: string;
  finalUrl: string;
  aiEnabled: boolean;
  aiProvider?: string;
}

export interface AuditReport {
  id: string;
  targetUrl: string;
  scannedAt: string;
  summary: AuditSummary;
  bugs: BugFinding[];
  overviewScreenshot?: string;
  mobileScreenshot?: string;
  isSample?: boolean;
  sampleLabel?: string;
}

export interface ProgressEvent {
  type: "log" | "bug" | "check-start" | "check-done" | "complete" | "error";
  timestamp: string;
  level?: LogLevel;
  check?: CheckCategory;
  message?: string;
  bug?: BugFinding;
  report?: AuditReport;
  error?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  check?: CheckCategory;
  message: string;
}

export type CheckStatus = "idle" | "running" | "done";
