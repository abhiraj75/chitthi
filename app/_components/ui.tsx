import Link from "next/link";
import { emailGuess, STAGE_LABEL, type Stage } from "@/lib/db";
import { sizeBand, SIZE_LABEL } from "@/lib/match";

export type SP = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export const ist = (iso: string, o: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }) =>
  new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o });
export function ago(iso: string) {
  const d = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (d < 1) return "just now";
  if (d < 60) return `${d} min ago`;
  if (d < 1440) return `${Math.round(d / 60)} h ago`;
  const days = Math.round(d / 1440);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
export const daysSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86_400_000;
export const FOLLOW_UP_DAYS = 5;

const AVATAR = ["bg-peacock text-white", "bg-rani text-white", "bg-marigold text-aubergine", "bg-sky text-aubergine", "bg-parrot text-aubergine", "bg-aubergine text-marigold"];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function Avatar({ name, logo, size = 40 }: { name: string; logo?: string; size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div className={`display grid h-full w-full place-items-center rounded-full border-2 border-aubergine pt-0.5 ${AVATAR[hash(name) % AVATAR.length]}`} style={{ fontSize: size * 0.38 }}>
        {name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo && <img src={logo} alt="" className="absolute -right-1 -bottom-1 h-[46%] w-[46%] rounded-md border-2 border-aubergine bg-white object-contain" />}
    </div>
  );
}

/** Match reasons (lib/match.ts score()) as stickers, coloured by kind. `short` trims them for tables. */
const REASONS: [RegExp, string, (m: RegExpMatchArray) => string][] = [
  [/both studied at (.+)$/, "s-rani", (m) => `${m[1]} alum`],
  [/You both worked at (.+)$/, "s-peacock", (m) => `Both ex-${m[1]}`],
  [/You've worked at (.+) before$/, "s-peacock", (m) => `You worked at ${m[1]}`],
  [/works in (.+), which you're interested in$/, "s-marigold", (m) => m[1].split(", ").slice(0, 2).join(", ")],
  [/Your (.+) experience fits/, "s-sky", (m) => { const k = m[1].split(", "); return k.length > 1 ? `${k[0]} +${k.length - 1} skills` : `${k[0]} skills`; }],
  [/is hiring/, "s-parrot", () => "Hiring now"],
  [/team \(/, "s-plain", (m) => m.input!.split(" team")[0] + " team"],
];
export function Reason({ r, short }: { r: string; short?: boolean }) {
  const hit = REASONS.map(([re, tone, f]) => { const m = r.match(re); return m && { tone, text: f(m) }; }).find(Boolean);
  return <span className={`sticker ${hit?.tone ?? "s-plain"} ${short ? "whitespace-nowrap" : ""}`} title={r}>{short && hit ? hit.text : r}</span>;
}

export function EmailBadge({ id, full }: { id: number; full?: boolean }) {
  const g = emailGuess(id);
  if (!g?.display) return <span className="chip text-muted" title={g?.method}>No address found</span>;
  if (g.confidence === "verified") return <span className="chip-ok" title={g.method}>✓ {full ? g.display : "Verified"}</span>;
  return <span className="chip-warn" title={g.method}>{full ? `${g.display} (${g.confidence === "catch-all" ? "catch-all domain" : "pattern guess"})` : g.confidence === "catch-all" ? "Catch-all" : "Guess"}</span>;
}

export function SizeBadge({ n }: { n: number }) {
  const b = sizeBand(n);
  return <span className={b === "large" ? "chip-warn" : "chip"} title={n ? `${n}${b === "large" ? "+" : ""} people (stated by source)` : "No source states a headcount"}>{SIZE_LABEL[b]}</span>;
}

const STAGE_TONE: Partial<Record<Stage, string>> = {
  drafted: "chip border-sky bg-[#e2f3fb]", approved: "chip border-sky bg-[#e2f3fb]", scheduled: "chip-warn", sent: "chip-ink",
  replied: "chip-ok", meeting: "chip border-rani bg-[#fde4f1] text-rani-deep", done: "chip-ok", not_interested: "chip text-muted", no_reply: "chip text-muted",
};
export const StageBadge = ({ stage }: { stage?: Stage | null }) =>
  stage ? <span className={STAGE_TONE[stage] ?? "chip"}>{STAGE_LABEL[stage]}</span> : <span className="whitespace-nowrap text-xs text-muted">Not contacted</span>;

export function PageHead({ title, children, lede }: { title: string; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="h1">{title}</h1>
        <div className="band-underline" aria-hidden />
        {lede && <p className="lede mt-2 text-sm">{lede}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Success / error banners passed through the URL by server actions. */
export function Flash({ sp, ok }: { sp: Record<string, string | string[] | undefined>; ok?: Record<string, string> }) {
  const err = one(sp.error);
  const hit = Object.entries(ok ?? {}).find(([k]) => sp[k]);
  return (
    <>
      {err && <p role="alert" className="flash-err pop-in">{err}</p>}
      {hit && <p role="status" className="flash-ok pop-in">{hit[1].replace("{n}", one(sp[hit[0]]))}</p>}
    </>
  );
}

export function Empty({ title, children, href, cta }: { title: string; children?: React.ReactNode; href?: string; cta?: string }) {
  return (
    <div className="panel px-6 py-12 text-center">
      <p className="display text-2xl">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">{children}</p>}
      {href && <Link href={href} className="btn mt-4">{cta}</Link>}
    </div>
  );
}
