import type { AuditReport } from "./types.js";

function svgToDataUrl(svg: string): string {
  const encoded = Buffer.from(svg.trim(), "utf8").toString("base64");
  return `data:image/svg+xml;base64,${encoded}`;
}

const SAAS_MOBILE_OVERFLOW_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="200" y="20" width="240" height="400" rx="22" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <rect x="212" y="36" width="216" height="368" rx="12" fill="#0b1120"/>
  <text x="228" y="64" fill="#94a3b8" font-family="monospace" font-size="11">375×812 viewport</text>
  <rect x="224" y="84" width="192" height="18" rx="4" fill="#1e293b"/>
  <rect x="224" y="114" width="150" height="14" rx="4" fill="#334155"/>
  <!-- Overflowing pricing table -->
  <rect x="224" y="148" width="380" height="154" rx="8" fill="#1e293b" stroke="#ff4d4f" stroke-width="3" stroke-dasharray="8 5"/>
  <text x="240" y="176" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="700">Enterprise Pricing Matrix</text>
  <rect x="240" y="192" width="104" height="88" rx="6" fill="#0f172a"/>
  <rect x="356" y="192" width="104" height="88" rx="6" fill="#0f172a"/>
  <rect x="472" y="192" width="114" height="88" rx="6" fill="#0f172a"/>
  <text x="260" y="232" fill="#94a3b8" font-family="monospace" font-size="11">Starter $29</text>
  <text x="380" y="232" fill="#38bdf8" font-family="monospace" font-size="11">Pro $99</text>
  <text x="490" y="232" fill="#f87171" font-family="monospace" font-size="11">Scale $299</text>
  <!-- Overflow marker line -->
  <line x1="428" y1="36" x2="428" y2="404" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 4"/>
  <rect x="452" y="106" width="160" height="30" rx="6" fill="#7f1d1d" stroke="#ef4444" stroke-width="1"/>
  <text x="466" y="125" fill="#fecaca" font-family="monospace" font-size="12" font-weight="700">+186px overflow →</text>
  <rect x="224" y="324" width="192" height="36" rx="6" fill="#2563eb"/>
  <text x="275" y="346" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="600">Start Free Trial</text>
</svg>
`);

const SAAS_CONSOLE_ERR_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="24" y="24" width="712" height="392" rx="12" fill="#111827" stroke="#1f2937" stroke-width="2"/>
  <rect x="24" y="24" width="712" height="36" rx="12" fill="#1f2937"/>
  <circle cx="48" cy="42" r="5" fill="#ef4444"/>
  <circle cx="66" cy="42" r="5" fill="#f59e0b"/>
  <circle cx="84" cy="42" r="5" fill="#22c55e"/>
  <text x="112" y="46" fill="#9ca3af" font-family="monospace" font-size="12">https://nova-metrics.demo/pricing</text>
  <!-- Page body -->
  <rect x="52" y="88" width="290" height="22" rx="4" fill="#e5e7eb" opacity="0.85"/>
  <rect x="52" y="122" width="420" height="12" rx="4" fill="#374151"/>
  <rect x="52" y="144" width="380" height="12" rx="4" fill="#374151"/>
  <rect x="52" y="182" width="656" height="46" rx="8" fill="#450a0a" stroke="#ef4444" stroke-width="2"/>
  <text x="72" y="210" fill="#fecaca" font-family="monospace" font-size="13" font-weight="700">GET /api/v2/stripe-plans  →  500 Internal Server Error</text>
  <!-- Console drawer -->
  <rect x="44" y="262" width="672" height="134" rx="8" fill="#030712" stroke="#374151"/>
  <text x="62" y="288" fill="#9ca3af" font-family="monospace" font-size="11">DEVTOOLS CONSOLE (3 errors)</text>
  <line x1="44" y1="298" x2="716" y2="298" stroke="#1f2937"/>
  <text x="62" y="324" fill="#f87171" font-family="monospace" font-size="12">✕ Uncaught TypeError: Cannot read properties of undefined (reading 'monthly')</text>
  <text x="62" y="348" fill="#fca5a5" font-family="monospace" font-size="12">✕ Failed to load resource: status 500 (/api/v2/stripe-plans)</text>
  <text x="62" y="372" fill="#fbbf24" font-family="monospace" font-size="12">! Hydration mismatch detected in PricingToggle.tsx</text>
</svg>
`);

