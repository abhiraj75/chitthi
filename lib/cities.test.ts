import { test } from "node:test";
import assert from "node:assert/strict";
import { cityOf, pins } from "./cities.ts";

test("locations group into map cities; HQs abroad are counted separately", () => {
  assert.equal(cityOf("Gurugram, HR, India"), "Delhi NCR");
  assert.equal(cityOf("New Delhi, DL, India"), "Delhi NCR");
  assert.equal(cityOf("MH, India"), "Mumbai");
  assert.equal(cityOf("San Francisco / Bengaluru"), "Bengaluru");
  assert.equal(cityOf("Claymont, DE, USA"), null);
  const r = pins([{ name: "A", location: "Bengaluru, KA, India" }, { name: "B", location: "Noida, UP, India" }, { name: "C", location: "Dubai" }]);
  assert.deepEqual(r.pins.map((p) => [p.city, p.count]), [["Bengaluru", 1], ["Delhi NCR", 1]]);
  assert.equal(r.abroad, 1);
});
