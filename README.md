# Chitthi (चिट्ठी)

[![CI](https://github.com/abhiraj75/chitthi/actions/workflows/ci.yml/badge.svg)](https://github.com/abhiraj75/chitthi/actions/workflows/ci.yml)

**Warm cold emails to Indian startup founders.** Chitthi finds founders you genuinely share something with (a college, a past employer, the problem you care about) and drafts an email that says only what's true. Give it your CV and you get a ranked list of founders, with the reason each one is on it.

**[Live demo](https://chitthi-app.onrender.com)** · **[Methodology](https://docs.google.com/document/d/1hiCVPLIn1xunSNJKKkMyenFO8h8MzqqgR3LiTEjWuWY/edit?usp=sharing)** · **[The 190 startups (CSV)](data/startups.csv)** · **[MIT licence](LICENSE)**

![The 3D India map on the landing page: each beam is a city, taller where there are more startups](docs/screenshots/map.png)

## Why it's different

| | |
|---|---|
| **Your CV in, a ranked list out** | Founders you share something with, ranked, with the reason on every row: a college, an employer, a project in their space |
| **Truthful by construction** | Drafts may only use matched facts, and you approve every one |
| **Send like a person** | Choose the days, an IST time window and a daily cap; follow-ups after 5 quiet days |
| **Safe by default** | Test mode is always on. Every email lands in your own or a test inbox, never a founder's |
| **Private without a login** | On the live demo, each browser gets its own workspace and inbox, deleted after 24 idle hours |

## A look inside

| A draft, and the facts it may use | People, ranked by what you share | Review, one draft at a time |
|---|---|---|
| ![A real draft letter, with the facts it's allowed to use as stickers](docs/screenshots/landing.png) | ![People: founders ranked by what you share](docs/screenshots/people.png) | ![Review queue: the draft beside the facts it may use](docs/screenshots/review.png) |

## Run it

| Way | Command | You get |
|---|---|---|
| **Live demo** | open the link above | The full app. Sends land in its built-in **Test inbox**. The first load after idle takes about a minute |
| **Docker** | `docker build -t chitthi . && docker run -p 7860:7860 chitthi` | Everything, including a local model (Ollama) and the test inbox |
| **From source** | `pnpm install && pnpm dev` | The app on `localhost:3000`, using rules and templates until you add a model |

Optional: `ollama pull qwen2.5:3b && ollama serve` for a local model, or any OpenAI-compatible API via `LLM_API_KEY`. See `.env.example`.

## The hosted demo, without a login

| Risk on a public URL | What the demo does |
|---|---|
| Visitors seeing each other's data | A random id in an httpOnly cookie picks a private SQLite file. With no id, a request fails rather than share one |
| A public mail viewer | The mail catcher listens only on localhost. The app's inbox page shows only mail sent to your workspace's own `.test` address |
| A free model key drained by strangers | Model calls are capped per workspace and per day. Past the cap, rules and templates take over |
| Data kept forever | Workspaces idle for 24 hours are deleted, and all of them go when the free server sleeps (its disk isn't kept). **Start fresh** in the sidebar deletes yours now |

## What's inside

| 190 | 123 | 60 | ₹0 |
|:-:|:-:|:-:|:-:|
| Indian startups (YC + hand-picked) | founders with sourced backgrounds | work emails confirmed by the company's mail server | to run, with no paid APIs |

| Step | Screen |
|---|---|
| 1. Tell it about you | **Onboarding.** Your CV becomes editable fact chips, plus your projects and their links (even ones hidden behind "GitHub" in a PDF) |
| 2. Find your people | **People.** Ranked, filterable, select many and "Draft emails for N" |
| 3. Review every draft | **Messages.** "3 of 12", the editor beside the founder's facts |
| 4. Send on a schedule | **Schedule.** Days × IST window × daily cap, sent in the background |
| 5. Track to coffee | **Pipeline, Meetings.** Follow-ups, `.ics` invites, thank-you drafts |

## Founder emails stay private

- **Kept local:** `pnpm find-emails` finds and verifies addresses (MX, then an SMTP check, without sending anything). The results stay in a gitignored file.
- **Published:** the repo holds only a masked address (`h•••••@razorpay.com`) and a SHA-256 hash.
- **Verifiable:** a "Check it" box on each person page compares what you type with the hash, in your browser.

## Stack

| Layer | Tools |
|---|---|
| App | Next.js 16, React 19, Tailwind v4, SQLite (`node:sqlite`) |
| Look and motion | Yatra One + Mukta, GSAP, Lenis, Three.js (the 3D India map) |
| AI | Ollama locally; any OpenAI-compatible API on the hosted demo; rules and templates as fallback |
| Mail | nodemailer → Mailpit (read in the app) or Ethereal test inboxes |

`pnpm test` covers ranking, size bands, scheduling, email wording, address protection, map grouping and workspace isolation. CI runs it with the typecheck and build on every push.

## Project layout

| Folder | Holds |
|---|---|
| `app/` | Screens, routes and server actions (one Next.js app; no separate API server) |
| `app/_components/` | Interactive client pieces: the 3D map, the landing motion, the CV drop box |
| `lib/` | Server logic: matching, drafting, sending, scheduling, storage, workspaces |
| `scripts/` | The offline data pipeline: build the dataset, find and protect emails |
| `data/` | The dataset, versioned in git |
| `deploy/` | The Render image and the start script |

## Credits

Data from [yc-oss](https://github.com/yc-oss/api), company sites and press. Map outline by [DataMeet](https://github.com/datameet/maps) (CC-0), following the official boundary of India as per the Survey of India. Code under the [MIT licence](LICENSE).
