// The model behind CV reading and drafting. Returns null when no model answers, so every caller has
// a rule-based fallback and the app works with no model at all.
//   Default: a local open-source model via Ollama. No key, nothing leaves your machine.
//   Optional: any OpenAI-compatible API (Groq, Gemini, Cerebras, ...) when LLM_API_KEY is set. Used by the
//   hosted demo, whose free server can't fit a local model. The key lives in the host's settings, never the repo.
import { currentWorkspace } from "./workspace.ts";

const OLLAMA = process.env.OLLAMA_URL ?? "http://localhost:11434";
const API = process.env.LLM_API_URL ?? "https://api.groq.com/openai/v1";

async function ask(prompt: string, json: boolean): Promise<string | null> {
  const key = process.env.LLM_API_KEY;
  const r = key
    ? await fetch(`${API}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: process.env.LLM_MODEL ?? "openai/gpt-oss-20b", temperature: 0.3,
          messages: [{ role: "user", content: prompt }], response_format: json ? { type: "json_object" } : undefined,
        }),
        signal: AbortSignal.timeout(60_000),
      })
    : await fetch(`${OLLAMA}/api/generate`, {
        method: "POST",
        body: JSON.stringify({ model: process.env.OLLAMA_MODEL ?? "qwen2.5:3b", prompt, stream: false, think: false, format: json ? "json" : undefined, options: { temperature: 0.3 } }),
        signal: AbortSignal.timeout(90_000),
      });
  if (!r.ok) {
    // Status and error code only, never the body: it could echo the prompt, which holds CV text.
    const code = await r.json().then((b) => b?.error?.code ?? b?.error?.type ?? "", () => "");
    console.warn(`model call failed: ${r.status} ${code}`);
    return null;
  }
  const d = await r.json();
  return (key ? d.choices?.[0]?.message?.content : d.response) ?? null;
}

// A free API key on a public URL is easy to drain, so with a key set, calls are capped per day: per
// workspace and in total. Over a cap, llm() returns null and the rules and templates take over.
// ponytail: counters live in memory and reset on restart; persist them if abuse is ever real.
const PER_WORKSPACE = Number(process.env.LLM_WORKSPACE_CAP ?? 40), TOTAL = Number(process.env.LLM_DAILY_CAP ?? 1000);
const g = globalThis as unknown as { llmUse?: { day: string; n: Map<string, number> } };
export function allowCall(ws = currentWorkspace() ?? "local", day = new Date().toISOString().slice(0, 10)) {
  if (g.llmUse?.day !== day) g.llmUse = { day, n: new Map() };
  const n = g.llmUse.n, mine = n.get(ws) ?? 0, all = n.get("*") ?? 0;
  if (mine >= PER_WORKSPACE || all >= TOTAL) return false;
  n.set(ws, mine + 1).set("*", all + 1);
  return true;
}

export async function llm(prompt: string, json = false): Promise<string | null> {
  if (process.env.LLM_API_KEY && !allowCall()) return null;
  try { return await ask(prompt, json); } catch (e) { console.warn("model call failed:", e instanceof Error ? e.message : e); return null; }
}

export async function llmJson<T>(prompt: string): Promise<T | null> {
  const out = await llm(prompt, true);
  try { return out ? (JSON.parse(out) as T) : null; } catch { return null; }
}
