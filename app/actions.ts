"use server";
import { redirect } from "next/navigation";
import {
  addJob, addMeeting, addMessage, advance, cancelJob, deleteMessage, EMPTY, emailGuess, getMessage, getProfile, getTemplate,
  lastSent, logEvent, messagesByStatus, person, saveNotes, saveProfile, saveSettings, saveTemplate, setStage, STAGES,
  updateMeeting, updateMessage, getMeeting, getWhy, saveWhy, type MessageKind, type Stage,
} from "@/lib/db";
import { extractFacts, fallbackFacts, pdfText, projectVocab } from "@/lib/extract";
import { mergeProjects, parseProject } from "@/lib/projects";
import { draftFollowUp, draftOutreach, draftThankYou, TONES } from "@/lib/email";
import { deliver, runJob } from "@/lib/scheduler";
import { istDay, slots } from "@/lib/schedule";
import { score, type Profile } from "@/lib/match";
import { scoped } from "./scoped";
import { rmSync } from "node:fs";
import { closeWorkspace } from "@/lib/db";
import { currentWorkspace, DEMO, demoInbox, fileOf } from "@/lib/workspace";

const list = (v: FormDataEntryValue | null) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const num = (v: FormDataEntryValue | null) => Number(v ?? 0);
const uniq = (xs: string[]) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];
// Only same-site paths: "//host" and "/\host" would leave the site.
const back = (f: FormData, fallback: string) => { const b = str(f.get("back")); return /^\/(?![/\\])/.test(b) ? b : fallback; };
const withMsg = (path: string, k: string, v: string) => `${path}${path.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`;
const me = () => getProfile() ?? EMPTY;
const FACTS = ["education", "companies", "skills", "interests"] as const;
type FactField = (typeof FACTS)[number];

// ---------- onboarding ----------
export const importCv = scoped(async (form: FormData) => {
  const file = form.get("cv") as File | null;
  const { text, links } = file && file.size
    ? (file.type === "application/pdf" ? await pdfText(file) : { text: await file.text(), links: [] })
    : { text: str(form.get("cvtext")), links: [] };
  if (!text) redirect("/onboarding?step=1&error=" + encodeURIComponent("Upload a PDF or paste your CV text to continue."));
  const { via, ...facts } = await extractFacts(text, links);
  if (![facts.education, facts.companies, facts.skills, facts.interests, facts.projects].some((x) => x.length))
    redirect("/onboarding?step=1&error=" + encodeURIComponent("We couldn't find a college, company, skill or sector in that. Paste your CV or LinkedIn About, or add facts by hand on the right."));
  // A different CV replaces what the last one gave; otherwise (a second source, like a LinkedIn About) it adds to it.
  const cur = me(), base = form.get("replace") ? { ...cur, education: [], companies: [], skills: [], projects: [] } : cur;
  saveProfile({
    ...base, name: cur.name || facts.name, email: cur.email || facts.email,
    education: uniq([...base.education, ...facts.education]), companies: uniq([...base.companies, ...facts.companies]),
    skills: uniq([...base.skills, ...facts.skills]), interests: uniq([...cur.interests, ...facts.interests]),
    projects: mergeProjects(base.projects ?? [], facts.projects),
  });
  redirect(`/onboarding?step=2&read=${via}`);
});

export const saveGoals = scoped(async (form: FormData) => {
  const stage = str(form.get("stage"));
  saveProfile({
    ...me(), name: str(form.get("name")), email: str(form.get("email")), about: str(form.get("about")),
    role: str(form.get("role")), interests: uniq(list(form.get("interests"))),
    stage: stage === "early" || stage === "growth" || stage === "large" ? stage : "any",
  });
  redirect("/onboarding?step=3");
});

