import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { allContacts, allMeetings, getProfile, messagesByStatus, runningJob } from "@/lib/db";
import { Nav } from "./nav";
import { DEMO } from "@/lib/workspace";
import { startFresh } from "../actions";
import { scoped } from "@/app/scoped";

async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const me = getProfile();
  if (!me) redirect("/onboarding");
  const drafts = messagesByStatus("draft").length, scheduled = messagesByStatus("scheduled").length;
  const upcoming = allMeetings().filter((m) => m.status === "confirmed" && m.starts_at >= new Date().toISOString()).length;
  const job = runningJob();
  const counts: Record<string, number> = { "/messages": drafts + scheduled, "/pipeline": allContacts().length, "/meetings": upcoming };

  return (
    <div className="min-h-screen md:grid md:grid-cols-[236px_1fr]">
      <aside className="bg-peacock text-haldi md:sticky md:top-0 md:h-screen md:border-r-2 md:border-aubergine">
        <div className="band" aria-hidden />
        <div className="flex h-[calc(100%-12px)] flex-col gap-6 p-4 md:p-5">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="display text-[28px] leading-none text-marigold">Chitthi</span>
            <span className="text-sm text-haldi/80" lang="hi">चिट्ठी</span>
          </Link>
          <Nav counts={counts} inbox={!!process.env.MAILPIT_URL} />
          {job && (
            <Link href={`/messages/generating?job=${job.id}`} className="rounded-lg border-2 border-marigold px-3 py-2 text-xs font-bold text-marigold hover:bg-peacock-deep">
              Drafting {job.done} of {job.total}…
            </Link>
          )}
          <div className="mt-auto hidden space-y-3 md:block">
            <span className="stamp">TEST MODE</span>
            <p className="text-xs leading-relaxed text-haldi/80">Every email goes to your own inbox, never to a founder.</p>
            {DEMO && (
              <form action={startFresh} className="text-xs leading-relaxed text-haldi/80">
                Private demo workspace: only this browser can see it. It&rsquo;s deleted after 24 idle hours, or sooner when the free server sleeps.{" "}
                <button className="cursor-pointer font-semibold text-haldi underline underline-offset-2 hover:text-marigold">Start fresh</button>
              </form>
            )}
            <Link href="/settings" className="block truncate text-xs font-semibold text-haldi hover:text-marigold">{me.name || "Your profile"}</Link>
          </div>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-[1180px] px-5 py-8 md:px-10">{children}</main>
    </div>
  );
}

export default scoped(AppLayout);
