// Local open-source model via Ollama. Returns null when Ollama isn't reachable,
// so every caller has a rule-based fallback and the app works without a model.
const URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
export const MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5:3b";

export async function llm(prompt: string, json = false): Promise<string | null> {
  try {
    const r = await fetch(`${URL}/api/generate`, {
      method: "POST",
      body: JSON.stringify({ model: MODEL, prompt, stream: false, think: false, format: json ? "json" : undefined, options: { temperature: 0.3 } }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!r.ok) return null;
    return (await r.json()).response ?? null;
  } catch {
    return null;
  }
}

export async function llmJson<T>(prompt: string): Promise<T | null> {
  const out = await llm(prompt, true);
  try { return out ? (JSON.parse(out) as T) : null; } catch { return null; }
}