export const saveExtras = scoped(async (form: FormData) => {
  const extras = str(form.get("extras")), cur = me();
  const found = extras ? fallbackFacts(extras) : null; // pick up skills/sectors mentioned in passing
  saveProfile({
    ...cur, extras,
    skills: uniq([...cur.skills, ...(found?.skills ?? [])]), interests: uniq([...cur.interests, ...(found?.interests ?? [])]),
  });
  redirect("/dashboard?welcome=1");
});

export const addFact = scoped(async (form: FormData) => {
  const field = str(form.get("field")) as FactField, value = str(form.get("value"));
  if (FACTS.includes(field) && value) { const p = me(); saveProfile({ ...p, [field]: uniq([...p[field], ...list(value)]) }); }
  redirect(back(form, "/onboarding"));
});

export const removeFact = scoped(async (form: FormData) => {
  const field = str(form.get("field")) as FactField, value = str(form.get("value"));
  if (FACTS.includes(field)) { const p = me(); saveProfile({ ...p, [field]: p[field].filter((x) => x !== value) }); }
  redirect(back(form, "/onboarding"));
});

export const addProject = scoped(async (form: FormData) => {
  const p = parseProject(str(form.get("value")), projectVocab());
  if (p) saveProfile({ ...me(), projects: mergeProjects(me().projects ?? [], [p]) });
  redirect(back(form, "/onboarding"));
});

export const removeProject = scoped(async (form: FormData) => {
  const name = str(form.get("name"));
  saveProfile({ ...me(), projects: (me().projects ?? []).filter((p) => p.name !== name) });
  redirect(back(form, "/onboarding"));
});

// ---------- settings ----------
export const saveProfileAction = scoped(async (form: FormData) => {
  const stage = str(form.get("stage"));
  const p: Profile = {
    ...me(), name: str(form.get("name")), email: str(form.get("email")), role: str(form.get("role")), about: str(form.get("about")),
    education: list(form.get("education")), companies: list(form.get("companies")), skills: list(form.get("skills")),
    interests: list(form.get("interests")), extras: str(form.get("extras")),
    projects: String(form.get("projects") ?? "").split("\n").map((l) => parseProject(l, projectVocab())).filter((p) => p !== null),
    stage: stage === "early" || stage === "growth" || stage === "large" ? stage : "any",
  };
  saveProfile(p);
  redirect("/settings?saved=profile");
});

export const saveTemplateAction = scoped(async (form: FormData) => {
  const kind = str(form.get("kind")) as MessageKind;
  if (["outreach", "follow_up", "thank_you"].includes(kind)) saveTemplate({ kind, subject: str(form.get("subject")), body: String(form.get("body") ?? "").trim() });
  redirect(`/settings?saved=${kind}#templates`);
});

export const saveSendingAction = scoped(async (form: FormData) => {
  saveSettings({ days: form.getAll("days").map(Number), start: str(form.get("start")), end: str(form.get("end")), cap: Math.max(1, num(form.get("cap"))) });
  redirect("/settings?saved=sending#sending");
});

// ---------- drafting ----------
export const startBatch = scoped(async (form: FormData) => {
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  if (!ids.length) redirect(withMsg(back(form, "/people"), "error", "Select at least one person to draft emails for."));
  const job = addJob(ids);
  void runJob(job); // runs in the background; the progress page polls the job row
  redirect(`/messages/generating?job=${job}`);
});

export const cancelBatch = scoped(async (form: FormData) => {
  cancelJob(num(form.get("job")));
  redirect(`/messages/generating?job=${num(form.get("job"))}`);
});

export const draftOne = scoped(async (form: FormData) => {
  const id = num(form.get("id")), p = person(id), m = me();
  if (!p) redirect("/people");
  const d = await draftOutreach(m, p, score(m, p).reasons, getTemplate("outreach"), getWhy(id));
  const msg = addMessage({ founder_id: id, kind: "outreach", subject: d.subject, body: d.body, via: d.via, address_confirmed: emailGuess(id)?.confidence === "verified" ? 1 : 0 });
  advance(id, "drafted", "Email drafted");
  redirect(`/messages?focus=${msg}`);
});

