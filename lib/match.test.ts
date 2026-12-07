import { test } from "node:test";
import assert from "node:assert/strict";
import { rank, same, score, sizeBand, type Person, type Profile } from "./match.ts";

const co = (slug: string, tags: string[], team_size = 10) => ({
  slug, name: slug, website: "", domain: "", one_liner: "", description: "", location: "", batch: "",
  team_size, stage: "", tags, hiring: false, yc_url: "", logo: "",
});
const person = (id: number, education: string[], companies: string[], tags: string[], size = 10): Person => ({
  id, company_slug: `c${id}`, name: `F${id} X`, title: "", bio: "", education, companies, source: "", company: co(`c${id}`, tags, size),
});

test("aliases and whole-word matching", () => {
  assert.ok(same("Indian Institute of Technology Bombay", "IIT Bombay"));
  assert.ok(same("IIT Bombay CSE", "IIT Bombay"));
  assert.ok(!same("IIT", "IIIT Hyderabad"));
  assert.ok(!same("Java", "JavaScript"));
});

test("shared college + company beats sector-only match", () => {
  const me: Profile = {
    name: "A", email: "", role: "", about: "", stage: "any",
    education: ["Indian Institute of Technology Bombay"], companies: ["Razorpay"], skills: [], interests: ["Fintech"],
  };
  const r = rank(me, [person(1, [], [], ["Fintech"]), person(2, ["IIT Bombay"], ["Razorpay"], []), person(3, [], [], ["Healthcare"])]);
  assert.deepEqual(r.map((x) => x.id), [2, 1, 3]);
  assert.equal(r[0].match.score, 6);
  assert.match(r[0].match.reasons.join(" | "), /IIT Bombay.*Razorpay/);
  assert.equal(r[2].match.reasons.length, 0);
});

test("size bands: large ranked lower unless there's a personal tie or the user wants large", () => {
  assert.deepEqual([0, 12, 49, 50, 499, 500, 5000].map(sizeBand), ["unknown", "early", "early", "growth", "growth", "large", "large"]);
  const me: Profile = { name: "A", email: "", role: "", about: "", stage: "any", education: ["IIT Bombay"], companies: [], skills: [], interests: ["Fintech"] };
  const big = person(1, [], [], ["Fintech"], 2000), small = person(2, [], [], ["Fintech"], 0), bigTie = person(3, ["IIT Bombay"], [], ["Fintech"], 2000);
  assert.deepEqual(rank(me, [big, small, bigTie]).map((x) => x.id), [3, 2, 1]);
  assert.deepEqual(rank({ ...me, stage: "large" }, [small, big]).map((x) => x.id), [1, 2]);
  assert.ok(rank(me, [big])[0].match.reasons.every((r) => !/large/i.test(r)), "penalty never leaks into email reasons");
});

test("a project in the company's field adds one point and a reason; none changes nothing", () => {
  const me: Profile = { name: "A", email: "", role: "", about: "", stage: "any", education: [], companies: [], skills: [], interests: [] };
  const paysplit = { name: "PaySplit", about: "a UPI bill-splitting app", link: "https://github.com/a/paysplit", tags: ["Payments"] };
  const [fin, health] = [person(1, [], [], ["Fintech", "Payments"]), person(2, [], [], ["Healthcare"])];
  const before = rank(me, [fin, health]).map((x) => x.match);
  const after = rank({ ...me, projects: [paysplit] }, [fin, health]);
  assert.deepEqual(after[0].match.reasons, ["Your project PaySplit is in Payments, like c1"]);
  assert.equal(after[0].match.score, before[0].score + 1);
  assert.deepEqual(after[1].match, before[1]); // unrelated company: untouched
});

test("a college that shrinks to one word must match exactly, not sit inside an address", () => {
  const me = { name: "A", email: "", role: "", about: "", companies: [], skills: [], interests: [], stage: "any" as const };
  const f = { name: "Vimal R", education: ["University of Delhi"], companies: [], bio: "",
    company: { name: "X", tags: [], one_liner: "", description: "", team_size: 0, hiring: false } } as unknown as Person;
  assert.equal(score({ ...me, education: ["Air Force Bal Bharati School, Lodhi Road, New Delhi"] }, f).reasons.length, 0);
  assert.match(score({ ...me, education: ["Delhi University"] }, f).reasons[0], /both studied at University of Delhi/);
  const g = { ...f, education: ["IIT Bombay"] } as Person;
  assert.match(score({ ...me, education: ["Indian Institute of Technology Bombay"] }, g).reasons[0], /both studied/);
});
