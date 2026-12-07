import Link from "next/link";
import { allContacts, lastSent, person, STAGE_LABEL, STAGES, type Contact, type Stage } from "@/lib/db";
import { draftFollowUpAction, moveStage } from "../../actions";
import { Submit } from "@/app/_components/client";
import { ago, Avatar, daysSince, Empty, Flash, FOLLOW_UP_DAYS, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Pipeline" };

const COLUMNS: [string, Stage[], string][] = [
  ["Drafted", ["drafted", "approved"], "bg-sky text-aubergine"], ["Scheduled", ["scheduled"], "bg-marigold text-aubergine"],
  ["Sent", ["sent"], "bg-peacock text-white"], ["Replied", ["replied"], "bg-rani text-white"], ["Meeting", ["meeting"], "bg-parrot text-aubergine"],
  ["Done", ["done"], "bg-aubergine text-marigold"], ["Closed", ["no_reply", "not_interested"], "bg-[#d9cfd9] text-aubergine"],
];

async function Pipeline({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const contacts = allContacts();
  if (!contacts.length) return (
    <>
      <PageHead title="Pipeline" />
      <Empty title="No one in your pipeline yet" href="/people" cta="Choose people">Everyone you draft an email for appears here and moves along as you send, hear back and meet.</Empty>
    </>
  );
  return (
    <>
      <PageHead title="Pipeline" lede={`${contacts.length} people, from first draft to coffee chat. Sent emails with no reply after ${FOLLOW_UP_DAYS} days get a follow-up nudge.`} />
      <Flash sp={sp} />
      <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-4 md:-mx-9 md:px-9">
        {COLUMNS.map(([label, stages, tone]) => {
          const cards = contacts.filter((c) => stages.includes(c.stage));
          return (
            <section key={label} className="w-60 shrink-0" aria-label={label}>
              <h2 className={`mb-3 flex items-center justify-between rounded-lg border-2 border-aubergine px-3 py-1.5 shadow-[3px_3px_0_var(--color-aubergine)] ${tone}`}>
                <span className="display pt-0.5 text-lg">{label}</span><span className="text-sm font-bold tabular-nums">{cards.length}</span>
              </h2>
              <ul className="min-h-32 space-y-3 rounded-xl border-2 border-dashed border-aubergine/25 p-2">{cards.map((c) => <Card key={c.founder_id} c={c} />)}</ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Card({ c }: { c: Contact }) {
  const p = person(c.founder_id);
  if (!p) return null;
  const sent = c.stage === "sent" ? lastSent(p.id) : null;
  const due = sent?.sent_at && daysSince(sent.sent_at) >= FOLLOW_UP_DAYS;
  return (
    <li className="rounded-xl border-2 border-aubergine bg-white p-3 shadow-[3px_3px_0_var(--color-aubergine)]">
      <Link href={`/people/${p.id}`} className="flex items-center gap-2 hover:underline">
        <Avatar name={p.name} logo={p.company.logo} size={28} />
        <span className="min-w-0"><span className="block truncate text-sm font-bold">{p.name}</span><span className="block truncate text-xs text-muted">{p.company.name}</span></span>
      </Link>
      <p className="mt-2 text-xs text-muted">{c.stage === "approved" ? "Approved, not scheduled. " : ""}{c.stage === "not_interested" ? "Not interested. " : c.stage === "no_reply" ? "No reply. " : ""}Updated {ago(c.updated_at)}</p>
      {due && (
        <form action={draftFollowUpAction} className="mt-2">
          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value="/pipeline" />
          <Submit className="sticker s-marigold cursor-pointer text-xs" pending="Drafting…">Follow up: {Math.floor(daysSince(sent!.sent_at!))} days, no reply</Submit>
        </form>
      )}
      <form action={moveStage} className="mt-2 flex gap-1">
        <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value="/pipeline" />
        <label className="sr-only" htmlFor={`s${p.id}`}>Move {p.name} to</label>
        <select id={`s${p.id}`} name="stage" defaultValue={c.stage} className="input py-1 text-xs">
          {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
        </select>
        <Submit className="btn-ghost px-2 py-1 text-xs" pending="…">Move</Submit>
      </form>
    </li>
  );
}

export default scoped(Pipeline);
