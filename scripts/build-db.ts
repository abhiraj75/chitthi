// Builds data/startups.json: active YC companies headquartered in India,
// from the open yc-oss dataset (https://github.com/yc-oss/api, public JSON, no scraping).
import { writeFileSync } from "node:fs";

const SRC = "https://yc-oss.github.io/api/companies/all.json";

type YC = {
  slug: string; name: string; website: string; one_liner: string; long_description: string;
  all_locations: string; regions: string[]; status: string; batch: string; team_size: number | null;
  industries: string[]; tags: string[]; stage: string; isHiring: boolean; url: string; small_logo_thumb_url: string;
};

const all: YC[] = await (await fetch(SRC)).json();
const india = all
  .filter((c) => c.regions?.includes("India") && c.status === "Active")
  .map((c) => ({ ...c, website: (c.website ?? "").split(/[,\s]+/)[0] }))
  .map((c) => ({
    slug: c.slug,
    name: c.name,
    website: c.website,
    domain: URL.canParse(c.website) ? new URL(c.website).hostname.replace(/^www\./, "") : "",
    one_liner: c.one_liner,
    description: c.long_description,
    location: c.all_locations,
    batch: c.batch,
    team_size: c.team_size ?? 0,
    stage: c.stage,
    tags: [...new Set([...(c.industries ?? []), ...(c.tags ?? [])])],
    hiring: c.isHiring,
    yc_url: c.url,
    logo: c.small_logo_thumb_url,
  }))
  .sort((a, b) => b.team_size - a.team_size);

writeFileSync(new URL("../data/startups.json", import.meta.url), JSON.stringify(india, null, 1));
console.log(`${all.length} YC companies -> ${india.length} active in India -> data/startups.json`);
