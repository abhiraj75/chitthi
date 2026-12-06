// data/emails.private.json (gitignored, the finder's full output) -> data/emails.json (committed:
// masked address + SHA-256 only). See lib/protect.ts for why.
import { readFileSync, writeFileSync } from "node:fs";
import { toPublic, type PrivateGuess } from "../lib/protect.ts";

export function protect() {
  const rows: Record<string, PrivateGuess> = JSON.parse(readFileSync(new URL("../data/emails.private.json", import.meta.url), "utf8"));
  const out = Object.fromEntries(Object.entries(rows).map(([id, g]) => [id, toPublic(g)]));
  writeFileSync(new URL("../data/emails.json", import.meta.url), JSON.stringify(out, null, 1));
  return Object.keys(out).length;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(`data/emails.json: ${protect()} founders, masked and hashed`);
