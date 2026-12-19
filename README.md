# ChaosQA

**Autonomous live QA bug hunter for web apps** — built as a crisp, zero-friction hackathon MVP.

Paste any live public URL (or click one of the two instant **Try Sample Report** buttons), watch an autonomous headless Chromium agent run 4 high-signal QA checks in real time over Server-Sent Events (SSE), and get visual Bug Cards with screenshots, severity tags, Health Score (0–100), and copy-paste CSS/HTML/JS fixes.

## Architecture

```text
chaosqa/
├── package.json         # Root scripts to run/build both apps together
├── .env.example         # API keys & server URL template
├── server/              # Isolated Express + Playwright backend (Docker-ready)
│   ├── Dockerfile       # Ready for Railway / Render deployment
│   └── src/
│       ├── index.ts     # /api/health, /api/samples, /api/audit/stream (SSE)
│       ├── runner.ts    # Headless Chromium orchestrator + base64 screenshots
│       ├── aiFixer.ts   # Gemini / OpenAI fix snippet generator (+ clean fallback)
│       ├── samples.ts   # Pre-cached sample reports
│       ├── checks/      # All 4 autonomous QA checks
│       ├── test-site.ts # Intentionally-broken local page for E2E testing
│       └── test-runner.ts
└── web/                 # Next.js (App Router) + TypeScript + Tailwind + Lucide UI
    └── src/
        ├── app/page.tsx # Zero-friction single-screen interface
        ├── components/  # LiveLogPanel, SummaryBar, BugCard, CodeBlock, ScreenshotModal
        └── lib/         # Shared types + offline-ready sample reports
```

## The 4 Autonomous Checks

1. **Mobile Viewport Overflow & Layout** — Resizes to `375×812`, detects horizontal scrolling and `overflow: hidden` clipping, highlights culprits, and captures a screenshot.
2. **Dead Links & Console/Network Errors** — Captures `console.error`, uncaught `pageerror`, failed network responses (`>= 400`), tests visible `<a>` tags for broken HTTP destinations, and flags `href="#"` placeholders.
3. **Unhandled Form Inputs** — Submits visible forms empty and injects a 250-char Unicode/HTML chaos payload to detect crashes, XSS alerts, missing validation, and unbounded inputs.
4. **Basic Accessibility & Contrast** — Flags `<img>` elements missing `alt`, buttons without accessible names, and text/buttons below WCAG AA contrast thresholds.

## Quick Start

```bash
# 1. Install dependencies (root, server, web)
npm run install:all

# 2. (Optional) Copy env template to enable AI Fix Generation
cp .env.example server/.env
# Add GEMINI_API_KEY or OPENAI_API_KEY in server/.env (heuristic fallback works with no key!)

# 3. Run the isolated Playwright runner E2E test against the built-in broken demo site
npm run test:runner

# 4. Start both backend (:4000) and frontend (:3000)
npm run dev
```

Open **http://localhost:3000**.

> **Note:** On Linux / fresh machines without Chrome or Edge installed, run `npm --prefix server run install:browsers` to download Playwright's bundled Chromium. When Chrome or Edge is already installed locally, ChaosQA detects it automatically as a fallback.

## Environment Variables

See [`.env.example`](./.env.example):

| Variable | Side | Description |
| --- | --- | --- |
| `PORT` | server | Express port (default `4000`) |
| `CORS_ORIGIN` | server | Allowed frontend origin(s), comma-separated |
| `GEMINI_API_KEY` | server | Optional. Enables Gemini AI fix snippets (`gemini-2.0-flash`) |
| `OPENAI_API_KEY` | server | Optional. Enables OpenAI AI fix snippets (`gpt-4o-mini`) |
| `PLAYWRIGHT_EXECUTABLE_PATH` | server | Optional custom Chromium binary path |
| `NEXT_PUBLIC_API_URL` | web | Backend base URL (default `http://localhost:4000`) |

## Deployment

- **Backend (`server/`)**: Deploy directly to **Railway** or **Render** using `server/Dockerfile`. Set `CORS_ORIGIN` to your deployed frontend URL and optionally add `GEMINI_API_KEY` or `OPENAI_API_KEY`.
- **Frontend (`web/`)**: Deploy to **Vercel** (set Root Directory to `web`) and set `NEXT_PUBLIC_API_URL` to your deployed backend URL.
