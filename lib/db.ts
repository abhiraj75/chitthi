// Static data (startups, founders, email results) lives in data/*.json, versioned in git.
// SQLite (Node's built-in node:sqlite) holds only what the user creates: profile, pipeline,
// messages, meetings, timeline events, templates, settings, drafting jobs.
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import emailRows from "@/data/emails.json";
import { sha256, type PrivateGuess, type PublicGuess } from "./protect";
import { currentWorkspace, DEMO, DIR, fileOf } from "./workspace";
import startups from "@/data/startups.json";
import founderRows from "@/data/founders.json";
import curated from "@/data/curated.json";
import type { Company, Founder, Person, Profile } from "./match";

// ---------- static data ----------
// Real addresses only where data/emails.private.json exists (your machine, after `pnpm find-emails`).
// Everywhere else (the public repo, the demo) `email` is null and `display` is the masked address.
export type EmailGuess = { email: string | null; display: string | null; sha256: string | null; confidence: PrivateGuess["confidence"]; method: string };
const PRIVATE = path.join(process.cwd(), "data/emails.private.json");
const guesses: Record<string, EmailGuess> = existsSync(PRIVATE)
  ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(PRIVATE, "utf8")) as Record<string, PrivateGuess>).map(([id, g]) =>
      [id, { email: g.email, display: g.email, sha256: g.email ? sha256(g.email) : null, confidence: g.confidence, method: g.method }]))
  : Object.fromEntries(Object.entries(emailRows as Record<string, PublicGuess>).map(([id, g]) =>
      [id, { email: null, display: g.masked, sha256: g.sha256, confidence: g.confidence, method: g.method }]));

// YC pool (scripts/build-db.ts) + hand-picked non-YC startups (data/curated.json)
export const companies = () => [...startups, ...curated.companies] as Company[];
export const founders = () => [...founderRows, ...curated.founders] as Founder[];
export const emailGuess = (id: number): EmailGuess | null => guesses[id] ?? null;

export function people(): Person[] {
  const bySlug = new Map(companies().map((c) => [c.slug, c]));
  return founders().filter((f) => bySlug.has(f.company_slug)).map((f) => ({ ...f, company: bySlug.get(f.company_slug)! }));
}
export const person = (id: number) => people().find((p) => p.id === id) ?? null;

// ---------- pipeline vocabulary ----------
export const STAGES = ["drafted", "approved", "scheduled", "sent", "replied", "meeting", "done", "no_reply", "not_interested"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  drafted: "Drafted", approved: "Approved", scheduled: "Scheduled", sent: "Sent", replied: "Replied",
  meeting: "Meeting", done: "Done", no_reply: "No reply", not_interested: "Not interested",
};
export type MessageKind = "outreach" | "follow_up" | "thank_you";
export type MessageStatus = "draft" | "approved" | "scheduled" | "sent" | "failed" | "cancelled";
export type Message = {
  id: number; founder_id: number; kind: MessageKind; subject: string; body: string; status: MessageStatus; via: string;
  address_confirmed: number; scheduled_at: string | null; sent_at: string | null; preview_url: string | null; error: string | null; created_at: string;
};
export type Contact = { founder_id: number; stage: Stage; notes: string; why?: string; updated_at: string };
export type Meeting = { id: number; founder_id: number; starts_at: string; status: "confirmed" | "completed" | "no_show" | "cancelled"; notes: string };
export type Event = { id: number; founder_id: number; at: string; type: string; detail: string };
export type Settings = { days: number[]; start: string; end: string; cap: number }; // days: 0 = Sunday, times in IST
export type Template = { kind: MessageKind; subject: string; body: string };
export type Job = { id: number; total: number; done: number; cancelled: number; ids: string; created_at: string; finished_at: string | null };

export const DEFAULT_SETTINGS: Settings = { days: [2, 3, 4], start: "10:00", end: "14:00", cap: 15 };
export const DEFAULT_TEMPLATES: Template[] = [
  { kind: "outreach", subject: "{hook}{role} at {company}", body: "Hi {first_name},\n\n{opener}{note}{path}\n\nI'm {my_name}{about}.{skills} {why}I'd love to help {company} as {role_with_article}.\n\n{project}Would you be open to a 15-minute chat this week?\n\nThanks,\n{my_name}" },
  { kind: "follow_up", subject: "Re: {last_subject}", body: "Hi {first_name},\n\nFollowing up on my note from {sent_ago}. I know your inbox is busy, so just bumping this up in case it got buried.\n\nStill keen to learn how {company} is building, and happy to keep it to 15 minutes whenever suits you.\n\nThanks,\n{my_name}" },
  { kind: "thank_you", subject: "Thank you, {first_name}", body: "Hi {first_name},\n\nThank you for making time to chat. I really appreciated hearing how {company} works.\n\nI'll keep you posted on how things go, and I'd be glad to help {company} however I can.\n\nBest,\n{my_name}" },
];

