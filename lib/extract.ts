// CV text -> the facts matching runs on. LLM first; if Ollama is down, a vocabulary
// fallback: we only need facts that can overlap with founders, so we look for exactly
// the colleges, companies and sectors present in our own database. The user edits the result.
import { extractText, getDocumentProxy } from "unpdf";
import { llmJson } from "./llm";
import { same, type Profile } from "./match";
import { companies, founders } from "./db";

type Facts = Pick<Profile, "name" | "email" | "education" | "companies" | "skills" | "interests">;

export async function pdfText(file: File): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  return (await extractText(pdf, { mergePages: true })).text;
}

const SKILLS = ["TypeScript", "JavaScript", "Python", "Go", "Rust", "Java", "C++", "React", "Next.js", "Node.js", "SQL",
  "PostgreSQL", "MongoDB", "AWS", "Docker", "Kubernetes", "Machine Learning", "Deep Learning", "NLP", "LLM", "AI",
  "Computer Vision", "Data Science", "Android", "iOS", "Flutter", "Figma", "Product Management", "Growth", "Sales"];

const uniq = (xs: string[]) => [...new Map(xs.filter(Boolean).map((x) => [x.toLowerCase(), x.trim()])).values()];
const mentions = (text: string, vocab: string[]) => uniq(vocab.filter((v) => same(text, v)));

export function fallbackFacts(text: string): Facts {
  const fs = founders(), cs = companies();
  const colleges = [...fs.flatMap((f) => f.education), ...(text.match(/\b(IIT|IIIT|NIT|BITS|IIM)[ ,-]+[A-Z][a-z]+/g) ?? [])];
  const orgs = [...fs.flatMap((f) => f.companies), ...cs.map((c) => c.name).filter((n) => n.length > 3)];
  const generic = new Set(["india", "b2b", "consumer", "b2c", "saas", "marketplace"]); // match every company, so they say nothing
  const sectors = uniq(cs.flatMap((c) => c.tags)).filter((t) => !generic.has(t.toLowerCase()));
  return {
    name: text.split("\n").map((l) => l.trim()).find((l) => /^[A-Z][a-zA-Z.]+( [A-Z][a-zA-Z.]+){1,3}$/.test(l)) ?? "",
    email: text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? "",
    education: mentions(text, colleges),
    companies: mentions(text, orgs),
    skills: mentions(text, SKILLS),
    // "Education" is also a heading in nearly every CV, so that sector needs an actual EdTech mention.
    interests: uniq([...mentions(text, sectors.filter((t) => t.toLowerCase() !== "education")), ...(/\bed-?tech\b/i.test(text) ? ["Education"] : [])]),
  };
}

export async function extractFacts(text: string): Promise<Facts & { via: "llm" | "rules" }> {
  const rules = fallbackFacts(text);
  const ai = await llmJson<Partial<Facts>>(`Extract facts from this CV. Reply with JSON only:
{"name": string, "email": string, "education": [institution names], "companies": [employers incl. internships],
 "skills": [technical/professional skills, max 12], "interests": [industries/sectors the person cares about, max 6]}
Only include what the CV states. CV:
"""${text.slice(0, 12000)}"""`);
  if (!ai) return { ...rules, via: "rules" };
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    name: String(ai.name || rules.name), email: String(ai.email || rules.email),
    education: uniq([...arr(ai.education), ...rules.education]),
    companies: uniq([...arr(ai.companies), ...rules.companies]),
    skills: uniq([...arr(ai.skills), ...rules.skills]),
    interests: uniq([...arr(ai.interests), ...rules.interests]),
    via: "llm",
  };
}
