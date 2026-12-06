// Builds data/india.json, the outline for the landing page's India map.
// Source: "India - Admin 0 with disputed territories" (india-composite.geojson) by the DataMeet community,
// drawn to the official boundary of India as per the Survey of India. License: CC-0.
// https://github.com/datameet/maps/blob/master/Country/india-composite.geojson
//
// Usage: download that file, then  node --experimental-strip-types scripts/build-map.ts path/to/india-composite.geojson
import { readFileSync, writeFileSync } from "node:fs";

type Pt = [number, number];
const [, , input] = process.argv;
if (!input) throw new Error("Pass the path to india-composite.geojson");

const geo = JSON.parse(readFileSync(input, "utf8"));
const polys: Pt[][] = geo.features.flatMap((f: { geometry: { type: string; coordinates: Pt[][][] | Pt[][] } }) =>
  f.geometry.type === "MultiPolygon" ? (f.geometry.coordinates as Pt[][][]).map((p) => p[0]) : [(f.geometry.coordinates as Pt[][])[0]]);

// Shoelace area in square degrees: keeps the mainland and the larger islands, drops specks.
const area = (r: Pt[]) => Math.abs(r.reduce((a, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return a + x * y2 - x2 * y; }, 0) / 2);

// Douglas–Peucker line simplification.
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)!];
  let max = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.abs(dy * x - dx * y + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1);
    if (d > max) { max = d; at = i; }
  }
  return max > tol ? [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)] : [a, b];
}

// A closed ring starts and ends on the same point, so split it at the point farthest from the start first.
function simplifyRing(r: Pt[], tol: number): Pt[] {
  let far = 0;
  r.forEach(([x, y], i) => { if (Math.hypot(x - r[0][0], y - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i; });
  return [...simplify(r.slice(0, far + 1), tol).slice(0, -1), ...simplify(r.slice(far), tol)];
}

const kept = polys.filter((r) => area(r) > 0.05).sort((a, b) => area(b) - area(a));
const out = kept.map((r, i) => simplifyRing(r, i === 0 ? 0.06 : 0.03).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]));
writeFileSync("data/india.json", JSON.stringify({
  source: "DataMeet India, india-composite.geojson (official boundary of India as per the Survey of India), CC-0",
  url: "https://github.com/datameet/maps/blob/master/Country/india-composite.geojson",
  polygons: out,
}));
console.log(`${polys.length} polygons → kept ${out.length}; points: ${out.map((p) => p.length).join(", ")}`);
