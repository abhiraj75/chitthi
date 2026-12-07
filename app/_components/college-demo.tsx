"use client";
// "Pick your college, meet your founders": a live taste of the matcher on the landing page.
import Link from "next/link";
import { useState } from "react";

export type CollegeGroup = { college: string; people: { id: number; name: string; title: string; company: string }[] };
const TONES = ["s-rani", "s-peacock", "s-marigold", "s-sky", "s-parrot"];

export function CollegeDemo({ groups }: { groups: CollegeGroup[] }) {
  const [pick, setPick] = useState(groups[0]?.college);
  const cur = groups.find((g) => g.college === pick);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="mb-3 font-bold">Where did you study?</p>
        <div className="flex flex-wrap gap-2.5">
          {groups.map((g, i) => (
            <button key={g.college} onClick={() => setPick(g.college)} aria-pressed={g.college === pick}
              className={`sticker cursor-pointer transition-transform hover:-translate-y-0.5 ${g.college === pick ? TONES[i % TONES.length] + " scale-110" : "s-plain"}`}>
              {g.college} <span className="opacity-70">{g.people.length}</span>
            </button>
          ))}
        </div>
        <p className="mt-5 text-sm text-ink-soft">A shared college is worth 3 points, the most of any signal. Add your CV and we&rsquo;ll match on companies, sectors and skills too.</p>
      </div>
      {cur && (
        <div key={cur.college} className="letter ruled pop-in p-5">
          <p className="display text-2xl">{cur.people.length} {cur.college} founder{cur.people.length === 1 ? "" : "s"} you could write to</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {cur.people.slice(0, 8).map((p) => (
              <li key={p.id} className="rounded-lg border-2 border-aubergine bg-white px-3 py-2 shadow-[2px_2px_0_var(--color-aubergine)]">
                <span className="block text-sm font-bold">{p.name}</span>
                <span className="block truncate text-xs text-ink-soft">{p.title}, {p.company}</span>
              </li>
            ))}
          </ul>
          <Link href="/onboarding" className="btn mt-5">Write to them</Link>
        </div>
      )}
    </div>
  );
}
