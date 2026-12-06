# Chitthi: Methodology

*Abhiraj · December 2026*

## Approach

**The problem as I understood it.** A student or early-career person wants to work at a good Indian startup. Generic cold emails get ignored. Emails that open with something real the sender and founder share (same college, same ex-employer, the same problem space) get replies. Mapped turns that insight into a pipeline: background → ranked people → personalised email → send → track. My job was to build the same pipeline for startups in India, on a database I source myself, for close to ₹0.

**What I built.** Chitthi (चिट्ठी, "letter"), a working web app that covers the brief's five screens and the full journey around them:

1. **Background.** A three-step onboarding: upload a CV, say what you want (role, sectors, company size), add anything from outside work. A "What we read" panel shows every extracted fact as a chip the user can remove or add to.
2. **Find and rank people.** A table of founders ranked by overlap with the user, with the strongest shared fact shown per row. It has filters (sector, size, college, verified email, hiring, not yet contacted) and bulk selection: "Draft emails for 12".
3. **Profile.** Bio, education, past employers, company, *why this person*, the email address with its confidence and how it was found, source links, and a timeline of everything that has happened with them.
4. **Review and send.** Drafts are written in the background with a progress screen. Then a review queue ("3 of 12") puts the editor on the left and the person's facts on the right. A guessed address must be ticked as checked before the email can be approved. Approved emails are scheduled across chosen days, an IST time window and a daily cap, and a background sender delivers them, always to the user's own inbox.
5. **Track outreach.** A pipeline board (Drafted, Scheduled, Sent, Replied, Meeting, Done, Closed) with a follow-up nudge after five quiet days, a meetings page with a month view, calendar (.ics) downloads and thank-you drafts, and a dashboard of what needs attention.

**From a minimal brief to a product.** I built the thinnest end-to-end flow first (a few founders, template emails, an Ethereal test inbox) and then replaced each stub with the real thing: the real company database, real founders, a local LLM and real email verification. Once that worked, I studied the flow of the reference product (Mapped) and extended mine into a complete one: batch drafting, a review queue, scheduled sending, a pipeline and meetings. The look and the rules are my own. Three rules guided the choices:

- **Every sentence in an email must be traceable to a fact.** This is what makes the emails personal without making anything up.
- **Zero setup works.** Every AI step has a deterministic fallback, so the app runs end to end with no model, no account and no keys.
- **Frugal by default.** Use the standard library and open data before any dependency or paid API.

## Data sourcing

The database has two layers. **123 founders across 54 startups** are drawn from a pool of **190 Indian startups**.

**Layer 1: YC pool (164 companies, 28 shortlisted, 60 founders).** I started from the open, community-maintained mirror of Y Combinator's public company directory (`yc-oss/api`, a static JSON file, so no scraping). `scripts/build-db.ts` filters 6,414 YC companies down to the 164 that are *active* and in the *India* region. It keeps the website, domain, one-liner, description, tags, batch, team size and hiring flag.

Why YC as the seed:

- It is structured and public.
- Every company is funded and vetted.
- Each company and founder has a public profile page.

From the 164 I shortlisted 28 companies that are **hiring** and **engineering- or product-led**, mixing two stages:

- **Growth-stage** teams where I'd learn how things scale: Razorpay, Cashfree, Leena AI, Zuddl, Vahan, Inito, Codingal.
- **Very early** AI-native teams from the 2025–26 batches: Lab0, Cardboard, RamAIn, Bolna AI, Adalat AI, Optifye.ai.

For each of their 60 founders I read the YC company page, then the founder's YC profile. From those I recorded **education** and **past employers**, the two fields matching runs on. Only 1 of the 60 has neither.

**Layer 2: hand-picked startups outside YC (26 companies, 63 founders).** YC alone misses much of India's best tech, so I added companies I'd want to work at:

- **AI and dev tools:** Sarvam AI, Composio, Simplismart, Atomicwork, SpotDraft, Hasura, Appsmith, ToolJet, TestMu AI (formerly LambdaTest), Atlan.
- **Fintech:** Juspay, Dodo Payments, smallcase, Jar, Chargebee.
- **Consumer and edtech:** Kuku FM, Scaler.
- **Deep tech:** Pixxel, Agnikul Cosmos, Unbox Robotics, Skyroot.
- **Large but worth it:** Postman, Zerodha, Groww, Rapido, BrowserStack.

