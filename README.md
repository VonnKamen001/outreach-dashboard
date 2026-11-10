# Outreach Dashboard

A private, single-user dashboard for internship and networking outreach: compose and send
personalized emails, get an AI breakdown of each one, track opens and replies, and work a
pipeline from Sent to Closed.

**Status — step 1 of 2:** project scaffold, login gate, glass UI, dashboard and pipeline on mock
data. Step 2 wires up Gmail sending, CSV import, the AI explainer, open tracking and real analytics.

---

## Stack decisions

| Need | Choice | Why |
|---|---|---|
| Frontend | React + Vite + Tailwind v4 + Recharts + Framer Motion | As requested; Framer powers the hover lift and page transitions. |
| Backend | Netlify Functions (v2, `/api/*` paths) | Every secret lives server-side. |
| Database | **Netlify Blobs** | Zero extra accounts, no keys to manage (functions get credentials automatically), free tier is plenty for one person's contacts and email log. Supabase is better for many users or SQL-heavy analytics; you'd only need that if this became a product. |
| Email | **Gmail API** (one-time OAuth refresh token) | Emails come from your real Gmail, land in your Sent folder, and replies arrive in your normal inbox, which also lets the app detect replies by reading the thread. Resend needs you to verify a domain you own before it will send to recruiters, and replies would not thread with your Gmail. |
| AI explainer | Anthropic API from a Netlify Function | Key stays in an env var. |

## Privacy and access

- **App-level login.** One password (`APP_PASSWORD`). A successful login sets an HMAC-signed
  cookie (`HttpOnly`, `Secure`, `SameSite=Strict`, expires after `SESSION_DAYS`). Every data
  function calls `requireSession(req)` and returns 401 without a valid cookie
  (see `netlify/functions/_lib/session.mjs`, and `stats.mjs` for the pattern).
  The JavaScript bundle is public like any static site, but it holds no data or keys.
- **No indexing.** `<meta name="robots" content="noindex">`, `public/robots.txt` disallows all
  crawlers, and `netlify.toml` adds an `X-Robots-Tag` header to every response.
- **Netlify-level protection (optional extra layer):**
  - *Pro plan:* Project configuration → General → Visitor access → Password Protection →
    Configure → Basic password protection → scope **All deploys** → Save.
    (On credit-based Pro the same thing lives under Visitor access → **Project visibility** →
    Edit visibility → Password.)
  - *Free / Personal plans* can set **Project visibility → Private**, which requires your Netlify
    login to open the site at all.
  - **Catch:** either option also blocks the open-tracking pixel, because a recruiter's email
    client can't log in. If you turn one on, set it to protect **previews only**, or host the
    pixel function on a second, public Netlify project. The app-level login already keeps the
    production site private, so this layer is optional.

---

## Run it locally

```bash
npm install
cp .env.example .env        # fill in APP_PASSWORD and SESSION_SECRET at minimum
npx netlify dev             # serves the app + functions at http://localhost:8888
```

`npm run dev:ui` runs Vite alone, but the login won't work without the functions.

## Deploy to Netlify

1. **Push to GitHub.** Create a **private** repo and push this folder
   (`git init && git add . && git commit -m "Initial scaffold" && git push`).
2. **Create the project.** app.netlify.com → **Add new project** → **Import an existing project**
   → GitHub → pick the repo.
3. **Build settings** are read from `netlify.toml` (build `npm run build`, publish `dist`,
   functions `netlify/functions`). Leave the fields as detected.
4. **Environment variables.** Before the first deploy, open **Project configuration →
   Environment variables → Add a variable** and add, for now:
   - `APP_PASSWORD` — 16+ random characters
   - `SESSION_SECRET` — output of `openssl rand -hex 32`
   - `SESSION_DAYS` — `7`
   Mark the first two as **secret** values. The rest of `.env.example` gets added in step 2.
5. **Deploy.** Click **Deploy**. When it finishes, open the URL, enter your password.
6. **Check privacy.** Visit `/robots.txt` (should show `Disallow: /`) and `/api/stats` in a
   private window (should return `{"error":"unauthorized"}`).
7. *(Optional)* Rename the project under Project configuration → General → **Change project
   name** to get a nicer `*.netlify.app` URL, then set `PUBLIC_BASE_URL` to it.

## Connect Gmail

You do this once. It takes about 10 minutes.

**A. Google Cloud (console.cloud.google.com), signed in as the Gmail you send from**
1. Create a project (top bar → project picker → **New project**, e.g. "Outreach Dashboard").
2. **APIs & Services → Library →** search **Gmail API → Enable**.
3. Open **Google Auth Platform** (left menu, or search for it) and click **Get started**:
   app name "Outreach Dashboard", your email as support and contact email, audience **External**.
4. **Data access → Add or remove scopes →** add `.../auth/gmail.send` and `.../auth/gmail.readonly` → Save.
5. **Audience → Publish app → Confirm.** This matters: while the app is in "Testing",
   Google cuts off access every 7 days. Published-but-unverified is fine for your own account.
6. **Clients → Create client →** type **Web application**. Under **Authorized redirect URIs** add
   `https://outreach-dashboard-mxno.netlify.app/api/gmail/callback` (Settings in the app shows
   the exact value). Create, then copy the **Client ID** and **Client secret**.

**B. Netlify (app.netlify.com → outreach-dashboard-mxno → Project configuration → Environment variables)**
- `GMAIL_CLIENT_ID` = the Client ID
- `GMAIL_CLIENT_SECRET` = the Client secret (mark it secret)
- `GMAIL_SENDER_NAME` = `Vonn Kamen`

Then redeploy (Deploys → Trigger deploy → Deploy project), or run the deploy command again.