const SAAS_FORM_CRASH_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="150" y="54" width="460" height="332" rx="14" fill="#111827" stroke="#334155" stroke-width="2"/>
  <text x="186" y="96" fill="#f8fafc" font-family="sans-serif" font-size="18" font-weight="700">Book a Live Demo</text>
  <text x="186" y="132" fill="#94a3b8" font-family="sans-serif" font-size="12">Work Email (missing required attribute)</text>
  <rect x="186" y="142" width="388" height="40" rx="6" fill="#0f172a" stroke="#ef4444" stroke-width="2"/>
  <text x="200" y="167" fill="#475569" font-family="monospace" font-size="12">(empty submit)</text>
  <text x="186" y="210" fill="#94a3b8" font-family="sans-serif" font-size="12">Company Size</text>
  <rect x="186" y="220" width="388" height="40" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <rect x="186" y="280" width="160" height="40" rx="6" fill="#3b82f6"/>
  <text x="220" y="305" fill="#fff" font-family="sans-serif" font-size="13" font-weight="600">Request Demo</text>
  <rect x="186" y="336" width="388" height="34" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="1"/>
  <text x="200" y="357" fill="#fecaca" font-family="monospace" font-size="11">TypeError: email.split('@')[1].toLowerCase is undefined</text>
</svg>
`);

const SAAS_CONTRAST_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="60" y="48" width="640" height="344" rx="14" fill="#f8fafc"/>
  <text x="98" y="106" fill="#0f172a" font-family="sans-serif" font-size="24" font-weight="700">Ship metrics 10x faster</text>
  <text x="98" y="140" fill="#64748b" font-family="sans-serif" font-size="14">Real-time observability for engineering teams.</text>
  <!-- Low contrast primary CTA -->
  <rect x="98" y="182" width="214" height="50" rx="8" fill="#dbeafe" stroke="#a855f7" stroke-width="3" stroke-dasharray="6 4"/>
  <text x="134" y="213" fill="#93c5fd" font-family="sans-serif" font-size="16" font-weight="600">Get Started Free</text>
  <rect x="330" y="188" width="166" height="36" rx="6" fill="#3b0764" stroke="#a855f7" stroke-width="1"/>
  <text x="346" y="211" fill="#e9d5ff" font-family="monospace" font-size="12" font-weight="700">Ratio 1.82:1 (fail)</text>
  <!-- Missing alt image -->
  <rect x="98" y="264" width="280" height="96" rx="8" fill="#e2e8f0" stroke="#f59e0b" stroke-width="3"/>
  <text x="172" y="317" fill="#64748b" font-family="monospace" font-size="12">&lt;img src="dash.png"&gt;</text>
  <rect x="398" y="294" width="180" height="34" rx="6" fill="#78350f" stroke="#f59e0b" stroke-width="1"/>
  <text x="414" y="316" fill="#fde68a" font-family="monospace" font-size="12" font-weight="700">Missing alt attribute</text>
</svg>
`);

