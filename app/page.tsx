import Link from "next/link";
import { connection } from "next/server";
import { companies, DEFAULT_TEMPLATES, emailGuess, getProfile, people, person } from "@/lib/db";
import { fromTemplate, vars } from "@/lib/email";
import { norm, rank, score, type Profile } from "@/lib/match";
import { pins } from "@/lib/cities";
import india from "@/data/india.json";
import { CollegeDemo, type CollegeGroup } from "@/app/_components/college-demo";
import { IndiaMap } from "@/app/_components/india-map";
import { LandingMotion } from "@/app/_components/landing-motion";
import { Reason } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

// The hero letter is produced by the real matcher + template, for a sample student and a real founder.
const SAMPLE: Profile = {
  name: "Asha Rao", email: "", role: "ML engineering intern", about: "a final-year student who built a Hindi court-order summariser",
  education: ["IIIT Hyderabad"], companies: [], skills: ["Python", "NLP"], interests: ["Legal", "AI"], stage: "early",
};
const SAMPLE_FOUNDER = 12;
const STEPS: [string, string, string][] = [
  ["Add your CV", "We read your colleges, companies, skills and sectors. You fix anything we got wrong.", "bg-rani text-white"],
  ["Pick founders", "Ranked by what you share, with the reason shown on every row.", "bg-marigold text-aubergine"],
  ["Review each draft", "Edit, rewrite or delete. Guessed addresses need your tick first.", "bg-peacock text-white"],
  ["Send on a schedule", "A few a day, Tuesday to Thursday mornings by default, in IST.", "bg-sky text-aubergine"],
  ["Track to coffee", "Follow-ups after five quiet days, meetings in your calendar, a thank-you after.", "bg-parrot text-aubergine"],
];

function colleges(): CollegeGroup[] {
  const by = new Map<string, CollegeGroup>();
  for (const p of people()) for (const e of p.education) {
    const k = norm(e), g = by.get(k) ?? { college: e, people: [] };
    if (e.length < g.college.length) g.college = e;
    if (!g.people.some((x) => x.id === p.id)) g.people.push({ id: p.id, name: p.name, title: p.title, company: p.company.name });
    by.set(k, g);
  }
  return [...by.values()].filter((g) => g.people.length > 1).sort((a, b) => b.people.length - a.people.length).slice(0, 12);
}

