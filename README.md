# Chitthi (चिट्ठी)

**Warm cold emails to Indian startup founders.** Chitthi finds founders you genuinely share something with (a college, a past employer, the problem you care about) and drafts an email that says only what's true.

**[Live demo](https://chitthi.onrender.com)** · **[Test inbox](https://chitthi.onrender.com/mailpit/)** · **[Methodology](docs/methodology.md)** · **[MIT licence](LICENSE)**

![A real draft letter, with the facts it's allowed to use as stickers](docs/screenshots/landing.png)

## Why it's different

| | |
|---|---|
| **Reasons, not reach** | 123 founders ranked by what you share with each, and the reason is on every row |
| **Truthful by construction** | Drafts may only use matched facts, and you approve every one |
| **Send like a person** | Choose the days, an IST time window and a daily cap; follow-ups after 5 quiet days |
| **Safe by default** | Test mode is always on. Every email lands in your own or a test inbox, never a founder's |

| | |
|---|---|
| ![People: founders ranked by what you share](docs/screenshots/people.png) | ![Review queue: the draft beside the facts it may use](docs/screenshots/review.png) |

## Run it

| Way | Command | You get |
|---|---|---|
| **Live demo** | open the link above | The full app. Sends land in its [test inbox](https://chitthi.onrender.com/mailpit/). The first load after idle takes about a minute |
| **Docker** | `docker build -t chitthi . && docker run -p 7860:7860 chitthi` | Everything, including a local model (Ollama) and a test inbox at `/mailpit/` |
| **From source** | `pnpm install && pnpm dev` | The app on `localhost:3000`, using rules and templates until you add a model |

Optional: `ollama pull qwen2.5:3b && ollama serve` for a local model, or any OpenAI-compatible API via `LLM_API_KEY`. See `.env.example`.

The live demo is shared and has no login, so try it with a sample CV, not your real one.

## What's inside

| 190 | 123 | 60 | ₹0 |
|:-:|:-:|:-:|:-:|
| Indian startups (YC + hand-picked) | founders with sourced backgrounds | work emails confirmed by the company's mail server | to run, with no paid APIs |

| Step | Screen |
|---|---|
| 1. Tell it about you | **Onboarding.** Your CV becomes editable fact chips |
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
| Mail | nodemailer → Mailpit or Ethereal test inboxes |

`pnpm test` covers ranking, size bands, scheduling, email wording, address protection and map grouping.

## Credits

Data from [yc-oss](https://github.com/yc-oss/api), company sites and press. Map outline by [DataMeet](https://github.com/datameet/maps) (CC-0), following the official boundary of India as per the Survey of India. Code under the [MIT licence](LICENSE).
