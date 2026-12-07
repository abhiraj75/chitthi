// Drafting: outreach emails come from the local model, which sees ONLY the matched reasons and
// public company info and is told not to add other claims. Without a model, and for follow-ups
// and thank-yous, the user's editable templates are filled with the same facts.
// Sending: always to the user's own address (TEST_TO, the SMTP account, or the profile email when nothing is delivered). Never to founders.
import nodemailer from "nodemailer";
import { llmJson } from "./llm.ts";
import { currentWorkspace, DEMO, demoInbox } from "./workspace.ts";
import { same, type Person, type Profile } from "./match.ts";
import type { Message, Template } from "./db.ts";

export type Draft = { subject: string; body: string };

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const first = (name: string) => name.split(" ")[0];
// "an ML intern", "an engineer", "a UX designer": acronyms go by letter sound, words by vowel.
const article = (role: string) => {
  const r = role.replace(/^an? /i, ""), w = r.split(/\s/)[0];
  const an = /^[A-Z]{2,}$/.test(w) ? /^[AEFHILMNORSX]/.test(w) : /^[aeiou]/i.test(w);
  return `${an ? "an" : "a"} ${r}`;
};

/** Short subject hook from the strongest shared fact: "Fellow IIT Bombay alum | " */
function hook(reasons: string[]) {
  for (const r of reasons) {
    const edu = r.match(/both studied at (.+)$/); if (edu) return `Fellow ${edu[1]} alum | `;
    const co = r.match(/(?:both worked|You've worked) at (.+?)( before)?$/); if (co) return `Ex-${co[1]} too | `;
  }
  return "";
}

/** Rewrite moves through these. 0 is the user's own outreach template; the others say the same facts differently. */
export const TONES: { name: string; t?: Pick<Template, "subject" | "body"> }[] = [
  { name: "Standard" },
  { name: "Short", t: { subject: "{hook}{role} at {company}?", body: "Hi {first_name},\n\n{opener}{note} I'm {my_name}, and I'd love to join {company} as {role_with_article}.\n\n{project}Open to a quick chat this week?\n\n{my_name}" } },
  { name: "Story", t: { subject: "{hook}Why {company}", body: "Hi {first_name},\n\n{project}{opener}{note}{path}\n\nA bit about me: I'm {my_name}{about}.{skills} {why}I'd love to bring that to {company} as {role_with_article}.\n\nCould we find 15 minutes this week?\n\nBest,\n{my_name}" } },
];

const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "");

/** `note`: the user's own "why them" line for this founder, used as written. */
export function vars(me: Profile, f: Person, reasons: string[], note = ""): Record<string, string> {
  const c = f.company;
  // The founder's own path, from their sourced background: companies before this one that you don't share (shared ones are the opener).
  const before = f.companies.filter((x) => !same(x, c.name) && !me.companies.some((m) => same(m, x))).slice(0, 2);
  const n = note.trim().replace(/[.\s]+$/, "");
  const shared = reasons.find((r) => /both|worked at/.test(r));
  const sector = reasons.map((r) => r.match(/works in ([^,]+?)(?:,|, which| which)/)?.[1]).find(Boolean); // same fact the matcher found
  // The project the matcher picked for this company, own paragraph, link on its own so mail apps can click it.
  const pname = reasons.map((r) => r.match(/^Your project (.+?) is in /)?.[1]).find(Boolean);
  const proj = pname ? (me.projects ?? []).find((x) => x.name === pname) : undefined;
  const role = (me.role || "intern").replace(/^[A-Z](?=[a-z])/, (ch) => ch.toLowerCase()); // "Full-stack intern" reads "a full-stack intern" mid-sentence
  return {
    first_name: first(f.name), company: c.name, my_name: me.name || "[your name]", role, role_with_article: article(role), hook: hook(reasons),
    opener: shared
      ? `${shared.replace(/^You and \w+ both/, "We both").replace(/^You both/, "We both").replace(/^You've/, "I've")}, so I wanted to reach out.`
      : `I've been following ${c.name}: ${c.one_liner.replace(/\.$/, "")}.`,
    about: me.about ? `, ${me.about.replace(/\.$/, "")}` : "",
    skills: me.skills.length ? ` I mostly work with ${me.skills.slice(0, 3).join(", ")}.` : "",
    why: sector ? `${sector} is exactly the space I want to build in, and ` : "",
    path: before.length ? ` I noticed you were at ${and(before)} before ${c.name}.` : "",
    note: n ? ` ${n[0].toUpperCase()}${n.slice(1)}.` : "",
    project: proj ? `Something I built that's close to what you do: ${proj.name}${proj.about ? `, ${proj.about}` : ""}${proj.link ? `\n${proj.link}` : "."}\n\n` : "",
  };
}

export function fromTemplate(t: Template, v: Record<string, string>): Draft {
  const subject = fill(t.subject, v).trim();
  return { subject: subject.charAt(0).toUpperCase() + subject.slice(1), body: fill(t.body, v).replace(/ {2,}/g, " ").trim() };
}

// DRAFTS=template skips the model for drafting. Small CPU-only models (the hosted demo) read CVs well but
// drift when writing, so there the grounded templates write; a 7B+ model on your laptop drafts well.
export async function draftOutreach(me: Profile, f: Person, reasons: string[], t: Template, note = "", tone = 0): Promise<Draft & { via: "llm" | "template" }> {
  const v = vars(me, f, reasons, note), project = v.project.trim(), alt = TONES[tone]?.t;
  if (alt) return { ...fromTemplate({ ...t, ...alt }, v), via: "template" }; // other tones are templates on any setup
  const ai = process.env.DRAFTS === "template" ? null : await llmJson<Draft>(`Write a short cold email (under 110 words) from a job seeker to a startup founder.
Use ONLY these facts. Do not invent anything else: no compliments, admiration, metrics, feelings or shared history that is not listed.

Sender: ${me.name}. Looking for: ${me.role}. About: ${me.about}. Skills: ${me.skills.join(", ")}.${me.extras ? ` Outside work: ${me.extras}.` : ""}
Founder: ${f.name}, ${f.title} at ${f.company.name}. Company: ${f.company.one_liner}.${f.companies.length ? ` Founder's earlier companies: ${f.companies.join(", ")}.` : ""}${note.trim() ? `
Why the sender picked this company, in their own words (include it, as written): ${note.trim()}` : ""}
What they have in common (lead with the strongest one): ${reasons.join("; ") || "none, so lead with genuine interest in the company"}.${project ? `
Relevant project (mention it once; give its link exactly as written): ${project}` : ""}

Tone: warm, direct, specific, no flattery. Sound like a person, not a list: mention at most 2 skills, and never say
"X fits what you build". Lead with the shared college or company if there is one. End by asking for a 15-minute chat.
Sign off with the sender's name.
Reply as JSON: {"subject": "...", "body": "..."}`);
  if (ai?.subject && ai?.body) return { subject: ai.subject, body: ai.body, via: "llm" };
  return { ...fromTemplate(t, v), via: "template" };
}

export function draftFollowUp(me: Profile, f: Person, last: Message, t: Template): Draft {
  const days = Math.max(1, Math.round((Date.now() - new Date(last.sent_at ?? last.created_at).getTime()) / 86_400_000));
  return fromTemplate(t, { ...vars(me, f, []), last_subject: last.subject, sent_ago: `${days} day${days === 1 ? "" : "s"} ago` });
}

export const draftThankYou = (me: Profile, f: Person, t: Template): Draft => fromTemplate(t, vars(me, f, []));

// ---------- sending (test mode) ----------
const g = globalThis as unknown as { mailer?: ReturnType<typeof nodemailer.createTransport> };
async function mailer() {
  if (g.mailer) return g.mailer;
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    // Your own SMTP (e.g. Gmail + app password), or a local Mailpit catcher, which needs no login.
    const auth = process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined;
    g.mailer = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth });
  } else {
    // Free throwaway inbox from Ethereal: nothing is delivered, you get a preview link.
    const acc = await nodemailer.createTestAccount();
    g.mailer = nodemailer.createTransport({ host: acc.smtp.host, port: acc.smtp.port, secure: acc.smtp.secure, auth: { user: acc.user, pass: acc.pass } });
  }
  return g.mailer;
}
export const sendingVia = () =>
  process.env.MAILPIT_URL ? "the built-in test inbox, where nothing leaves this server" : process.env.SMTP_HOST ? `your SMTP (${process.env.SMTP_HOST})` : "Ethereal test inbox";

