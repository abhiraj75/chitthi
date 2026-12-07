// Ranking: weighted overlap between the user and each founder/company.
// Deterministic + explainable: every point comes with a human-readable reason,
// and the email writer may only use these reasons (keeps emails true).
// ponytail: keyword overlap, upgrade to embeddings (ollama nomic-embed-text) if ranking feels shallow.

export type Profile = {
  name: string; email: string; role: string; about: string;
  education: string[]; companies: string[]; skills: string[]; interests: string[];
  stage: "any" | "early" | "growth" | "large";
  extras?: string; // "outside work" answer from onboarding, used for extraction + emails
  projects?: Project[]; // from the CV or added by hand; optional, so a pasted About works as before
};
/** Something the user built. `link` is "" or an http(s) URL that appears in their CV (lib/projects.ts). */
export type Project = { name: string; about: string; link: string; tags: string[] };

/** Size band from a *stated* headcount only; 0 means no source gave a number. */
export type Size = "early" | "growth" | "large" | "unknown";
export const sizeBand = (n: number): Size => (!n ? "unknown" : n < 50 ? "early" : n < 500 ? "growth" : "large");
export const SIZE_LABEL: Record<Size, string> = { early: "Early (under 50)", growth: "Growth (50–499)", large: "Large (500+)", unknown: "Size unknown" };
// Large companies are kept but ranked lower: their founders get many cold emails. A shared college or
// employer (+3 each) still lifts them to the top. ponytail: flat penalty, learn it from reply rates later.
export const LARGE_PENALTY = 2;

export type Company = {
  slug: string; name: string; website: string; domain: string; one_liner: string; description: string;
  location: string; batch: string; team_size: number; stage: string; tags: string[]; hiring: boolean;
  yc_url: string; logo: string; email_domain?: string; source?: string;
};

export type Founder = {
  id: number; company_slug: string; name: string; title: string; bio: string;
  education: string[]; companies: string[]; source: string; profile?: string;
};

export type Person = Founder & { company: Company };
export type Match = { score: number; reasons: string[] };

const ALIASES: [RegExp, string][] = [
  [/indian institute of information technology/g, "iiit"],
  [/indian institute of technology/g, "iit"],
  [/birla institute of technology and science/g, "bits"],
  [/birla institute of technology/g, "bit"],
  [/indian school of business/g, "isb"],
  [/carnegie mellon( university)?/g, "cmu"],
  [/\b(university|college|of|the|inc|ltd|pvt|labs?|technologies|and|&|,|\.|-)\b/g, " "],
];

export function norm(s: string): string {
  let t = s.toLowerCase();
  for (const [re, to] of ALIASES) t = t.replace(re, to);
  return t.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Same thing if one normalized name contains the other as whole words ("iit bombay" ~ "iit bombay cse"). */
export function same(a: string, b: string): boolean {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return (` ${long} `).includes(` ${short} `);
}

const hit = (list: string[], v: string) => list.find((x) => same(x, v));
// Colleges are stricter: "University of Delhi" normalises to just "delhi", which would sit inside
// "Air Force Bal Bharati School, New Delhi". A name that's one word after normalising must match exactly.
const sameCollege = (a: string, b: string) => { const x = norm(a), y = norm(b); return x.includes(" ") && y.includes(" ") ? same(a, b) : x === y; };

export function score(p: Profile, f: Person): Match {
  const c = f.company;
  const first = f.name.split(" ")[0];
  const reasons: string[] = [];
  let s = 0;

  for (const e of f.education) if (p.education.some((x) => sameCollege(x, e))) { s += 3; reasons.push(`You and ${first} both studied at ${e}`); }
  for (const co of f.companies) if (hit(p.companies, co)) { s += 3; reasons.push(`You both worked at ${co}`); }
  if (hit(p.companies, c.name)) { s += 3; reasons.push(`You've worked at ${c.name} before`); }

  const text = `${c.one_liner} ${c.description} ${f.bio}`;
  const sectors = p.interests.filter((i) => c.tags.some((t) => same(t, i)) || same(text, i));
  if (sectors.length) { s += 2 * sectors.length; reasons.push(`${c.name} works in ${sectors.join(", ")}, which you're interested in`); }

  const skills = p.skills.filter((k) => c.tags.some((t) => same(t, k)) || same(text, k));
  if (skills.length) { s += skills.length; reasons.push(`Your ${skills.slice(0, 3).join(", ")} experience fits what they build`); }

  const band = sizeBand(c.team_size);
  if (p.stage !== "any" && band === p.stage) {
    s += 1; reasons.push(`${band === "early" ? "Early-stage" : band === "growth" ? "Growth-stage" : "Large"} team (${c.team_size}${band === "large" ? "+" : ""} people), as you prefer`);
  }
  const proj = bestProject(p.projects ?? [], c, text);
  if (proj) { s += 1; reasons.push(`Your project ${proj.project.name} is in ${proj.tag}, like ${c.name}`); }

  if (band === "large" && p.stage !== "large") s -= LARGE_PENALTY; // not a reason: reasons feed the email
  if (c.hiring) { s += 1; reasons.push(`${c.name} is hiring right now`); }

  return { score: s, reasons };
}

/** The project closest to this company's field: most tags shared with its sectors or one-liner. */
export function bestProject(projects: Project[], c: Company, text = `${c.one_liner} ${c.description}`) {
  let best: { project: Project; tag: string; n: number } | null = null;
  for (const project of projects) {
    const tags = project.tags.filter((t) => c.tags.some((ct) => same(ct, t)) || same(text, t));
    if (tags.length && tags.length > (best?.n ?? 0)) best = { project, tag: tags[0], n: tags.length };
  }
  return best;
}

export function rank(p: Profile, people: Person[]) {
  return people
    .map((f) => ({ ...f, match: score(p, f) }))
    .sort((a, b) => b.match.score - a.match.score || b.company.team_size - a.company.team_size);
}
