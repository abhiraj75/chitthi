# Chitthi: Product spec (v1, full application)

**One line:** a student or early-career builder in India adds their background once, and gets founders of Indian startups ranked by real common ground. They review true, personal emails, send them on a schedule, and track every conversation through to a coffee chat.

**User:** a student or early-career engineer, designer or PM looking for internships or jobs at Indian startups. They're one person, on a laptop, sending 20–100 emails over a few weeks.

**What we own vs. what we borrowed.** From Mapped we borrowed the shape of the funnel: background → ranked people → batch drafts → review → scheduled send → pipeline → meetings. What we own is the domain and the rules:

- An Indian startup and founder graph we source ourselves, with a source link on every fact.
- Size-aware ranking.
- Emails that may only state facts the matcher can point to.
- Verified-email confidence shown before you send.
- Test mode as a hard guard: no email ever reaches a real founder.

---

## 1. The complete flow

```
Landing ─► Onboarding (3 steps) ─► Dashboard
                                     │
            ┌────────────────────────┼──────────────────────────┐
            ▼                        ▼                          ▼
         People ──select N──► Generate drafts ──► Review queue ──► Schedule ──► Sent
            │                   (progress)        (1 of N)        (days/hours)    │
            ▼                                                                    ▼
      Person profile ◄──────────────── Pipeline (kanban) ◄── reply / follow-up ◄─┘
                                          │
                                          ▼
                                       Meetings ──► thank-you draft
```

Every person moves through **one pipeline**:
`Suggested → Drafted → Approved → Scheduled → Sent → Replied → Meeting → Done` (or `No reply` / `Not interested`).

Every screen reads and writes this same pipeline, so a person is never "lost" between screens.

---

## 2. Screens

The app shell has a left sidebar: Dashboard · People · Messages · Pipeline · Meetings · Settings. A persistent **Test mode** pill sits in the header.

### 2.1 Landing (`/`, public)
- **Hero:** "Warm cold emails to Indian startup founders."
- **Three steps:** Add your background, Find founders, Review & send.
- **Live data proof:** the startup, founder and verified-email counts, read from the database.
- **CTA:** "Get started" opens onboarding. If a profile exists, the CTA becomes "Open dashboard".

### 2.2 Onboarding (`/onboarding`, 3 steps, one question per screen)
1. **Upload your CV:** drag-and-drop a PDF, or paste text.
2. **What are you looking for?** Role, sectors you care about, and company size (Any / Early / Growth / Large welcome). The size option uses the same bands as matching.
3. **Outside work:** clubs, hackathons, open source, side projects, in free text.

A **"What we read" panel** stays visible on the right. It shows extracted facts as editable chips grouped into Education · Companies · Skills · Interests, so the user corrects them in place.

We only ask what we can **match on or truthfully use in an email**, so there are no hometown or high-school questions: we hold no such data for founders.

**Finish** saves the profile and goes to the Dashboard. A "Skip for now" link is available on steps 2 and 3.

### 2.3 Dashboard (`/dashboard`)
- **Pipeline counters:** Drafted · Scheduled · Sent · Replied · Meetings, plus **reply rate**.
- **Needs attention:** follow-ups due (sent 5+ days ago with no reply), drafts waiting for review, meetings today.
- **Top 5 suggested** founders not yet contacted, with a one-click "Draft email".

### 2.4 People (`/people`)
- **Table view (default):** checkbox · Rank · Person · Role · Company · Size · Location · **Connection** (strongest shared fact) · Email confidence · Stage.
- **Cards view:** the current list, with reason chips.
- **Filters:** search · sector · size band · college · has verified email · hiring · not yet contacted.
- **Bulk action bar:** select rows, then **"Draft emails for N"**.

### 2.5 Person profile (`/people/[id]`)
Shows the bio, education, experience, company card, size badge, **Why this person** (reasons, plus a note when the company is large), the email with its confidence and method, source links, and the person's timeline (every message and meeting).

Actions: Draft · Log reply · Log meeting · Add note.

### 2.6 Draft generation (`/messages/generating`)
- The batch runs server-side, one person at a time: local LLM, with the template as fallback.
- A progress bar shows "Drafting 7 of 20", with **Cancel** and "Back to People".
- The batch keeps running if the user navigates away. When it finishes, a toast says "20 drafts ready to review".

