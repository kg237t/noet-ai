// Multi-key + multi-model Gemini helper.
// - Rotates across GEMINI_API_KEY, GEMINI_API_KEY_1..5 to spread rate-limit budget.
// - Falls back to progressively stronger models on 429 / 5xx.
// - Structured (JSON schema) and plain-text calls.
// SERVER-ONLY. Never import from client bundles.

type GeminiPart = { text?: string };
type GeminiResp = { candidates?: { content?: { parts?: GeminiPart[] } }[] };

const MODEL_LADDER = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.5-pro",
];

// Lovable AI Gateway fallback — used when every Gemini key/model fails.
const LOVABLE_FALLBACK_MODELS = [
  "google/gemini-2.5-flash-lite",
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
];

function collectKeys(): string[] {
  const env = process.env;
  const raw = [
    env.GEMINI_API_KEY_1,
    env.GEMINI_API_KEY_2,
    env.GEMINI_API_KEY_3,
    env.GEMINI_API_KEY_4,
    env.GEMINI_API_KEY_5,
    env.GEMINI_API_KEY,
  ];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const k of raw) {
    if (!k) continue;
    const v = k.trim();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    keys.push(v);
  }
  return keys;
}

// Simple round-robin cursor per Worker instance.
let cursor = Math.floor(Math.random() * 100);

type CallOpts = {
  systemPrompt: string;
  userPrompt: string;
  schema?: unknown; // JSON schema (Gemini flavor)
  temperature?: number;
  models?: string[]; // override ladder
  timeoutMs?: number;
};

export type GeminiCallResult<T = unknown> =
  | { ok: true; data: T; model: string; keyIndex: number }
  | { ok: false; error: string; status?: number };

export async function callGeminiJSON<T = unknown>(opts: CallOpts): Promise<GeminiCallResult<T>> {
  const keys = collectKeys();
  if (!keys.length) {
    return { ok: false, error: "AI is not configured. Please contact support." };
  }
  const models = opts.models ?? MODEL_LADDER;
  const timeoutMs = opts.timeoutMs ?? 40_000;

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: opts.systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: opts.userPrompt }] }],
    generationConfig: opts.schema
      ? {
          responseMimeType: "application/json",
          responseSchema: opts.schema,
          temperature: opts.temperature ?? 0.4,
        }
      : { temperature: opts.temperature ?? 0.5 },
  });

  let lastStatus = 0;
  let lastErr = "AI is busy right now. Please try again in a moment.";

  // Try each model, cycling all keys before escalating.
  for (const model of models) {
    for (let i = 0; i < keys.length; i++) {
      const keyIndex = (cursor + i) % keys.length;
      const apiKey = keys[keyIndex];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: ctrl.signal,
        });
        clearTimeout(t);
        if (r.ok) {
          const json = (await r.json()) as GeminiResp;
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) {
            lastErr = "AI returned an empty response.";
            continue;
          }
          // advance round-robin so next call starts on a different key
          cursor = (keyIndex + 1) % keys.length;
          if (!opts.schema) {
            return { ok: true, data: text as unknown as T, model, keyIndex };
          }
          try {
            return { ok: true, data: JSON.parse(text) as T, model, keyIndex };
          } catch {
            lastErr = "AI returned malformed JSON.";
            continue;
          }
        }
        lastStatus = r.status;
        // Rotate on rate-limit / quota / server error; fail fast on 400 for schema issues.
        if (r.status === 429 || r.status === 403 || r.status >= 500) {
          const bodyText = await r.text().catch(() => "");
          console.warn(`gemini ${model} key#${keyIndex} status=${r.status}: ${bodyText.slice(0, 200)}`);
          lastErr = r.status === 429 ? "Rate limited, rotating…" : `Upstream ${r.status}`;
          continue;
        }
        // 4xx — inspect body. API_KEY_INVALID means this key is dead: skip to next key.
        const bodyText = await r.text().catch(() => "");
        if (r.status === 400 && /API_KEY_INVALID|API key not valid/i.test(bodyText)) {
          console.warn(`gemini key#${keyIndex} is invalid, rotating`);
          lastErr = "Invalid key, rotating…";
          continue;
        }
        if (r.status === 404) {
          console.warn(`gemini model ${model} unavailable, escalating`);
          lastErr = `Model ${model} unavailable`;
          break; // try next model
        }
        console.error(`gemini ${model} hard error ${r.status}: ${bodyText.slice(0, 300)}`);
        lastErr = `AI error (${r.status})`;
        break; // try next model
      } catch (e) {
        clearTimeout(t);
        console.warn("gemini fetch error", model, keyIndex, e);
        lastErr = "Network error contacting AI.";
        continue;
      }
    }
  }

  // Final fallback: Lovable AI Gateway (uses managed LOVABLE_API_KEY).
  const lovableKey = process.env.LOVABLE_API_KEY;
  if (lovableKey) {
    for (const model of LOVABLE_FALLBACK_MODELS) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const messages = [
          { role: "system", content: opts.systemPrompt },
          {
            role: "user",
            content: opts.schema
              ? `${opts.userPrompt}\n\nRespond with ONLY a strict JSON object matching this schema (no markdown, no code fences):\n${JSON.stringify(opts.schema)}`
              : opts.userPrompt,
          },
        ];
        const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${lovableKey}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: opts.temperature ?? 0.5,
            ...(opts.schema ? { response_format: { type: "json_object" } } : {}),
          }),
          signal: ctrl.signal,
        });
        clearTimeout(t);
        if (!r.ok) {
          lastStatus = r.status;
          const bodyText = await r.text().catch(() => "");
          console.warn(`lovable gateway ${model} status=${r.status}: ${bodyText.slice(0, 200)}`);
          lastErr = `Gateway ${r.status}`;
          if (r.status === 402 || r.status === 429 || r.status >= 500) continue;
          continue;
        }
        const json = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        const text = json?.choices?.[0]?.message?.content;
        if (!text) {
          lastErr = "Gateway returned empty response.";
          continue;
        }
        if (!opts.schema) {
          return { ok: true, data: text as unknown as T, model: `lovable:${model}`, keyIndex: -1 };
        }
        try {
          const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
          return { ok: true, data: JSON.parse(cleaned) as T, model: `lovable:${model}`, keyIndex: -1 };
        } catch {
          lastErr = "Gateway returned malformed JSON.";
          continue;
        }
      } catch (e) {
        clearTimeout(t);
        console.warn("lovable gateway fetch error", model, e);
        lastErr = "Network error contacting AI gateway.";
        continue;
      }
    }
  }

  return { ok: false, error: lastErr, status: lastStatus };
}
