// Where the startups are: groups each company's stated location into a city we can pin on the map.

export const CITIES: Record<string, [number, number]> = { // [lon, lat]
  Bengaluru: [77.59, 12.97], "Delhi NCR": [77.1, 28.6], Mumbai: [72.88, 19.08], Hyderabad: [78.49, 17.39],
  Chennai: [80.27, 13.08], Pune: [73.86, 18.52], Kolkata: [88.36, 22.57], Chandigarh: [76.78, 30.73],
  Raipur: [81.63, 21.25], Surat: [72.83, 21.17], Ahmedabad: [72.57, 23.02], Jaipur: [75.79, 26.91], Kochi: [76.27, 9.93],
};
const ALIAS: [RegExp, string][] = [
  [/bengaluru|bangalore/i, "Bengaluru"], [/gurugram|gurgaon|new delhi|\bdelhi\b|noida/i, "Delhi NCR"],
  [/mumbai|^mh\b|maharashtra/i, "Mumbai"], ...Object.keys(CITIES).map((c): [RegExp, string] => [new RegExp(c, "i"), c]),
];

/** "Gurugram, HR, India" → "Delhi NCR"; a US or Dubai HQ → null (team may still be in India). */
export function cityOf(location: string): string | null {
  for (const part of location.split(/[\/,]/).map((s) => s.trim())) {
    const hit = ALIAS.find(([re]) => re.test(part));
    if (hit) return hit[1];
  }
  return null;
}

export type CityPin = { city: string; lon: number; lat: number; count: number; names: string[] };
export function pins(companies: { name: string; location: string }[]) {
  const by = new Map<string, string[]>();
  let abroad = 0;
  for (const c of companies) {
    const city = cityOf(c.location || "");
    if (city) by.set(city, [...(by.get(city) ?? []), c.name]); else abroad++;
  }
  const list: CityPin[] = [...by].map(([city, names]) => ({ city, lon: CITIES[city][0], lat: CITIES[city][1], count: names.length, names }))
    .sort((a, b) => b.count - a.count);
  return { pins: list, abroad };
}