async function Landing() {
  await connection();
  const me = getProfile(), all = people(), f = person(SAMPLE_FOUNDER) ?? all[0];
  const m = score(SAMPLE, f);
  const letter = fromTemplate(DEFAULT_TEMPLATES[0], vars(SAMPLE, f, m.reasons));
  const verified = all.filter((p) => emailGuess(p.id)?.confidence === "verified").length;
  const map = pins(companies());
  const top = rank(SAMPLE, all).slice(0, 5);
  const cta = me ? "/dashboard" : "/onboarding";

  return (
    <div className="overflow-x-hidden">
      <LandingMotion />
      {/* Before paint: a visitor who saw the envelope this session doesn't see it flash again. */}
      <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem("chitthi-intro"))document.getElementById("intro").style.display="none"}catch(e){}` }} />

      <section className="relative bg-peacock text-haldi">
        <div className="band" aria-hidden />
        <header className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-5">
          <span className="flex items-baseline gap-2"><span className="display text-[30px] leading-none text-marigold">Chitthi</span><span className="text-sm text-haldi/80" lang="hi">चिट्ठी</span></span>
          <Link href={cta} className="btn-send">{me ? "Open dashboard" : "Get started"}</Link>
        </header>

        <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-6 pt-10 pb-24 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <h1 data-headline className="display text-[clamp(44px,6.4vw,84px)] leading-[0.98] text-haldi">
              Write to founders like you already know them.
            </h1>
            <div data-hero-copy>
              <p className="mt-6 max-w-[54ch] text-lg text-haldi/90">
                Chitthi finds founders of Indian startups you genuinely share something with: a college, a past employer, the problem you care about.
                Then it drafts a short email that says only what&rsquo;s true.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href={cta} className="btn px-6 py-3 text-base">{me ? "Open dashboard" : "Start with your CV"}</Link>
                <span className="text-sm text-haldi/80">Free, runs on your laptop, no account.</span>
              </div>
            </div>
          </div>

          <figure className="relative mx-auto w-full max-w-[520px]">
            <div data-letter className="letter ruled relative rotate-[-2deg] p-7 pt-6 shadow-[8px_8px_0_var(--color-aubergine)]">
              <span data-stamp className="stamp absolute -top-4 right-6 rotate-6">DRAFT</span>
              <div className="border-b-2 border-aubergine/15 pb-3 text-sm text-aubergine">
                <div><span className="text-ink-soft">To </span><b>{f.name}</b>, {f.company.name}</div>
                <div className="mt-0.5 font-bold">{letter.subject}</div>
              </div>
              <p className="mt-4 whitespace-pre-line text-[15px] leading-[28px] text-aubergine">{letter.body}</p>
              {m.reasons.slice(0, 3).map((r, i) => (
                <span key={r} data-slap className={`pointer-events-none absolute ${["-top-5 left-1 sm:-left-7", "top-[46%] right-1 sm:-right-9", "-bottom-5 left-12"][i]}`}><Reason r={r} short /></span>
              ))}
            </div>
            <figcaption className="mt-8 text-center text-sm text-haldi/80">A real draft for a sample student. Every sticker is a fact the email is allowed to use.</figcaption>
          </figure>
        </div>
        <div className="band" aria-hidden />
      </section>

      <section className="border-b-2 border-aubergine bg-marigold">
        <p className="display mx-auto max-w-[1200px] px-6 py-10 text-[clamp(24px,3vw,38px)] leading-snug text-aubergine">
          {companies().length} Indian startups, {all.length} founders, and {verified} work emails confirmed by the company&rsquo;s own mail server.
        </p>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="display text-[clamp(32px,4vw,52px)] leading-tight">Your CV in, a ranked list out</h2>
        <div className="band-underline" aria-hidden />
        <p className="lede mt-4 mb-10">What {SAMPLE.name.split(" ")[0]}, the sample student above, sees: founders ranked by what they share with her, and why each one is there.</p>
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_2fr]">
          <div className="letter ruled p-6">
            <p className="font-bold text-aubergine">{SAMPLE.name.split(" ")[0]}&rsquo;s CV</p>
            <p className="mt-1 text-sm text-ink-soft">{SAMPLE.role}, {SAMPLE.about}.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[...SAMPLE.education, ...SAMPLE.skills, ...SAMPLE.interests].map((x) => <span key={x} className="sticker s-plain">{x}</span>)}
            </div>
          </div>
          <ol className="grid gap-3">
            {top.map((p, i) => (
              <li key={p.id} className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="display w-8 text-3xl leading-none text-rani">{i + 1}</span>
                <span className="min-w-[180px] flex-1"><b className="text-aubergine">{p.name}</b><span className="block text-sm text-ink-soft">{p.title}, {p.company.name}</span></span>
                <span className="flex flex-wrap gap-1.5">{p.match.reasons.slice(0, 3).map((r) => <Reason key={r} r={r} short />)}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="display text-[clamp(32px,4vw,52px)] leading-tight">Where the founders are</h2>
        <div className="band-underline" aria-hidden />
        <p className="lede mt-4 mb-10">Each beam of light is a city in our list: the more startups, the taller it rises and the warmer the ground glows. Hover one, or pick a city.</p>
        <IndiaMap polygons={india.polygons} pins={map.pins} abroad={map.abroad} />
      </section>

      <section className="border-y-2 border-aubergine bg-haldi-deep">
        <div className="mx-auto max-w-[1200px] px-6 py-20">
          <h2 className="display text-[clamp(32px,4vw,52px)] leading-tight">Pick your college, meet your founders</h2>
          <div className="band-underline mb-10" aria-hidden />
          <CollegeDemo groups={colleges()} />
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-20">
        <h2 className="display text-[clamp(32px,4vw,52px)] leading-tight">How it works</h2>
        <div className="band-underline mb-10" aria-hidden />
        <ol data-signs className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([t, d, tone], i) => (
            <li key={t} data-sign className={`tile ${tone} ${i % 2 ? "rotate-[1deg]" : "-rotate-[1deg]"}`}>
              <span className="display block text-5xl leading-none">{i + 1}</span>
              <h3 className="mt-3 text-lg font-extrabold">{t}</h3>
              <p className="mt-1 text-sm opacity-90">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-rani text-white">
        <div className="band" aria-hidden />
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-6 py-14">
          <p className="display text-[clamp(28px,3.6vw,46px)] leading-tight">Your first chitthi is five minutes away.</p>
          <Link href={cta} className="btn-send px-6 py-3 text-base">{me ? "Open dashboard" : "Start with your CV"}</Link>
        </div>
      </section>

      <footer className="bg-aubergine text-haldi">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-6 py-7 text-sm">
          <span className="stamp">TEST MODE</span>
          <span className="text-haldi/85">This build never emails a founder: every send goes to your own inbox. Data from public YC pages, company sites and press. Map outline by DataMeet India (CC-0).</span>
        </div>
      </footer>
    </div>
  );
}

export default scoped(Landing);
