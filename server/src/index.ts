import "dotenv/config";
import express, { type Request, type Response } from "express";
import cors from "cors";
import { getAiProviderInfo } from "./aiFixer.js";
import { normalizeAndValidateUrl, runChaosAudit } from "./runner.js";
import { SAMPLE_LIST, SAMPLE_REPORTS } from "./samples.js";
import type { ProgressEvent } from "./types.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);
const allowOrigin = process.env.CORS_ORIGIN || "*";

app.use(
  cors({
    origin: allowOrigin === "*" ? true : allowOrigin.split(",").map((s) => s.trim()),
    methods: ["GET", "POST", "OPTIONS"],
  })
);
app.use(express.json({ limit: "2mb" }));

// Health check (for Railway / Render / Docker)
app.get("/api/health", (_req: Request, res: Response) => {
  const ai = getAiProviderInfo();
  res.json({
    ok: true,
    service: "chaosqa-server",
    aiEnabled: ai.enabled,
    aiProvider: ai.enabled ? `${ai.provider}:${ai.model}` : null,
    timestamp: new Date().toISOString(),
  });
});

// List sample reports
app.get("/api/samples", (_req: Request, res: Response) => {
  res.json({ samples: SAMPLE_LIST });
});

// Fetch a specific pre-cached sample report
app.get("/api/samples/:id", (req: Request, res: Response) => {
  const rawId = req.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const sample = SAMPLE_REPORTS[id];
  if (!sample) {
    res.status(404).json({ error: `Sample report "${id}" not found.` });
    return;
  }
  res.json(sample);
});

// SSE streaming audit endpoint
app.get("/api/audit/stream", async (req: Request, res: Response) => {
  const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
  const allowLocal = process.env.ALLOW_LOCAL_URLS === "true";

  // Set SSE headers before streaming
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // Disable nginx/proxy buffering
  res.flushHeaders?.();

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  const sendEvent = (event: ProgressEvent) => {
    if (closed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  // Keep-alive heartbeat every 15s for slow sites behind proxies
  const heartbeat = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(`: ping\n\n`);
    }
  }, 15000);

  try {
    const validatedUrl = normalizeAndValidateUrl(rawUrl, { allowLocal });
    sendEvent({
      type: "log",
      timestamp: new Date().toISOString(),
      level: "info",
      message: `Target validated: ${validatedUrl}`,
    });

    await runChaosAudit(validatedUrl, sendEvent, { allowLocal });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error while running Chaos Audit.";
    sendEvent({
      type: "error",
      timestamp: new Date().toISOString(),
      level: "error",
      error: message,
      message,
    });
  } finally {
    clearInterval(heartbeat);
    if (!res.writableEnded) {
      res.end();
    }
  }
});

app.listen(PORT, "0.0.0.0", () => {
  const ai = getAiProviderInfo();
  console.log(`\n🚀 ChaosQA Server listening on http://localhost:${PORT}`);
  console.log(
    `   AI Fixer: ${ai.enabled ? `enabled (${ai.provider}:${ai.model})` : "heuristic fallback (set GEMINI_API_KEY or OPENAI_API_KEY to enable)"}`
  );
  console.log(`   SSE Endpoint: GET http://localhost:${PORT}/api/audit/stream?url=<target>\n`);
});
