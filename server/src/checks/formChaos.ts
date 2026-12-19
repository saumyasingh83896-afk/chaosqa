import type { Page } from "playwright";
import type { CapturedRuntimeError, EmitFn, RawBugDraft } from "../types.js";

const CHAOS_PAYLOAD = `ChaosQA_<script>alert(1)</script>_🔥_${"A".repeat(220)}`;

export async function runFormChaosCheck(
  page: Page,
  targetUrl: string,
  runtimeErrors: CapturedRuntimeError[],
  emit: EmitFn
): Promise<RawBugDraft[]> {
  const bugs: RawBugDraft[] = [];

  emit({
    type: "check-start",
    timestamp: new Date().toISOString(),
    check: "form-chaos",
    level: "action",
    message: "Scanning for visible forms & inputs to run empty-submit and chaos payload tests...",
  });

  const formInfo = await page.evaluate(() => {
    const forms = Array.from(document.querySelectorAll("form")).filter((f) => {
      const r = f.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const standaloneInputs = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea'
      )
    ).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });

    const describedForms = forms.slice(0, 2).map((f, idx) => {
      const inputs = Array.from(
        f.querySelectorAll(
          'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea'
        )
      ).map((inp) => ({
        type: inp.getAttribute("type") || inp.tagName.toLowerCase(),
        name: inp.getAttribute("name") || inp.getAttribute("id") || "",
        required: inp.hasAttribute("required"),
        maxLength: inp.getAttribute("maxlength"),
        selector: inp.id
          ? `#${CSS.escape(inp.id)}`
          : inp.getAttribute("name")
          ? `[name="${CSS.escape(inp.getAttribute("name")!)}"]`
          : "",
      }));

      const submitBtn = f.querySelector(
        'button[type="submit"], input[type="submit"], button:not([type="button"]):not([type="reset"])'
      );

      return {
        index: idx,
        selector: f.id ? `#${CSS.escape(f.id)}` : `form:nth-of-type(${idx + 1})`,
        hasNoValidate: f.hasAttribute("novalidate"),
        action: f.getAttribute("action") || "",
        inputs,
        hasSubmitButton: Boolean(submitBtn),
        snippet: f.outerHTML.replace(/\s+/g, " ").slice(0, 180),
      };
    });

    return {
      formCount: forms.length,
      standaloneInputCount: standaloneInputs.length,
      forms: describedForms,
    };
  });

  if (formInfo.formCount === 0 && formInfo.standaloneInputCount === 0) {
    emit({
      type: "check-done",
      timestamp: new Date().toISOString(),
      check: "form-chaos",
      level: "info",
      message: "No visible forms or text inputs detected on this page.",
    });
    return bugs;
  }

  emit({
    type: "log",
    timestamp: new Date().toISOString(),
    check: "form-chaos",
    level: "info",
    message: `Found ${formInfo.formCount} form(s) and ${formInfo.standaloneInputCount} visible input(s). Testing edge cases...`,
  });

  // Prevent real full-page navigations away during empty-submit fuzzing
  const errorsBefore = runtimeErrors.length;
  let dialogTriggered: string | null = null;
  const dialogHandler = async (dialog: { message(): string; dismiss(): Promise<void> }) => {
    dialogTriggered = dialog.message();
    await dialog.dismiss();
  };
  page.on("dialog", dialogHandler);

  try {
    for (const form of formInfo.forms) {
      const formLocator = page.locator("form").nth(form.index);
      const visible = await formLocator.isVisible().catch(() => false);
      if (!visible) continue;

      const missingRequired = form.inputs.filter((i) => !i.required);
      const missingMaxLen = form.inputs.filter(
        (i) => !i.maxLength && ["text", "email", "search", "textarea"].includes(i.type)
      );

      // Test 1: Empty submission check
      if (form.hasSubmitButton) {
        emit({
          type: "log",
          timestamp: new Date().toISOString(),
          check: "form-chaos",
          level: "action",
          message: `Submitting ${form.selector} with empty fields...`,
        });

        // Remember current URL and clear inputs
        const urlBefore = page.url();
        const inputsLoc = formLocator.locator(
          'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea'
        );
        const inputCount = await inputsLoc.count();
        for (let i = 0; i < Math.min(inputCount, 4); i++) {
          const inp = inputsLoc.nth(i);
          if (await inp.isVisible().catch(() => false)) {
            await inp.fill("").catch(() => {});
          }
        }

        const submitLoc = formLocator
          .locator('button[type="submit"], input[type="submit"], button:not([type="button"]):not([type="reset"])')
          .first();

        await submitLoc.click({ timeout: 2500 }).catch(() => {});
        await page.waitForTimeout(400);

        const newErrors = runtimeErrors.slice(errorsBefore);
        const invalidCount = await formLocator
          .locator(":invalid")
          .count()
          .catch(() => 0);

        // Capture screenshot after empty submit
        let shot: string | undefined;
        try {
          await formLocator.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
          const raw = await page.screenshot({ type: "jpeg", quality: 72, fullPage: false });
          shot = `data:image/jpeg;base64,${raw.toString("base64")}`;
        } catch {
          // ignore
        }

        // Did an empty submit cause an uncaught JS crash or console error?
        if (newErrors.length > 0) {
          emit({
            type: "log",
            timestamp: new Date().toISOString(),
            check: "form-chaos",
            level: "error",
            message: `Empty submit on ${form.selector} triggered ${newErrors.length} runtime error(s)!`,
          });

          bugs.push({
            title: `Form crashes on empty submission (${form.selector})`,
            severity: "Critical",
            category: "form-chaos",
            description: `Submitting the form with blank inputs triggered unhandled JavaScript or console errors instead of gracefully showing inline validation feedback.`,
            evidence: newErrors
              .slice(0, 3)
              .map((e) => `[${e.kind}] ${e.message.slice(0, 150)}`)
              .join("\n"),
            selector: form.selector,
            elementSnippet: form.snippet,
            url: targetUrl,
            screenshot: shot,
            fixLanguage: "js",
            fallbackFixCode: `form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const email = String(data.get("email") ?? "").trim();
  if (!email) {
    setError("Please fill in all required fields before submitting.");
    return;
  }
  // Safe to proceed with submission
});`,
          });
        } else if (
          inputCount > 0 &&
          invalidCount === 0 &&
          (form.hasNoValidate || missingRequired.length === form.inputs.length)
        ) {
          emit({
            type: "log",
            timestamp: new Date().toISOString(),
            check: "form-chaos",
            level: "warn",
            message: `${form.selector} accepted an empty submit with no required/validation guard.`,
          });

          bugs.push({
            title: `Missing empty-input validation on ${form.selector}`,
            severity: "UX",
            category: "form-chaos",
            description: `The form contains ${inputCount} input field(s) with no HTML \`required\` constraints or blocked empty submit. Users can accidentally submit blank data.`,
            evidence: `Empty submit triggered 0 :invalid fields (novalidate=${form.hasNoValidate}, unguarded inputs=${missingRequired.length}/${form.inputs.length}).`,
            selector: form.selector,
            elementSnippet: form.snippet,
            url: targetUrl,
            screenshot: shot,
            fixLanguage: "html",
            fallbackFixCode: `<form onSubmit={handleSubmit}>
  <input
    type="${form.inputs[0]?.type || "text"}"
    name="${form.inputs[0]?.name || "field"}"
    required
    minLength={2}
    maxLength={120}
    aria-invalid={Boolean(error)}
  />
  {error && <p role="alert">{error}</p>}
  <button type="submit">Submit</button>
</form>`,
          });
        }

        // Navigate back if form redirected away
        if (page.url() !== urlBefore && !page.isClosed()) {
          await page.goto(urlBefore, { waitUntil: "domcontentloaded", timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(300);
          break;
        }
      }

      // Test 2: Chaos long/special string injection
      const errCountBeforeChaos = runtimeErrors.length;
      const inputsLoc = formLocator.locator(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="number"]), textarea'
      );
      const count = await inputsLoc.count();
      if (count > 0 && form.hasSubmitButton) {
        emit({
          type: "log",
          timestamp: new Date().toISOString(),
          check: "form-chaos",
          level: "action",
          message: `Injecting 250-char Unicode/HTML chaos payload into ${form.selector}...`,
        });

        for (let i = 0; i < Math.min(count, 3); i++) {
          const inp = inputsLoc.nth(i);
          if (await inp.isVisible().catch(() => false)) {
            await inp.fill(CHAOS_PAYLOAD).catch(() => {});
          }
        }

        // Check if value got truncated or accepted unbounded
        const firstValLen = await inputsLoc
          .first()
          .inputValue()
          .then((v) => v.length)
          .catch(() => 0);

        const submitLoc = formLocator
          .locator('button[type="submit"], input[type="submit"], button:not([type="button"]):not([type="reset"])')
          .first();
        await submitLoc.click({ timeout: 2500 }).catch(() => {});
        await page.waitForTimeout(450);

        const chaosErrors = runtimeErrors.slice(errCountBeforeChaos);
        let shot: string | undefined;
        try {
          const raw = await page.screenshot({ type: "jpeg", quality: 72, fullPage: false });
          shot = `data:image/jpeg;base64,${raw.toString("base64")}`;
        } catch {
          // ignore
        }

        if (dialogTriggered) {
          bugs.push({
            title: `Potential XSS / alert triggered in ${form.selector}`,
            severity: "Critical",
            category: "form-chaos",
            description: `Submitting a script-tag test payload triggered a browser dialog ("${dialogTriggered}"), indicating unescaped HTML injection.`,
            evidence: `Payload "${CHAOS_PAYLOAD.slice(0, 60)}..." caused alert("${dialogTriggered}").`,
            selector: form.selector,
            elementSnippet: form.snippet,
            url: targetUrl,
            screenshot: shot,
            fixLanguage: "js",
            fallbackFixCode: `// Never render raw user input with innerHTML or dangerouslySetInnerHTML.
// Use textContent or framework auto-escaping:
outputEl.textContent = userInput;`,
          });
          dialogTriggered = null;
        } else if (chaosErrors.length > 0) {
          emit({
            type: "log",
            timestamp: new Date().toISOString(),
            check: "form-chaos",
            level: "error",
            message: `Long/weird input caused ${chaosErrors.length} error(s) in ${form.selector}!`,
          });

          bugs.push({
            title: `Unhandled error on long/special input (${form.selector})`,
            severity: "Critical",
            category: "form-chaos",
            description: `Entering a 250-character string with Unicode emojis and HTML characters caused runtime or console errors when submitted.`,
            evidence: chaosErrors
              .slice(0, 3)
              .map((e) => `[${e.kind}] ${e.message.slice(0, 150)}`)
              .join("\n"),
            selector: form.selector,
            elementSnippet: form.snippet,
            url: targetUrl,
            screenshot: shot,
            fixLanguage: "js",
            fallbackFixCode: `function sanitizeAndValidate(raw: string): string {
  const value = raw.trim().slice(0, 120);
  if (/[<>]/.test(value)) {
    throw new Error("Special HTML characters are not allowed.");
  }
  return value;
}`,
          });
        } else if (missingMaxLen.length > 0 && firstValLen > 200) {
          emit({
            type: "log",
            timestamp: new Date().toISOString(),
            check: "form-chaos",
            level: "warn",
            message: `Input in ${form.selector} accepted ${firstValLen} characters with no maxlength cap.`,
          });

          bugs.push({
            title: `Unbounded text input accepts 250+ chars without maxlength`,
            severity: "UX",
            category: "form-chaos",
            description: `One or more text inputs lack a \`maxlength\` attribute and accepted a 250+ character chaos payload, risking layout breakage or oversized API payloads.`,
            evidence: `Input ${missingMaxLen[0].selector || missingMaxLen[0].name || "(unnamed)"} accepted ${firstValLen} characters.`,
            selector: missingMaxLen[0].selector || form.selector,
            elementSnippet: form.snippet,
            url: targetUrl,
            screenshot: shot,
            fixLanguage: "html",
            fallbackFixCode: `<input
  type="${missingMaxLen[0].type || "text"}"
  name="${missingMaxLen[0].name || "field"}"
  maxLength={120}
  placeholder="Enter value"
/>`,
          });
        }
      }
    }
  } finally {
    page.off("dialog", dialogHandler);
  }

  emit({
    type: "check-done",
    timestamp: new Date().toISOString(),
    check: "form-chaos",
    level: "info",
    message: `Form chaos check complete (${bugs.length} issue${bugs.length === 1 ? "" : "s"} found).`,
  });

  return bugs;
}
