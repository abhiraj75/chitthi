import { test } from "node:test";
import assert from "node:assert/strict";
import { vars } from "./email.ts";
import type { Person, Profile } from "./match.ts";

const me: Profile = { name: "Asha", email: "", role: "ML engineer", about: "", education: [], companies: [], skills: [], interests: [], stage: "any" };
const f = { name: "Ravi K", company: { name: "Acme", one_liner: "Payments for kirana stores", tags: [] } } as unknown as Person;

test("template wording: articles, role casing, sector line from the matcher's reason", () => {
  assert.equal(vars(me, f, []).role_with_article, "an ML engineer");
  assert.equal(vars({ ...me, role: "Full-stack intern" }, f, []).role_with_article, "a full-stack intern");
  assert.equal(vars(me, f, ["Acme works in AI, Fintech, which you're interested in"]).why, "AI is exactly the space I want to build in, and ");
  assert.equal(vars(me, f, ["You and Ravi both studied at IIT Delhi"]).hook, "Fellow IIT Delhi alum | ");
});
