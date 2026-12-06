// Spreads N emails over the user's sending window: chosen weekdays, a daily IST time window,
// and a daily cap (protects deliverability and looks human). Pure, so it's tested.
// India has no DST, so IST is a fixed +05:30.
export type Window = { days: number[]; start: string; end: string; cap: number }; // days: 0 = Sunday

const IST = 330 * 60_000;
const DAY = 86_400_000;
const mins = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

/** IST calendar date (YYYY-MM-DD) of an instant. */
export const istDay = (d: Date) => new Date(d.getTime() + IST).toISOString().slice(0, 10);

/** `taken` = emails already scheduled per IST day, so a second batch fills around the first. */
export function slots(n: number, w: Window, from: Date, taken: Record<string, number> = {}): Date[] {
  const out: Date[] = [];
  const start = mins(w.start), end = mins(w.end);
  if (n < 1 || !w.days.length || end <= start || w.cap < 1) return out;
  const step = (end - start) / w.cap;
  const ist = new Date(from.getTime() + IST);
  let midnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST; // 00:00 IST today, as UTC ms
  for (let d = 0; out.length < n && d < 366; d++, midnight += DAY) {
    if (!w.days.includes(new Date(midnight + IST).getUTCDay())) continue;
    for (let i = taken[istDay(new Date(midnight))] ?? 0; i < w.cap && out.length < n; i++) {
      const t = midnight + Math.round((start + i * step) * 60_000);
      if (t >= from.getTime()) out.push(new Date(t));
    }
  }
  return out;
}

/** "15 on Tue 8 Dec, 5 on Wed 9 Dec" */
export function describe(times: Date[]) {
  const by = new Map<string, number>();
  for (const t of times) {
    const k = t.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
    by.set(k, (by.get(k) ?? 0) + 1);
  }
  return [...by].map(([k, v]) => `${v} on ${k}`).join(", ");
}
