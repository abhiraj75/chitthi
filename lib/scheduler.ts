// Background sender: every 30 s, delivers scheduled emails that are due (test mode: to you).
// Also runs batch drafting jobs. Both live in the one Node process (started from instrumentation.ts).
import {
  advance, bumpJob, getWhy, emailGuess, EMPTY, finishJob, getJob, getProfile, getTemplate, logEvent, messagesByStatus, runningJob,
  addMessage, closeWorkspace, person, updateMessage, type Message,
} from "./db";
import { DEMO, eachWorkspace, sweep } from "./workspace";
import { draftOutreach, sendTest } from "./email";
import { score } from "./match";

const KIND: Record<Message["kind"], string> = { outreach: "Email", follow_up: "Follow-up", thank_you: "Thank-you" };

export async function deliver(m: Message) {
  try {
    const { to, previewUrl } = await sendTest(getProfile() ?? EMPTY, m, emailGuess(m.founder_id)?.display ?? null);
    updateMessage(m.id, { status: "sent", sent_at: new Date().toISOString(), preview_url: previewUrl, error: null });
    advance(m.founder_id, "sent");
    logEvent(m.founder_id, "sent", `${KIND[m.kind]} sent in test mode to ${to}`);
  } catch (e) {
    const error = e instanceof Error ? e.message : "Send failed";
    updateMessage(m.id, { status: "failed", error });
    logEvent(m.founder_id, "failed", `${KIND[m.kind]} failed: ${error}`);
  }
}

const g = globalThis as unknown as { chitthiTimer?: NodeJS.Timeout; chitthiBusy?: boolean; chitthiSwept?: number };
export async function tick() {
  if (g.chitthiBusy) return; // never overlap: no double sends
  g.chitthiBusy = true;
  try {
    const now = new Date().toISOString();
    await eachWorkspace(async () => {
      for (const m of messagesByStatus("scheduled").filter((m) => m.scheduled_at && m.scheduled_at <= now)) await deliver(m);
    });
    if (DEMO && Date.now() - (g.chitthiSwept ?? 0) > 3600_000) { // hourly: delete demo workspaces idle for 24 h
      g.chitthiSwept = Date.now();
      sweep(closeWorkspace);
    }
  } finally {
    g.chitthiBusy = false;
  }
}
export function startScheduler() {
  if (g.chitthiTimer) return;
  g.chitthiTimer = setInterval(() => void tick().catch(console.error), 30_000);
  void eachWorkspace(async () => { // a restart mid-batch: carry on from where it stopped
    const job = runningJob();
    if (job) void runJob(job.id).catch(console.error);
  }).catch(console.error);
}

/** Drafts one outreach email per founder, in order, from wherever the job got to; stops early if cancelled. */
export async function runJob(jobId: number) {
  const job = getJob(jobId);
  if (!job) return;
  const me = getProfile() ?? EMPTY, t = getTemplate("outreach");
  for (const id of (JSON.parse(job.ids) as number[]).slice(job.done)) {
    if (getJob(jobId)?.cancelled) break;
    const p = person(id);
    if (p) {
      const d = await draftOutreach(me, p, score(me, p).reasons, t, getWhy(id));
      addMessage({ founder_id: id, kind: "outreach", subject: d.subject, body: d.body, via: d.via, address_confirmed: emailGuess(id)?.confidence === "verified" ? 1 : 0 });
      advance(id, "drafted", "Email drafted");
    }
    bumpJob(jobId);
  }
  finishJob(jobId);
}
