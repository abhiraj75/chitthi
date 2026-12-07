import Link from "next/link";
import { allContacts, allMeetings, EMPTY, getProfile, lastSent, messagesByStatus, people, person } from "@/lib/db";
import { rank } from "@/lib/match";
import { istDay } from "@/lib/schedule";
import { draftOne } from "../../actions";
import { CountUp, Submit } from "@/app/_components/client";
import { Avatar, daysSince, EmailBadge, Flash, FOLLOW_UP_DAYS, ist, Reason, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Dashboard" };

async function Dashboard({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const me = getProfile() ?? EMPTY, contacts = allContacts(), meetings = allMeetings();
  const at = (...s: string[]) => contacts.filter((c) => s.includes(c.stage)).length;
  const reached = at("sent", "replied", "meeting", "done", "no_reply", "not_interested"), replied = at("replied", "meeting", "done", "not_interested");
  const drafts = messagesByStatus("draft").length, approved = messagesByStatus("approved").length;
  const followUps = contacts.filter((c) => c.stage === "sent").map((c) => lastSent(c.founder_id)).filter((m) => m?.sent_at && daysSince(m.sent_at) >= FOLLOW_UP_DAYS);
  const today = meetings.filter((m) => m.status === "confirmed" && istDay(new Date(m.starts_at)) === istDay(new Date()));
  const contacted = new Set(contacts.map((c) => c.founder_id));
  const top = rank(me, people()).filter((p) => !contacted.has(p.id)).slice(0, 5);
  // Hiring and a preferred team size aren't things you share with a founder; anything else is.
  const shared = !!top[0]?.match.reasons.some((r) => !/is hiring right now$|as you prefer$/.test(r));

  const stats: [string, number, string, string][] = [
    ["To review", drafts, "/messages", "bg-rani text-white"], ["Scheduled", messagesByStatus("scheduled").length, "/messages?tab=scheduled", "bg-marigold text-aubergine"],
    ["Sent", reached, "/messages?tab=sent", "bg-peacock text-white"], ["Replied", replied, "/pipeline", "bg-sky text-aubergine"],
    ["Meetings", meetings.filter((m) => m.status !== "cancelled").length, "/meetings", "bg-parrot text-aubergine"],
  ];
  const todo = [
    drafts > 0 && { href: "/messages", text: `${drafts} draft${drafts === 1 ? "" : "s"} waiting for your review` },
    approved > 0 && { href: "/messages/schedule", text: `${approved} approved email${approved === 1 ? "" : "s"} not scheduled yet` },
    ...followUps.map((m) => ({ href: `/people/${m!.founder_id}`, text: `Follow up with ${person(m!.founder_id)?.name}: sent ${Math.floor(daysSince(m!.sent_at!))} days ago, no reply` })),
    ...today.map((m) => ({ href: "/meetings", text: `Coffee chat with ${person(m.founder_id)?.name} at ${ist(m.starts_at, { hour: "numeric", minute: "2-digit" })}` })),
  ].filter(Boolean) as { href: string; text: string }[];

  return (
    <>
      <section className="relative mb-8 overflow-hidden rounded-2xl border-2 border-aubergine bg-peacock text-haldi shadow-[5px_5px_0_var(--color-aubergine)]">
        <div className="flex flex-wrap items-end justify-between gap-5 px-6 pt-6 pb-7 md:px-8">
          <div>
            <h1 className="display text-[44px] leading-none text-marigold">Namaste{me.name ? `, ${me.name.split(" ")[0]}` : ""}</h1>
            <p className="mt-3 max-w-xl text-haldi/90">
              {reached ? <>{reached} founders emailed and {replied} replied{reached ? <>, a <b className="text-marigold">{Math.round((replied / reached) * 100)}% reply rate</b></> : ""}.</> : shared ? <>You share something real with <b className="text-marigold">{top[0].name.split(" ")[0]} and many more</b>. Start with the people below.</> : <>Nothing you've told us overlaps with a founder yet. Add your college, past companies or skills in <Link href="/settings" className="underline">Settings</Link> and the list re-ranks by what you share.</>}
            </p>
          </div>
          <Link href="/people" className="btn-send">Find people</Link>
        </div>
        <div className="band" aria-hidden />
      </section>
      <Flash sp={sp} ok={{ welcome: shared ? "You're set up. These are the founders you share the most with." : "You're set up." }} />

      <dl className="mb-10 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map(([l, n, href, tone], i) => (
          <Link key={l} href={href} className={`tile block transition-transform hover:-translate-y-1 ${tone} ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}>
            <dt className="text-sm font-bold opacity-90">{l}</dt>
            <dd className="display mt-1 text-[44px] leading-none tabular-nums"><CountUp value={n} /></dd>
          </Link>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="mb-2 flex items-baseline justify-between"><h2 className="h2">Best matches you haven&rsquo;t written to</h2><Link href="/people?fresh=1" className="btn-quiet">See all</Link></div>
          <ul className="panel divide-y-2 divide-rule overflow-hidden">
            {top.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={p.name} logo={p.company.logo} size={36} />
                <Link href={`/people/${p.id}`} className="min-w-0 flex-1 hover:underline">
                  <span className="block font-bold">{p.name}<span className="font-normal text-ink-soft">, {p.company.name}</span></span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">{p.match.reasons.slice(0, 2).map((r) => <Reason key={r} r={r} short />)}{!p.match.reasons.length && <span className="text-sm text-ink-soft">{p.company.one_liner}</span>}</span>
                </Link>
                <EmailBadge id={p.id} />
                <form action={draftOne}><input type="hidden" name="id" value={p.id} /><Submit className="btn-ghost" pending="Writing…">Draft</Submit></form>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="h2 mb-2">Needs you</h2>
          {todo.length ? (
            <ul className="space-y-3">
              {todo.map((t, i) => (
                <li key={t.text}><Link href={t.href} className={`block rounded-xl border-2 border-aubergine px-4 py-3 text-sm font-semibold shadow-[3px_3px_0_var(--color-aubergine)] transition-transform hover:-translate-y-0.5 ${["bg-marigold-soft", "bg-[#fde4f1]", "bg-[#e2f3fb]", "bg-[#e3f6e7]"][i % 4]}`}>{t.text}</Link></li>
              ))}
            </ul>
          ) : <div className="signboard block text-center"><span className="text-lg">All clear!</span><p className="mt-1 font-sans text-sm text-haldi">Pick a few people and draft emails to get going.</p></div>}
        </section>
      </div>
    </>
  );
}

export default scoped(Dashboard);
