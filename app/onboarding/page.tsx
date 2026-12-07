import Link from "next/link";
import { EMPTY, getProfile } from "@/lib/db";
import { addFact, addProject, importCv, removeFact, removeProject, saveExtras, saveGoals } from "../actions";
import { CvFile, Submit } from "@/app/_components/client";
import { one, type SP } from "@/app/_components/ui";
import { scoped } from "@/app/scoped";

export const metadata = { title: "Set up" };

const STEPS = ["Your CV", "What you want", "Outside work"];
const TONE = { education: "s-rani", companies: "s-peacock", skills: "s-sky", interests: "s-marigold" } as const;
const GROUPS = [["education", "Education"], ["companies", "Companies"], ["skills", "Skills"], ["interests", "Sectors"]] as const;

async function Onboarding({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const step = Math.min(3, Math.max(1, Number(one(sp.step)) || 1));
  const read = one(sp.read), error = one(sp.error);
  const p = getProfile() ?? EMPTY;
  const here = `/onboarding?step=${step}`;
  const facts = GROUPS.reduce((n, [k]) => n + p[k].length, 0);

  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-peacock text-haldi">
        <div className="band" aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link href="/" className="display text-[26px] leading-none text-marigold">Chitthi</Link>
          <ol className="flex flex-wrap gap-2 text-sm" aria-label="Setup steps">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i + 1 === step ? "step" : undefined}
                className={`flex items-center gap-2 rounded-full border-2 px-3 py-1 font-bold ${i + 1 === step ? "border-aubergine bg-marigold text-aubergine shadow-[2px_2px_0_var(--color-aubergine)]" : i + 1 < step ? "border-haldi/40 text-haldi" : "border-transparent text-haldi/60"}`}>
                <span className="display tabular-nums">{i + 1 < step ? "✓" : i + 1}</span> {s}
              </li>
            ))}
          </ol>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1080px] gap-8 px-6 py-10 lg:grid-cols-[1fr_380px]">
        <section>
          {error && <p role="alert" className="flash-err">{error}</p>}

          {step === 1 && (
            <form action={importCv} className="space-y-5">
              <div>
                <h1 className="h1 text-[40px]">Start with your CV</h1>
                <p className="lede mt-2">We read your colleges, past companies, skills and sectors, and match them against founders. You can fix anything we get wrong on the right.</p>
              </div>
              {facts > 0 && (
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" name="replace" value="1" defaultChecked={!!sp.replace} className="accent-rani" />
                  This is a different CV: replace the colleges, companies, skills and projects on the right
                </label>
              )}
              <CvFile />
              <div>
                <label className="label" htmlFor="cvtext">Or paste it</label>
                <textarea id="cvtext" name="cvtext" rows={5} className="input" placeholder="Paste your CV or LinkedIn About section" />
              </div>
              <div className="flex items-center justify-between">
                {facts ? <Link href="/onboarding?step=2" className="btn-quiet">Keep what's on the right and continue</Link> : <span />}
                <Submit pending="Reading your CV…">Read my CV</Submit>
              </div>
            </form>
          )}

          {step === 2 && (
            <form key={p.interests.join()} action={saveGoals} className="space-y-5">
              <div>
                <h1 className="h1 text-[40px]">What are you looking for?</h1>
                {read && <p className="mt-2 text-sm text-verified">Read {facts} facts from your CV {read === "llm" ? "with the model" : "with keyword rules (no model was available)"}. Check them on the right.</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="name">Your name</label><input id="name" name="name" required defaultValue={p.name} className="input" /></div>
                <div>
                  <label className="label" htmlFor="email">Your email</label><input id="email" name="email" type="email" required defaultValue={p.email} className="input" />
                  <p className="hint">Test sends come here. Founders never get an email.</p>
                </div>
              </div>
              <div><label className="label" htmlFor="role">Role you want</label><input id="role" name="role" required defaultValue={p.role} placeholder="Full-stack engineering intern" className="input" /></div>
              <div>
                <label className="label" htmlFor="about">One line about you</label><input id="about" name="about" defaultValue={p.about} placeholder="a final-year CS student who has shipped three products" className="input" />
                <p className="hint">Goes into emails as &ldquo;I&rsquo;m {p.name || "Asha"}, …&rdquo;</p>
              </div>
              <div>
                <label className="label" htmlFor="interests">Sectors you care about</label><input id="interests" name="interests" defaultValue={p.interests.join(", ")} placeholder="Fintech, AI, Education" className="input" />
                <p className="hint">Comma separated. A sector match adds 2 points per sector.</p>
              </div>
              <fieldset>
                <legend className="label">Company size</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {([["any", "Any size", "Large companies ranked a little lower"], ["early", "Early", "Under 50 people"], ["growth", "Growth", "50 to 499 people"], ["large", "Large welcome", "500+ people, no penalty"]] as const).map(([v, l, d]) => (
                    <label key={v} className="flex cursor-pointer items-start gap-2 rounded-lg border-2 border-rule bg-white px-3 py-2 has-checked:border-aubergine has-checked:bg-marigold-soft has-checked:shadow-[3px_3px_0_var(--color-aubergine)]">
                      <input type="radio" name="stage" value={v} defaultChecked={p.stage === v} className="mt-1 accent-ink" />
                      <span><span className="text-sm font-medium">{l}</span><span className="block text-xs text-muted">{d}</span></span>
                    </label>
                  ))}
                </div>
                <p className="hint">Size comes from a stated headcount only. Companies without one count as unknown.</p>
              </fieldset>
              <div className="flex items-center justify-between">
                <Link href="/onboarding?step=1" className="btn-quiet">Back</Link>
                <Submit pending="Saving…">Continue</Submit>
              </div>
            </form>
          )}

          {step === 3 && (
            <form action={saveExtras} className="space-y-5">
              <div>
                <h1 className="h1 text-[40px]">Anything outside work?</h1>
                <p className="lede mt-2">Clubs, hackathons, open source, side projects. We pick up skills and sectors from it, and a model-written draft may mention it.</p>
              </div>
              <textarea name="extras" rows={6} defaultValue={p.extras} className="input" placeholder="Won Smart India Hackathon 2025 with a crop-price app; maintain a small React Native library; run the college fintech club" />
              <p className="hint">We don&rsquo;t ask about hometown or school: we hold no such data on founders, so we couldn&rsquo;t use it truthfully.</p>
              <div className="flex items-center justify-between">
                <Link href="/onboarding?step=2" className="btn-quiet">Back</Link>
                <div className="flex gap-2">
                  <Link href="/dashboard" className="btn-ghost">Skip</Link>
                  <Submit pending="Finding founders…">Finish and see founders</Submit>
                </div>
              </div>
            </form>
          )}
        </section>

        <aside className="letter h-fit p-5 lg:sticky lg:top-6" aria-label="What we read">
          <h2 className="display text-2xl">What we read</h2>
          <p className="mb-4 text-xs text-ink-soft">Matching runs on these. Remove anything wrong, add anything missing.</p>
          {GROUPS.map(([k, label]) => (
            <div key={k} className="mb-4">
              <h3 className="mb-2 text-sm font-extrabold">{label}</h3>
              <div className="flex flex-wrap gap-2">
                {p[k].map((v) => (
                  <form key={v} action={removeFact}>
                    <input type="hidden" name="field" value={k} /><input type="hidden" name="value" value={v} /><input type="hidden" name="back" value={here} />
                    <button className={`sticker cursor-pointer ${TONE[k]} hover:opacity-80`} aria-label={`Remove ${v}`}>{v} <span aria-hidden>×</span></button>
                  </form>
                ))}
                <form action={addFact} className="flex">
                  <input type="hidden" name="field" value={k} /><input type="hidden" name="back" value={here} />
                  <input name="value" aria-label={`Add to ${label}`} placeholder="Add" className="w-24 rounded-full border-2 border-dashed border-aubergine/40 bg-white/60 px-3 py-1 text-xs font-semibold outline-none focus:w-40 focus:border-aubergine focus:bg-white" />
                </form>
              </div>
            </div>
          ))}
          <div className="mb-4">
            <h3 className="mb-2 text-sm font-extrabold">Projects</h3>
            <div className="flex flex-wrap gap-2">
              {(p.projects ?? []).map((x) => (
                <div key={x.name} className="sticker s-parrot" title={x.about || undefined}>
                  {x.link ? <a href={x.link} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{x.name} <span aria-hidden>↗</span></a> : x.name}
                  <form action={removeProject} className="inline">
                    <input type="hidden" name="name" value={x.name} /><input type="hidden" name="back" value={here} />
                    <button className="cursor-pointer hover:opacity-70" aria-label={`Remove ${x.name}`}>×</button>
                  </form>
                </div>
              ))}
              <form action={addProject} className="flex">
                <input type="hidden" name="back" value={here} />
                <input name="value" aria-label="Add a project: name, what it is, and a link" placeholder="Add" title="Name: what it is https://link"
                  className="w-24 rounded-full border-2 border-dashed border-aubergine/40 bg-white/60 px-3 py-1 text-xs font-semibold outline-none focus:w-64 focus:border-aubergine focus:bg-white" />
              </form>
            </div>
            <p className="mt-1 text-[11px] text-ink-soft">The one closest to each founder&rsquo;s field goes in your email, with its link. Add as &ldquo;Name: what it is https://link&rdquo;.</p>
          </div>
          {!facts && <p className="text-sm text-ink-soft">Nothing yet. Read your CV, or add facts by hand.</p>}
        </aside>
      </div>
    </div>
  );
}

export default scoped(Onboarding);
