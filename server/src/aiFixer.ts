import type { BugFinding, RawBugDraft } from "./types.js";

export interface AiProviderInfo {
  enabled: boolean;
  provider?: "gemini" | "openai";
  model?: string;
}

export function getAiProviderInfo(): AiProviderInfo {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return {
      enabled: true,
      provider: "gemini",
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash",
    };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      enabled: true,
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  return { enabled: false };
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```[a-zA-Z]*\n([\s\S]*?)```$/);
  return match ? match[1].trim() : trimmed;
}

function buildPrompt(bug: RawBugDraft): string {
  return `You are a senior frontend engineer writing a concise, copy-pasteable ${bug.fixLanguage.toUpperCase()} fix snippet for a live QA bug.
Return ONLY the code snippet (no explanation prose, no markdown fences, max 16 lines).

Bug Title: ${bug.title}
Severity: ${bug.severity}
Description: ${bug.description}
Evidence: ${bug.evidence.slice(0, 400)}
Selector: ${bug.selector || "N/A"}
Element HTML: ${bug.elementSnippet?.slice(0, 260) || "N/A"}
Target Language: ${bug.fixLanguage}`;
}

async function callGemini(prompt: string, apiKey: string, model: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(9000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 320,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");
  return stripCodeFences(text);
}

async function callOpenAI(prompt: string, apiKey: string, model: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(9000),
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 320,
      messages: [
        {
          role: "system",
          content: "Output only a concise copy-pasteable code snippet without markdown fences.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty OpenAI response");
  return stripCodeFences(text);
}

export async function generateFixForBug(
  draft: RawBugDraft,
  id: string
): Promise<BugFinding> {
  const info = getAiProviderInfo();
  let fixCode = draft.fallbackFixCode;
  let fixSource: "ai" | "heuristic" = "heuristic";
  let aiModel: string | undefined;

  if (info.enabled && info.provider && info.model) {
    const prompt = buildPrompt(draft);
    try {
      const generated =
        info.provider === "gemini"
          ? await callGemini(prompt, process.env.GEMINI_API_KEY!.trim(), info.model)
          : await callOpenAI(prompt, process.env.OPENAI_API_KEY!.trim(), info.model);

      if (generated && generated.length >= 10) {
        fixCode = generated;
        fixSource = "ai";
        aiModel = `${info.provider}:${info.model}`;
      }
    } catch {
      // Clean fallback to deterministic fix snippet
    }
  }

  return {
    id,
    title: draft.title,
    severity: draft.severity,
    category: draft.category,
    description: draft.description,
    evidence: draft.evidence,
    selector: draft.selector,
    elementSnippet: draft.elementSnippet,
    url: draft.url,
    screenshot: draft.screenshot,
    fixCode,
    fixLanguage: draft.fixLanguage,
    fixSource,
    aiModel,
  };
}