**Company size is a ranking signal, not a filter.** I first left out large companies, then reversed that: a shared college can make a cold email to a big-company founder work, so excluding them throws away good matches. Instead every company gets a size band from a *stated* headcount only (the YC directory's team size, or a cited source for hand-picked companies): early (under 50), growth (50–499), large (500+), or unknown. Large companies rank 2 points lower, because their founders get many cold emails, unless the user picks "Large welcome". A shared college or employer (+3 each) still lifts them to the top. The penalty is never written into an email.

Founders come from each company's own About, Team or Careers pages and from press coverage (YourStory, Inc42, Entrepreneur, TechCrunch, IIT alumni pages). Two rules applied throughout:

- **Every fact carries its source URL.**
- **Where sources conflicted, the field stays empty.** For example, a degree mentioned only by a profile aggregator wasn't recorded.

No LinkedIn, Crunchbase or Tracxn pages were read automatically, because their terms forbid it.

**Next sources:** the DPIIT startup registry, Inc42 and YourStory lists, and Product Hunt makers.

## Email-finding method

`scripts/find-emails.ts` runs a four-step pipeline with no paid service, and **no email is ever sent**:

1. **Candidates.** Generate the common startup patterns on the company domain: `first@`, `first.last@`, `firstlast@`, `flast@`, `firstl@`, `first_last@`, `f.last@`, `last@`.
2. **MX lookup.** A DNS query confirms the domain receives mail and tells us the provider.
3. **SMTP RCPT check.** Connect to the mail server, say `MAIL FROM:<>` and `RCPT TO:<candidate>`, read the reply (250 means the mailbox exists, 550 means it doesn't), then `QUIT` before `DATA`. The script uses one connection per domain and a null sender.
4. **Catch-all detection.** First probe a random address such as `zz-8f3k2@domain`. If the server accepts it, it accepts everything, so the RCPT check proves nothing for that domain and we fall back to the pattern prior.

**Results on the real sample (123 founders, 54 companies, a few minutes, no email sent):**

| Result | YC layer | Hand-picked layer | **Total** |
|---|---|---|---|
| Verified mailbox (SMTP 250, not catch-all) | 27 / 60 | 33 / 63 | **60 (49%)** |
| Catch-all domain: best-pattern guess | 30 | 23 | **53 (43%)** |
| Server ended the check early: pattern guess | 0 | 2 | **2 (2%)** |
| Not found (all 8 patterns rejected) | 3 | 5 | **8 (7%)** |

Findings:

- **55 of the 60 verified addresses are `first@company`.** The other 5 show why trying several patterns pays: `bisu@` (last name), `muditsingh@`, `rajaraman.santhanam@`, `m.roshan@`, `neeraj.singh@`.
- **Most companies run Google Workspace**; a few use Microsoft 365 or Zoho. Skyroot's mail gateway closes the connection mid-check, so its 2 founders get a pattern guess rather than a false "rejected".
- The 8 "not found" cluster at a few companies (Neodocs on Zoho; Atomicwork on Microsoft 365). Those founders probably use a different domain or a personal address.

**Handling catch-alls**, from cheapest to most expensive:

1. Use the `first@` prior, which is very likely right given that 55 of 60 verified addresses use it.
2. Look for public signals: commit emails on the founder's public GitHub repos, personal sites, talk and press pages.
3. Pay a catch-all resolver only for the rest.

I would *not* "test send" to resolve catch-alls, because bounces hurt the sender's domain.

**Cost per 1,000 founders:**

| Approach | Cost per 1,000 | Notes |
|---|---|---|
| **This pipeline (DIY)** | **≈ $1** | Needs a VPS with port 25 open (~$5/month, Hetzner/OVH; AWS/GCP/DO block 25). 1,000 founders ≈ 15–20 min. |
| + resolve ~50% catch-alls with a paid resolver | ≈ $10–15 total | ~500 lookups at ~$0.02 each |
| Hunter.io Starter | ≈ $25 | $49/month for 2,000 credits |
| Apollo Basic | ≈ $20–24 | $49–59/month for ~2,500 credits |
| Verification only (NeverBounce / ZeroBounce) | ≈ $8–20 | Still need names + patterns |

**Risks I'd manage at scale:**

- Mail providers rate-limit or blocklist IPs that probe heavily. Mitigations: slow per-domain queues, a few rotating IPs, and caching results for 90 days.
- Google can return 250 for groups and aliases, so "verified" means "deliverable", not "personal inbox".

**Protecting the addresses.** A public list of confirmed founder emails is exactly what spam bots scrape for. So the finder's full output stays in `data/emails.private.json`, which is gitignored. The public repo and the hosted demo get only a masked address (`h•••••@razorpay.com`) and a SHA-256 hash of the real one (`scripts/protect-emails.ts`, `lib/protect.ts`).

- The person page has a "Know their address? Check it" box. It hashes what you type in the browser and compares it with ours, so anyone can verify the finder's result without the list being published.
- The honest limit: a hash of a pattern-based address can be confirmed by trying the 8 patterns, just as a mail server can be asked. This stops bulk harvesting, not a targeted guess, which anyone could make anyway.
- Run `pnpm find-emails` on your own machine and the real addresses come back locally.

## Matching and personalisation

**Ranking** (`lib/match.ts`) is a weighted overlap, deterministic and explainable:

| Signal | Points |
|---|---|
| Same college (with aliases: "Indian Institute of Technology Bombay" = "IIT Bombay") | +3 each |
| Shared past company, or the user worked at this company | +3 each |
| Company sector matches the user's interests | +2 per sector |
| User's skills appear in the company's tags or description | +1 each |
| Company size band matches the user's preference (early, growth or large) | +1 |
| Company is large (500+) and the user didn't pick "Large welcome" | −2 (never shown in an email) |
| Company is hiring | +1 |

Every point produces a human-readable reason ("You and Aditya both studied at IIT Bombay"), shown as chips on the list and the profile. Matching is whole-word, which stops "Java" from matching "JavaScript" and "IIT" from matching "IIIT". The matcher is covered by a small test (`pnpm test`).

**Keeping each email true.** The model receives only the user's own profile, the founder's name and title, the company's public one-liner, and the matched reasons. The prompt also forbids inventing compliments, metrics or shared history. If no local model is running, a template builds the email from the same facts. Either way the user reviews and edits before sending, and the strongest shared fact leads the email.

**Truthful by construction.** The email can only say what the matcher can point to.

**The human stays in the loop.** Nothing is sent without approval. The review queue shows the founder's facts next to the draft, so the user can check every claim. A catch-all or guessed address must be ticked as checked before approval. Sending is spread across the user's chosen days and IST window with a daily cap (default Tuesday to Thursday, 10:00–14:00, 15 a day), which reads as human and protects the sender's reputation. Follow-ups and thank-yous come from editable templates.

## Tools and AI used

- **Coding:** Claude Code (an agentic coding tool) for scaffolding, implementation and testing, with me directing architecture, data choices and review.
- **Models (open, local):** Ollama running Qwen 3.5 9B on my laptop (Qwen 2.5 3B is the default for lighter machines; the hosted demo uses Qwen 2.5 1.5B for CV reading only, see below). It does CV → JSON extraction and email drafting, with JSON-constrained output, thinking turned off and low temperature.
- **Free tools and data:**
  - `yc-oss` open YC dataset
  - public YC company pages
  - Ethereal (free throwaway SMTP inbox for test sends)
  - Node's built-in `dns`, `net` and `sqlite`
  - Playwright for end-to-end checks of the full flow
  - GSAP, Lenis and Three.js for motion and the landing page's 3D India map (free licences)
  - DataMeet India's map outline (CC-0), which follows the official boundary of India as per the Survey of India

## Tech stack and architecture

```
Browser ──► Next.js 16 (App Router, server components + server actions in app/actions.ts)
              ├─ lib/extract.ts    CV PDF (unpdf) → facts          ──► Ollama (optional) / rules
              ├─ lib/match.ts      profile × founders → score + reasons, size bands
              ├─ lib/email.ts      reasons → draft                 ──► Ollama (optional) / templates
              ├─ lib/schedule.ts   N emails → slots in days × IST window × daily cap
              ├─ lib/scheduler.ts  background drafting jobs + a 30 s sender (started in instrumentation.ts)
              │                     draft → nodemailer → your inbox (Ethereal or your SMTP)
              └─ lib/db.ts         data/*.json (startups, founders, emails)
                                   + SQLite: profile, pipeline, messages, meetings, timeline, templates, settings, jobs
scripts/build-db.ts     yc-oss JSON → data/startups.json
scripts/find-emails.ts  patterns → MX → SMTP RCPT → catch-all → data/emails.private.json (gitignored)
scripts/protect-emails.ts  → data/emails.json (masked + SHA-256, committed)
```

**Hosted demo: one container, all open source.** The `Dockerfile` runs the whole stack on a free Hugging Face Space (2 vCPU, 16 GB RAM):

- **The app.**
- **Ollama with `qwen2.5:1.5b`,** built into the image.
- **Mailpit,** a mail catcher whose inbox is served at `/mailpit/`. "Send" really goes over SMTP, but to Mailpit inside the container, so nothing leaves it. Reviewers can open the inbox and read exactly what was sent. Free hosts block outbound SMTP anyway.

On a 2-vCPU machine the small model reads CVs well (structured facts, ~20 s) but drifts when it writes: it adds claims and lists every skill. So the demo sets `DRAFTS=template`, and the grounded templates write the drafts. On a laptop with a 7B+ model, model drafting is on. Truthfulness wins over "AI wrote it".

**Why this stack:**

- **One process, one language.** No separate API server: server actions talk to the DB directly.
- **Data split by how it changes.** Static data (companies, founders, email results) lives in versioned JSON, so it is reviewable in git and rebuilt by scripts. SQLite, built into Node 22, holds only what the user changes.
- **Hard guards in code.** Founders can never be emailed: the sender overrides the recipient in code, not by convention.

## Costs

- **Running it today: ₹0.** Local model, local SQLite, free Ethereal inbox. The hosted demo is also ₹0: a free Hugging Face Space with the model and the test inbox inside the container. The only optional external cost is the ~$5/month VPS for email verification if your ISP blocks port 25.
- **At scale (10k users, ~100k drafts/month):**
  - App + SQLite→Postgres on one VPS: ~$10–20/month.
  - LLM drafting on a hosted open model (Llama/Qwen class) at ~550 tokens per draft is ~55M tokens/month, which costs a few dollars to low tens of dollars depending on provider. The alternative is one rented GPU box.
  - Email finding stays at ≈ $1–15 per 1,000 new founders, and is paid once per founder, not per user.
  - The founder database is shared across all users, so the marginal cost per user is close to zero.

## Limitations and trade-offs

- **Small hand-picked layer.** 26 companies outside YC is a sample, not coverage. Adding more is a data task: one JSON entry per company, then `pnpm find-emails`.
- **Thin founder facts in the hand-picked layer.** YC founders are well covered: only 1 of 60 has neither education nor a past employer. Company sites rarely list backgrounds, though, so 39 of the 63 hand-picked founders match only on company-level signals (sector, stage, hiring). The fix is a manual LinkedIn pass, or letting users add facts they know.
- **Keyword matching, not semantic.** "Payments" won't match "fintech" unless the tags say so. I kept it deterministic because every score must be explainable. Embeddings (`nomic-embed-text` via Ollama) would be the next step.
- **Many domains are catch-all,** so 43% of addresses are well-founded guesses, not verified. The app labels them and asks the user to confirm before approving.
- **Single user, no auth.** It runs on your own laptop, so accounts can wait.
- **Test mode only.** Scheduling and daily caps are real, but every email goes to the user. There is no warm-up, unsubscribe or reply detection: the user logs replies by hand. The sender runs inside the web server process, so it only sends while the app is running.
- **LLM drafts can drift** on small models. That's why human review before every send is mandatory and the template fallback exists.

## Beyond the product

1. **Reply-aware tracking.** Connect Gmail via OAuth, so emails are sent from the user's own inbox (better deliverability, no shared domain). Detect replies and move people along the pipeline automatically, instead of the manual "Log a reply".
2. **Timely hooks, not just static overlap.** Add fresh signals: a new funding round, a hiring post, a product launch, recent GitHub activity, a founder's talk. "Saw you just launched X" beats "we both went to IIT".
3. **Warm paths.** Rank by *who can introduce you*: alumni of the same college at the company, or other users who worked with the founder. Generate the intro request instead of a cold email.
4. **Learn what gets replies.** Log which reasons led to replies and reweight the matcher. This turns the hand-set weights into learned ones.
5. **Protect founders, which protects the product.** Add per-founder weekly caps across all users and a quality bar before sending. If founders feel spammed, every user's reply rate drops. That makes this a shared-resource problem, not just a feature.
6. **Where I'd take it as the product owner.** The long-term asset is a **two-sided network**, not the cold-email tool. Founders opt in to receive a small number of pre-matched, high-signal candidates each week, and candidates get warm, explained intros instead of cold emails. The cold-email tool is the wedge: it builds the verified founder graph and shows which matches convert. The opt-in marketplace is the moat.
7. **Engineering to scale.**
   - Move from SQLite to Postgres.
   - Run verification and enrichment as background jobs with per-domain rate limits.
   - Cache verification results with a TTL.
   - Use a shared, versioned founder graph with provenance on every fact (source URL + date), so every email claim stays auditable.
