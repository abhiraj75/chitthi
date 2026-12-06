// Founder addresses never go into the public repo. The finder's full output stays in the gitignored
// data/emails.private.json. The repo gets a masked address (for display) and a SHA-256 hash, so anyone
// who already knows an address can check it against our result without the list being published.
// A hash of a pattern-based address can be confirmed by trying the patterns, just as a mail server
// can be asked. This stops bulk harvesting from a public repo, not a targeted guess.
import { createHash } from "node:crypto";

export type PrivateGuess = { email: string | null; confidence: "verified" | "catch-all" | "pattern" | "none"; method: string; candidates?: string[] };
export type PublicGuess = { masked: string | null; sha256: string | null; confidence: PrivateGuess["confidence"]; method: string };

export const sha256 = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
export const mask = (email: string) => {
  const [local, domain] = email.split("@");
  return `${local[0]}•••••@${domain}`; // fixed length: the mask shouldn't reveal how long the name is
};
export const toPublic = (g: PrivateGuess): PublicGuess => ({
  masked: g.email ? mask(g.email) : null, sha256: g.email ? sha256(g.email) : null, confidence: g.confidence, method: g.method,
});