const SHOP_DEAD_LINK_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="40" y="36" width="680" height="368" rx="14" fill="#18181b" stroke="#27272a" stroke-width="2"/>
  <text x="72" y="84" fill="#f4f4f5" font-family="sans-serif" font-size="20" font-weight="700">Kinetik Apparel — Autumn Drop</text>
  <rect x="72" y="114" width="186" height="220" rx="10" fill="#27272a"/>
  <rect x="284" y="114" width="186" height="220" rx="10" fill="#27272a"/>
  <rect x="496" y="114" width="186" height="220" rx="10" fill="#27272a"/>
  <rect x="72" y="352" width="198" height="32" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="2"/>
  <text x="86" y="372" fill="#fecaca" font-family="monospace" font-size="12">↗ /collections/hoodies (404)</text>
  <rect x="286" y="352" width="180" height="32" rx="6" fill="#450a0a" stroke="#ef4444" stroke-width="2"/>
  <text x="300" y="372" fill="#fecaca" font-family="monospace" font-size="12">↗ /size-guide (404)</text>
</svg>
`);

const SHOP_MOBILE_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="210" y="20" width="220" height="400" rx="22" fill="#18181b" stroke="#3f3f46" stroke-width="2"/>
  <rect x="224" y="54" width="192" height="160" rx="8" fill="#27272a"/>
  <rect x="224" y="232" width="320" height="60" rx="8" fill="#27272a" stroke="#ef4444" stroke-width="3" stroke-dasharray="7 4"/>
  <text x="240" y="266" fill="#f4f4f5" font-family="sans-serif" font-size="13" font-weight="600">Sticky Checkout Bar (width: 520px)</text>
  <rect x="446" y="182" width="160" height="32" rx="6" fill="#7f1d1d" stroke="#ef4444"/>
  <text x="462" y="202" fill="#fecaca" font-family="monospace" font-size="12" font-weight="700">+124px overflow →</text>
  <text x="242" y="346" fill="#a1a1aa" font-family="monospace" font-size="11">Add-to-cart clipped on iOS</text>
</svg>
`);

const SHOP_ICON_BTN_SHOT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <rect width="760" height="440" fill="#09090b"/>
  <rect x="44" y="56" width="672" height="72" rx="12" fill="#18181b" stroke="#3f3f46" stroke-width="2"/>
  <text x="74" y="99" fill="#f4f4f5" font-family="sans-serif" font-size="18" font-weight="800">KINETIK</text>
  <rect x="530" y="72" width="40" height="40" rx="8" fill="#27272a" stroke="#f59e0b" stroke-width="3"/>
  <rect x="582" y="72" width="40" height="40" rx="8" fill="#27272a" stroke="#f59e0b" stroke-width="3"/>
  <rect x="634" y="72" width="40" height="40" rx="8" fill="#27272a" stroke="#f59e0b" stroke-width="3"/>
  <circle cx="550" cy="90" r="8" fill="none" stroke="#e4e4e7" stroke-width="2"/>
  <path d="M594 84 h16 l-2 12 h-12 z" fill="none" stroke="#e4e4e7" stroke-width="2"/>
  <path d="M645 84 h18 M645 92 h18 M645 100 h18" stroke="#e4e4e7" stroke-width="2"/>
  <rect x="432" y="156" width="244" height="42" rx="8" fill="#78350f" stroke="#f59e0b"/>
  <text x="450" y="182" fill="#fde68a" font-family="monospace" font-size="12" font-weight="700">3 icon buttons lack aria-label</text>
  <text x="74" y="264" fill="#a1a1aa" font-family="sans-serif" font-size="14">Screen readers announce each control as simply "button, button, button".</text>
  <text x="74" y="294" fill="#71717a" font-family="monospace" font-size="12">Fix: Add aria-label="Search", aria-label="Open cart", aria-label="Open menu"</text>
