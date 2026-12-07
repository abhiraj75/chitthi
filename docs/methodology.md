# Chitthi: Methodology

*Abhiraj · December 2026*

## Approach

Generic cold emails get ignored. Emails that open with something real the sender and founder share get replies. Chitthi turns that into a pipeline for **Indian startups**, on a database I sourced myself, for about ₹0.

| The brief asked for | What I built |
|---|---|
| Add your background | 3-step onboarding. A CV becomes fact chips (college, companies, skills, interests, projects with their links) you can edit. Each draft mentions the one project closest to that founder's field, with its link |
| Find the right people | 123 founders ranked by overlap, each with the reason shown ("You both studied at IIT Bombay") |
| Profile view | Background, company, *why this person*, the email address and how it was found, sources, timeline |
| Review and send | Background batch drafting, then a "3 of 12" review queue, then scheduled sending in IST windows with a daily cap |
| Track outreach | Pipeline board, follow-up nudges after 5 quiet days, meetings with `.ics` export and thank-you drafts |

I built the thinnest end-to-end flow first (template emails, a test inbox), then replaced each stub with the real thing. Three rules shaped every choice:

- **Every sentence must trace to a fact.** The email can only say what the matcher can point to.
- **Zero setup works.** Every AI step has a deterministic fallback, so the app runs with no model and no keys.
- **Frugal by default.** The standard library and open data come before any dependency or paid API.

## Data sourcing

