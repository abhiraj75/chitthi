// CV text -> the facts matching runs on. LLM first; if Ollama is down, a vocabulary
// fallback: we only need facts that can overlap with founders, so we look for exactly
// the colleges, companies and sectors present in our own database. The user edits the result.
import { extractLinks, extractText, getDocumentProxy } from "unpdf";
import { llmJson } from "./llm";
import { norm, same, type Profile, type Project } from "./match";
import { companies, founders } from "./db";
import { cleanProjects, linksIn, slug } from "./projects";

type Facts = Pick<Profile, "name" | "email" | "education" | "companies" | "skills" | "interests"> & { projects: Project[] };

/** The CV's text, plus the links hidden behind words like "GitHub" (PDF link annotations). */
export async function pdfText(file: File): Promise<{ text: string; links: string[] }> {
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  const links = await extractLinks(pdf).then((r) => r.links.flat(), () => []);
  return { text, links };
}

const SKILLS = ["TypeScript", "JavaScript", "Python", "Go", "Rust", "Java", "C++", "React", "Next.js", "Node.js", "SQL",
  "PostgreSQL", "MongoDB", "AWS", "Docker", "Kubernetes", "Machine Learning", "Deep Learning", "NLP", "LLM", "AI",
  "Computer Vision", "Data Science", "Android", "iOS", "Flutter", "Figma", "Product Management", "Growth", "Sales"];

const uniq = (xs: string[]) => [...new Map(xs.filter(Boolean).map((x) => [x.toLowerCase(), x.trim()])).values()];
const mentions = (text: string, vocab: string[]) => uniq(vocab.filter((v) => same(text, v)));

const GENERIC = new Set(["india", "b2b", "consumer", "b2c", "saas", "marketplace"]); // match every company, so they say nothing
const sectorList = () => uniq(companies().flatMap((c) => c.tags)).filter((t) => !GENERIC.has(t.toLowerCase()));
/** Words a project is tagged with, sectors first: they're what links a project to a company. */
export const projectVocab = () => [...sectorList(), ...SKILLS];

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

export function fallbackFacts(text: string): Facts {
  const fs = founders(), cs = companies();
  const colleges = [...fs.flatMap((f) => f.education), ...(text.match(/\b(IIT|IIIT|NIT|BITS|IIM)[ ,-]+[A-Z][a-z]+/g) ?? [])];
  const orgs = [...fs.flatMap((f) => f.companies), ...cs.map((c) => c.name).filter((n) => n.length > 3)];
  const sectors = sectorList();
  return {
    name: text.split("\n").map((l) => l.trim()).find((l) => /^[A-Z][a-zA-Z.]+( [A-Z][a-zA-Z.]+){1,3}$/.test(l)) ?? "",
    email: text.match(EMAIL)?.[0] ?? "",
    // "University of Delhi" normalises to "delhi", which sits inside "IIT Delhi": a one-word name must be there in full.
    education: mentions(text, colleges).filter((c) => norm(c).includes(" ") || slug(text).includes(slug(c))),
    companies: mentions(text, orgs),
    skills: mentions(text, SKILLS),
    // "Education" is also a heading in nearly every CV, so that sector needs an actual EdTech mention.
    interests: uniq([...mentions(text, sectors.filter((t) => t.toLowerCase() !== "education")), ...(/\bed-?tech\b/i.test(text) ? ["Education"] : [])]),
    projects: [], // a CV's projects need the model to read; without one, they're added by hand
  };
}

export async function extractFacts(text: string, pdfLinks: string[] = []): Promise<Facts & { via: "llm" | "rules" }> {
  const rules = fallbackFacts(text);
  const links = [...new Set([...pdfLinks, ...linksIn(text)])];
  const ai = await llmJson<Partial<Facts> & { projects?: unknown }>(`Extract facts from this CV. Reply with JSON only:
{"name": string, "email": string, "education": [institution names], "companies": [employers incl. internships],
 "skills": [technical/professional skills, max 12], "interests": [industries/sectors the person cares about, max 6],
 "projects": [{"name": string, "about": "what it is, in the CV's own words, under 12 words, starting with a or an",
   "link": "its URL, copied exactly from the links listed below, or empty"}]}
Projects are things the person built (apps, libraries, research, side projects), not jobs; every one the CV lists, at most 8, [] if none.
Only include what the CV states.${links.length ? `\nLinks in the CV: ${links.slice(0, 20).join(" ")}` : ""}
CV:
"""${text.slice(0, 12000)}"""`);
  if (!ai) return { ...rules, via: "rules" };
  // Small models echo the schema ("string") or fill in facts; names, colleges and employers must be in the CV.
  const cv = slug(text), inCv = (x: string) => slug(x).length > 1 && cv.includes(slug(x));
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    // Only a real address: small models sometimes return the whole contact line, which the form then rejects.
    name: inCv(String(ai.name ?? "")) ? String(ai.name) : rules.name, email: String(ai.email ?? "").match(EMAIL)?.[0] || rules.email,
    education: uniq([...arr(ai.education).filter(inCv), ...rules.education]),
    companies: uniq([...arr(ai.companies).filter(inCv), ...rules.companies]),
    skills: uniq([...arr(ai.skills), ...rules.skills]),
    interests: uniq([...arr(ai.interests), ...rules.interests]),
    projects: cleanProjects(ai.projects, text, links, projectVocab()),
    via: "llm",
  };
}