export const draftFollowUpAction = scoped(async (form: FormData) => {
  const id = num(form.get("id")), p = person(id), last = lastSent(id);
  if (!p || !last) redirect(withMsg(back(form, "/pipeline"), "error", "Send a first email before drafting a follow-up."));
  const d = draftFollowUp(me(), p, last, getTemplate("follow_up"));
  const msg = addMessage({ founder_id: id, kind: "follow_up", ...d, via: "template", address_confirmed: 1 });
  logEvent(id, "drafted", "Follow-up drafted");
  redirect(`/messages?focus=${msg}`);
});

export const draftThankYouAction = scoped(async (form: FormData) => {
  const id = num(form.get("id")), p = person(id);
  if (!p) redirect("/meetings");
  const msg = addMessage({ founder_id: id, kind: "thank_you", ...draftThankYou(me(), p, getTemplate("thank_you")), via: "template", address_confirmed: 1 });
  logEvent(id, "drafted", "Thank-you drafted");
  redirect(`/messages?focus=${msg}`);
});

// ---------- review queue ----------
const draftFields = (form: FormData) => ({ subject: str(form.get("subject")), body: String(form.get("body") ?? "").trim() });

export const saveDraft = scoped(async (form: FormData) => {
  const id = num(form.get("id"));
  updateMessage(id, { ...draftFields(form), address_confirmed: form.get("confirm") ? 1 : 0 });
  redirect(`/messages?focus=${id}&saved=1`);
});

export const approveDraft = scoped(async (form: FormData) => {
  const id = num(form.get("id")), m = getMessage(id);
  if (!m) redirect("/messages");
  const confirmed = m.address_confirmed || form.get("confirm");
  updateMessage(id, draftFields(form));
  if (!confirmed) redirect(`/messages?focus=${id}&error=${encodeURIComponent("Check the address and tick the box before approving.")}`);
  updateMessage(id, { status: "approved", address_confirmed: 1 });
  advance(m.founder_id, "approved", "Email approved");
  redirect("/messages?approved=1");
});

// The form carries the current tone. Rewrite moves to the next one; "Add to email" keeps it and adds the "why them" line.
export const rewriteDraft = scoped(async (form: FormData) => redraft(form, 1));
export const addWhy = scoped(async (form: FormData) => redraft(form, 0));
async function redraft(form: FormData, step: number) {
  const id = num(form.get("id")), m = getMessage(id), p = m && person(m.founder_id), who = me();
  if (!m || !p) redirect("/messages");
  const tone = (num(form.get("tone")) + step) % TONES.length;
  if (form.has("why")) saveWhy(p.id, str(form.get("why")));
  const d = m.kind === "outreach" ? await draftOutreach(who, p, score(who, p).reasons, getTemplate("outreach"), getWhy(p.id), tone)
    : m.kind === "follow_up" ? { ...draftFollowUp(who, p, lastSent(p.id) ?? m, getTemplate("follow_up")), via: "template" }
    : { ...draftThankYou(who, p, getTemplate("thank_you")), via: "template" };
  updateMessage(id, { subject: d.subject, body: d.body, via: d.via });
  redirect(`/messages?focus=${id}&rewritten=1&tone=${tone}`);
}

export const deleteDraft = scoped(async (form: FormData) => {
  const id = num(form.get("id")), m = getMessage(id);
  if (m) { deleteMessage(id); logEvent(m.founder_id, "deleted", "Draft deleted"); }
  redirect("/messages");
});

