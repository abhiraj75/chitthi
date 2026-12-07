import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanProjects, formatProject, linksIn, parseProject, safeLink } from "./projects.ts";

const vocab = ["Fintech", "Payments", "AI", "React"];

test("links: only http(s), and the CV's own text links are found without a scheme", () => {
  assert.equal(safeLink("javascript:alert(1)"), "");
  assert.equal(safeLink("data:text/html,hi"), "");
  assert.equal(safeLink("https://riya.dev"), "https://riya.dev/");
  assert.deepEqual(linksIn("Riya, riya@example.com, B.Tech IIT Bombay. github.com/riya/paysplit, https://riya.dev."),
    ["https://github.com/riya/paysplit", "https://riya.dev/"]);
});

test("model output is untrusted: invented links go, hidden PDF links pair by name", () => {
  const cv = ["https://github.com/riya/paysplit", "https://riya.dev/"]; // the second only behind "Portfolio"
  const text = "Projects: PaySplit, a UPI bill-splitting app for Payments. Chatty, an AI study buddy. Portfolio: my site.";
  const got = cleanProjects([
    { name: "PaySplit", about: "a UPI bill-splitting app for Payments.", link: "" },          // no link given: paired by slug
    { name: "Chatty", about: "an AI study buddy", link: "https://chatty.example.com" },     // not in the CV: dropped
    { name: "Portfolio", about: "my site", link: "https://riya.dev" },                       // in the CV: kept
    { name: "paysplit", about: "duplicate" }, null, { about: "no name" },
    { name: "string", about: "a fintech product, under 12 words" },                         // the prompt echoed back: not in the CV
    { name: "Ledger", about: "a credit ledger" },                                           // invented: not in the CV
  ], text, cv, vocab);
  assert.deepEqual(got.map((p) => [p.name, p.link]), [["PaySplit", "https://github.com/riya/paysplit"], ["Chatty", ""], ["Portfolio", "https://riya.dev/"]]);
  assert.deepEqual(got[0].tags, ["Payments", "Fintech"]); // "UPI bill-splitting" says Payments without the word
  assert.equal(got[0].about, "a UPI bill-splitting app for Payments");
  assert.deepEqual(cleanProjects("not a list", text, cv, vocab), []);
  // a real project keeps its name, but a description the CV doesn't support is left out
  assert.equal(cleanProjects([{ name: "Chatty", about: "award-winning platform used by millions" }], text, [], vocab)[0].about, "");
});

test("the editable line round-trips", () => {
  const p = parseProject("PaySplit: a UPI bill-splitting app https://github.com/riya/paysplit", vocab)!;
  assert.deepEqual([p.name, p.about, p.link], ["PaySplit", "a UPI bill-splitting app", "https://github.com/riya/paysplit"]);
  assert.equal(formatProject(p), "PaySplit: a UPI bill-splitting app https://github.com/riya/paysplit");
  assert.deepEqual(parseProject(formatProject(p), vocab), p);
  assert.equal(parseProject("Chatty", vocab)?.link, "");
  assert.equal(parseProject("  ", vocab), null);
});

test("a CV with many projects keeps up to 8, not just the first few", () => {
  const names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India"];
  const got = cleanProjects(names.map((name) => ({ name, about: "" })), `Projects: ${names.join(", ")}`, [], vocab);
  assert.deepEqual(got.map((p) => p.name), names.slice(0, 8));
});
