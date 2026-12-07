import Link from "next/link";
import { getSettings, messagesByStatus, person } from "@/lib/db";
import { describe, istDay, slots } from "@/lib/schedule";
import { scheduleApproved } from "../../../actions";
import { Submit } from "@/app/_components/client";
import { Empty, Flash, ist, one, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Schedule" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function Schedule({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const saved = getSettings(), preview = sp.preview === "1";
  const w = preview
    ? { days: ([] as string[]).concat(sp.days ?? []).map(Number), start: one(sp.start) || saved.start, end: one(sp.end) || saved.end, cap: Math.max(1, Number(one(sp.cap)) || saved.cap) }
    : saved;
  const approved = messagesByStatus("approved");
  const taken: Record<string, number> = {};
  for (const m of messagesByStatus("scheduled")) taken[istDay(new Date(m.scheduled_at!))] = (taken[istDay(new Date(m.scheduled_at!))] ?? 0) + 1;
  const times = slots(approved.length, w, new Date(), taken);

  return (
    <>
      <Link href="/messages" className="btn-quiet -ml-2 mb-3">Back to messages</Link>
      <PageHead title="Schedule sending" lede="Emails go out evenly across the hours you pick, a few a day, like a person sending them. Times are IST." />
      <Flash sp={sp} />
      {!approved.length ? <Empty title="Nothing approved yet" href="/messages" cta="Review drafts">Approve drafts first, then schedule them here.</Empty> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <form className="panel space-y-5 p-5">
            <input type="hidden" name="preview" value="1" />
            <fieldset>
              <legend className="label">Days</legend>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d, i) => (
                  <label key={d} className="cursor-pointer rounded-lg border-2 border-aubergine bg-white px-3.5 py-1.5 text-sm font-bold shadow-[2px_2px_0_var(--color-aubergine)] has-checked:bg-rani has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-ink/40">
                    <input type="checkbox" name="days" value={i} defaultChecked={w.days.includes(i)} className="sr-only" />{d}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-3 gap-3">
              <div><label className="label" htmlFor="start">From</label><input id="start" name="start" type="time" defaultValue={w.start} className="input" /></div>
              <div><label className="label" htmlFor="end">Until</label><input id="end" name="end" type="time" defaultValue={w.end} className="input" /></div>
              <div><label className="label" htmlFor="cap">Per day, at most</label><input id="cap" name="cap" type="number" min={1} max={100} defaultValue={w.cap} className="input" /></div>
            </div>
            <p className="hint">Tuesday to Thursday mornings get the most replies. Keeping under 20 a day protects your sender reputation.</p>
            <div className="flex flex-wrap justify-between gap-2">
              <button className="btn-ghost">Update preview</button>
              <Submit formAction={scheduleApproved} className="btn-send" pending="Scheduling…" disabled={times.length < approved.length}>Schedule {approved.length} emails</Submit>
            </div>
          </form>

          <section className="letter p-5" aria-live="polite">
            <h2 className="display text-2xl">{times.length < approved.length ? "This window can't fit them" : describe(times)}</h2>
            {times.length < approved.length
              ? <p className="mt-1 text-sm text-post">Pick at least one day, and an end time after the start.</p>
              : <p className="mt-1 text-sm text-ink-soft">First at {ist(times[0].toISOString())}, last at {ist(times.at(-1)!.toISOString())}.</p>}
            <ol className="mt-4 space-y-1.5 text-sm">
              {approved.map((m, i) => (
                <li key={m.id} className="flex justify-between gap-3 border-b border-ink/10 pb-1.5">
                  <span>{person(m.founder_id)?.name}<span className="text-ink-soft">, {person(m.founder_id)?.company.name}</span></span>
                  <span className="tabular-nums text-ink-soft">{times[i] ? ist(times[i].toISOString(), { weekday: "short", hour: "numeric", minute: "2-digit" }) : ""}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}

export default scoped(Schedule);