</svg>
`);

export const SAMPLE_REPORTS: Record<string, AuditReport> = {
  "nova-saas": {
    id: "sample-nova-saas",
    targetUrl: "https://nova-metrics.demo/pricing",
    scannedAt: "2026-12-19T10:00:00.000Z",
    isSample: true,
    sampleLabel: "SaaS Pricing Page (6 bugs)",
    overviewScreenshot: SAAS_CONSOLE_ERR_SHOT,
    mobileScreenshot: SAAS_MOBILE_OVERFLOW_SHOT,
    summary: {
      healthScore: 26,
      totalBugs: 6,
      criticalCount: 2,
      uxCount: 2,
      accessibilityCount: 2,
      checksRun: 4,
      durationMs: 4380,
      pageTitle: "NovaMetrics — Pricing & Plans",
      finalUrl: "https://nova-metrics.demo/pricing",
      aiEnabled: true,
      aiProvider: "cached-sample",
    },
    bugs: [
      {
        id: "nova-1",
        title: "2 failed network requests (HTTP 500) & uncaught TypeError",
        severity: "Critical",
        category: "links-errors",
        description:
          "The pricing API returned HTTP 500 during hydration, and the frontend called `.monthly` on an undefined response object — crashing the entire plan switcher.",
        evidence:
          "[500] https://nova-metrics.demo/api/v2/stripe-plans\nTypeError: Cannot read properties of undefined (reading 'monthly')",
        selector: ".pricing-grid",
        elementSnippet: `<section class="pricing-grid" data-billing="monthly">...</section>`,
        url: "https://nova-metrics.demo/api/v2/stripe-plans",
        screenshot: SAAS_CONSOLE_ERR_SHOT,
        fixLanguage: "js",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `async function loadPlans() {
  const res = await fetch("/api/v2/stripe-plans");
  if (!res.ok) {
    return FALLBACK_PLANS; // Graceful fallback instead of crashing UI
  }
  const data = await res.json();
  return Array.isArray(data?.plans) ? data.plans : FALLBACK_PLANS;
}