// ---------- connection + schema ----------
const g = globalThis as unknown as { db?: DatabaseSync; dbs?: Map<string, DatabaseSync> };
const dbs = (g.dbs ??= new Map());

/** Local: one database. Demo: the current visitor's own database, and never a shared one (fails closed). */
export function db(): DatabaseSync {
  if (!DEMO) return (g.db ??= open(process.env.DB_PATH ?? "chitthi.db"));
  const id = currentWorkspace();
  if (!id) throw new Error("No workspace bound to this call");
  let d = dbs.get(id);
  if (!d) {
    mkdirSync(DIR, { recursive: true });
    dbs.set(id, (d = open(fileOf(id))));
  }
  return d;
}
/** Closes a workspace's connection, so its file can be deleted. */
export function closeWorkspace(id: string) {
  dbs.get(id)?.close();
  dbs.delete(id);
}

function open(file: string) {
  const d = new DatabaseSync(file);
  d.exec(`
      CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS contacts (founder_id INTEGER PRIMARY KEY, stage TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT, founder_id INTEGER NOT NULL, kind TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
        status TEXT NOT NULL, via TEXT NOT NULL DEFAULT '', address_confirmed INTEGER NOT NULL DEFAULT 0, scheduled_at TEXT, sent_at TEXT,
        preview_url TEXT, error TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS meetings (id INTEGER PRIMARY KEY AUTOINCREMENT, founder_id INTEGER NOT NULL, starts_at TEXT NOT NULL, status TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, founder_id INTEGER NOT NULL, at TEXT NOT NULL, type TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS templates (kind TEXT PRIMARY KEY, subject TEXT NOT NULL, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, total INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0,
        cancelled INTEGER NOT NULL DEFAULT 0, ids TEXT NOT NULL, created_at TEXT NOT NULL, finished_at TEXT);`);
  // Added later: the user's own one-line "why them" for a founder, used by every draft to them.
  if (!(d.prepare("PRAGMA table_info(contacts)").all() as { name: string }[]).some((c) => c.name === "why"))
    d.exec("ALTER TABLE contacts ADD COLUMN why TEXT NOT NULL DEFAULT ''");
  return d;
}
const now = () => new Date().toISOString();

// ---------- profile ----------
export const EMPTY: Profile = { name: "", email: "", role: "", about: "", education: [], companies: [], skills: [], interests: [], stage: "any", extras: "", projects: [] };
// A demo visitor who hasn't saved anything has no file yet, and reading mustn't create one
// (health checks and crawlers would leave thousands of empty workspaces).
const untouched = () => {
  const id = DEMO && currentWorkspace();
  return !!id && !dbs.has(id) && !existsSync(fileOf(id));
};
export function getProfile(): Profile | null {
  if (untouched()) return null;
  const row = db().prepare("SELECT data FROM profile WHERE id = 1").get() as { data: string } | undefined;
  return row ? { ...EMPTY, ...JSON.parse(row.data) } : null;
}
export function saveProfile(p: Profile) {
  db().prepare("INSERT INTO profile (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data").run(JSON.stringify(p));
}

// ---------- pipeline ----------
export const getWhy = (id: number) => (db().prepare("SELECT why FROM contacts WHERE founder_id = ?").get(id) as { why: string } | undefined)?.why ?? "";
export const saveWhy = (id: number, why: string) => db().prepare("UPDATE contacts SET why = ? WHERE founder_id = ?").run(why.slice(0, 200), id);
export const getContact = (id: number) => (db().prepare("SELECT * FROM contacts WHERE founder_id = ?").get(id) as Contact | undefined) ?? null;
export const allContacts = () => db().prepare("SELECT * FROM contacts ORDER BY updated_at DESC").all() as Contact[];

export function logEvent(founderId: number, type: string, detail = "") {
  db().prepare("INSERT INTO events (founder_id, at, type, detail) VALUES (?, ?, ?, ?)").run(founderId, now(), type, detail);
}
export const eventsFor = (id: number) => db().prepare("SELECT * FROM events WHERE founder_id = ? ORDER BY at DESC, id DESC").all(id) as Event[];

/** Set a stage by hand (any direction). */
export function setStage(founderId: number, stage: Stage, detail = "") {
  const cur = getContact(founderId);
  db().prepare(`INSERT INTO contacts (founder_id, stage, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(founder_id) DO UPDATE SET stage = excluded.stage, updated_at = excluded.updated_at`).run(founderId, stage, now());
  if (cur?.stage !== stage) logEvent(founderId, "stage", detail || `Moved to ${STAGE_LABEL[stage]}`);
}
/** Automatic progress: only ever moves a person forward along drafted → … → sent. */
export function advance(founderId: number, stage: Stage, detail = "") {
  const order: Stage[] = ["drafted", "approved", "scheduled", "sent"];
  const cur = getContact(founderId)?.stage;
  if (cur && (!order.includes(cur) || order.indexOf(cur) >= order.indexOf(stage))) return;
  setStage(founderId, stage, detail);
}
export function saveNotes(founderId: number, notes: string) {
  if (!getContact(founderId)) setStage(founderId, "drafted", "Added to pipeline");
  db().prepare("UPDATE contacts SET notes = ?, updated_at = ? WHERE founder_id = ?").run(notes, now(), founderId);
}

