# Chitthi (चिट्ठी): warm cold emails to Indian startup founders

Chitthi finds founders of Indian startups you genuinely share something with: a college, a past employer, the problem you care about. It drafts a short email that states only what's true, sends it on a schedule you choose, and tracks each conversation through to a coffee chat.

It is free and open source end to end: no paid APIs and no API keys. **Test mode is always on: no email ever reaches a founder.**

**Live demo: https://chitthi-app.hf.space** · its test inbox: [/mailpit/](https://chitthi-app.hf.space/mailpit/)

![Landing page: a real draft letter with its reasons as stickers](docs/screenshots/landing.png)

| | |
|---|---|
| ![People: founders ranked by what you share](docs/screenshots/people.png) | ![Review queue: the draft on the left, the facts it may use on the right](docs/screenshots/review.png) |

## Run it

**1. The live demo.** Open the link above. It's one shared demo with no login, so other visitors can see what you add: use a sample CV, not your real one. It resets when the server restarts. Every "send" lands in the demo's test inbox at `/mailpit/`. The first visit after a quiet spell takes a minute or two while the server wakes up.

**2. Docker: everything, one command.** The image includes the app, a local model (Ollama with Qwen 2.5 1.5B) and a test inbox (Mailpit):

```bash
docker build -t chitthi . && docker run -p 7860:7860 chitthi
# app: http://localhost:7860   test inbox: http://localhost:7860/mailpit/
```

**3. From source.** You need Node 22.13+ and pnpm.

```bash
pnpm install
pnpm dev                     # http://localhost:3000
```

