// Founder email finder + verifier. Zero paid APIs:
//   1. candidates from common startup patterns (first@, first.last@, …) on the company domain
//   2. DNS MX lookup: no MX = domain can't receive mail
//   3. SMTP RCPT TO probe: ask the mail server whether the mailbox exists, then QUIT.
//      Nothing is ever sent (we stop before DATA). Null sender, one connection per domain.
//   4. catch-all check: probe a random address first; if that's "accepted" too, the server
//      accepts everything and RCPT can't tell us anything -> fall back to the pattern prior.
// Output: data/emails.private.json (gitignored)  { founderId: { email, confidence, method, candidates } },
// then data/emails.json, the masked + hashed copy that is committed (scripts/protect-emails.ts).
// Needs outbound port 25 (blocked on many ISPs/clouds; run from a small VPS if so).
import { promises as dns } from "node:dns";
import net from "node:net";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { protect } from "./protect-emails.ts";

type Founder = { id: number; name: string; company_slug: string };
type Company = { slug: string; domain: string; email_domain?: string };
type Guess = { email: string | null; confidence: "verified" | "catch-all" | "pattern" | "none"; method: string; candidates: string[] };

const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const curated = read("curated.json");
const founders: Founder[] = [...read("founders.json"), ...curated.founders];
const companies = new Map(([...read("startups.json"), ...curated.companies] as Company[]).map((c) => [c.slug, c]));

export function candidates(name: string, domain: string): string[] {
  const parts = name.toLowerCase().normalize("NFKD").replace(/[^a-z ]/g, "").split(" ").filter((p) => p.length > 1);
  const [f, l] = [parts[0], parts.at(-1)];
  if (!f) return [];
  const local = l && l !== f
    ? [f, `${f}.${l}`, `${f}${l}`, `${f[0]}${l}`, `${f}${l[0]}`, `${f}_${l}`, `${f[0]}.${l}`, l]
    : [f];
  return local.map((x) => `${x}@${domain}`);
}

/** One SMTP session: returns RCPT code per address (250 = exists, 550 = no), or null if unreachable. */
function probe(mx: string, addrs: string[]): Promise<Map<string, number> | null> {
  return new Promise((resolve) => {
    const out = new Map<string, number>();
    const steps = ["EHLO verifier.local", "MAIL FROM:<>", ...addrs.map((a) => `RCPT TO:<${a}>`), "QUIT"];
    let i = -1, buf = "";
    const sock = net.connect(25, mx);
    const done = (v: Map<string, number> | null) => { sock.destroy(); resolve(v); };
    const partial = () => done(out.size === addrs.length ? out : null); // incomplete session = unknown, not "rejected"
    sock.setTimeout(12_000, partial);
    sock.on("error", () => done(null));
    sock.on("close", partial); // server hung up without an error
    sock.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split("\r\n"); buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!/^\d{3} /.test(line)) continue; // wait for the last line of multi-line replies
        const code = Number(line.slice(0, 3));
        if (i >= 0 && steps[i].startsWith("RCPT")) out.set(addrs[i - 2], code);
        if (i === -1 && code !== 220) return done(null);
        if (i >= 0 && steps[i].startsWith("MAIL") && code >= 400) return done(null);
        if (++i >= steps.length) return done(out);
        sock.write(steps[i] + "\r\n");
      }
    });
  });
}

async function find(f: Founder): Promise<Guess> {
  const c = companies.get(f.company_slug);
  const domain = c?.email_domain || c?.domain;
  if (!domain) return { email: null, confidence: "none", method: "no company domain", candidates: [] };
  const cands = candidates(f.name, domain);
  const mx = await dns.resolveMx(domain).catch(() => dns.resolveMx(domain)).catch(() => []); // one retry: lookups flake under load
  if (!mx.length) return { email: null, confidence: "none", method: `no MX record for ${domain}`, candidates: cands };
  const host = mx.sort((a, b) => a.priority - b.priority)[0].exchange;
  const junk = `zz-${Math.random().toString(36).slice(2, 10)}@${domain}`;
  const res = await probe(host, [junk, ...cands]);
  const prior = { email: cands[0], candidates: cands }; // first@ is the most common founder address at startups
  if (!res) return { ...prior, confidence: "pattern", method: `MX ${host}, SMTP probe refused/timed out: pattern guess` };
  if (res.get(junk) === 250) return { ...prior, confidence: "catch-all", method: `MX ${host} accepts any address (catch-all): pattern guess` };
  const hit = cands.find((c) => res.get(c) === 250);
  if (hit) return { email: hit, candidates: cands, confidence: "verified", method: `MX ${host} confirmed mailbox via RCPT (250)` };
  return { ...prior, email: null, confidence: "none", method: `MX ${host} rejected all ${cands.length} patterns` };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Re-probe only founders we have no result for (pass --all to redo everyone).
  const out: Record<number, Guess> = process.argv.includes("--all") || !existsSync(new URL("../data/emails.private.json", import.meta.url)) ? {} : read("emails.private.json");
  const byDomain = new Map<string, Founder[]>();
  for (const f of founders.filter((f) => !out[f.id])) byDomain.set(f.company_slug, [...(byDomain.get(f.company_slug) ?? []), f]);
  // Domains in parallel (4 at a time), founders within a domain sequentially: polite to each mail server.
  const queue = [...byDomain.values()];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let fs = queue.shift(); fs; fs = queue.shift())
      for (const f of fs) { out[f.id] = await find(f); console.log(`${f.name.padEnd(24)} ${out[f.id].confidence.padEnd(9)} ${out[f.id].email ?? "-"}  (${out[f.id].method})`); }
  }));
  writeFileSync(new URL("../data/emails.private.json", import.meta.url), JSON.stringify(out, null, 1));
  protect();
  const n = (c: string) => Object.values(out).filter((g) => g.confidence === c).length;
  console.log(`\n${Object.keys(out).length} founders: verified ${n("verified")}, catch-all ${n("catch-all")}, pattern-only ${n("pattern")}, not found ${n("none")}`);
}
