import type { Page } from "playwright";
import type { EmitFn, RawBugDraft } from "../types.js";

interface A11yImageIssue {
  selector: string;
  src: string;
  snippet: string;
}

interface A11yButtonIssue {
  selector: string;
  snippet: string;
}

interface ContrastIssue {
  selector: string;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  snippet: string;
}

export async function runAccessibilityCheck(
  page: Page,
  targetUrl: string,
  emit: EmitFn
): Promise<RawBugDraft[]> {
  const bugs: RawBugDraft[] = [];

  emit({
    type: "check-start",
    timestamp: new Date().toISOString(),
    check: "accessibility",
    level: "action",
    message: "Auditing image alt text, accessible button names, and WCAG color contrast...",
  });

  const audit = await page.evaluate(() => {
    const getSelector = (el: Element): string => {
      if (el.id) return `#${CSS.escape(el.id)}`;
      const cls =
        typeof el.className === "string"
          ? el.className
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((c) => `.${CSS.escape(c)}`)
              .join("")
          : "";
      return `${el.tagName.toLowerCase()}${cls}`;
    };

    const parseRgba = (str: string): [number, number, number, number] | null => {
      const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
      if (!m) return null;
      return [
        Number(m[1]),
        Number(m[2]),
        Number(m[3]),
        m[4] !== undefined ? Number(m[4]) : 1,
      ];
    };

    const luminance = (r: number, g: number, b: number): number => {
      const toLin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    };

    const contrastRatio = (
      fg: [number, number, number],
      bg: [number, number, number]
    ): number => {
      const l1 = luminance(fg[0], fg[1], fg[2]);
      const l2 = luminance(bg[0], bg[1], bg[2]);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    };

    const getEffectiveBg = (el: Element): [number, number, number] => {
      let cur: Element | null = el;
      while (cur) {
        const parsed = parseRgba(window.getComputedStyle(cur).backgroundColor);
        if (parsed && parsed[3] > 0.5) {
          return [parsed[0], parsed[1], parsed[2]];
        }
        cur = cur.parentElement;
      }
      return [255, 255, 255];
    };

    // 1. Images missing alt
    const missingAlt: A11yImageIssue[] = [];
    for (const img of document.querySelectorAll("img")) {
      const rect = img.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 12) continue;
      const style = window.getComputedStyle(img);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const ariaHidden = img.getAttribute("aria-hidden") === "true";
      const role = img.getAttribute("role");
      if (ariaHidden || role === "presentation") continue;
      if (!img.hasAttribute("alt") || img.getAttribute("alt")?.trim() === "") {
        missingAlt.push({
          selector: getSelector(img),
          src: (img.getAttribute("src") || "").slice(0, 100),
          snippet: img.outerHTML.replace(/\s+/g, " ").slice(0, 160),
        });
      }
      if (missingAlt.length >= 6) break;
    }

    // 2. Buttons without accessible names
    const unnamedButtons: A11yButtonIssue[] = [];
    for (const btn of document.querySelectorAll('button, [role="button"]')) {
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = window.getComputedStyle(btn);
      if (style.display === "none" || style.visibility === "hidden") continue;

      const text = (btn.textContent || "").trim();
      const ariaLabel = (btn.getAttribute("aria-label") || "").trim();
      const ariaLabelledBy = btn.getAttribute("aria-labelledby");
      const title = (btn.getAttribute("title") || "").trim();
      const imgAlt = btn.querySelector("img[alt]")?.getAttribute("alt")?.trim() || "";

      if (!text && !ariaLabel && !ariaLabelledBy && !title && !imgAlt) {
        unnamedButtons.push({
          selector: getSelector(btn),
          snippet: btn.outerHTML.replace(/\s+/g, " ").slice(0, 160),
        });
      }
      if (unnamedButtons.length >= 6) break;
    }

    // 3. Contrast on buttons, headings, and body paragraphs
    const lowContrast: ContrastIssue[] = [];
    const candidates = Array.from(
      document.querySelectorAll('button, a, h1, h2, h3, p, span[class*="btn"], label')
    );

    for (const el of candidates) {
      if (!(el instanceof HTMLElement)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 12) continue;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.2) {
        continue;
      }
      const text = (el.innerText || "").trim();
      if (!text || text.length < 2) continue;

      const fgParsed = parseRgba(style.color);
      if (!fgParsed || fgParsed[3] < 0.5) continue;
      const bg = getEffectiveBg(el);
      const ratio = contrastRatio([fgParsed[0], fgParsed[1], fgParsed[2]], bg);

      const fontSize = parseFloat(style.fontSize) || 16;
      const fontWeight = parseInt(style.fontWeight, 10) || 400;
      const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const required = isLargeText ? 3.0 : 4.5;

      if (ratio < required) {
        lowContrast.push({
          selector: getSelector(el),
          text: text.slice(0, 45),
          fg: `rgb(${fgParsed[0]}, ${fgParsed[1]}, ${fgParsed[2]})`,
          bg: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
          ratio: Math.round(ratio * 100) / 100,
          required,
          snippet: el.outerHTML.replace(/\s+/g, " ").slice(0, 160),
        });
      }
      if (lowContrast.length >= 6) break;
    }

    // Prioritize worst contrast ratios first
    lowContrast.sort((a, b) => a.ratio - b.ratio);

    return { missingAlt, unnamedButtons, lowContrast };
  });

  const captureHighlighted = async (selectors: string[], color: string) => {
    try {
      await page.evaluate(
        ({ sels, c }) => {
          for (const s of sels) {
            try {
              const el = document.querySelector(s) as HTMLElement | null;
              if (el) {
                el.dataset.chaosqaOrigOutline = el.style.outline;
                el.style.outline = `3px solid ${c}`;
                el.style.outlineOffset = "2px";
              }
            } catch {
              // ignore
            }
          }
        },
        { sels: selectors.slice(0, 3), c: color }
      );
      const raw = await page.screenshot({ type: "jpeg", quality: 74, fullPage: false });
      await page.evaluate((sels) => {
        for (const s of sels) {
          try {
            const el = document.querySelector(s) as HTMLElement | null;
            if (el) el.style.outline = el.dataset.chaosqaOrigOutline || "";
          } catch {
            // ignore
          }
        }
      }, selectors.slice(0, 3));
      return `data:image/jpeg;base64,${raw.toString("base64")}`;
    } catch {
      return undefined;
    }
  };

  if (audit.missingAlt.length > 0) {
    const first = audit.missingAlt[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "accessibility",
      level: "warn",
      message: `Found ${audit.missingAlt.length} image(s) missing descriptive alt text.`,
    });

    const shot = await captureHighlighted(
      audit.missingAlt.map((i) => i.selector),
      "#f59e0b"
    );

    bugs.push({
      title: `${audit.missingAlt.length} image${audit.missingAlt.length > 1 ? "s" : ""} missing alt text`,
      severity: "Accessibility",
      category: "accessibility",
      description: `Visible images lack meaningful \`alt\` attributes. Screen reader users hear only the raw filename or nothing at all, and broken images show no fallback description.`,
      evidence: audit.missingAlt
        .slice(0, 4)
        .map((i) => `${i.selector} (src="${i.src}")`)
        .join("\n"),
      selector: first.selector,
      elementSnippet: first.snippet,
      url: targetUrl,
      screenshot: shot,
      fixLanguage: "html",
      fallbackFixCode: `<!-- Add concise, descriptive alt text (or alt="" for purely decorative images) -->
<img src="${first.src || "/image.png"}" alt="Describe what this image shows" />`,
    });
  }

  if (audit.unnamedButtons.length > 0) {
    const first = audit.unnamedButtons[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "accessibility",
      level: "warn",
      message: `Found ${audit.unnamedButtons.length} button(s) without an accessible name.`,
    });

    const shot = await captureHighlighted(
      audit.unnamedButtons.map((b) => b.selector),
      "#f59e0b"
    );

    bugs.push({
      title: `${audit.unnamedButtons.length} icon/empty button${audit.unnamedButtons.length > 1 ? "s" : ""} missing accessible name`,
      severity: "Accessibility",
      category: "accessibility",
      description: `Buttons without visible text or an \`aria-label\` are announced simply as "button" by screen readers, making their action impossible to guess.`,
      evidence: audit.unnamedButtons
        .slice(0, 4)
        .map((b) => `${b.selector} → ${b.snippet}`)
        .join("\n"),
      selector: first.selector,
      elementSnippet: first.snippet,
      url: targetUrl,
      screenshot: shot,
      fixLanguage: "html",
      fallbackFixCode: `<!-- Provide an aria-label describing the button's action -->
<button type="button" aria-label="Close dialog">
  <svg aria-hidden="true">...</svg>
</button>`,
    });
  }

  if (audit.lowContrast.length > 0) {
    const worst = audit.lowContrast[0];
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "accessibility",
      level: "warn",
      message: `Detected ${audit.lowContrast.length} low-contrast element(s) — worst ratio ${worst.ratio}:1 on "${worst.text}".`,
    });

    const shot = await captureHighlighted(
      audit.lowContrast.map((c) => c.selector),
      "#a855f7"
    );

    bugs.push({
      title: `Low color contrast (${worst.ratio}:1 vs ${worst.required}:1 required)`,
      severity: "Accessibility",
      category: "accessibility",
      description: `${audit.lowContrast.length} visible text or button element${audit.lowContrast.length > 1 ? "s fall" : " falls"} below WCAG AA contrast thresholds, making them hard to read in bright light or for users with low vision.`,
      evidence: audit.lowContrast
        .slice(0, 4)
        .map((c) => `"${c.text}" (${c.selector}): ${c.fg} on ${c.bg} = ${c.ratio}:1 (need ≥ ${c.required}:1)`)
        .join("\n"),
      selector: worst.selector,
      elementSnippet: worst.snippet,
      url: targetUrl,
      screenshot: shot,
      fixLanguage: "css",
      fallbackFixCode: `/* Improve foreground/background contrast to meet WCAG AA (≥ ${worst.required}:1) */
${worst.selector} {
  color: #111827; /* Or #f9fafb if on a dark surface */
  background-color: #f3f4f6;
}`,
    });
  }

  if (bugs.length === 0) {
    emit({
      type: "log",
      timestamp: new Date().toISOString(),
      check: "accessibility",
      level: "success",
      message: "Baseline accessibility checks passed (alt text, button labels, contrast).",
    });
  }

  emit({
    type: "check-done",
    timestamp: new Date().toISOString(),
    check: "accessibility",
    level: "info",
    message: `Accessibility & contrast check complete (${bugs.length} issue${bugs.length === 1 ? "" : "s"} found).`,
  });

  return bugs;
}
