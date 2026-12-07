import Link from "next/link";
import { allContacts, emailGuess, EMPTY, getProfile, people } from "@/lib/db";
import { rank, same, sizeBand } from "@/lib/match";
import { startBatch } from "../../actions";
import { BulkBar } from "@/app/_components/client";
import { Avatar, EmailBadge, Flash, one, PageHead, Reason, SizeBadge, StageBadge, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "People" };

async function People({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f = { q: one(sp.q), sector: one(sp.sector), size: one(sp.size), college: one(sp.college), verified: one(sp.verified), hiring: one(sp.hiring), fresh: one(sp.fresh) };
  const me = getProfile() ?? EMPTY;
  const stage = new Map(allContacts().map((c) => [c.founder_id, c.stage]));
  const all = rank(me, people());
  const sectors = [...new Set(all.flatMap((p) => p.company.tags))].sort();
  const has = (xs: string[], v: string) => xs.some((x) => same(x, v) || x.toLowerCase().includes(v.toLowerCase()));

  const rows = all.filter((p) =>
    (!f.q || has([p.name, p.title, p.company.name, p.company.one_liner, p.company.location, ...p.company.tags, ...p.education, ...p.companies], f.q)) &&
    (!f.sector || p.company.tags.includes(f.sector)) &&
    (!f.size || sizeBand(p.company.team_size) === f.size) &&
    (!f.college || has(p.education, f.college)) &&
    (!f.verified || emailGuess(p.id)?.confidence === "verified") &&
    (!f.hiring || p.company.hiring) &&
    (!f.fresh || !stage.has(p.id)));
  const here = `/people?${new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()}`;
  const filtered = Object.values(f).some(Boolean);

  return (
    <>
      <PageHead title="People" lede={`${all.length} founders of Indian startups, ranked by what you have in common with each.`} />
      <Flash sp={sp} />

      <form className="letter mb-5 flex flex-wrap items-end gap-3 p-4" role="search">
        <div className="min-w-56 flex-1"><label className="label" htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q} placeholder="Name, company, college, ex-employer" className="input" /></div>
        <div><label className="label" htmlFor="sector">Sector</label>
          <select id="sector" name="sector" defaultValue={f.sector} className="input w-44"><option value="">Any sector</option>{sectors.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div><label className="label" htmlFor="size">Size</label>
          <select id="size" name="size" defaultValue={f.size} className="input w-40">
            <option value="">Any size</option><option value="early">Early (under 50)</option><option value="growth">Growth (50–499)</option><option value="large">Large (500+)</option><option value="unknown">Size unknown</option>
          </select></div>
        <div><label className="label" htmlFor="college">College</label><input id="college" name="college" defaultValue={f.college} placeholder="IIT Delhi" className="input w-36" /></div>
        <fieldset className="flex items-center gap-3 pb-2 text-sm">
          {([["verified", "Verified email"], ["hiring", "Hiring"], ["fresh", "Not contacted"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-1.5"><input type="checkbox" name={k} value="1" defaultChecked={!!f[k]} className="accent-ink" />{l}</label>
          ))}
        </fieldset>
        <button className="btn-ghost">Apply</button>
        {filtered && <Link href="/people" className="btn-quiet">Clear</Link>}
      </form>

      <form id="bulk" action={startBatch}><input type="hidden" name="back" value={here} /></form>
      <div className="sticky top-0 z-10 -mx-2 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-b-xl bg-paper/95 px-2 py-2 backdrop-blur">
        <p className="text-sm text-ink-soft">{rows.length === all.length ? `Showing all ${all.length}` : `${rows.length} of ${all.length} match your filters`}</p>
        <BulkBar form="bulk" total={rows.length} />
      </div>

      <div className="panel overflow-x-auto overflow-y-hidden">
        <table className="ledger min-w-[960px]">
          <thead>
            <tr>
              <th className="w-8"><span className="sr-only">Select</span></th><th className="w-10 text-right">Rank</th><th>Person</th><th>Company</th>
              <th>Size</th><th>Connection</th><th>Email</th><th>Stage</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td><input type="checkbox" name="ids" value={p.id} form="bulk" aria-label={`Select ${p.name}`} className="mt-1 h-4 w-4 accent-ink" /></td>
                <td className="text-right" title={`Score ${p.match.score}`}><span className="display inline-grid h-8 min-w-8 place-items-center rounded-full border-2 border-aubergine bg-marigold px-1 pt-0.5 text-sm tabular-nums">{all.indexOf(p) + 1}</span></td>
                <td>
                  <Link href={`/people/${p.id}`} className="flex items-center gap-3 hover:underline">
                    <Avatar name={p.name} logo={p.company.logo} size={34} />
                    <span><span className="block font-bold whitespace-nowrap">{p.name}</span><span className="block text-xs text-muted">{p.title}</span></span>
                  </Link>
                </td>
                <td>
                  <span className="block">{p.company.name}</span>
                  <span className="block max-w-56 truncate text-xs text-muted" title={p.company.one_liner}>{p.company.one_liner}</span>
                </td>
                <td><SizeBadge n={p.company.team_size} /></td>
                <td className="max-w-72">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {p.match.reasons.slice(0, 1).map((r) => <Reason key={r} r={r} short />)}
                    {p.match.reasons.length > 1 && <span className="text-xs font-semibold text-muted">+{p.match.reasons.length - 1} more</span>}
                    {!p.match.reasons.length && <span className="text-sm text-muted">Nothing shared yet</span>}
                  </span>
                </td>
                <td><EmailBadge id={p.id} /></td>
                <td><StageBadge stage={stage.get(p.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="px-4 py-8 text-center text-sm text-ink-soft">No founders match these filters. <Link href="/people" className="underline">Clear filters</Link></p>}
      </div>
    </>
  );
}

export default scoped(People);
