import Link from "next/link";
import { emailGuess, EMPTY, getMessage, getProfile, getWhy, messagesByStatus, person, type Message } from "@/lib/db";
import { TONES } from "@/lib/email";
import { score } from "@/lib/match";
import { addWhy, approveDraft, deleteDraft, rewriteDraft, saveDraft, sendNow, unschedule } from "../../actions";
import { Celebrate, Submit } from "@/app/_components/client";
import { ago, Avatar, EmailBadge, Empty, Flash, ist, one, PageHead, Reason, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Messages" };
const KIND = { outreach: "Email", follow_up: "Follow-up", thank_you: "Thank-you" };

async function Messages({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const drafts = messagesByStatus("draft"), approved = messagesByStatus("approved");
  const scheduled = messagesByStatus("scheduled"), sent = messagesByStatus("sent", "failed").reverse();
  const focus = getMessage(Number(one(sp.focus)));
  const tab = one(sp.tab) || (focus?.status === "scheduled" ? "scheduled" : focus?.status === "sent" ? "sent" : "drafts");
  const tabs = [["drafts", "Drafts", drafts.length], ["scheduled", "Scheduled", scheduled.length], ["sent", "Sent", sent.length]] as const;

  return (
    <>
      <PageHead title="Messages" lede="Review every draft, then send on a schedule. In test mode every email lands in your own inbox.">
        {approved.length > 0 && <Link href="/messages/schedule" className="btn-send">Schedule {approved.length} approved</Link>}
      </PageHead>
      <Flash sp={sp} ok={{ approved: "Approved.", saved: "Draft saved.", rewritten: "Rewritten from the same facts, in a new tone.", scheduled: "Scheduled. They go out in your sending window." }} />
      {sp.scheduled && <Celebrate />}
      <nav className="mb-5 flex gap-1" aria-label="Message folders">
        {tabs.map(([k, l, n]) => <Link key={k} href={`/messages?tab=${k}`} aria-current={tab === k ? "page" : undefined} className="tab">{l} <span className="tabular-nums opacity-70">{n}</span></Link>)}
      </nav>
      {tab === "drafts" && <Review drafts={drafts} focus={focus?.status === "draft" ? focus : drafts[0]} approved={approved.length} tone={focus?.status === "draft" ? Number(one(sp.tone)) || 0 : 0} />}
      {tab === "scheduled" && <Scheduled rows={scheduled} />}
      {tab === "sent" && <Sent rows={sent} />}
    </>
  );
}

function Review({ drafts, focus, approved, tone: t }: { drafts: Message[]; focus?: Message; approved: number; tone: number }) {
  if (!focus) return approved
    ? <Empty title="Every draft is reviewed" href="/messages/schedule" cta={`Schedule ${approved} approved`}>Pick the days and hours they go out.</Empty>
    : <Empty title="No drafts to review" href="/people" cta="Choose people">Select people on the People page and draft emails for them.</Empty>;
  const i = drafts.findIndex((d) => d.id === focus.id), p = person(focus.founder_id)!, g = emailGuess(p.id);
  const tone = t % TONES.length, nextTone = (tone + 1) % TONES.length, outreach = focus.kind === "outreach";
  const m = score(getProfile() ?? EMPTY, p), next = drafts[(i + 1) % drafts.length], prev = drafts[(i - 1 + drafts.length) % drafts.length];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <form key={`${focus.id}-${focus.subject}-${focus.body.length}`} className="letter pop-in overflow-hidden">
        <div className="band" aria-hidden />
        <div className="space-y-3 p-5">
        <input type="hidden" name="id" value={focus.id} />
        <input type="hidden" name="tone" value={tone} />
        <div className="flex items-center justify-between text-sm">
          <span className="display text-2xl tabular-nums">{i + 1} <span className="text-ink-soft">of {drafts.length}</span></span>
          <span className="flex gap-1">
            {drafts.length > 1 && <><Link href={`/messages?focus=${prev.id}`} className="btn-quiet">Previous</Link><Link href={`/messages?focus=${next.id}`} className="btn-quiet">Skip</Link></>}
          </span>
        </div>
        <div className="text-sm"><span className="text-ink-soft">To </span>{p.name} &lt;{g?.display ?? "no address found"}&gt;
          <span className="block text-xs text-ink-soft">Test mode: this goes to your own inbox, with the founder&rsquo;s address in the subject.</span></div>
        <div><label className="label" htmlFor="subject">Subject</label><input id="subject" name="subject" defaultValue={focus.subject} className="input" /></div>
        <div><label className="label" htmlFor="body">{KIND[focus.kind]}</label><textarea id="body" name="body" defaultValue={focus.body} rows={14} className="input leading-relaxed" /></div>
        <p className="text-xs text-ink-soft">Written by {focus.via === "llm" ? "the model" : "your template"} from the facts on the right{outreach ? `, ${TONES[tone].name.toLowerCase()} tone` : ""}.</p>
        {outreach && (
          <div>
            <label className="label" htmlFor="why">Why {p.name.split(" ")[0]}, in one line (optional)</label>
            <div className="flex gap-2">
              <input id="why" name="why" defaultValue={getWhy(p.id)} maxLength={200} className="input" placeholder={`e.g. I've used ${p.company.name} for a college project`} />
              <Submit formAction={addWhy} className="btn-ghost whitespace-nowrap" pending="Adding…">Add to email</Submit>
            </div>
            <p className="mt-1 text-xs text-ink-soft">Only you know this. It goes into every draft to {p.name.split(" ")[0]} exactly as you write it.</p>
          </div>
        )}
        {!focus.address_confirmed && (
          <label className="flex items-start gap-2 rounded-md border border-amber/30 bg-[#fdf3e3] px-3 py-2 text-sm text-amber">
            <input type="checkbox" name="confirm" value="1" className="mt-1 accent-ink" />
            <span>{g?.display ? <>I&rsquo;ve checked <b>{g.display}</b>. It&rsquo;s a {g.confidence === "catch-all" ? "catch-all domain, so the server accepts any address" : "pattern guess the mail server didn't confirm"}.</> : "No address was found. I'll find and check it myself before a real send."}</span>
          </label>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex gap-2">
            <Submit formAction={deleteDraft} className="btn-quiet text-post" pending="Deleting…">Delete</Submit>
            <Submit formAction={rewriteDraft} className="btn-ghost" pending="Rewriting…">{outreach ? `Rewrite: ${TONES[nextTone].name.toLowerCase()}` : "Rewrite"}</Submit>
            <Submit formAction={saveDraft} className="btn-ghost" pending="Saving…">Save</Submit>
          </div>
          <Submit formAction={approveDraft} className="btn px-7 py-2.5 text-base" pending="Approving…">Approve</Submit>
        </div>
        </div>
      </form>

      <aside className="space-y-4">
        <div className="panel p-5">
          <Link href={`/people/${p.id}`} className="flex items-center gap-3 hover:underline">
            <Avatar name={p.name} logo={p.company.logo} size={52} />
            <span><span className="display block text-xl">{p.name}</span><span className="block text-sm text-ink-soft">{p.title}, {p.company.name}</span></span>
          </Link>
          <div className="mt-3"><EmailBadge id={p.id} full /></div>
          <h3 className="mt-5 text-sm font-extrabold">What you share</h3>
          <div className="mt-2 flex flex-wrap gap-2">{m.reasons.map((r) => <Reason key={r} r={r} short />)}</div>
          {!m.reasons.length && <p className="text-sm text-muted">Nothing shared. The email leans on the company.</p>}
          <h3 className="mt-5 text-sm font-extrabold">Background</h3>
          <p className="text-sm text-ink-soft">{[...p.education, ...p.companies].join(", ") || "Not public"}</p>
          <p className="mt-3 text-sm text-ink-soft">{p.company.one_liner}</p>
        </div>
        {approved > 0 && <p className="text-sm text-ink-soft">{approved} approved so far. <Link href="/messages/schedule" className="underline">Schedule them</Link> when you&rsquo;re done.</p>}
      </aside>
    </div>
  );
}

function Who({ m }: { m: Message }) {
  const p = person(m.founder_id);
  return <Link href={`/people/${m.founder_id}`} className="hover:underline"><span className="block font-medium">{p?.name}</span><span className="block text-xs text-muted">{p?.company.name}</span></Link>;
}

function Scheduled({ rows }: { rows: Message[] }) {
  if (!rows.length) return <Empty title="Nothing scheduled" href="/messages/schedule" cta="Open schedule">Approve drafts, then schedule them into your sending window.</Empty>;
  return (
    <div className="panel overflow-x-auto">
      <table className="ledger min-w-[720px]">
        <thead><tr><th>Goes out (IST)</th><th>To</th><th>Subject</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{rows.map((m) => (
          <tr key={m.id}>
            <td className="whitespace-nowrap tabular-nums">{ist(m.scheduled_at!)}</td>
            <td><Who m={m} /></td>
            <td className="max-w-80 truncate">{m.subject}</td>
            <td className="whitespace-nowrap text-right">
              <form className="inline-flex gap-1"><input type="hidden" name="id" value={m.id} />
                <Submit formAction={unschedule} className="btn-quiet" pending="…">Cancel</Submit>
                <Submit formAction={sendNow} className="btn-ghost" pending="Sending…">Send test now</Submit>
              </form>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Sent({ rows }: { rows: Message[] }) {
  if (!rows.length) return <Empty title="Nothing sent yet">Scheduled emails show up here once they go out.</Empty>;
  return (
    <div className="panel overflow-x-auto">
      <table className="ledger min-w-[720px]">
        <thead><tr><th>Sent (IST)</th><th>To</th><th>Subject</th><th>Copy</th></tr></thead>
        <tbody>{rows.map((m) => (
          <tr key={m.id}>
            <td className="whitespace-nowrap tabular-nums">{m.sent_at ? <>{ist(m.sent_at)}<span className="block text-xs text-muted">{ago(m.sent_at)}</span></> : <span className="text-post">Failed</span>}</td>
            <td><Who m={m} /></td>
            <td className="max-w-80"><span className="block truncate">{m.subject}</span>{m.error && <span className="block text-xs text-post">{m.error}</span>}</td>
            <td className="whitespace-nowrap">
              {m.preview_url ? <a href={m.preview_url} target="_blank" rel="noreferrer" className="underline">Open test copy</a>
                : m.status === "failed" ? <form action={sendNow}><input type="hidden" name="id" value={m.id} /><Submit className="btn-ghost" pending="…">Retry</Submit></form>
                : <span className="text-xs text-muted">In your inbox</span>}
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default scoped(Messages);
