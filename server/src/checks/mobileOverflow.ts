import type { Page } from "playwright";
import type { EmitFn, RawBugDraft } from "../types.js";

interface OverflowCulprit {
  selector: string;
  tag: string;
  snippet: string;
  rightEdge: number;
  width: number;
  overflowPx: number;
  reason: "overflow-x" | "clipped";
}

export interface MobileCheckResult {
  bugs: RawBugDraft[];
  mobileScreenshot?: string;
}

export async function runMobileOverflowCheck(
  page: Page,
  targetUrl: string,
  emit: EmitFn
): Promise<MobileCheckResult> {
  const bugs: RawBugDraft[] = [];

  emit({
    type: "check-start",
    timestamp: new Date().toISOString(),
    check: "mobile-overflow",
    level: "action",
    message: "Resizing viewport to mobile (375×812) for layout & overflow inspection...",
  });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(500);

  // Measure horizontal overflow and detect offending elements
  const metrics = await page.evaluate(() => {
    const viewportW = document.documentElement.clientWidth || window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;
    const overflowPx = Math.max(0, Math.round(scrollW - viewportW));

    const getSelector = (el: Element): string => {
      if (el.id) return `#${CSS.escape(el.id)}`;
      const cls =
        typeof el.className === "string"
          ? el.className
              .trim()
              .split(/\s+/)
              .filter((c) => c && !c.startsWith("chaosqa-"))
              .slice(0, 2)
              .map((c) => `.${CSS.escape(c)}`)
              .join("")
          : "";
      const tag = el.tagName.toLowerCase();
      return `${tag}${cls}`;
    };

    const culprits: OverflowCulprit[] = [];
    const allEls = Array.from(document.querySelectorAll("body *"));

    for (const el of allEls) {
      if (!(el instanceof HTMLElement)) continue;
      const tag = el.tagName.toLowerCase();
      if (["script", "style", "meta", "link", "noscript", "br"].includes(tag)) {
        continue;
      }
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;

      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;

      // Ignore elements intentionally inside a horizontally scrollable container
      let insideScrollContainer = false;
      let parent = el.parentElement;
      while (parent && parent !== document.body) {
        const ps = window.getComputedStyle(parent);
        if (ps.overflowX === "auto" || ps.overflowX === "scroll") {
          insideScrollContainer = true;
          break;
        }
        parent = parent.parentElement;
      }

      if (rect.right > viewportW + 2 && !insideScrollContainer) {
        culprits.push({
          selector: getSelector(el),
          tag,
          snippet: el.outerHTML.replace(/\s+/g, " ").slice(0, 180),
          rightEdge: Math.round(rect.right),
          width: Math.round(rect.width),
          overflowPx: Math.round(rect.right - viewportW),
          reason: "overflow-x",
        });
      } else if (
        style.overflow === "hidden" &&
        el.scrollWidth > el.clientWidth + 6 &&
        rect.width >= viewportW * 0.5 &&
        !el.matches("input, textarea, select")
      ) {
        culprits.push({
          selector: getSelector(el),
          tag,
          snippet: el.outerHTML.replace(/\s+/g, " ").slice(0, 180),
          rightEdge: Math.round(rect.right),
          width: Math.round(rect.width),
          overflowPx: Math.round(el.scrollWidth - el.clientWidth),
          reason: "clipped",
        });
      }
    }

    // Deduplicate nested culprits: prefer deeper leaf-most elements with largest overflow
    culprits.sort((a, b) => b.overflowPx - a.overflowPx);
    const unique: OverflowCulprit[] = [];
    const seen = new Set<string>();
    for (const c of culprits) {
      const key = `${c.selector}:${c.reason}`;
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(c);
      if (unique.length >= 6) break;
    }

    return { viewportW, scrollW, overflowPx, culprits: unique };
  });

  // Always capture a baseline mobile screenshot
  let mobileScreenshot: string | undefined;
  try {
    const raw = await page.screenshot({
      type: "jpeg",
      quality: 72,
      fullPage: false,
    });
    mobileScreenshot = `data:image/jpeg;base64,${raw.toString("base64")}`;
  } catch {
    // ignore screenshot failure
  }

  const overflowCulprits = metrics.culprits.filter((c) => c.reason === "overflow-x");
  const clippedCulprits = metrics.culprits.filter((c) => c.reason === "clipped");

  if (metrics.overflowPx > 2 || overflowCulprits.length > 0) {
    const worst = overflowCulprits[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "mobile-overflow",
      level: "warn",
      message: `Found horizontal overflow of ${metrics.overflowPx}px on 375×812 mobile viewport${worst ? ` (${worst.selector})` : ""}.`,
    });

    // Highlight offending elements in red dashed outline for the bug screenshot
    let highlightedShot = mobileScreenshot;
    try {
      await page.evaluate((selectors) => {
        for (const sel of selectors) {
          try {
            const el = document.querySelector(sel) as HTMLElement | null;
            if (el) {
              el.dataset.chaosqaOrigOutline = el.style.outline;
              el.dataset.chaosqaOrigOutlineOffset = el.style.outlineOffset;
              el.style.outline = "3px dashed #ff4d4f";
              el.style.outlineOffset = "-2px";
            }
          } catch {
            // invalid selector
          }
        }
      }, overflowCulprits.slice(0, 3).map((c) => c.selector));

      // Scroll slightly right if possible so user sees the overflow edge, or keep at top
      const raw = await page.screenshot({
        type: "jpeg",
        quality: 76,
        fullPage: false,
      });
      highlightedShot = `data:image/jpeg;base64,${raw.toString("base64")}`;

      // Clean up outlines
      await page.evaluate((selectors) => {
        for (const sel of selectors) {
          try {
            const el = document.querySelector(sel) as HTMLElement | null;
            if (el) {
              el.style.outline = el.dataset.chaosqaOrigOutline || "";
              el.style.outlineOffset = el.dataset.chaosqaOrigOutlineOffset || "";
            }
          } catch {
            // ignore
          }
        }
      }, overflowCulprits.slice(0, 3).map((c) => c.selector));
    } catch {
      // keep unhighlighted shot
    }

    const culpritList = overflowCulprits
      .slice(0, 3)
      .map((c) => `${c.selector} (+${c.overflowPx}px, width ${c.width}px)`)
      .join(", ");

    const targetSelector = worst?.selector ?? "body";
    bugs.push({
      title: `Horizontal overflow on mobile (${metrics.overflowPx}px wider than viewport)`,
      severity: "UX",
      category: "mobile-overflow",
      description: `At a 375×812 phone viewport, the page renders ${metrics.scrollW}px wide instead of ${metrics.viewportW}px, forcing users to pan sideways. Offending element${overflowCulprits.length > 1 ? "s" : ""}: ${culpritList || "document root"}.`,
      evidence: `document.documentElement.scrollWidth = ${metrics.scrollW}px vs clientWidth = ${metrics.viewportW}px (+${metrics.overflowPx}px).${worst ? ` Worst element: ${worst.selector} (right edge ${worst.rightEdge}px).` : ""}`,
      selector: targetSelector,
      elementSnippet: worst?.snippet,
      url: targetUrl,
      screenshot: highlightedShot,
      fixLanguage: "css",
      fallbackFixCode: `/* Constrain overflowing element & prevent page-level horizontal scroll */
${targetSelector} {
  max-width: 100%;
  width: 100%;
  box-sizing: border-box;
}

img, video, table, pre {
  max-width: 100%;
}

html, body {
  overflow-x: clip;
}`,
    });
  } else {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "mobile-overflow",
      level: "success",
      message: "No horizontal overflow detected at 375×812.",
    });
  }

  if (clippedCulprits.length > 0) {
    const worst = clippedCulprits[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "mobile-overflow",
      level: "warn",
      message: `Detected clipped content inside ${worst.selector} (${worst.overflowPx}px cut off).`,
    });

    bugs.push({
      title: `Content clipped horizontally inside ${worst.selector}`,
      severity: "UX",
      category: "mobile-overflow",
      description: `An element using overflow: hidden is cutting off ${worst.overflowPx}px of inner content on narrow mobile screens, which can hide text, controls, or prices.`,
      evidence: `${worst.selector} has clientWidth smaller than scrollWidth by ${worst.overflowPx}px on 375px viewport.`,
      selector: worst.selector,
      elementSnippet: worst.snippet,
      url: targetUrl,
      screenshot: mobileScreenshot,
      fixLanguage: "css",
      fallbackFixCode: `${worst.selector} {
  max-width: 100%;
  overflow-x: auto; /* Or allow wrapping instead of clipping */
  overflow-wrap: anywhere;
  -webkit-overflow-scrolling: touch;
}`,
    });
  }

  // Restore desktop viewport for remaining checks
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);

  emit({
    type: "check-done",
    timestamp: new Date().toISOString(),
    check: "mobile-overflow",
    level: "info",
    message: `Mobile viewport check complete (${bugs.length} issue${bugs.length === 1 ? "" : "s"} found).`,
  });

  return { bugs, mobileScreenshot };
}