### 2.7 Messages (`/messages`): tabs Drafts · Scheduled · Sent
**Review queue (Drafts):** one draft at a time, "3 of 20".
- **Left:** subject and body editor, with **Rewrite**.
- **Right:** the person's profile and *why* panel, so the user checks facts while editing.
- **Address confirmation:** verified addresses are pre-confirmed. Catch-all or pattern guesses need an explicit tick ("I've checked this address").
- **Actions:** Delete · Save · **Approve →** (moves to the next draft) · Skip.

**Schedule:** after approving, the user chooses:
- **Days** (Mon–Sun toggles) and a **time window** (default Tue–Thu, 10:00–14:00 IST).
- A **daily cap** (default 15, to protect deliverability).
- Then **"Schedule N emails"** spreads them across the window.

**Scheduled / Sent:** lists with time, recipient and status. A scheduled email can be cancelled. Sent rows show the preview link.

### 2.8 Pipeline (`/pipeline`)
A kanban board with columns Drafted · Scheduled · Sent · Replied · Meeting · Done, each card showing person, company and last-activity age.

- **Moving a card:** a status menu on the card, plus drag where cheap. It logs a timeline event.
- **"Follow up" chip** on Sent cards older than 5 days. Clicking it drafts a follow-up email that references the first one.

### 2.9 Meetings (`/meetings`)
- **Views:** a list, grouped Upcoming / Past, and a simple month grid.
- **Each meeting:** person, time (IST), status (Confirmed · Completed · No-show · Cancelled) and notes.
- **"Add to calendar":** downloads an `.ics` file. Free, no Google API.
- **After a meeting:** marking it Completed offers a **thank-you draft**.

### 2.10 Settings (`/settings`)
- **Profile:** edit the extracted facts and preferences.
- **Templates:** the outreach, follow-up and thank-you skeletons the drafter fills in.
- **Sending:** sending window defaults, daily cap, and the SMTP status (Ethereal or your own SMTP).
- **Test mode:** always on in this build. Every email goes to `TEST_TO`.
- **Data:** counts, last refresh, and the commands to rebuild.

---

## 3. Data model (SQLite, single user)

| Table | Fields |
|---|---|
| `profile` | facts JSON, preferences |
| `contacts` | founder_id, **stage**, notes, updated_at — the pipeline row per person |
| `messages` | id, founder_id, kind (outreach/follow_up/thank_you), subject, body, status (draft/approved/scheduled/sent/failed/cancelled), address_confirmed, scheduled_at, sent_at, preview_url |
| `meetings` | id, founder_id, starts_at, status, notes |
| `events` | founder_id, at, type, detail — the timeline / audit log |
| `templates` | kind, subject, body |
| `settings` | send days, window, daily cap |
| `jobs` | the batch drafting run: total, done, cancelled |

Static data (startups, founders, email results) stays in versioned JSON.

**Scheduler:** an in-process interval (every 30 s) sends due `scheduled` messages up to the daily cap. Every send goes to the user's own address.

---

## 4. Explicitly out of scope (v1)

| Not in v1 | Instead | Why |
|---|---|---|
| Accounts / multi-user | Single local user | Not needed to judge the product |
| Sending to real founders | Test mode, always on | The brief forbids it |
| Gmail/Outlook OAuth sending | SMTP / Ethereal | No API keys |
| Automatic reply detection | Manual "Log reply" | Would need IMAP or OAuth |
| Google Calendar sync | `.ics` download | No API keys |
| Payments | — | Out of scope |

---

## 5. Done means

- A new user goes Landing → Onboarding → Dashboard → People, selects 10, drafts 10, reviews and approves them, and schedules them. The scheduler "sends" them to the user's inbox. The user logs a reply, moves the person to Meeting, downloads the `.ics`, marks the meeting Completed, and gets a thank-you draft.
- Every step works with **no LLM** (templates) and with **Ollama**.
- `pnpm test` covers matching, size bands and the scheduler's window/cap logic.
- A Playwright run of the flow above passes.
