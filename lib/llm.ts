// The model behind CV reading and drafting. Returns null when no model answers, so every caller has
// a rule-based fallback and the app works with no model at all.
//   Default: a local open-source model via Ollama. No key, nothing leaves your machine.
//   Optional: any OpenAI-compatible API (Groq, Gemini, Cerebras, ...) when LLM_API_KEY is set. Used by the
//   hosted demo, whose free server can't fit a local model. The key lives in the host's settings, never the repo.
const OLLAMA = process.env.OLLAMA_URL ?? "http://localhost:11434";
const API = process.env.LLM_API_URL ?? "https://api.groq.com/openai/v1";

async function ask(prompt: string, json: boolean): Promise<string | null> {
  const key = process.env.LLM_API_KEY;
  const r = key
    ? await fetch(`${API}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: process.env.LLM_MODEL ?? "llama-3.1-8b-instant", temperature: 0.3,
          messages: [{ role: "user", content: prompt }], response_format: json ? { type: "json_object" } : undefined,
        }),
        signal: AbortSignal.timeout(60_000),
      })
    : await fetch(`${OLLAMA}/api/generate`, {
        method: "POST",
        body: JSON.stringify({ model: process.env.OLLAMA_MODEL ?? "qwen2.5:3b", prompt, stream: false, think: false, format: json ? "json" : undefined, options: { temperature: 0.3 } }),
        signal: AbortSignal.timeout(90_000),
      });
  if (!r.ok) return null;
  const d = await r.json();
  return (key ? d.choices?.[0]?.message?.content : d.response) ?? null;
}

export async function llm(prompt: string, json = false): Promise<string | null> {
  try { return await ask(prompt, json); } catch { return null; }
}

export async function llmJson<T>(prompt: string): Promise<T | null> {
  const out = await llm(prompt, true);
  try { return out ? (JSON.parse(out) as T) : null; } catch { return null; }
}
