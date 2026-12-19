import http from "node:http";

/**
 * Starts a tiny intentionally-broken local HTML server for deterministic E2E testing
 * of all 4 ChaosQA checks (mobile overflow, dead link + console/network error,
 * unhandled form submit, and accessibility/contrast defects).
 */
export function startBrokenTestSite(): Promise<{ url: string; close: () => Promise<void> }> {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AcmeBroken — Demo Storefront</title>
  <style>
    body { margin: 0; font-family: Arial, sans-serif; background: #ffffff; color: #1f2937; padding: 20px; }
    .hero-banner { width: 640px; background: #111827; color: #f9fafb; padding: 28px; border-radius: 10px; }
    .low-contrast-btn { background: #e5e7eb; color: #c4c9d4; border: none; padding: 12px 20px; font-size: 14px; border-radius: 6px; margin-top: 12px; cursor: pointer; }
    .icon-btn { background: #2563eb; color: #fff; border: none; width: 38px; height: 38px; border-radius: 6px; cursor: pointer; margin-left: 10px; }
    form { margin-top: 24px; padding: 16px; border: 1px solid #d1d5db; max-width: 340px; border-radius: 8px; }
    input { width: 100%; padding: 8px; margin: 8px 0; box-sizing: border-box; }
    .nav { margin: 16px 0; display: flex; gap: 16px; }
  </style>
</head>
<body>
  <div class="hero-banner">
    <h1>AcmeBroken Launch Sale</h1>
    <p>This fixed-width 640px banner intentionally overflows a 375px mobile viewport.</p>
    <button class="low-contrast-btn" type="button">Claim Discount</button>
    <button class="icon-btn" type="button"><svg width="16" height="16" viewBox="0 0 16 16"></svg></button>
  </div>

  <nav class="nav">
    <a href="/missing-pricing-page">Pricing</a>
    <a href="#">Terms</a>
  </nav>

  <div>
    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='%23334155'/%3E%3C/svg%3E" width="120" height="80" />
  </div>

  <form id="newsletter-form" novalidate>
    <label for="email-input">Subscribe</label>
    <input id="email-input" name="email" type="text" placeholder="you@company.com" />
    <button type="submit">Join Waitlist</button>
  </form>

  <script>
    console.error("Failed to initialize analytics SDK: missing API key");
    fetch("/api/missing-config");
    document.getElementById("newsletter-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const val = document.getElementById("email-input").value;
      if (val === "") {
        throw new TypeError("Cannot read properties of null (reading 'toLowerCase') on empty submit");
      }
      if (val.length > 100) {
        console.error("Payload overflow error: email exceeded backend buffer");
      }
    });
  </script>
</body>
</html>`;

  const server = http.createServer((req, res) => {
    if (req.url === "/missing-pricing-page" || req.url === "/api/missing-config") {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 4999;
      resolve({
        url: `http://127.0.0.1:${port}/`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}
