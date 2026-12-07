import Link from "next/link";
import { allContacts, allMeetings, people, person, type Meeting } from "@/lib/db";
import { istDay } from "@/lib/schedule";
import { addMeetingAction, draftThankYouAction, updateMeetingAction } from "../../actions";
import { Celebrate, Submit } from "@/app/_components/client";
import { Avatar, Flash, ist, one, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Meetings" };
const STATUS = { confirmed: "Confirmed", completed: "Completed", no_show: "No-show", cancelled: "Cancelled" } as const;
const TONE = { confirmed: "chip-ink", completed: "chip-ok", no_show: "chip-warn", cancelled: "chip text-muted" } as const;

async function Meetings({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const all = allMeetings(), now = new Date().toISOString();
  const upcoming = all.filter((m) => m.starts_at >= now && m.status === "confirmed");
  const past = all.filter((m) => !upcoming.includes(m)).reverse();
  const inPipeline = new Set(allContacts().map((c) => c.founder_id));
  const choices = people().sort((a, b) => Number(inPipeline.has(b.id)) - Number(inPipeline.has(a.id)) || a.name.localeCompare(b.name));

  const month = /^\d{4}-\d{2}$/.test(one(sp.month)) ? one(sp.month) : istDay(new Date()).slice(0, 7);
  const [y, mo] = month.split("-").map(Number);
  const shift = (d: number) => { const t = new Date(Date.UTC(y, mo - 1 + d, 1)); return t.toISOString().slice(0, 7); };
  const firstDow = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const byDay = new Map<string, Meeting[]>();
  for (const m of all) { const k = istDay(new Date(m.starts_at)); byDay.set(k, [...(byDay.get(k) ?? []), m]); }
  const today = istDay(new Date());

  return (
    <>
      <PageHead title="Meetings" lede="Coffee chats you've booked. Add them to your calendar, and send a thank-you after." />
      <Flash sp={sp} ok={{ added: "Meeting added. The person moved to Meeting in your pipeline." }} />
      {sp.added && <Celebrate />}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section>
            <h2 className="display mb-3 text-2xl">Upcoming</h2>
            {upcoming.length ? <ul className="space-y-2">{upcoming.map((m) => <Row key={m.id} m={m} />)}</ul>
              : <p className="panel px-4 py-6 text-sm text-ink-soft">No meetings coming up. When a founder says yes, log the meeting here.</p>}
          </section>
          {past.length > 0 && (
            <section>
              <h2 className="display mb-3 text-2xl">Past and cancelled</h2>
              <ul className="space-y-2">{past.map((m) => <Row key={m.id} m={m} />)}</ul>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className="panel p-4" aria-label="Month">
            <div className="mb-2 flex items-center justify-between">
              <Link href={`/meetings?month=${shift(-1)}`} className="btn-quiet" aria-label="Previous month">‹</Link>
              <h2 className="text-sm font-semibold">{new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
              <Link href={`/meetings?month=${shift(1)}`} className="btn-quiet" aria-label="Next month">›</Link>
            </div>
            <div className="grid grid-cols-7 gap-px text-center text-xs">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i} className="pb-1 text-muted">{d}</div>)}
              {Array.from({ length: firstDow }, (_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: days }, (_, i) => {
                const k = `${month}-${String(i + 1).padStart(2, "0")}`, ms = byDay.get(k) ?? [];
                return (
                  <div key={k} title={ms.map((m) => person(m.founder_id)?.name).join(", ")}
                    className={`h-8 rounded leading-8 ${k === today ? "ring-1 ring-ink" : ""} ${ms.length ? "border-2 border-aubergine bg-rani font-bold text-white" : "text-ink-soft"}`}>
                    {i + 1}
                  </div>
                );
              })}
            </div>
          </section>

          <form id="add" action={addMeetingAction} className="letter space-y-3 p-5">
            <h2 className="display text-2xl">Log a meeting</h2>
            <div><label className="label" htmlFor="founder_id">With</label>
              <select id="founder_id" name="founder_id" required defaultValue={one(sp.with)} className="input">
                <option value="" disabled>Choose a person</option>
                {choices.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.company.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="starts_at">When (IST)</label><input id="starts_at" name="starts_at" type="datetime-local" required className="input" /></div>
            <div><label className="label" htmlFor="notes">Notes</label><input id="notes" name="notes" placeholder="Google Meet link, what to prepare" className="input" /></div>
            <Submit pending="Adding…">Add meeting</Submit>
          </form>
        </div>
      </div>
    </>
  );
}

function Row({ m }: { m: Meeting }) {
  const p = person(m.founder_id);
  if (!p) return null;
  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={p.name} logo={p.company.logo} size={36} />
        <Link href={`/people/${p.id}`} className="flex-1 hover:underline"><span className="block font-bold">{p.name}</span><span className="block text-xs text-muted">{p.company.name}</span></Link>
        <span className="text-sm font-semibold tabular-nums">{ist(m.starts_at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} IST</span>
        <span className={TONE[m.status]}>{STATUS[m.status]}</span>
      </div>
      <form action={updateMeetingAction} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={m.id} />
        <label className="sr-only" htmlFor={`st${m.id}`}>Status</label>
        <select id={`st${m.id}`} name="status" defaultValue={m.status} className="input w-36 py-1.5">
          {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="sr-only" htmlFor={`n${m.id}`}>Notes</label>
        <input id={`n${m.id}`} name="notes" defaultValue={m.notes} placeholder="Notes" className="input min-w-40 flex-1 py-1.5" />
        <Submit className="btn-ghost py-1.5" pending="…">Save</Submit>
        <a href={`/api/meetings/${m.id}/ics`} className="btn-quiet">Add to calendar</a>
      </form>
      {m.status === "completed" && (
        <form action={draftThankYouAction} className="mt-2"><input type="hidden" name="id" value={p.id} /><Submit className="btn-ghost" pending="Drafting…">Draft a thank-you</Submit></form>
      )}
    </li>
  );
}

export default scoped(Meetings);
