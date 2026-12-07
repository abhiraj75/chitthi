import { test } from "node:test";
import assert from "node:assert/strict";
import { fromTemplate, vars } from "./email.ts";
import type { Person, Profile } from "./match.ts";

const me: Profile = { name: "Asha", email: "", role: "ML engineer", about: "", education: [], companies: [], skills: [], interests: [], stage: "any" };
const f = { name: "Ravi K", company: { name: "Acme", one_liner: "Payments for kirana stores", tags: [] } } as unknown as Person;

test("template wording: articles, role casing, sector line from the matcher's reason", () => {
  assert.equal(vars(me, f, []).role_with_article, "an ML engineer");
  assert.equal(vars({ ...me, role: "Full-stack intern" }, f, []).role_with_article, "a full-stack intern");
  assert.equal(vars(me, f, ["Acme works in AI, Fintech, which you're interested in"]).why, "AI is exactly the space I want to build in, and ");
  assert.equal(vars(me, f, ["You and Ravi both studied at IIT Delhi"]).hook, "Fellow IIT Delhi alum | ");
});

test("{project}: the matched project with its link; no project, no change", () => {
  const paysplit = { name: "PaySplit", about: "a UPI bill-splitting app", link: "https://github.com/a/paysplit", tags: ["Payments"] };
  const reason = ["Your project PaySplit is in Payments, like Acme"];
  assert.equal(vars({ ...me, projects: [paysplit] }, f, reason).project,
    "Something I built that's close to what you do: PaySplit, a UPI bill-splitting app\nhttps://github.com/a/paysplit\n\n");
  assert.equal(vars({ ...me, projects: [{ ...paysplit, link: "" }] }, f, reason).project,
    "Something I built that's close to what you do: PaySplit, a UPI bill-splitting app.\n\n");
  assert.equal(vars({ ...me, projects: [paysplit] }, f, []).project, ""); // not matched to this company
  assert.equal(vars(me, f, reason).project, ""); // no projects at all
  const t = { kind: "outreach" as const, subject: "Hi", body: "I'd love to help {company}.\n\n{project}Would you be open to a chat?" };
  assert.equal(fromTemplate(t, vars(me, f, [])).body, "I'd love to help Acme.\n\nWould you be open to a chat?"); // same as before {project} existed
});
