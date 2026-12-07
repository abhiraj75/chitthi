"use client";
// "Where the founders are": city pins on India. The SVG renders first and always works;
// the Three.js version loads on top when WebGL is available and motion is welcome.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { CityPin } from "@/lib/cities";

const Map3D = dynamic(() => import("./india-map-3d"), { ssr: false });

// Equirectangular, squeezed by cos(22°) so India keeps its shape. Shared with the 3D map.
export const LON0 = 82.5, LAT0 = 22, COS = Math.cos((LAT0 * Math.PI) / 180);
const sx = (lon: number) => (lon - 66.5) * COS * 20, sy = (lat: number) => (37.8 - lat) * 20;

// Dot-matrix India: a dot every ~0.42°, kept if inside the outline, warmed by nearby startup cities.
export type Dot = { lon: number; lat: number; heat: number };
const inside = (lon: number, lat: number, poly: number[][]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export function dotMatrix(polygons: number[][][], pins: CityPin[], step = 0.42): Dot[] {
  const max = Math.max(...pins.map((p) => p.count)), out: Dot[] = [];
  for (let lat = 6; lat < 37.5; lat += step) for (let lon = 68; lon < 98; lon += step / COS) {
    if (!polygons.some((poly) => inside(lon, lat, poly))) continue;
    const h = pins.reduce((a, p) => a + p.count * Math.exp(-(((lon - p.lon) * COS) ** 2 + (lat - p.lat) ** 2) / 1.3), 0);
    out.push({ lon: +lon.toFixed(3), lat: +lat.toFixed(3), heat: +Math.min(1, Math.sqrt(h / max)).toFixed(2) }); // rounded so server and browser render identical SVG
  }
  return out;
}
// Dim teal → rani → marigold
const STOPS: [number, number[]][] = [[0, [42, 116, 132]], [0.3, [212, 25, 127]], [1, [255, 176, 0]]];
export function heatColor(h: number): [number, number, number] {
  const i = h <= STOPS[1][0] ? 0 : 1, [a, ca] = STOPS[i], [b, cb] = STOPS[i + 1], t = (h - a) / (b - a);
  return [0, 1, 2].map((k) => Math.round(ca[k] + (cb[k] - ca[k]) * t)) as [number, number, number];
}

export function IndiaMap({ polygons, pins, abroad }: { polygons: number[][][]; pins: CityPin[]; abroad: number }) {
  const [sel, setSel] = useState<string | null>(pins[0]?.city ?? null);
  const [webgl, setWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setWebgl(!calm && !!document.createElement("canvas").getContext("webgl2"));
  }, []);
  const max = Math.max(...pins.map((p) => p.count));
  const cur = pins.find((p) => p.city === sel);
  const dots = useMemo(() => dotMatrix(polygons, pins), [polygons, pins]);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
      <div className="relative aspect-[1/1.05] w-full overflow-hidden rounded-2xl border-2 border-aubergine bg-[radial-gradient(ellipse_at_50%_45%,#46185f_0%,#2a0e3d_62%,#1c0829_100%)] shadow-[5px_5px_0_var(--color-marigold)]">
        <svg viewBox={`0 0 ${sx(98.5)} ${sy(5.5)}`} className={`absolute inset-0 m-auto h-[92%] w-[92%] transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`} role="img" aria-label="Map of India with startup cities">
          {polygons.map((poly, i) => <path key={i} d={"M" + poly.map(([x, y]) => `${sx(x)},${sy(y)}`).join("L") + "Z"} fill="#170a26" stroke="#ffb000" strokeOpacity={0.55} strokeWidth={1.5} strokeLinejoin="round" />)}
          {dots.map((d, i) => <circle key={i} cx={sx(d.lon).toFixed(1)} cy={sy(d.lat).toFixed(1)} r={(2.6 + d.heat * 1.6).toFixed(2)} fill={`rgb(${heatColor(d.heat).join(",")})`} opacity={0.55 + d.heat * 0.45} />)}
          {pins.map((p) => (
            <g key={p.city} onClick={() => setSel(p.city)} className="cursor-pointer">
              <circle cx={sx(p.lon)} cy={sy(p.lat)} r={7 + 12 * Math.sqrt(p.count / max)} fill="none" stroke={p.city === sel ? "#ffb000" : "#fff8ec"} strokeWidth={2.5} />
              <circle cx={sx(p.lon)} cy={sy(p.lat)} r={3.5} fill={p.city === sel ? "#ffb000" : "#fff8ec"} />
              <title>{`${p.city}: ${p.count} startups`}</title>
            </g>
          ))}
        </svg>
        {webgl && <Map3D polygons={polygons} pins={pins} dots={dots} selected={sel} onSelect={setSel} onReady={() => setReady(true)} />}
        <p className="pointer-events-none absolute bottom-3 left-4 text-[11px] text-haldi/60">Outline: DataMeet India (CC-0), official boundary as per the Survey of India</p>
      </div>

      <div className="space-y-4">
        <ul className="space-y-1.5" aria-label="Startups by city">
          {pins.map((p) => (
            <li key={p.city}>
              <button onClick={() => setSel(p.city)} aria-pressed={p.city === sel}
                className={`flex w-full items-center gap-3 rounded-lg border-2 px-3 py-1.5 text-left text-sm font-bold transition-colors ${p.city === sel ? "border-aubergine bg-marigold shadow-[3px_3px_0_var(--color-aubergine)]" : "border-transparent hover:border-aubergine/30"}`}>
                <span className="w-24 shrink-0">{p.city}</span>
                <span className="h-2.5 rounded-full bg-gradient-to-r from-rani to-marigold" style={{ width: `${Math.max(4, (p.count / max) * 100)}%` }} />
                <span className="ml-auto tabular-nums">{p.count}</span>
              </button>
            </li>
          ))}
        </ul>
        {cur && (
          <div key={cur.city} className="panel pop-in p-4">
            <p className="display text-2xl">{cur.city}</p>
            <p className="text-sm text-ink-soft">{cur.count} startup{cur.count === 1 ? "" : "s"} in our list</p>
            <p className="mt-2 text-sm">{cur.names.slice(0, 9).join(", ")}{cur.names.length > 9 ? `, and ${cur.names.length - 9} more` : ""}.</p>
            <Link href="/onboarding" className="btn mt-3">Find your founders here</Link>
          </div>
        )}
        {abroad > 0 && <p className="text-xs text-ink-soft">{abroad} more list an HQ abroad or no city, with teams in India.</p>}
      </div>
    </div>
  );
}
