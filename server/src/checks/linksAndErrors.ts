import type { Page } from "playwright";
import type { CapturedRuntimeError, EmitFn, RawBugDraft } from "../types.js";

interface BrokenLink {
  href: string;
  text: string;
  status?: number;
  error?: string;
}

export async function runLinksAndErrorsCheck(
  page: Page,
  targetUrl: string,
  runtimeErrors: CapturedRuntimeError[],
  emit: EmitFn
): Promise<RawBugDraft[]> {
  const bugs: RawBugDraft[] = [];

  emit({
    type: "check-start",
    timestamp: new Date().toISOString(),
    check: "links-errors",
    level: "action",
    message: "Inspecting console errors, uncaught exceptions, failed network requests, and visible links...",
  });

  let desktopShot: string | undefined;
  try {
    const raw = await page.screenshot({ type: "jpeg", quality: 72, fullPage: false });
    desktopShot = `data:image/jpeg;base64,${raw.toString("base64")}`;
  } catch {
    // ignore
  }

  // 1. Report runtime console.error, pageerror, and failed network requests captured on load
  const consoleErrs = runtimeErrors.filter((e) => e.kind === "console");
  const pageErrs = runtimeErrors.filter((e) => e.kind === "pageerror");
  const netErrs = runtimeErrors.filter((e) => e.kind === "network");

  if (pageErrs.length > 0) {
    const sample = pageErrs[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "error",
      message: `Caught ${pageErrs.length} uncaught JavaScript exception(s): ${sample.message.slice(0, 100)}`,
    });

    bugs.push({
      title: `Uncaught JavaScript exception${pageErrs.length > 1 ? `s (${pageErrs.length})` : ""} on page load`,
      severity: "Critical",
      category: "links-errors",
      description: `An unhandled runtime exception crashed part of the page's JavaScript execution. This can freeze interactive controls, leave views half-rendered, or break core flows.`,
      evidence: pageErrs
        .slice(0, 3)
        .map((e) => e.message)
        .join(" | "),
      url: targetUrl,
      screenshot: desktopShot,
      fixLanguage: "js",
      fallbackFixCode: `// Guard risky lookups/calls and add a top-level boundary
try {
  // Inspect stack trace for: ${sample.message.slice(0, 70).replace(/\n/g, " ")}
  initApp();
} catch (err) {
  console.error("Recovered from runtime error:", err);
  showFallbackUI();
}

window.addEventListener("error", (event) => {
  reportErrorToMonitoring(event.error ?? event.message);
});`,
    });
  }

  if (consoleErrs.length > 0) {
    const sample = consoleErrs[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "error",
      message: `Detected ${consoleErrs.length} console.error message(s).`,
    });

    bugs.push({
      title: `${consoleErrs.length} console error${consoleErrs.length > 1 ? "s" : ""} logged on load`,
      severity: "Critical",
      category: "links-errors",
      description: `The browser console emitted error messages during initial render. Console errors often indicate broken scripts, failed hydration, missing configs, or failed API calls.`,
      evidence: consoleErrs
        .slice(0, 3)
        .map((e) => e.message.slice(0, 160))
        .join(" | "),
      url: targetUrl,
      screenshot: desktopShot,
      fixLanguage: "js",
      fallbackFixCode: `// Check the failing resource or call behind:
// "${sample.message.slice(0, 90).replace(/\n/g, " ")}"
if (typeof response !== "undefined" && !response.ok) {
  throw new Error(\`Request failed with status \${response.status}\`);
}
// Verify env vars, script URLs, and optional chaining before accessing nested props.`,
    });
  }

  if (netErrs.length > 0) {
    // Deduplicate by URL
    const uniqueNet = Array.from(
      new Map(netErrs.map((n) => [`${n.status}:${n.url}`, n])).values()
    );
    const worst = uniqueNet[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "error",
      message: `Found ${uniqueNet.length} failed network request(s) (e.g. HTTP ${worst.status} ${worst.url?.slice(0, 60)}).`,
    });

    bugs.push({
      title: `${uniqueNet.length} failed network request${uniqueNet.length > 1 ? "s" : ""} (HTTP ${worst.status ?? "error"})`,
      severity: "Critical",
      category: "links-errors",
      description: `One or more assets or API calls returned HTTP error codes (>= 400). Missing scripts, stylesheets, images, or API responses degrade or break the page.`,
      evidence: uniqueNet
        .slice(0, 4)
        .map((n) => `[${n.status ?? "ERR"}] ${n.url ?? "unknown URL"}`)
        .join("\n"),
      url: worst.url || targetUrl,
      screenshot: desktopShot,
      fixLanguage: "js",
      fallbackFixCode: `// Verify failing endpoint/asset returns 2xx:
// Failing: ${worst.url ?? targetUrl} (HTTP ${worst.status ?? "failed"})
async function fetchSafe(url) {
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(\`Asset/API fallback triggered for \${url}: \${res.status}\`);
    return null;
  }
  return res.json();
}`,
    });
  }

  // 2. Collect visible <a> links and probe up to 10 unique HTTP(S) destinations
  const links = await page.evaluate(() => {
    const anchors = Array.from(document.querySelectorAll("a[href]"));
    const results: { href: string; text: string; selector: string }[] = [];
    const seen = new Set<string>();

    for (const a of anchors) {
      if (!(a instanceof HTMLAnchorElement)) continue;
      const rect = a.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = window.getComputedStyle(a);
      if (style.display === "none" || style.visibility === "hidden") continue;

      const rawHref = a.getAttribute("href")?.trim() || "";
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        continue;
      }

      let resolved = "";
      try {
        resolved = new URL(rawHref, window.location.href).toString();
      } catch {
        continue;
      }
      if (!/^https?:\/\//i.test(resolved)) continue;
      if (seen.has(resolved)) continue;
      seen.add(resolved);

      results.push({
        href: resolved,
        text: (a.innerText || a.getAttribute("aria-label") || rawHref).trim().slice(0, 60),
        selector: `a[href="${CSS.escape(rawHref)}"]`,
      });
      if (results.length >= 10) break;
    }
    return results;
  });

  emit({
    type: "log",
    timestamp: new Date().toISOString(),
    check: "links-errors",
    level: "info",
    message: `Checking ${links.length} visible hyperlink${links.length === 1 ? "" : "s"} for broken destinations...`,
  });

  const brokenLinks: BrokenLink[] = [];
  const checkPromises = links.map(async (link) => {
    try {
      const resp = await page.request.head(link.href, {
        timeout: 4500,
        maxRedirects: 5,
        failOnStatusCode: false,
      });
      let status = resp.status();
      // Many servers reject HEAD with 405/403; retry with GET
      if (status === 405 || status === 403 || status === 400) {
        const getResp = await page.request.get(link.href, {
          timeout: 5000,
          maxRedirects: 5,
          failOnStatusCode: false,
        });
        status = getResp.status();
      }
      if (status >= 400) {
        brokenLinks.push({ href: link.href, text: link.text, status });
      }
    } catch (err) {
      brokenLinks.push({
        href: link.href,
        text: link.text,
        error: err instanceof Error ? err.message.slice(0, 90) : "Request failed",
      });
    }
  });

  await Promise.all(checkPromises);

  if (brokenLinks.length > 0) {
    const worst = brokenLinks[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "error",
      message: `Found ${brokenLinks.length} dead link(s) — e.g. "${worst.text}" → ${worst.status ? `HTTP ${worst.status}` : worst.error}`,
    });

    // Highlight broken link if visible on page
    let linkShot = desktopShot;
    try {
      await page.evaluate((hrefs) => {
        for (const a of document.querySelectorAll("a[href]")) {
          if (a instanceof HTMLAnchorElement && hrefs.includes(a.href)) {
            a.dataset.chaosqaOrigOutline = a.style.outline;
            a.style.outline = "3px solid #ff4d4f";
            a.style.outlineOffset = "2px";
          }
        }
      }, brokenLinks.map((b) => b.href));
      const raw = await page.screenshot({ type: "jpeg", quality: 74, fullPage: false });
      linkShot = `data:image/jpeg;base64,${raw.toString("base64")}`;
      await page.evaluate((hrefs) => {
        for (const a of document.querySelectorAll("a[href]")) {
          if (a instanceof HTMLAnchorElement && hrefs.includes(a.href)) {
            a.style.outline = a.dataset.chaosqaOrigOutline || "";
          }
        }
      }, brokenLinks.map((b) => b.href));
    } catch {
      // ignore
    }

    bugs.push({
      title: `${brokenLinks.length} dead link${brokenLinks.length > 1 ? "s" : ""} detected (${worst.status ? `HTTP ${worst.status}` : "unreachable"})`,
      severity: "Critical",
      category: "links-errors",
      description: `Visible navigation or content links point to broken or unreachable destinations, stranding users on error pages and hurting SEO.`,
      evidence: brokenLinks
        .slice(0, 5)
        .map((b) => `"${b.text}" → ${b.href} (${b.status ? `HTTP ${b.status}` : b.error})`)
        .join("\n"),
      selector: "a[href]",
      elementSnippet: `<a href="${worst.href}">${worst.text}</a>`,
      url: worst.href,
      screenshot: linkShot,
      fixLanguage: "html",
      fallbackFixCode: `<!-- Replace dead link target (${worst.status ? `HTTP ${worst.status}` : "unreachable"}) -->
<a href="/working-destination" rel="noopener noreferrer">
  ${worst.text || "View details"}
</a>
<!-- Recommended: add a link checker step (e.g. lychee) to CI to catch 404s before deploy. -->`,
    });
  } else if (links.length > 0) {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "success",
      message: `All ${links.length} checked visible link(s) responded cleanly.`,
    });
  }

  // Check for placeholder empty links (<a href="#"> or missing href)
  const emptyAnchors = await page.evaluate(() => {
    const out: { text: string; snippet: string }[] = [];
    for (const a of document.querySelectorAll("a")) {
      const rect = a.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const href = (a.getAttribute("href") || "").trim();
      if (href === "#" || href === "" || href.toLowerCase() === "javascript:void(0)") {
        out.push({
          text: (a.innerText || "").trim().slice(0, 40) || "Untitled link",
          snippet: a.outerHTML.replace(/\s+/g, " ").slice(0, 140),
        });
      }
      if (out.length >= 4) break;
    }
    return out;
  });

  if (emptyAnchors.length > 0) {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "links-errors",
      level: "warn",
      message: `Found ${emptyAnchors.length} placeholder anchor(s) using href="#" or empty href.`,
    });

    bugs.push({
      title: `${emptyAnchors.length} placeholder link${emptyAnchors.length > 1 ? "s" : ""} (href="#" or empty)`,
      severity: "UX",
      category: "links-errors",
      description: `Visible anchor tags point to "#" or have no real destination. Clicking them jumps the user back to the top of the page instead of performing an action.`,
      evidence: emptyAnchors.map((a) => `"${a.text}" → ${a.snippet}`).join("\n"),
      selector: 'a[href="#"]',
      elementSnippet: emptyAnchors[0].snippet,
      url: targetUrl,
      screenshot: desktopShot,
      fixLanguage: "html",
      fallbackFixCode: `<!-- If it triggers an action, use <button>; otherwise set a real URL -->
<button type="button" onClick={handleAction}>
  ${emptyAnchors[0].text}
</button>`,
    });
  }

  emit({
    type: "check-done",
    timestamp: new Date().toISOString(),
    check: "links-errors",
    level: "info",
    message: `Links & runtime errors check complete (${bugs.length} issue${bugs.length === 1 ? "" : "s"} found).`,
  });

  return bugs;
}