/** Where test sends go. In the demo, each workspace has its own address, so its inbox shows only its mail. */
export function testRecipient(me: Profile) {
  const ws = DEMO ? currentWorkspace() : undefined;
  if (ws) return demoInbox(ws);
  return process.env.TEST_TO || (process.env.SMTP_USER ?? (me.email || (process.env.MAILPIT_URL ? "you@chitthi.test" : "")));
}

export async function sendTest(me: Profile, d: Draft, founderEmail: string | null) {
  // Real SMTP (logged in) only ever sends to TEST_TO or the SMTP account itself: the profile email is
  // editable by whoever uses the app, so it can't be allowed to pick the recipient of a real email.
  // Ethereal and Mailpit deliver nowhere, so they use the profile email (or the workspace's address in the demo).
  const to = testRecipient(me);
  if (!to) throw new Error("Add your own email in Settings first. Test sends only ever go to you.");
  const info = await (await mailer()).sendMail({
    from: process.env.SMTP_USER || me.email || "test@example.com",
    to, // hard guard: founders are never the recipient
    subject: `[TEST → ${founderEmail ?? "founder"}] ${d.subject}`,
    text: d.body,
  });
  return { to, previewUrl: (nodemailer.getTestMessageUrl(info) || (process.env.MAILPIT_URL ? "/inbox" : null)) as string | null };
}