// ---------- scheduling + sending ----------
export const scheduleApproved = scoped(async (form: FormData) => {
  const w = { days: form.getAll("days").map(Number), start: str(form.get("start")), end: str(form.get("end")), cap: Math.max(1, num(form.get("cap"))) };
  saveSettings(w);
  const approved = messagesByStatus("approved");
  const taken: Record<string, number> = {};
  for (const m of messagesByStatus("scheduled")) if (m.scheduled_at) taken[istDay(new Date(m.scheduled_at))] = (taken[istDay(new Date(m.scheduled_at))] ?? 0) + 1;
  const times = slots(approved.length, w, new Date(), taken);
  if (times.length < approved.length) redirect(`/messages/schedule?error=${encodeURIComponent("Pick at least one day and a window where the end is after the start.")}`);
  approved.forEach((m, i) => {
    updateMessage(m.id, { status: "scheduled", scheduled_at: times[i].toISOString() });
    advance(m.founder_id, "scheduled", `Scheduled for ${times[i].toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST`);
  });
  redirect(`/messages?tab=scheduled&scheduled=${approved.length}`);
});

export const sendNow = scoped(async (form: FormData) => {
  const m = getMessage(num(form.get("id")));
  if (m && (m.status === "scheduled" || m.status === "approved" || m.status === "failed")) await deliver(m);
  redirect("/messages?tab=sent");
});

export const unschedule = scoped(async (form: FormData) => {
  const m = getMessage(num(form.get("id")));
  if (m?.status === "scheduled") { updateMessage(m.id, { status: "approved", scheduled_at: null }); logEvent(m.founder_id, "unscheduled", "Send cancelled; back to approved"); }
  redirect("/messages?tab=scheduled");
});

// ---------- pipeline ----------
export const moveStage = scoped(async (form: FormData) => {
  const id = num(form.get("id")), stage = str(form.get("stage")) as Stage;
  if ((STAGES as readonly string[]).includes(stage)) setStage(id, stage);
  redirect(back(form, "/pipeline"));
});

export const logReply = scoped(async (form: FormData) => {
  const id = num(form.get("id"));
  setStage(id, "replied", "Reply received");
  redirect(back(form, `/people/${id}`));
});

export const saveNotesAction = scoped(async (form: FormData) => {
  saveNotes(num(form.get("id")), str(form.get("notes")));
  redirect(back(form, `/people/${num(form.get("id"))}`));
});

// ---------- meetings ----------
export const addMeetingAction = scoped(async (form: FormData) => {
  const id = num(form.get("founder_id")), at = str(form.get("starts_at")); // datetime-local, read as IST
  if (!person(id) || !at) redirect("/meetings?error=" + encodeURIComponent("Pick a person and a date and time."));
  const startsAt = new Date(`${at}:00+05:30`).toISOString();
  addMeeting(id, startsAt, str(form.get("notes")));
  setStage(id, "meeting", `Coffee chat booked for ${new Date(startsAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST`);
  redirect("/meetings?added=1");
});

export const updateMeetingAction = scoped(async (form: FormData) => {
  const id = num(form.get("id")), status = str(form.get("status")) as "confirmed" | "completed" | "no_show" | "cancelled";
  const m = getMeeting(id);
  if (m && ["confirmed", "completed", "no_show", "cancelled"].includes(status)) {
    updateMeeting(id, status, str(form.get("notes")));
    if (status !== m.status) logEvent(m.founder_id, "meeting", `Meeting marked ${status.replace("_", "-")}`);
  }
  redirect(back(form, "/meetings"));
});

// ---------- demo ----------
/** Deletes this browser's demo workspace now; the next page load starts an empty one. */
export const startFresh = scoped(async () => {
  const id = DEMO ? currentWorkspace() : undefined;
  if (id) {
    closeWorkspace(id);
    rmSync(fileOf(id), { force: true });
    const mp = process.env.MAILPIT_URL; // and this workspace's test mail
    if (mp) await fetch(`${mp}/api/v1/search?query=${encodeURIComponent(`to:"${demoInbox(id)}"`)}`, { method: "DELETE" }).catch(() => null);
  }
  redirect("/onboarding");
});
