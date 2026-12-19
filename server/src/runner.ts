import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium, type Browser } from "playwright";
import type {
  AuditReport,
  BugFinding,
  CapturedRuntimeError,
  EmitFn,
  RawBugDraft,
} from "./types.js";
import { generateFixForBug, getAiProviderInfo } from "./aiFixer.js";
import { runMobileOverflowCheck } from "./checks/mobileOverflow.js";
import { runLinksAndErrorsCheck } from "./checks/linksAndErrors.js";
import { runFormChaosCheck } from "./checks/formChaos.js";
import { runAccessibilityCheck } from "./checks/accessibility.js";

const SYSTEM_BROWSER_CANDIDATES = [
  // Windows
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  // macOS
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  // Linux
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
];

async function launchChromium(emit: EmitFn): Promise<Browser> {
  const baseArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
  ];

  const envExec = process.env.PLAYWRIGHT_EXECUTABLE_PATH?.trim();
  if (envExec) {
    return chromium.launch({ headless: true, executablePath: envExec, args: baseArgs });
  }

  try {
    return await chromium.launch({ headless: true, args: baseArgs });
  } catch (primaryErr) {
    const fallbackPath = SYSTEM_BROWSER_CANDIDATES.find((p) => existsSync(p));
    if (fallbackPath) {
      emit({
        type: "log",
        timestamp: new Date().toISOString(),
        level: "info",
        message: `Using system Chromium browser fallback (${fallbackPath.split(/[\\/]/).pop()}).`,
      });
      return chromium.launch({
        headless: true,
        executablePath: fallbackPath,
        args: baseArgs,
      });
    }
    throw primaryErr;
  }
}

export function normalizeAndValidateUrl(
  rawUrl: string,
  options?: { allowLocal?: boolean }
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) throw new Error("Please provide a valid URL.");

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`Invalid URL format: "${rawUrl}"`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  if (!options?.allowLocal) {
    const host = parsed.hostname.toLowerCase();
    const isLoopback =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]";
    const isPrivate =
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

    if (isLoopback || isPrivate) {
      throw new Error(
        "Private or localhost URLs are blocked for safety. Use a public URL or try a Sample Report."
      );
    }
  }

  return parsed.toString();
}

