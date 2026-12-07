import { env } from "./env";
// Groq free tier: each model has its own 8k tokens/min budget, so calls rotate
// across models and fall over to the next one on a 429.
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export const MODELS = {
  small: ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"],
  large: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
};

let rr = 0;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export interface LlmResult<T> {
  data: T;
  model: string;
}

export async function chatJson<T>(opts: {
  system: string;
  user: string;
  size: "small" | "large";
  maxTokens?: number;
  offset?: number;
}): Promise<LlmResult<T>> {
  const key = env("GROQ_API_KEY");
  if (!key) throw new Error("GROQ_API_KEY missing");
  const pool = MODELS[opts.size];
  const start = (opts.size === "small" ? rr++ : 0) + (opts.offset ?? 0);
  let lastErr = "";
  let lastModel = "";
  for (let attempt = 0; attempt < pool.length * 2; attempt++) {
    const model = pool[(start + attempt) % pool.length];
    lastModel = model;
    const body: Record<string, unknown> = {
      model,
      temperature: 0.1,
      max_completion_tokens: opts.maxTokens ?? 2000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
    };
    if (model.startsWith("openai/gpt-oss")) body.reasoning_effort = "low";
    if (model.startsWith("qwen/")) body.reasoning_effort = "none";
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) {
      lastErr = `${model} ${res.status}`;
      const ra = Number(res.headers.get("retry-after") || "0");
      // first pass: jump straight to the next model; second pass: wait a little
      if (attempt >= pool.length - 1) await sleep(Math.min(Math.max(ra, 2), 15) * 1000);
      continue;
    }
    const json = await res.json();
    if (!res.ok) {
      lastErr = `${model} ${res.status} ${JSON.stringify(json).slice(0, 200)}`;
      continue;
    }
    const text: string = json.choices?.[0]?.message?.content ?? "";
    try {
      return { data: JSON.parse(text) as T, model };
    } catch {
      const m = text.match(/\{[\s\S]*\}/);
      if (m) {
        try {
          return { data: JSON.parse(m[0]) as T, model };
        } catch {}
      }
      lastErr = `${model} returned invalid JSON`;
    }
  }
  throw new Error(`LLM failed: ${lastErr} (last tried ${lastModel})`);
}
