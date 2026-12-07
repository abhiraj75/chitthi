import Link from "next/link";
import { notFound } from "next/navigation";
import { emailGuess, EMPTY, eventsFor, getContact, getProfile, messagesFor, person, STAGE_LABEL, STAGES } from "@/lib/db";
import { LARGE_PENALTY, score, sizeBand } from "@/lib/match";
import { draftOne, logReply, moveStage, saveNotesAction } from "../../../actions";
import { CheckAddress, Submit } from "@/app/_components/client";
import { ago, Avatar, EmailBadge, Flash, ist, Reason, SizeBadge, StageBadge, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

const KIND = { outreach: "Email", follow_up: "Follow-up", thank_you: "Thank-you" };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: person(Number((await params).id))?.name ?? "Person" };
}

async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const p = person(Number(id));
  if (!p) notFound();
  const me = getProfile() ?? EMPTY, m = score(me, p), c = p.company, g = emailGuess(p.id);
  const contact = getContact(p.id), msgs = messagesFor(p.id), events = eventsFor(p.id);
  const first = p.name.split(" ")[0], here = `/people/${p.id}`;
  const draft = msgs.find((x) => x.status === "draft");

  return (
    <>
      <Link href="/people" className="btn-quiet -ml-2 mb-3">Back to people</Link>
      <Flash sp={sp} />
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={p.name} logo={c.logo} size={64} />
        <div className="flex-1">
          <h1 className="h1 text-[40px]">{p.name}</h1>
          <p className="text-ink-soft">{p.title}, {c.name}{c.location && `, ${c.location}`}</p>
        </div>
        <StageBadge stage={contact?.stage} />
        {draft ? <Link href={`/messages?focus=${draft.id}`} className="btn">Review draft</Link> : (
          <form action={draftOne}><input type="hidden" name="id" value={p.id} /><Submit pending="Writing…">Draft email</Submit></form>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          <section className="letter relative p-5 pr-24">
            <span className="display absolute top-4 right-4 grid h-16 w-16 rotate-6 place-items-center rounded-full border-2 border-aubergine bg-rani pt-1 text-2xl text-white shadow-[3px_3px_0_var(--color-aubergine)]" title="Match score">{m.score}</span>
            <h2 className="display text-2xl">Why {first}</h2>
            {m.reasons.length ? (
              <div className="mt-3 flex flex-wrap gap-2">{m.reasons.map((r) => <Reason key={r} r={r} />)}</div>
            ) : <p className="mt-2 text-sm text-ink-soft">Nothing in common yet. An email will lead with interest in {c.name}.</p>}
            <p className="mt-4 text-xs text-ink-soft">Emails may only use these facts.</p>
            {sizeBand(c.team_size) === "large" && me.stage !== "large" && (
              <p className="mt-2 text-xs text-amber">{c.name} has {c.team_size}+ people, so it ranks {LARGE_PENALTY} points lower: founders of large companies get many cold emails. Pick &ldquo;Large welcome&rdquo; in Settings to remove this.</p>
            )}
          </section>

          <section className="panel p-5">
            <h2 className="h2">About {first}</h2>
            {p.bio ? <p className="mt-2 text-sm leading-relaxed">{p.bio}</p> : <p className="mt-2 text-sm text-muted">No public bio.</p>}
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="font-medium">Education</dt><dd className="text-ink-soft">{p.education.join(", ") || "Not public"}</dd></div>
              <div><dt className="font-medium">Before {c.name}</dt><dd className="text-ink-soft">{p.companies.join(", ") || "Not public"}</dd></div>
              <div><dt className="font-medium">Email</dt><dd className="mt-0.5"><EmailBadge id={p.id} full /><span className="mt-1 block text-xs text-muted">{g?.method}</span>{!g?.email && g?.sha256 && <CheckAddress hash={g.sha256} />}</dd></div>
              <div><dt className="font-medium">Sources</dt><dd className="text-ink-soft">
                <a className="underline" href={p.profile ?? p.source} target="_blank" rel="noreferrer">{p.profile ? "YC founder profile" : "Source"}</a>
                {c.yc_url && <>, <a className="underline" href={c.yc_url} target="_blank" rel="noreferrer">YC company page</a></>}
              </dd></div>
            </dl>
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="h2">{c.name}</h2>
              <a href={c.website} target="_blank" rel="noreferrer" className="text-sm text-ink-soft underline">{c.domain}</a>
            </div>
            <p className="mt-1 text-sm">{c.one_liner}</p>
            <p className="mt-2 line-clamp-4 text-sm text-ink-soft">{c.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip">{c.yc_url ? `YC ${c.batch}` : c.batch}</span><SizeBadge n={c.team_size} />
              {c.hiring && <span className="chip-ok">Hiring</span>}
              {c.tags.slice(0, 6).map((t) => <span key={t} className="chip">{t}</span>)}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="panel p-5">
            <h2 className="h2">Pipeline</h2>
            <form action={moveStage} className="mt-3 flex gap-2">
              <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} />
              <label className="sr-only" htmlFor="stage">Stage</label>
              <select id="stage" name="stage" defaultValue={contact?.stage ?? ""} className="input">
                {!contact && <option value="" disabled>Not contacted</option>}
                {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
              </select>
              <Submit className="btn-ghost" pending="…">Move</Submit>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={logReply}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><Submit className="btn-ghost" pending="…">Log a reply</Submit></form>
              <Link href={`/meetings?with=${p.id}#add`} className="btn-ghost">Log a meeting</Link>
            </div>
            <form action={saveNotesAction} className="mt-4">
              <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} />
              <label className="label" htmlFor="notes">Notes</label>
              <textarea key={contact?.updated_at} id="notes" name="notes" rows={3} defaultValue={contact?.notes} className="input" placeholder="What they said, what to send next" />
              <Submit className="btn-ghost mt-2" pending="Saving…">Save notes</Submit>
            </form>
          </section>

          <section className="panel p-5">
            <h2 className="h2">Timeline</h2>
            {msgs.length > 0 && (
              <ul className="mt-3 space-y-2">
                {msgs.map((x) => (
                  <li key={x.id} className="rounded-md border border-rule px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{KIND[x.kind]}: {x.subject}</span>
                      <span className="text-xs text-muted">{x.status}</span>
                    </div>
                    <div className="text-xs text-muted">
                      {x.sent_at ? `Sent ${ist(x.sent_at)} IST` : x.scheduled_at ? `Scheduled ${ist(x.scheduled_at)} IST` : `Created ${ago(x.created_at)}`}
                      {x.preview_url && <>. <a href={x.preview_url} target="_blank" rel="noreferrer" className="underline">Open the test copy</a></>}
                      {x.status === "draft" && <>. <Link href={`/messages?focus=${x.id}`} className="underline">Review it</Link></>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <ol className="mt-4 border-l-2 border-dashed border-aubergine/40 pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative pb-3 text-sm">
                  <span aria-hidden className="absolute top-1.5 -left-[23px] h-3 w-3 rounded-full border-2 border-aubergine bg-marigold" />
                  {e.detail}<span className="block text-xs text-muted">{ist(e.at)} IST</span>
                </li>
              ))}
              {!events.length && <li className="text-sm text-muted">Nothing yet. Draft an email to start.</li>}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

export default scoped(PersonPage);
