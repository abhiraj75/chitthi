import { test } from "node:test";
import assert from "node:assert/strict";
import { mask, sha256, toPublic } from "./protect.ts";

test("public rows carry a mask and a hash, never the address", () => {
  assert.equal(mask("asha@example.com"), "a•••••@example.com");
  assert.equal(mask("hm@x.in"), "h•••••@x.in");
  assert.equal(sha256(" Asha@Example.com "), sha256("asha@example.com"));
  const row = toPublic({ email: "asha@example.com", confidence: "verified", method: "RCPT 250", candidates: ["asha@example.com"] });
  assert.ok(!JSON.stringify(row).includes("asha@"));
  assert.deepEqual(toPublic({ email: null, confidence: "none", method: "no MX" }), { masked: null, sha256: null, confidence: "none", method: "no MX" });
});
