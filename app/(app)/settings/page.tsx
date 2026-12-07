import Link from "next/link";
import { companies, EMPTY, founders, getProfile, getSettings, getTemplate, type MessageKind } from "@/lib/db";
import { sendingVia, testRecipient } from "@/lib/email";
import { formatProject } from "@/lib/projects";
import emails from "@/data/emails.json";
import { saveProfileAction, saveSendingAction, saveTemplateAction } from "../../actions";
import { Submit } from "@/app/_components/client";
import { Flash, PageHead, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Settings" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TEMPLATES: [MessageKind, string, string][] = [
  ["outreach", "First email", "Used whenever the model doesn't write the draft. {first_name} {company} {my_name} {role} {role_with_article} {opener} {about} {skills} {why} {hook} {project}"],
  ["follow_up", "Follow-up", "{first_name} {company} {my_name} {last_subject} {sent_ago}"],
  ["thank_you", "Thank-you", "{first_name} {company} {my_name}"],
];

async function Settings({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const p = getProfile() ?? EMPTY, s = getSettings();
  const conf = Object.values(emails as Record<string, { confidence: string }>).reduce<Record<string, number>>((a, e) => ((a[e.confidence] = (a[e.confidence] ?? 0) + 1), a), {});
  const field = (name: "name" | "email" | "role" | "about", label: string) => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={p[name]} className="input" /></div>
  );
  const listField = (name: "education" | "companies" | "skills" | "interests", label: string) => (
    <div className="sm:col-span-2"><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={p[name].join(", ")} className="input" /><p className="hint">Comma separated</p></div>
  );

  return (
    <>
      <PageHead title="Settings" />
      <Flash sp={sp} ok={{ saved: "Saved." }} />
      <div className="max-w-3xl space-y-8">
        <section id="profile" className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="display text-2xl">Your profile</h2>
            <Link href="/onboarding?step=1&replace=1" className="btn-ghost">Upload a new CV</Link>
          </div>
          <p className="mb-4 text-sm text-ink-soft">Ranking and emails use only these facts.</p>
          <form action={saveProfileAction} className="grid gap-4 sm:grid-cols-2">
            {field("name", "Name")}{field("email", "Your email (test sends go here)")}{field("role", "Role you want")}
            <div><label className="label" htmlFor="stage">Company size</label>
              <select id="stage" name="stage" defaultValue={p.stage} className="input">
                <option value="any">Any size (large ranked lower)</option><option value="early">Early (under 50)</option><option value="growth">Growth (50–499)</option><option value="large">Large welcome (500+)</option>
              </select></div>
            <div className="sm:col-span-2">{field("about", "One line about you")}</div>
            {listField("education", "Education")}{listField("companies", "Companies and internships")}{listField("skills", "Skills")}{listField("interests", "Sectors")}
            <div className="sm:col-span-2"><label className="label" htmlFor="extras">Outside work</label><textarea id="extras" name="extras" rows={3} defaultValue={p.extras} className="input" /></div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="projects">Projects</label>
              <textarea id="projects" name="projects" rows={3} defaultValue={(p.projects ?? []).map(formatProject).join("\n")} placeholder="PaySplit: a UPI bill-splitting app https://github.com/you/paysplit" className="input" />
              <p className="hint">One per line: name, what it is, and a link. The one closest to each founder&rsquo;s field goes in your email.</p>
            </div>
            <div className="sm:col-span-2"><Submit pending="Saving…">Save profile</Submit></div>
          </form>
        </section>

        <section id="templates" className="panel p-5">
          <h2 className="display text-2xl">Templates</h2>
          <p className="mb-4 text-sm text-ink-soft">Words in braces are filled in for each person. Unknown ones are left as typed.</p>
          <div className="space-y-6">
            {TEMPLATES.map(([kind, label, vars]) => {
              const t = getTemplate(kind);
              return (
                <form key={kind} action={saveTemplateAction} className="space-y-2">
                  <input type="hidden" name="kind" value={kind} />
                  <h3 className="font-medium">{label}</h3>
                  <label className="sr-only" htmlFor={`${kind}-s`}>Subject</label><input id={`${kind}-s`} name="subject" defaultValue={t.subject} className="input" />
                  <label className="sr-only" htmlFor={`${kind}-b`}>Body</label><textarea id={`${kind}-b`} name="body" rows={8} defaultValue={t.body} className="input leading-relaxed" />
                  <p className="hint">{vars}</p>
                  <Submit className="btn-ghost" pending="Saving…">Save {label.toLowerCase()} template</Submit>
                </form>
              );
            })}
          </div>
        </section>

        <section id="sending" className="panel p-5">
          <h2 className="display text-2xl">Sending</h2>
          <p className="mb-4 text-sm text-ink-soft">Defaults for the schedule screen. Times are IST.</p>
          <form action={saveSendingAction} className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <label key={d} className="cursor-pointer rounded-lg border-2 border-aubergine bg-white px-3.5 py-1.5 text-sm font-bold shadow-[2px_2px_0_var(--color-aubergine)] has-checked:bg-rani has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-ink/40">
                  <input type="checkbox" name="days" value={i} defaultChecked={s.days.includes(i)} className="sr-only" />{d}
                </label>
              ))}
            </div>
            <div className="grid max-w-md grid-cols-3 gap-3">
              <div><label className="label" htmlFor="start">From</label><input id="start" name="start" type="time" defaultValue={s.start} className="input" /></div>
              <div><label className="label" htmlFor="end">Until</label><input id="end" name="end" type="time" defaultValue={s.end} className="input" /></div>
              <div><label className="label" htmlFor="cap">Per day</label><input id="cap" name="cap" type="number" min={1} defaultValue={s.cap} className="input" /></div>
            </div>
            <Submit className="btn-ghost" pending="Saving…">Save sending defaults</Submit>
          </form>
          <dl className="mt-5 grid gap-3 border-t border-rule pt-4 text-sm sm:grid-cols-2">
            <div><dt className="font-medium">Sends through</dt><dd className="text-ink-soft">{sendingVia()}. Set SMTP_HOST in .env.local to use your own inbox.</dd></div>
            <div><dt className="font-medium">Test mode <span className="stamp ml-1">ON</span></dt><dd className="text-ink-soft">Always on in this build. Every email goes to {testRecipient(p) || "your email"}, never to a founder.</dd></div>
          </dl>
        </section>

        <section id="data" className="panel p-5">
          <h2 className="display text-2xl">Data</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {companies().length} startups and {founders().length} founders. Of their emails, {conf.verified ?? 0} are verified by the mail server, {conf["catch-all"] ?? 0} are on catch-all domains, {conf.pattern ?? 0} are pattern guesses, and {conf.none ?? 0} weren&rsquo;t found.
          </p>
          <p className="mt-2 text-sm text-ink-soft">Rebuild the YC list with <code className="rounded bg-inland px-1">pnpm build-db</code>, and re-check new founders&rsquo; emails with <code className="rounded bg-inland px-1">pnpm find-emails</code>.</p>
        </section>
      </div>
    </>
  );
}

export default scoped(Settings);