| Layer | Source | Companies | Founders |
|---|---|---|---|
| YC pool | `yc-oss/api` (an open mirror of YC's directory, no scraping), filtered from 6,414 companies to *active* and *India* | 164 (28 shortlisted) | 60 |
| Hand-picked | Company About and Team pages, plus press (YourStory, Inc42, TechCrunch) | 26 | 63 |
| **Total** | | **190** | **123 across 54 startups** |

**How I chose them:**
- **Shortlist rule:** hiring, and engineering- or product-led. That gives a mix of growth-stage teams (Razorpay, Cashfree, Zuddl) and very early AI teams (Bolna AI, Adalat AI, Lab0).
- **Hand-picked layer:** companies YC misses that I'd want to work at, including Sarvam AI, Juspay, Pixxel, Zerodha, Postman, Atlan and Composio.

**Size is a ranking signal, not a filter.**
- **Bands** come from a *stated* headcount only: early (under 50), growth (50–499), large (500+).
- **Large companies rank 2 points lower,** because their founders get many cold emails, unless you pick "Large welcome". A shared college still lifts them to the top.

**Rules:**
- Every fact carries its source URL.
- Where sources conflict, the field stays empty.
- LinkedIn, Crunchbase and Tracxn are never read automatically, because their terms forbid it.

## Email-finding method

`scripts/find-emails.ts` costs nothing and **sends no email**:

| Step | What it does |
|---|---|
| 1. Candidates | 8 common patterns on the company domain: `first@`, `first.last@`, `flast@`, … |
| 2. MX lookup | A DNS check that the domain receives mail, and which provider it uses |
| 3. SMTP RCPT check | Ask the mail server whether each mailbox exists (250 or 550), then `QUIT` before `DATA` |
| 4. Catch-all test | Probe a random address first. If it's accepted, the server accepts everything, so fall back to the best pattern |

**Results on the real sample (123 founders, a few minutes):**

| Result | Founders | Share |
|---|---|---|
| Verified mailbox | 60 | **49%** |
| Catch-all domain (best-pattern guess) | 53 | 43% |
| Server ended the check early (pattern guess) | 2 | 2% |
| Not found (all 8 patterns rejected) | 8 | 7% |

**55 of the 60 verified addresses are `first@company`,** so for catch-all domains that pattern is a well-founded guess. The app labels guesses and makes you confirm them before approving.

**Cost per 1,000 founders:**

| Approach | Cost per 1,000 |
|---|---|
| **This pipeline** (a small VPS with port 25 open, ~$5/month, about $0.007/hour). The 123-founder sample took a few minutes, so 1,000 take under an hour | **≈ 1 cent of compute; under $1** with margin for retries and a fresh IP if one gets blocklisted |
| + a paid resolver for the ~50% catch-alls | ≈ $10–15 |
| Hunter.io / Apollo | ≈ $20–25 |

**Protecting the addresses.** A public list of confirmed founder emails is exactly what spam bots scrape for, so the repo doesn't publish one:
- **The full results** stay in a gitignored file.
- **The repo and the demo** get only a masked address (`h•••••@razorpay.com`) and a SHA-256 hash.
- **A "Check it" box** on each person page hashes what you type and compares it with ours, so results can be verified without publishing the list.
- **The limit:** this stops bulk harvesting, not a targeted guess.

## Matching and personalisation

| Signal | Points | Reason shown |
|---|---|---|
| Same college (aliases handled: "IIT Bombay" = "Indian Institute of Technology Bombay") | +3 | "You both studied at IIT Bombay" |
| Shared past company, or you worked there | +3 | "You both worked at Microsoft" |
| Sector matches your interests | +2 | "Razorpay works in Fintech, which you're interested in" |
| Your skills in their stack | +1 each | "Your AI experience fits what they build" |
| One of your projects is in their sector (best one only) | +1 | "Your project PaySplit is in Payments, like Razorpay" |
| Hiring | +1 | "Razorpay is hiring right now" |
| Size fits your preference / large and not welcome | +1 / −2 | (the penalty is never shown in an email) |

Matching is whole-word, so "Java" doesn't match "JavaScript" and "IIT" doesn't match "IIIT". Three guards keep every email true:

- **The CV reader is checked, not trusted.** A name, college, employer or project the model returns is kept only if it appears in the CV's text. A project link is kept only if it's one of the CV's own links (its text, or a PDF link hidden behind a word like "GitHub"). Without projects, drafts are exactly as before.
- **The writer only sees matched facts.** The model or template gets only your profile, the founder's name and title, the company one-liner and the reasons. The prompt forbids invented compliments, metrics or history.
- **A human approves every send.** The review queue shows the facts next to the draft, and guessed addresses need a tick.

## Tools and AI used

| Tool | Used for |
|---|---|
| Claude Code | Coding: scaffolding, implementation and tests, with me directing architecture, data and review |
| Ollama (Qwen 3.5 9B locally, Qwen 2.5 3B default) | CV → JSON facts, and drafting, with JSON-constrained output and low temperature |
| Groq free API (open-weight gpt-oss-20b), hosted demo only | CV reading on the free server, which can't fit a local model. Drafts there come from the grounded templates, which read better than a small model's. The key lives in the host's settings, never in the repo, and without it the app falls back to rules and templates |
| `yc-oss`, public YC pages, DataMeet map (CC-0) | Company data and the India outline |
| Node's `dns`, `net`, `sqlite` | Email verification and storage, with no extra dependencies |
| Mailpit, Ethereal | Test inboxes, so no email reaches a founder |
| Playwright | End-to-end checks of the whole flow |
| GSAP, Lenis, Three.js | Landing-page motion and the 3D India map |

## Tech stack and architecture

```
Browser ──► Next.js 16 (server components + server actions)
              ├─ lib/extract.ts    CV → facts            ──► model or rules
              ├─ lib/match.ts      profile × founders → score + reasons
              ├─ lib/email.ts      reasons → draft       ──► model or templates
              ├─ lib/scheduler.ts  drafting jobs + 30 s sender → test inbox
              └─ lib/db.ts         JSON data (versioned) + SQLite (what you create)
```

| Choice | Why |
|---|---|
| One Next.js process | No separate API server: server actions talk to the database directly |
| JSON + SQLite | Static data is reviewable in git; SQLite (built into Node 22) holds only user data |
| Hard guards in code | The sender overrides the recipient, so founders can never be emailed |
| Docker image (app + Ollama + Mailpit) | Run everything, the model included, with one command |
| Hosted demo on Render free (512 MB) | The app plus Mailpit, with a free open-model API standing in for the local model |
| Private demo workspaces, no login | `proxy.ts` gives each browser a random id in an httpOnly cookie. `lib/workspace.ts` binds it to the request (AsyncLocalStorage), and `db()` opens that visitor's own SQLite file. With no id it fails closed, never falling back to a shared one |
| Test inbox inside the app | Mailpit listens on localhost only. `/inbox` reads its API and shows only mail sent to the workspace's own `.test` address |
| Daily model caps | Per workspace and in total, so a public URL can't drain the free key. Past the cap, rules and templates take over |
| CI | Typecheck, tests and build on every push (GitHub Actions) |

## Costs

| Scenario | Cost |
|---|---|
| Running it locally | **₹0**: local model, SQLite, free test inbox |
| Hosted demo | **₹0**: Render free plus a free API tier |
| Email finding | Under $1 per 1,000 founders (about 1 cent of compute), paid once, not per user |
| At 10k users (~100k drafts/month) | ~$10–20/month for a VPS, plus a few dollars of open-model API usage (~55M tokens) |

## Limitations and trade-offs

| Limitation | Why | Next step |
|---|---|---|
| 26 hand-picked companies | A sample, not coverage | One JSON entry each, then `pnpm find-emails` |
| 39 of 63 hand-picked founders have no background facts | Company sites rarely list them | A manual LinkedIn pass, or users adding facts |
| Keyword matching, not semantic | Every score must be explainable | Embeddings via Ollama |
| 43% of addresses are guesses | Catch-all domains | Public signals (GitHub commits, talks), then a paid resolver |
| No accounts: a demo workspace lives in one browser, for 24 idle hours, and is cleared when the free server sleeps | Login is out of scope, and the cookie-keyed workspace already keeps visitors apart | Accounts (magic link), so a workspace follows you across devices |
| Model caps reset when the server restarts | In-memory counters are enough for a demo | Persist them, and add a CAPTCHA if abuse ever shows up |
| Test mode only; replies logged by hand | The brief forbids real sends | Gmail OAuth sending and reply detection |
| Small models drift when drafting | Limited capacity | Templates as fallback; human review is mandatory |

## Beyond the product

1. **Reply-aware tracking.** Send from the user's Gmail via OAuth and detect replies automatically.
2. **Timely hooks.** Funding rounds, launches and hiring posts: "Saw you just launched X" beats a shared college.
3. **Warm paths.** Rank by who can *introduce* you, and draft the intro request instead.
4. **Learn what gets replies.** Reweight the matcher from which reasons led to replies.
5. **Protect founders.** Per-founder weekly caps across all users. If founders feel spammed, everyone's reply rate drops.
6. **The long game: a two-sided network.** Founders opt in to a few pre-matched, explained candidates each week. The cold-email tool is the wedge that builds the verified founder graph; the opt-in marketplace is the moat.
7. **To scale:** Postgres, per-domain rate-limited verification jobs, cached results, and a source URL and date on every fact.
