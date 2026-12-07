import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.DEMO = "1";
process.env.DEMO_DIR = mkdtempSync(path.join(tmpdir(), "chitthi-ws-"));
process.env.LLM_WORKSPACE_CAP = "2";
const { currentWorkspace, eachWorkspace, fileOf, inWorkspace, isWorkspaceId, sweep } = await import("./workspace.ts");
const { allowCall } = await import("./llm.ts");

const a = crypto.randomUUID(), b = crypto.randomUUID();
const tick = () => new Promise((r) => setTimeout(r, 5));

test("only ids we mint can name a workspace file", () => {
  assert.ok(isWorkspaceId(a));
  for (const bad of ["../../etc/passwd", "", "ABC", `${a}/..`, null]) assert.equal(isWorkspaceId(bad), false);
  assert.throws(() => fileOf("../x"));
  assert.throws(() => inWorkspace("../x", () => 1));
});

test("concurrent requests each see only their own workspace", async () => {
  const seen = await Promise.all([a, b, a, b].map((id) => inWorkspace(id, async () => { await tick(); return currentWorkspace(); })));
  assert.deepEqual(seen, [a, b, a, b]);
  assert.equal(currentWorkspace(), undefined); // nothing leaks outside
});

test("the scheduler visits each workspace, and the sweep deletes only idle ones", async () => {
  writeFileSync(fileOf(a), ""); writeFileSync(fileOf(b), "");
  writeFileSync(path.join(process.env.DEMO_DIR!, "not-a-workspace.db"), "");
  const visited: string[] = [];
  await eachWorkspace(async () => { visited.push(currentWorkspace()!); });
  assert.deepEqual(visited.sort(), [a, b].sort());

  const old = new Date(Date.now() - 25 * 3600_000);
  utimesSync(fileOf(a), old, old);
  const closed: string[] = [];
  sweep((id) => closed.push(id));
  assert.deepEqual(closed, [a]);
  assert.equal(existsSync(fileOf(a)), false);
  assert.equal(existsSync(fileOf(b)), true);
});

test("model calls are capped per workspace per day", () => {
  assert.deepEqual([allowCall(a, "d1"), allowCall(a, "d1"), allowCall(a, "d1")], [true, true, false]);
  assert.equal(allowCall(b, "d1"), true); // someone else's budget is untouched
  assert.equal(allowCall(a, "d2"), true); // and it resets the next day
});