export function computeHealthScore(bugs: BugFinding[]): number {
  let score = 100;
  for (const bug of bugs) {
    if (bug.severity === "Critical") score -= 18;
    else if (bug.severity === "UX") score -= 10;
    else score -= 6;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

export interface RunAuditOptions {
  allowLocal?: boolean;
  timeoutMs?: number;
}

export async function runChaosAudit(
  rawUrl: string,
  emit: EmitFn,
  options?: RunAuditOptions
): Promise<AuditReport> {
  const startedAt = Date.now();
  const targetUrl = normalizeAndValidateUrl(rawUrl, options);
  const timeoutMs = options?.timeoutMs ?? Number(process.env.AUDIT_TIMEOUT_MS || 45000);
  const aiInfo = getAiProviderInfo();

  emit({
    type: "log",
    timestamp: new Date().toISOString(),
    level: "action",
    message: `Booting isolated headless Chromium agent for ${targetUrl}...`,
  });

  if (aiInfo.enabled) {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      level: "info",
      message: `AI Fix Generator enabled (${aiInfo.provider}:${aiInfo.model}).`,
    });
  } else {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      level: "info",
      message: "No LLM API key detected — using built-in smart CSS/HTML/JS fix templates.",
    });
  }

  let browser: Browser | undefined;
  const runtimeErrors: CapturedRuntimeError[] = [];

  try {
    browser = await launchChromium(emit);

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 ChaosQA/1.0",
      ignoreHTTPSErrors: true,
    });

    const page = await context.newPage();
    page.setDefaultTimeout(Math.min(timeoutMs, 15000));
    // Guard against esbuild/tsx keepNames (__name helper) when serializing page.evaluate callbacks
    await page.addInitScript("window.__name = window.__name || ((target) => target);");

    // Attach runtime error collectors before navigation
    page.on("pageerror", (err) => {
      runtimeErrors.push({
        kind: "pageerror",
        message: err.message || String(err),
      });
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        runtimeErrors.push({
          kind: "console",
          message: msg.text().slice(0, 300),
        });
      }
    });

    page.on("response", (res) => {
      const status = res.status();
      if (status >= 400) {
        runtimeErrors.push({
          kind: "network",
          message: `HTTP ${status} on ${res.url()}`,
          url: res.url(),
          status,
        });
      }
    });

    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      level: "action",
      message: `Navigating to ${targetUrl}...`,
    });

    await page.goto(targetUrl, {
      waitUntil: "networkidle",
      timeout: Math.min(timeoutMs, 20000),
    }).catch(async () => {
      emit({
        type: "log",
        timestamp: new Date().toISOString(),
        level: "warn",
        message: "networkidle timed out; continuing with DOMContentLoaded state.",
      });
      await page.waitForTimeout(1000);
    });

    await page.waitForTimeout(600);
    const pageTitle = await page.title().catch(() => targetUrl);
    const finalUrl = page.url();

    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      level: "success",
      message: `Loaded "${pageTitle || finalUrl}" — starting 4 autonomous QA checks...`,
    });

    // Baseline desktop screenshot
    let overviewScreenshot: string | undefined;
    try {
      const raw = await page.screenshot({ type: "jpeg", quality: 70, fullPage: false });
      overviewScreenshot = `data:image/jpeg;base64,${raw.toString("base64")}`;
    } catch {
      // ignore
    }

    const allDrafts: RawBugDraft[] = [];

    // Check 1: Mobile Viewport Overflow & Layout
    const mobileResult = await runMobileOverflowCheck(page, finalUrl, emit);
    allDrafts.push(...mobileResult.bugs);

    // Check 2: Dead Links & Console/Network Errors
    const linkErrBugs = await runLinksAndErrorsCheck(page, finalUrl, runtimeErrors, emit);
    allDrafts.push(...linkErrBugs);

    // Check 3: Basic Accessibility & Contrast (run before form fuzzing alters DOM state)
    const a11yBugs = await runAccessibilityCheck(page, finalUrl, emit);
    allDrafts.push(...a11yBugs);

    // Check 4: Unhandled Form Inputs (empty & chaos payload tests)
    const formBugs = await runFormChaosCheck(page, finalUrl, runtimeErrors, emit);
    allDrafts.push(...formBugs);

    // Generate concise copy-paste fixes (AI if key present, clean heuristic fallback otherwise)
    if (allDrafts.length > 0) {
      emit({
        type: "log",
        timestamp: new Date().toISOString(),
        level: "action",
        message: `Synthesizing ${allDrafts.length} copy-paste fix snippet${allDrafts.length === 1 ? "" : "s"}${aiInfo.enabled ? ` via ${aiInfo.provider}` : ""}...`,
      });
    }

    const bugs: BugFinding[] = [];
    for (const draft of allDrafts) {
      const enriched = await generateFixForBug(draft, `bug-${randomUUID().slice(0, 8)}`);
      bugs.push(enriched);
      emit({
        type: "bug",
        timestamp: new Date().toISOString(),
        check: enriched.category,
        bug: enriched,
      });
    }

    // Sort by severity: Critical -> UX -> Accessibility
    const order: Record<string, number> = { Critical: 0, UX: 1, Accessibility: 2 };
    bugs.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));

    const criticalCount = bugs.filter((b) => b.severity === "Critical").length;
    const uxCount = bugs.filter((b) => b.severity === "UX").length;
    const accessibilityCount = bugs.filter((b) => b.severity === "Accessibility").length;
    const healthScore = computeHealthScore(bugs);
    const durationMs = Date.now() - startedAt;

    const report: AuditReport = {
      id: `audit-${randomUUID().slice(0, 8)}`,
      targetUrl: finalUrl,
      scannedAt: new Date().toISOString(),
      summary: {
        healthScore,
        totalBugs: bugs.length,
        criticalCount,
        uxCount,
        accessibilityCount,
        checksRun: 4,
        durationMs,
        pageTitle: pageTitle || finalUrl,
        finalUrl,
        aiEnabled: aiInfo.enabled,
        aiProvider: aiInfo.enabled ? `${aiInfo.provider}:${aiInfo.model}` : undefined,
      },
      bugs,
      overviewScreenshot,
      mobileScreenshot: mobileResult.mobileScreenshot,
    };

    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      level: bugs.length > 0 ? "warn" : "success",
      message: `Chaos Audit complete in ${(durationMs / 1000).toFixed(1)}s — Health Score: ${healthScore}/100 (${bugs.length} bug${bugs.length === 1 ? "" : "s"} found).`,
    });

    emit({
      type: "complete",
      timestamp: new Date().toISOString(),
      report,
    });

    return report;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
