import Link from "next/link";
import { notFound } from "next/navigation";
import { getJob, messagesByStatus, person } from "@/lib/db";
import { cancelBatch } from "../../../actions";
import { AutoRefresh, Submit } from "@/app/_components/client";
import { one, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Drafting" };

async function Generating({ searchParams }: { searchParams: SP }) {
  const job = getJob(Number(one((await searchParams).job)));
  if (!job) notFound();
  const ids = JSON.parse(job.ids) as number[], done = !!job.finished_at, pct = Math.round((job.done / job.total) * 100);
  const ready = new Set(messagesByStatus("draft").map((m) => m.founder_id));
  const current = !done && person(ids[job.done]);

  return (
    <>
      <AutoRefresh done={done} />
      <PageHead title={done ? (job.cancelled ? "Drafting stopped" : "Your drafts are ready") : "Writing your emails"}
        lede={done ? `${job.done} of ${job.total} drafted. Review each one before anything is sent.` : "One person at a time, from only what you share with them. You can leave this page; drafting carries on."} />

      <div className="letter max-w-2xl p-6" aria-live="polite">
        <div className="flex items-baseline justify-between">
          <span className="display text-5xl tabular-nums">{job.done}<span className="text-ink-soft"> of {job.total}</span></span>
          {current && <span className="text-sm text-ink-soft">Writing to {current.name}…</span>}
        </div>
        <div className="mt-4 h-5 overflow-hidden rounded-full border-2 border-aubergine bg-white" role="progressbar" aria-valuenow={job.done} aria-valuemin={0} aria-valuemax={job.total}>
          <div className="band h-full border-0 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <ul className="mt-5 grid gap-1 text-sm sm:grid-cols-2">
          {ids.map((id, i) => {
            const p = person(id);
            return <li key={id} className={i < job.done ? "text-ink" : "text-muted"}>{i < job.done ? (ready.has(id) ? "✓ " : "") : ""}{p?.name}, {p?.company.name}</li>;
          })}
        </ul>
        <div className="mt-6 flex flex-wrap gap-2">
          {done ? <Link href="/messages" className="btn">Review drafts</Link> : (
            <form action={cancelBatch}><input type="hidden" name="job" value={job.id} /><Submit className="btn-ghost" pending="Stopping…">Cancel drafting</Submit></form>
          )}
          <Link href="/people" className="btn-quiet">Back to people</Link>
        </div>
      </div>
    </>
  );
}

export default scoped(Generating);