const price = plan?.pricing?.monthly ?? "Contact sales";`,
      },
      {
        id: "nova-2",
        title: "Demo booking form crashes on empty submission (#demo-form)",
        severity: "Critical",
        category: "form-chaos",
        description:
          "Submitting the demo request form with an empty email input throws an unhandled TypeError inside the submit handler instead of showing inline validation.",
        evidence:
          "Empty submit triggered 1 pageerror: TypeError: email.split('@')[1].toLowerCase is undefined",
        selector: "#demo-form",
        elementSnippet: `<form id="demo-form" novalidate><input name="email" type="text" /></form>`,
        url: "https://nova-metrics.demo/pricing",
        screenshot: SAAS_FORM_CRASH_SHOT,
        fixLanguage: "js",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `function handleDemoSubmit(event) {
  event.preventDefault();
  const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
  const domain = email.includes("@") ? email.split("@")[1]?.toLowerCase() : "";

  if (!domain) {
    setFormError("Please enter a valid work email address.");
    return;
  }
  submitDemoRequest({ email, domain });
}`,
      },
      {
        id: "nova-3",
        title: "Horizontal overflow on mobile (186px wider than viewport)",
        severity: "UX",
        category: "mobile-overflow",
        description:
          "At a 375×812 phone viewport, the comparison matrix expands to 561px wide, pushing the Enterprise column off-screen and introducing unwanted horizontal scrolling.",
        evidence:
          "document.documentElement.scrollWidth = 561px vs clientWidth = 375px (+186px). Culprit: .pricing-matrix-wrapper (right edge 561px).",
        selector: ".pricing-matrix-wrapper",
        elementSnippet: `<div class="pricing-matrix-wrapper" style="min-width: 560px">...</div>`,
        url: "https://nova-metrics.demo/pricing",
        screenshot: SAAS_MOBILE_OVERFLOW_SHOT,
        fixLanguage: "css",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `.pricing-matrix-wrapper {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

@media (max-width: 640px) {
  .pricing-matrix {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}`,
      },
      {
        id: "nova-4",
        title: "Unbounded text input accepts 250+ chars without maxlength",
        severity: "UX",
        category: "form-chaos",
        description:
          "The work email field has no `maxlength` constraint and accepted a 256-character Unicode/HTML test string without truncating or validating length.",
        evidence: `Input #demo-email accepted 256 characters (no maxlength attribute).`,
        selector: "#demo-email",
        elementSnippet: `<input id="demo-email" name="email" type="text" placeholder="you@company.com" />`,
        url: "https://nova-metrics.demo/pricing",
        screenshot: SAAS_FORM_CRASH_SHOT,
        fixLanguage: "html",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `<input
  id="demo-email"
  name="email"
  type="email"
  required
  maxlength="120"
  autocomplete="email"
  placeholder="you@company.com"
/>`,
      },
      {
        id: "nova-5",
        title: "Low color contrast (1.82:1 vs 4.5:1 required)",
        severity: "Accessibility",
        category: "accessibility",
        description:
          "The primary 'Get Started Free' CTA renders pale blue text (#93c5fd) on a soft blue background (#dbeafe), making it nearly unreadable in daylight or for low-vision users.",
        evidence: `"Get Started Free" (button.cta-primary): rgb(147, 197, 253) on rgb(219, 234, 254) = 1.82:1 (need ≥ 4.5:1)`,
        selector: "button.cta-primary",
        elementSnippet: `<button class="cta-primary">Get Started Free</button>`,
        url: "https://nova-metrics.demo/pricing",
        screenshot: SAAS_CONTRAST_SHOT,
        fixLanguage: "css",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `/* Passes WCAG AA with 6.7:1 contrast ratio */
button.cta-primary {
  background-color: #1d4ed8;
  color: #ffffff;
  font-weight: 600;
}

button.cta-primary:hover {
  background-color: #1e40af;
}`,
      },
      {
        id: "nova-6",
        title: "2 product images missing alt text",
        severity: "Accessibility",
        category: "accessibility",
        description:
          "Dashboard preview screenshots omit descriptive `alt` attributes, leaving screen reader users without context on what the visual demonstrates.",
        evidence: `img.dashboard-preview (src="/img/dash.png")\nimg.alerts-preview (src="/img/alerts.png")`,
        selector: "img.dashboard-preview",
        elementSnippet: `<img class="dashboard-preview" src="/img/dash.png" />`,
        url: "https://nova-metrics.demo/pricing",
        screenshot: SAAS_CONTRAST_SHOT,
        fixLanguage: "html",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `<img
  class="dashboard-preview"
  src="/img/dash.png"
  alt="NovaMetrics real-time latency dashboard showing p95 response times and error alerts"
/>`,
      },
    ],
  },
  "kinetik-shop": {
    id: "sample-kinetik-shop",
    targetUrl: "https://kinetik-apparel.demo/",
    scannedAt: "2026-12-19T10:12:00.000Z",
    isSample: true,
    sampleLabel: "E-Commerce Store (4 bugs)",
    overviewScreenshot: SHOP_DEAD_LINK_SHOT,
    mobileScreenshot: SHOP_MOBILE_SHOT,
    summary: {
      healthScore: 52,
      totalBugs: 4,
      criticalCount: 1,
      uxCount: 2,
      accessibilityCount: 1,
      checksRun: 4,
      durationMs: 3920,
      pageTitle: "Kinetik Apparel — Autumn Drop",
      finalUrl: "https://kinetik-apparel.demo/",
      aiEnabled: true,
      aiProvider: "cached-sample",
    },
    bugs: [
      {
        id: "kin-1",
        title: "2 dead links detected (HTTP 404)",
        severity: "Critical",
        category: "links-errors",
        description:
          "Two prominent merchandising links on the storefront homepage return 404 Not Found, sending shoppers to dead ends right before checkout.",
        evidence:
          `"Shop Hoodies" → https://kinetik-apparel.demo/collections/hoodies (HTTP 404)\n"Size Guide" → https://kinetik-apparel.demo/size-guide (HTTP 404)`,
        selector: "a.drop-cta",
        elementSnippet: `<a class="drop-cta" href="/collections/hoodies">Shop Hoodies</a>`,
        url: "https://kinetik-apparel.demo/collections/hoodies",
        screenshot: SHOP_DEAD_LINK_SHOT,
        fixLanguage: "html",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `<!-- Point renamed collection routes to live destinations -->
<a class="drop-cta" href="/collections/autumn-hoodies">Shop Hoodies</a>
<a href="/help/sizing">Size Guide</a>
<!-- Add 301 redirects in next.config / edge middleware for old slugs -->`,
      },
      {
        id: "kin-2",
        title: "Sticky checkout bar overflows mobile viewport (+124px)",
        severity: "UX",
        category: "mobile-overflow",
        description:
          "A fixed-width sticky bar (`width: 520px`) clips the 'Add to Cart' action off the right edge of 375px phone screens, blocking mobile conversions.",
        evidence:
          "document.documentElement.scrollWidth = 499px vs clientWidth = 375px (+124px). Culprit: .sticky-checkout-bar.",
        selector: ".sticky-checkout-bar",
        elementSnippet: `<div class="sticky-checkout-bar" style="width: 520px">...</div>`,
        url: "https://kinetik-apparel.demo/",
        screenshot: SHOP_MOBILE_SHOT,
        fixLanguage: "css",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `.sticky-checkout-bar {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  width: 100%;
  max-width: 100vw;
  box-sizing: border-box;
  padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
}`,
      },
      {
        id: "kin-3",
        title: "1 placeholder link (href=\"#\") in announcement bar",
        severity: "UX",
        category: "links-errors",
        description:
          "The 'Free shipping details' banner link points to `#`, scrolling shoppers back to the top of the page instead of opening a modal or policy page.",
        evidence: `"Free shipping details" → <a href="#">Free shipping details</a>`,
        selector: 'a[href="#"]',
        elementSnippet: `<a href="#">Free shipping details</a>`,
        url: "https://kinetik-apparel.demo/",
        screenshot: SHOP_DEAD_LINK_SHOT,
        fixLanguage: "html",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `<button type="button" onClick={() => setShippingModalOpen(true)}>
  Free shipping details
</button>`,
      },
      {
        id: "kin-4",
        title: "3 icon buttons missing accessible name",
        severity: "Accessibility",
        category: "accessibility",
        description:
          "The Search, Cart, and Mobile Menu buttons render SVG icons only with no `aria-label`, so assistive technologies announce them identically as 'button'.",
        evidence:
          "button.nav-search → <button class=\"nav-search\"><svg>...</svg></button>\nbutton.nav-cart → <button class=\"nav-cart\"><svg>...</svg></button>\nbutton.nav-menu → <button class=\"nav-menu\"><svg>...</svg></button>",
        selector: "button.nav-cart",
        elementSnippet: `<button class="nav-cart"><svg>...</svg></button>`,
        url: "https://kinetik-apparel.demo/",
        screenshot: SHOP_ICON_BTN_SHOT,
        fixLanguage: "html",
        fixSource: "ai",
        aiModel: "cached-sample",
        fixCode: `<button class="nav-search" type="button" aria-label="Search catalog">
  <SearchIcon aria-hidden="true" />
</button>
<button class="nav-cart" type="button" aria-label="Open shopping cart">
  <CartIcon aria-hidden="true" />
</button>
<button class="nav-menu" type="button" aria-label="Open navigation menu">
  <MenuIcon aria-hidden="true" />
</button>`,
      },
    ],
  },
};

export const SAMPLE_LIST = Object.values(SAMPLE_REPORTS).map((r) => ({
  id: r.id.replace("sample-", ""),
  label: r.sampleLabel || r.summary.pageTitle,
  targetUrl: r.targetUrl,
  healthScore: r.summary.healthScore,
  totalBugs: r.summary.totalBugs,
  criticalCount: r.summary.criticalCount,
}));
