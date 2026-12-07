// Projects from the CV. The model proposes them; these rules decide what's kept. Links are the risky
// part, so only http(s) URLs survive, and only ones that actually appear in the CV (its text or its
// hidden PDF links). Nothing the model invents can reach an email.
import { same, type Project } from "./match.ts";

/** An http(s) URL, normalised, or "" (rejects javascript:, data: and anything unparseable). */
export function safeLink(s: unknown): string {
  try {
    const u = new URL(String(s ?? "").trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

// URLs as CVs write them: with or without https://, e.g. github.com/riya/paysplit or riya.dev.
// Not after "@" (that's an email), and no "tech" ending (B.Tech).
const URL_RE = /(?<![@\w./-])(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|io|dev|app|in|me|ai|org|net|co|xyz|site|so)\b(?:\/[^\s<>"'()[\],;]*)?/gi;
const withScheme = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`).replace(/[.]+$/, "");
export const linksIn = (text: string) => [...new Set((text.match(URL_RE) ?? []).map((u) => safeLink(withScheme(u))).filter(Boolean))];

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
// CVs describe projects in plain words ("a UPI bill-splitting app"), not sector names, so common words
// also count for the sector they belong to. Only sectors present in the vocabulary are ever added.
const HINTS: [RegExp, string[]][] = [
  [/\b(upi|payments?|pay|wallets?|bills?|billing|checkout|invoic\w*|splitwise)\b/i, ["Payments", "Fintech"]],
  [/\b(bank\w*|lending|loans?|credit|invest\w*|trading|stocks?|insurance|expenses?|budget\w*|finance)\b/i, ["Fintech"]],
  [/\b(health\w*|medical|doctors?|hospitals?|patients?|clinics?|fitness|diagnos\w*)\b/i, ["Healthcare"]],
  [/\b(students?|study|(?<!machine )learning|courses?|exams?|syllab\w*|tutor\w*|quiz\w*)\b/i, ["Education"]],
  [/\b(llms?|gpt|chatbot|ml|machine learning|neural|rag|agents?)\b/i, ["AI"]],
  [/\b(cli|sdk|api|library|devtools?|open[- ]source|compiler|vs ?code)\b/i, ["Developer Tools"]],
  [/\b(shop\w*|cart|e-?commerce|stores?|orders?|delivery)\b/i, ["E-commerce"]],
];
export const tagProject = (p: Project, vocab: string[]): Project => {
  const text = `${p.name} ${p.about}`, has = new Set(vocab.map((v) => v.toLowerCase()));
  const hinted = HINTS.filter(([re]) => re.test(text)).flatMap(([, tags]) => tags).filter((t) => has.has(t.toLowerCase()));
  return { ...p, tags: [...new Set([...hinted, ...vocab.filter((v) => same(text, v))])] };
};

const words = (s: string) => s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];

/**
 * Keeps at most 8 projects that are really in the CV: the name must appear in its text (a small model
 * may otherwise echo the prompt or invent one), the description is kept only if its words come from the
 * CV, and a link only if it's one of the CV's own, else one named after the project.
 */
export function cleanProjects(raw: unknown, cvText: string, cvLinks: string[], vocab: string[]): Project[] {
  const known = [...new Set(cvLinks.map(safeLink).filter(Boolean))];
  const cvSlug = slug(cvText), cvWords = new Set(words(cvText));
  const fromCv = (about: string) => { const w = words(about); return w.length > 0 && w.filter((x) => cvWords.has(x)).length / w.length >= 0.7; };
  const named = (name: string) => {
    const n = slug(name);
    return n.length < 4 ? "" : known.find((u) => { const x = new URL(u); return slug(x.hostname + x.pathname).includes(n); }) ?? "";
  };
  const out: Project[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const name = String(r?.name ?? "").trim().slice(0, 60);
    if (slug(name).length < 2 || !cvSlug.includes(slug(name)) || out.some((p) => slug(p.name) === slug(name))) continue;
    const given = safeLink(r?.link);
    const said = String(r?.about ?? "").trim().replace(/[.\s]+$/, "").slice(0, 120);
    const about = fromCv(said) ? said : "";
    out.push(tagProject({ name, about, link: known.includes(given) ? given : named(name), tags: [] }, vocab));
    if (out.length === 8) break;
  }
  return out;
}

/** One editable line: "Name: what it is https://link". Used by onboarding's Add box and Settings. */
export function parseProject(line: string, vocab: string[]): Project | null {
  const link = linksIn(line)[0] ?? "";
  const [name, ...about] = line.replace(URL_RE, "").trim().replace(/[\s:,-]+$/, "").split(":");
  if (!name.trim()) return null;
  return tagProject({ name: name.trim().slice(0, 60), about: about.join(":").trim().replace(/[.\s]+$/, "").slice(0, 120), link, tags: [] }, vocab);
}
export const formatProject = (p: Project) => [p.about ? `${p.name}: ${p.about}` : p.name, p.link].filter(Boolean).join(" ");

/** Existing projects first; new ones added unless the name is already there. */
export const mergeProjects = (a: Project[], b: Project[]) => [...a, ...b.filter((x) => !a.some((y) => slug(y.name) === slug(x.name)))];