**C. In the app:** Settings → **Connect Gmail** → pick your account. Google warns that the app
isn't verified because you built it yourself: click **Advanced → Go to Outreach Dashboard (unsafe)**
→ allow both permissions. You land back on Settings with "Gmail connected."

What it can do: send as you, and read your threads to notice replies (checked hourly, or with
"Check for replies" in Compose). It can't delete mail. Disconnect any time in Settings, or at
myaccount.google.com/permissions.

## Pages

Today (what needs you), Replies, Compose, Contacts (click anyone for the detail drawer),
Firms, Pipeline (drag and drop), Analytics, Templates (with A/B tests), Calendar, Import, Settings.
⌘K searches people, firms and pages from anywhere.

## AI email breakdowns

Add `ANTHROPIC_API_KEY` (from console.anthropic.com, marked secret) in Netlify's environment
variables. Each breakdown is generated once and saved on the email.

## Project layout

```
netlify/functions/
  _lib/session.mjs   signed-cookie helpers + requireSession()
  auth-login.mjs     POST /api/auth/login
  auth-logout.mjs    POST /api/auth/logout
  auth-me.mjs        GET  /api/auth/me
  stats.mjs          GET  /api/stats (protected example)
  gmail-connect.mjs  GET  /api/gmail/connect   → Google consent screen
  gmail-callback.mjs GET  /api/gmail/callback  → stores encrypted token in Blobs
  gmail-status.mjs   GET/POST /api/gmail/status (status, disconnect)
  send.mjs           POST /api/send
  emails.mjs         GET  /api/emails · POST checks for replies
  sync-replies.mjs   hourly scheduled reply check
src/
  components/        Shell (pill nav, theme toggle), Card, Pill
  pages/             Login, Dashboard, Pipeline, Placeholder
  lib/               api client, theme hook, mock data
```

## First-run setup

The first time the dashboard opens it walks through a short setup: your name, connections
(Gmail, Apollo for finding emails, and an AI key for email breakdowns).
It only runs once; **Settings → Run setup again** replays it.

Apollo and AI keys pasted during setup are checked, encrypted and stored in this site's
Netlify Blobs. They never reach the browser again.

**Test site.** A second Netlify project built from the same repo with
`VITE_ONBOARDING_ALWAYS=true` shows setup on every visit. Keep it private
(Project configuration → Access & security → Visitor access → Netlify team login).

**Demo data.** `VITE_DEMO=true` fills the dashboard with a made-up outreach history
(20 contacts, replies, calls, automation) that lives only in the browser. Sending,
saving and connecting are pretend and reset on reload. Use it for presenting.

## Automation

**Automation** sends your approved email to new people every chosen day:

1. Finds people by job title near your locations (up to 5) with Apollo's people search, then looks up each email (one Apollo credit each).
2. If Apollo is out of credits or not connected, it uses Brave web search (add a key on the Automation page): public LinkedIn profiles via search results, then the person's email, a format you've had delivered at that firm, or the firm's published email format.
3. Queues the emails 4 minutes apart from your send time (max 30/day). Nobody is emailed twice.
4. Pauses itself if more than a quarter of recent automated emails bounce.

Runs every 15 minutes on Netlify's scheduler (`automation-run`); queued emails go out through the scheduled-send runner.

## Hobbies

The **Hobbies** icon (compass) in the left bar opens a flyout of the hobbies you picked in
setup (step 3) or in **Settings → Hobbies**. Each has its own page under `/hobbies/:id`:

| Hobby | What it shows | Data |
| --- | --- | --- |
| Stock deck | Live stock watchlist (up to 9) + pitch decks | TradingView widgets, Netlify Blobs |
| Surfing | Wave height with a 6' board for scale, swell, wind (offshore/onshore), water temp, 48-hour bars, tide chart | Open-Meteo Marine + forecast, NOAA tides |
| Hiking | Best hours to hike, rain, wind, UV, air quality, week ahead | Open-Meteo forecast + air quality |
| Snowboarding | Snow last 24 h / 3 days / next 7, summit temp and wind | Open-Meteo at summit elevation |
| Golf | Best tee times, playable hours, wind, week ahead | Open-Meteo forecast |
| Fishing | Bite windows (tide turns + dawn/dusk), tides, water temp, moon | NOAA tides, Open-Meteo |
| Running & gym | Workout log, weekly miles vs goal, streak, bests | Netlify Blobs |
| Sports teams | Last result and next games for teams you follow | ESPN public data |
| School sports | College teams in 13 sports (live), high school teams with MaxPreps schedule/roster links | ESPN public data, MaxPreps links |
| Sports betting | Spread, total and moneyline (with implied chance) for upcoming games; a pick tracker with record, P/L and ROI | ESPN scoreboard odds, Netlify Blobs |
| Crypto | Live coin watchlist | TradingView widgets |

Open-Meteo is called from the browser (free, no key). NOAA and ESPN go through
`/api/feeds`, which only accepts fixed sources and checked parameters. Saved choices per
hobby (spot, trail, teams, workout log) live in Blobs under `hobby/<id>` via `/api/hobby`.

## Stock deck

The **Stock deck** hobby has two tabs:

- **Stock deck**: a watchlist of up to 9 tickers, each with an optional note on why you're
  watching it. The selected stock shows big (TradingView symbol info + chart), the rest as
  mini-chart cards with Open big chart / Research. Quotes come from TradingView's free
  embeddable widgets and can be slightly delayed. Stored in Netlify Blobs (`/api/watchlist`).
- **Pitch decks**: your pitch decks (PDF or .pptx, up to 5 MB) with a viewer, the call at a
  glance (long/short, price, target, return if right) and optional 3-slide pitch notes.
  Stored privately in Netlify Blobs and served by `/api/pitch-deck`; the site allows
  same-origin framing so the viewer can show them.
