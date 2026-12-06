import { test } from "node:test";
import assert from "node:assert/strict";
import { istDay, slots } from "./schedule.ts";

const w = { days: [2, 3, 4], start: "10:00", end: "14:00", cap: 15 }; // Tue–Thu, 10:00–14:00 IST
const monday9am = new Date("2026-12-07T03:30:00Z"); // Mon 7 Dec, 09:00 IST

test("fills the next allowed day up to the cap, then spills over", () => {
  const s = slots(20, w, monday9am);
  assert.equal(s.length, 20);
  const per = s.reduce<Record<string, number>>((a, d) => ((a[istDay(d)] = (a[istDay(d)] ?? 0) + 1), a), {});
  assert.deepEqual(per, { "2026-12-08": 15, "2026-12-09": 5 });
  assert.equal(s[0].toISOString(), "2026-12-08T04:30:00.000Z"); // 10:00 IST
  for (const d of s) {
    const ist = new Date(d.getTime() + 330 * 60_000);
    const m = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    assert.ok(m >= 600 && m < 840, `inside 10:00–14:00 IST: ${d.toISOString()}`);
  }
});

test("respects emails already scheduled and never schedules in the past", () => {
  const s = slots(6, w, monday9am, { "2026-12-08": 12 });
  assert.equal(s.filter((d) => istDay(d) === "2026-12-08").length, 3);
  const midWindow = new Date("2026-12-08T07:00:00Z"); // Tue 12:30 IST
  assert.ok(slots(5, w, midWindow).every((d) => d >= midWindow));
});

test("empty or impossible windows schedule nothing", () => {
  assert.equal(slots(5, { ...w, days: [] }, monday9am).length, 0);
  assert.equal(slots(5, { ...w, end: "09:00" }, monday9am).length, 0);
});