The whole flow works without a model or an email account:
- CV reading falls back to keyword rules.
- Drafting falls back to your editable templates.
- Test sends go to a free [Ethereal](https://ethereal.email) inbox, with a link to open each email.

Optional extras (see `.env.example`):

```bash
ollama pull qwen2.5:3b && ollama serve     # a local model for CV reading and drafting (7B+ drafts best)
brew install mailpit && mailpit            # a local test inbox, then set SMTP_HOST=127.0.0.1 SMTP_PORT=1025
cp .env.example .env.local                 # or SMTP_* to deliver test sends to your own Gmail
```

## The flow

| Screen | What it does |
|---|---|
| **Landing** (`/`) | A real draft letter produced by the matcher for a sample student, with its reasons as stickers. Also a 3D map of where the startups are, and a "pick your college, meet your founders" demo. |
| **Onboarding** (`/onboarding`) | Three steps: your CV, what you want (role, sectors, company size), and outside work. A "What we read" panel shows each extracted fact as a chip you can remove, or add your own. |
| **Dashboard** | Counts across the pipeline, reply rate, what needs you (drafts to review, follow-ups due, today's meetings) and your best matches not yet contacted. |
| **People** | 123 founders of 54 startups in a ranked table, showing the strongest shared fact, size band, email confidence and stage. Filter by sector, size, college, verified email, hiring or not contacted. Select rows, then use **Draft emails for N**. |
| **Person** | Bio, education, past employers, company, *why this person*, the email with how it was found, source links, pipeline stage, notes and a full timeline. |
| **Drafting** | Batch drafting runs in the background with a live progress screen. You can cancel it or leave the page, and it carries on after a server restart. |
| **Messages** | A review queue ("3 of 12"): the editor on the left and the founder's facts on the right. You can Rewrite, Save, Delete, Skip or Approve. Guessed addresses must be ticked as checked first. Separate Scheduled and Sent tabs. |
| **Schedule** | Choose the days, an IST time window and a daily cap, and preview the exact send times. Then **Schedule N emails**. A background sender delivers each email when it's due. |
| **Pipeline** | A board with Drafted, Scheduled, Sent, Replied, Meeting, Done and Closed columns. After 5 days with no reply, a person gets a **Follow up** nudge that drafts a follow-up. |
| **Meetings** | Upcoming and past meetings, a month view, an **Add to calendar** (.ics) download, status (confirmed, completed, no-show, cancelled), and a thank-you draft after a completed meeting. |
| **Settings** | Profile, the three email templates, sending defaults, test mode and data counts. |

## Data

```bash
pnpm build-db       # data/startups.json: 164 active India-based YC companies from the open yc-oss dataset
pnpm find-emails    # founder emails: patterns → MX → SMTP RCPT check → catch-all detection
```

- **`data/founders.json`:** 60 founders of 28 shortlisted YC startups. Education and past employers come from their public YC founder profiles.
- **`data/curated.json`:** 26 hand-picked Indian startups outside YC and their 63 founders, from company sites and press. Every fact has a source URL.
- **`data/india.json`:** the landing map's outline. It follows the official boundary of India as per the Survey of India, comes from DataMeet's `india-composite.geojson` (CC-0), and was simplified by `scripts/build-map.ts`.

**Company size.** Each company's size band comes from a stated headcount only:

- **Bands:** early (under 50), growth (50–499), large (500+), or unknown.
- **Ranking:** large companies rank lower unless you choose "Large welcome".

**Email results.** Across the 123 founders, `find-emails` produced the following, with no paid service and without sending any email:

| Result | Founders | Share |
|---|---|---|
| Verified | 60 | 49% |
| Catch-all domain (pattern guess) | 53 | 43% |
| Pattern guess | 2 | 2% |
| Not found | 8 | 7% |

It needs outbound port 25, so run it from a small VPS if your ISP blocks that port.

### How founder addresses are protected

A public list of confirmed founder emails is exactly what spam bots scrape for, so this repo doesn't publish one:

- **Kept local:** `pnpm find-emails` writes its full output to `data/emails.private.json`, which is gitignored.
- **Published:** `scripts/protect-emails.ts` writes the committed `data/emails.json`, which holds only a **masked address** (`h•••••@razorpay.com`), a **SHA-256 hash** of the real one, the confidence and how it was found.
- **What you see:** run it yourself and the app shows the real addresses on your machine. Everywhere else, including the live demo, shows the masked ones.
- **Checking an address:** each person page has a "Know their address? Check it" box. It hashes what you type in your browser and compares it with ours, so the finder's results can be verified without the list being public.
- **The limit:** a hash of a pattern-based address can be confirmed by trying the patterns, just as a mail server can be asked. This stops bulk harvesting, not a targeted guess.

## Stack

- Next.js 16 (App Router, server components and server actions)
- Tailwind v4, with Yatra One and Mukta fonts (a "Bold Indian pop" look inspired by truck-art signage)
- GSAP for motion, Lenis for smooth scrolling and Three.js for the 3D India map, all on the landing page only and all off when your system asks for reduced motion
- SQLite through Node's built-in `node:sqlite`
- `unpdf` for CVs, `nodemailer` for sending, Ollama for the local model, Mailpit for the test inbox

Static data lives in versioned JSON. SQLite (`chitthi.db`, created on first run) holds only what you create: your profile, the pipeline, messages, meetings, the timeline, templates, settings and drafting jobs.

```
app/                 landing, onboarding, (app)/ pages, actions.ts (every mutation), api/meetings/[id]/ics
lib/match.ts         ranking with reasons and size bands
lib/extract.ts       CV → facts (local model, rules fallback)
lib/email.ts         grounded drafting + test-only sending
lib/schedule.ts      spreading emails over days × IST window × daily cap
lib/scheduler.ts     background drafting jobs + the 30-second sender (started by instrumentation.ts)
lib/protect.ts       masking and hashing founder addresses
lib/db.ts            JSON data + SQLite
scripts/             build-db.ts, find-emails.ts, protect-emails.ts, build-map.ts
Dockerfile, deploy/  the all-in-one image (app + Ollama + Mailpit)
docs/                methodology.md, product-spec.md
```

**Tests:** `pnpm test` covers ranking, size bands, schedule maths, email wording, address protection and city grouping for the map.

**Hosting.** The live demo runs the Docker image on a free Hugging Face Space (2 vCPU, 16 GB RAM).
- On a small CPU the 1.5B model reads CVs well but drifts when writing, so the demo sets `DRAFTS=template`: the model reads CVs and the grounded templates write the drafts.
- Run a 7B+ model locally and the model drafts too.

## Safety

- **No founder is ever emailed.** With real SMTP configured, `sendTest` only sends to `TEST_TO` or the SMTP account itself, never to an address typed into the app. Ethereal and Mailpit deliver nowhere. The founder's address appears only in the subject line.
- **No keys in the repo.** `.env*` is gitignored.
- **The SMTP check sends nothing.** It stops at `RCPT TO` and QUITs, never reaching `DATA`.
- **Nothing goes out without approval.** Every email is approved by you first, and a guessed address needs an explicit tick.

## Credits and licence

- **Companies:** the [yc-oss](https://github.com/yc-oss/api) dataset, plus company sites and press for the hand-picked layer.
- **Map outline:** [DataMeet India](https://github.com/datameet/maps) (CC-0).
- **Code:** MIT, see [LICENSE](LICENSE).
