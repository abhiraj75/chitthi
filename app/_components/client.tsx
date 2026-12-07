"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";

export function Submit({ children, pending, className = "btn", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pending?: string }) {
  const s = useFormStatus();
  const mine = s.pending && (!rest.formAction || s.action === rest.formAction);
  return (
    <button {...rest} className={className} disabled={s.pending || rest.disabled} aria-busy={mine}>
      {mine ? pending ?? "Working…" : children}
    </button>
  );
}

/** CV drop box: the file input covers the whole box, so a drop anywhere lands on it; reading starts at once. */
export function CvFile() {
  const [name, setName] = useState("");
  const s = useFormStatus();
  return (
    <label className="relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[3px] border-dashed border-marigold bg-white px-6 py-12 text-center transition-colors hover:border-rani hover:bg-marigold-soft/40 has-focus-visible:border-rani">
      <span className="display text-3xl">{s.pending && name ? "Reading your CV…" : "Drop your CV here"}</span>
      <span className="text-sm text-muted">{name || "or click to choose a PDF or text file"}</span>
      <input type="file" name="cv" accept="application/pdf,.txt,.md" aria-label="Your CV, PDF or text file" className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => { const f = e.currentTarget.files?.[0]; setName(f?.name ?? ""); if (f) e.currentTarget.form?.requestSubmit(); }} />
    </label>
  );
}

/** Header checkbox + live "Draft emails for N" count for the People table's bulk form. */
export function BulkBar({ form, total }: { form: string; total: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const boxes = () => [...document.querySelectorAll<HTMLInputElement>(`input[name=ids][form=${form}]`)];
    const sync = () => setN(boxes().filter((b) => b.checked).length);
    document.addEventListener("change", sync);
    sync();
    return () => document.removeEventListener("change", sync);
  }, [form]);
  const toggle = (on: boolean) => {
    document.querySelectorAll<HTMLInputElement>(`input[name=ids][form=${form}]`).forEach((b) => (b.checked = on));
    document.dispatchEvent(new Event("change"));
  };
  return (
    <div className="flex items-center gap-3">
      <label className="flex items-center gap-2 text-sm text-ink-soft">
        <input type="checkbox" checked={n > 0 && n === total} onChange={(e) => toggle(e.target.checked)} className="h-4 w-4 accent-ink" />
        {n ? `${n} selected` : "Select all on this page"}
      </label>
      <button form={form} className="btn" disabled={!n}>Draft emails for {n || "selected"}</button>
    </div>
  );
}

/** Re-renders the server page every `ms` until `done`. */
export function AutoRefresh({ ms = 1500, done }: { ms?: number; done: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [done, ms, router]);
  return null;
}

const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a number up from 0 when it first renders (GSAP). */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!ref.current || calm() || !value) return;
    const o = { n: 0 }, el = ref.current;
    const t = gsap.to(o, { n: value, duration: 0.9, ease: "power3.out", onUpdate: () => { el.textContent = String(Math.round(o.n)); } });
    return () => { t.kill(); el.textContent = String(value); };
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

const CONFETTI = ["#d4197f", "#ffb000", "#0b5563", "#3ba7d9", "#2ba84a"];
/** A short burst of paper confetti for real milestones (meeting booked, emails scheduled). */
export function Celebrate() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || calm()) return;
    const bits = [...root.children] as HTMLElement[];
    const tl = gsap.timeline();
    bits.forEach((b, i) => {
      tl.fromTo(b, { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }, {
        x: gsap.utils.random(-260, 260), y: gsap.utils.random(-180, 40), rotate: gsap.utils.random(-540, 540),
        duration: 1.1, ease: "power3.out",
      }, i * 0.012).to(b, { y: "+=160", opacity: 0, duration: 0.9, ease: "power1.in" }, ">-0.2");
    });
    return () => { tl.kill(); };
  }, []);
  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed top-24 left-1/2 z-50 h-0 w-0">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} className="absolute block h-3 w-2 rounded-[2px] opacity-0" style={{ background: CONFETTI[i % CONFETTI.length] }} />
      ))}
    </div>
  );
}

/** "Know their address? Check it": hashes what you type in the browser and compares it with the
 *  SHA-256 we publish, so the finder's results can be verified without the list being public. */
export function CheckAddress({ hash }: { hash: string }) {
  const [res, setRes] = useState<boolean | null>(null);
  async function check(v: string) {
    if (!v.includes("@")) return setRes(null);
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v.trim().toLowerCase()));
    setRes([...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("") === hash);
  }
  return (
    <label className="mt-2 block text-xs">
      <span className="text-ink-soft">Know their address? Check it against ours:</span>
      <input type="email" className="input mt-1 py-1 text-sm" placeholder="name@company.com" onChange={(e) => void check(e.target.value)} />
      {res !== null && <span className={`mt-1 block font-bold ${res ? "text-verified" : "text-rani"}`} aria-live="polite">{res ? "✓ Matches what we found" : "Doesn't match"}</span>}
    </label>
  );
}
