// data/startups.json + data/curated.json -> data/startups.csv, a table GitHub renders and searches.
// Public company facts only: no founder emails.
import { readFileSync, writeFileSync } from "node:fs";
import { cityOf } from "../lib/cities.ts";
import { sizeBand, SIZE_LABEL, type Company, type Founder } from "../lib/match.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const curated = read("curated.json") as { companies: Company[]; founders: Founder[] };
const companies: Company[] = [...read("startups.json"), ...curated.companies];
const founders: Founder[] = [...read("founders.json"), ...curated.founders];

const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const head = ["name", "website", "city", "sectors", "team_size", "size", "hiring", "source", "founders_listed", "one_liner"];
const rows = companies.map((c) => [
  c.name, c.website, cityOf(c.location) ?? c.location, c.tags.join("; "), c.team_size || "", SIZE_LABEL[sizeBand(c.team_size)],
  c.hiring ? "yes" : "no", c.batch && c.batch !== "Hand-picked" ? `YC ${c.batch}` : "Hand-picked", founders.filter((f) => f.company_slug === c.slug).length, c.one_liner,
]);
writeFileSync(new URL("../data/startups.csv", import.meta.url), [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n");
console.log(`data/startups.csv: ${rows.length} startups`);