// ---------- messages ----------
export const getMessage = (id: number) => (db().prepare("SELECT * FROM messages WHERE id = ?").get(id) as Message | undefined) ?? null;
export const messagesByStatus = (...s: MessageStatus[]) =>
  db().prepare(`SELECT * FROM messages WHERE status IN (${s.map(() => "?").join(",")}) ORDER BY COALESCE(scheduled_at, sent_at, created_at), id`).all(...s) as Message[];
export const messagesFor = (founderId: number) => db().prepare("SELECT * FROM messages WHERE founder_id = ? ORDER BY id DESC").all(founderId) as Message[];
export function addMessage(m: Pick<Message, "founder_id" | "kind" | "subject" | "body" | "via"> & { address_confirmed?: number }) {
  const r = db().prepare("INSERT INTO messages (founder_id, kind, subject, body, status, via, address_confirmed, created_at) VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)")
    .run(m.founder_id, m.kind, m.subject, m.body, m.via, m.address_confirmed ?? 0, now());
  return Number(r.lastInsertRowid);
}
export function updateMessage(id: number, f: Partial<Omit<Message, "id" | "founder_id" | "created_at">>) {
  const keys = Object.keys(f) as (keyof typeof f)[];
  if (!keys.length) return;
  db().prepare(`UPDATE messages SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...keys.map((k) => f[k] ?? null), id);
}
export const deleteMessage = (id: number) => db().prepare("DELETE FROM messages WHERE id = ?").run(id);
export const lastSent = (founderId: number) =>
  (db().prepare("SELECT * FROM messages WHERE founder_id = ? AND status = 'sent' ORDER BY sent_at DESC LIMIT 1").get(founderId) as Message | undefined) ?? null;

// ---------- meetings ----------
export const allMeetings = () => db().prepare("SELECT * FROM meetings ORDER BY starts_at").all() as Meeting[];
export const getMeeting = (id: number) => (db().prepare("SELECT * FROM meetings WHERE id = ?").get(id) as Meeting | undefined) ?? null;
export function addMeeting(founderId: number, startsAt: string, notes: string) {
  db().prepare("INSERT INTO meetings (founder_id, starts_at, status, notes) VALUES (?, ?, 'confirmed', ?)").run(founderId, startsAt, notes);
}
export const updateMeeting = (id: number, status: Meeting["status"], notes: string) =>
  db().prepare("UPDATE meetings SET status = ?, notes = ? WHERE id = ?").run(status, notes, id);

// ---------- templates + settings ----------
export function getTemplate(kind: MessageKind): Template {
  return (db().prepare("SELECT * FROM templates WHERE kind = ?").get(kind) as Template | undefined) ?? DEFAULT_TEMPLATES.find((t) => t.kind === kind)!;
}
export const saveTemplate = (t: Template) =>
  db().prepare("INSERT INTO templates (kind, subject, body) VALUES (?, ?, ?) ON CONFLICT(kind) DO UPDATE SET subject = excluded.subject, body = excluded.body").run(t.kind, t.subject, t.body);
export function getSettings(): Settings {
  const row = db().prepare("SELECT data FROM settings WHERE id = 1").get() as { data: string } | undefined;
  return row ? { ...DEFAULT_SETTINGS, ...JSON.parse(row.data) } : DEFAULT_SETTINGS;
}
export const saveSettings = (s: Settings) =>
  db().prepare("INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data").run(JSON.stringify(s));

// ---------- drafting jobs ----------
export const getJob = (id: number) => (db().prepare("SELECT * FROM jobs WHERE id = ?").get(id) as Job | undefined) ?? null;
export const runningJob = () => (db().prepare("SELECT * FROM jobs WHERE finished_at IS NULL ORDER BY id DESC LIMIT 1").get() as Job | undefined) ?? null;
export function addJob(ids: number[]) {
  return Number(db().prepare("INSERT INTO jobs (total, ids, created_at) VALUES (?, ?, ?)").run(ids.length, JSON.stringify(ids), now()).lastInsertRowid);
}
export const bumpJob = (id: number) => db().prepare("UPDATE jobs SET done = done + 1 WHERE id = ?").run(id);
export const finishJob = (id: number) => db().prepare("UPDATE jobs SET finished_at = ? WHERE id = ?").run(now(), id);
export const cancelJob = (id: number) => db().prepare("UPDATE jobs SET cancelled = 1 WHERE id = ?").run(id);
