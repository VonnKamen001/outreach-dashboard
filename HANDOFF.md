# Outreach Dashboard: handoff notes

Read this first. It explains where the project stands so you can keep working on it.

## What it is
A private web app for Vonn's internship and networking outreach: write and send cold emails from templates through Gmail, get an AI breakdown of each email, track the pipeline (Sent → Opened → Replied → Call Scheduled), get follow-up reminders and see analytics. It also has a "Hobbies" side: a stock deck, surf report, sports teams and more.

- **Stack:** React + Vite + Tailwind v4 (`src/`). The backend is Netlify Functions (`netlify/functions/`) with Netlify Blobs for storage. It uses the Gmail API for sending and the Anthropic API for the email explainer.
- **Env vars:** see `.env.example`. The real values live in Netlify, not in this zip.
- **Run locally:** `npm install`, then `npx netlify dev`. The functions need the Netlify CLI. Plain `npm run dev` runs the UI only.

## Git state (important)
- GitHub repo: `VonnKamen001/outreach-dashboard`.
- The latest work is on the **`preview`** branch, 16 commits ahead of `origin/preview`. Those commits have NOT been pushed to `preview`.
- The **`demo`** branch is identical to `preview` and HAS been pushed.
- `main` is the live site. Don't touch it.
- **Work on the `demo` branch.** It has the latest code. Pushing to `demo` rebuilds the demo preview, which costs no credits.

## Deploys (Netlify)
| Netlify project | Branch | URL | What it is |
|---|---|---|---|
| `outreach-dashboard-mxno` | `main` | live site | Real app. Production deploys cost credits. |
| `outreach-dashboard-mxno` | `preview` | branch deploy | Main site's preview. |
| `outreach-dashboard-setup-test` | `demo` | https://demo--outreach-dashboard-setup-test.netlify.app | Test site in REAL mode since 14 Nov 2026: real accounts, real sending, its own storage (separate from the live site). |

- On the test project, `VITE_DEMO` was removed on 14 Nov 2026, so the `demo` branch now builds the real app: first visit runs Setup, keys pasted there are stored encrypted in that project's Blobs, and Gmail really sends. To get the fake-data demo back, set `VITE_DEMO=true` for branch deploys again and push. `VITE_ONBOARDING_ALWAYS` is still set there but no code reads it any more.
- AI key: a key pasted in the dashboard (Settings, Other connections) wins over `ANTHROPIC_API_KEY` from Netlify, so a user can replace a key that stopped working without Netlify access. Removing their key falls back to the Netlify one.
- Sample dashboard for showing people: the `sample` branch builds with `VITE_DEMO=true` (set in `netlify.toml` under `[context.sample.environment]`), at https://sample--outreach-dashboard-setup-test.netlify.app, behind the Netlify team login. Its data is `src/lib/demo.js`: Alex Rivera, a UC San Diego sophomore going after investment banking and commercial banking, with 54 made-up people at real firms. To refresh it after changes on `demo`: `git push origin demo:sample`.
- Scheduled functions (queued sends, automation) only run on a project's production deploy, so they do not fire on this branch deploy.
- Gmail sign-in on the test site needs `https://demo--outreach-dashboard-setup-test.netlify.app/api/gmail/callback` added as a redirect URI in the Google client.
- Both Netlify projects are behind Netlify team SSO.
- Branch deploys and deploy previews cost no credits. Production deploys cost 15 credits each.

## Vonn's rules (always follow)
1. **Previews first.** Only update preview or demo branches. Never push `main` or make anything public without Vonn's explicit OK.
2. Don't publish anything without his permission.
3. Commit and push only to `demo`, or open a pull request into `demo`. That updates only the demo preview. Pushing `preview` updates the main site's preview, and pushing `main` updates the live site, so ask him before either.
4. Before committing, run `npm run build` and make sure it passes. A broken build means the demo stops updating.
5. Never commit secrets (`.env`, API keys). Real values live in Netlify's environment variables.
6. Write commit messages that say what changed for the user, so the next person (Claude or ChatGPT) can follow along.

## Recently built (newest first)
- **The island** (`src/components/Island.jsx`, logic in `src/lib/island.js`, styles under "The island" in `src/index.css`):
  - It IS the top of the page in the workspace look. The old navy top bar is gone. A glass pill hangs at the top centre with Scout, a small bot face (antenna and two eyes that follow the pointer, blink, and change with mood: idle, alert, focus, good, bad, open). The island is one blue in every section; only an error turns its glow red.
  - Closed, on a desktop, it is the navigation bar: four page links (Overview, Replies, Pipeline, Contacts), Scout in the middle, four more (Firms, Calendar, Analytics, Automation). Click Scout, or press `I`, and it opens into the control centre, which has only the five section tabs. A message briefly replaces the bar. Scout is always blue.
  - On phones, in the other looks, and while a drawer or dialog is open, it floats at the bottom centre and has no page links (those layouts keep their own navigation).
  - Sections: Home (needs you, this week's goal, focus), Needs you (reply / follow up), Focus (a real timer, saved in `localStorage`), Up next (calendar), Actions (includes dark mode and Log out).
  - Lyrics (`src/lib/lyrics.js`, `netlify/functions/lyrics.mjs`): the music tab's Lyrics button swaps the song list for the words to the song playing (Spotify or your own files). They come from Musixmatch's licensed API, `matcher.lyrics.get` by title and artist, using a key pasted in Settings (Other connections, saved like the other keys). A free Musixmatch key returns part of each song and ends with a "not for commercial use" banner, which the server strips and reports as `partial`; a paid plan returns the whole song with no code change. Musixmatch's tracking pixel loads whenever lyrics are shown, with its credit and copyright line under the words. Each song is looked up once per visit. The demo can't show lyrics. Don't switch to unofficial lyrics sources.
  - Scout, the agent (`src/lib/scout.js`, `netlify/functions/scout.mjs`, `netlify/functions/scout-draft.mjs`, demo answers in `src/lib/scoutDemo.js`): the Scout tab is a chat. The browser sends the conversation and a compact snapshot of the dashboard to `/api/scout`. Each request is ONE call to Anthropic, to stay inside Netlify's function time limit. If Scout wants to read a conversation (`read_conversation`, tracked threads only) or search the web (`look_up`, offered only when a Brave key is saved), the server does it and returns `next`; the browser sends that back in `steps` and Scout continues, three rounds at most. Browser-side actions: `write_email` (Scout writes a follow-up or reply, shown as an editable card), `draft_reply` (opens the existing reply writer), `open_contact`, `start_focus`, `open_page`. The browser checks each action against real data before running it. A card's "Save to Gmail drafts" calls `/api/scout/draft`, which adds a draft to the end of that Gmail conversation. Nothing Scout does sends email. It writes up to four emails per turn. Asking for a brief gives a short rundown of the day. The demo has no AI: it answers by simple rules. The conversation lasts for the tab's session only.
  - Music section (`src/lib/music.js`): plays audio files the user adds from their own device. Files are kept in IndexedDB in that browser, never uploaded. Title, artist and cover come from the MP3's ID3 tag, else the file name and a drawn record. The song keeps playing across pages and shows next to Scout. There are no lyrics and no streaming service; SomaFM streams were tried and refuse playback from other sites (403).
  - Spotify (`src/lib/spotify.js`): the Music section has two sources, Spotify and Your files. Spotify logs in with Authorization Code + PKCE (no secret; the Client ID in the file is a public identifier), then the Web Playback SDK makes the tab a Spotify device. If the SDK doesn't answer within 12 seconds it falls back to controlling whichever Spotify app is playing, through the Web API. Tokens live in `localStorage` in that browser. The redirect URI is `<origin>/dashboard` and only the demo preview's address is registered in the Spotify app, so Connect works on the demo only until more addresses are added there. The app is in Spotify's development mode: the owner needs Premium and at most five people can use it.
  - It replaced the old toast: every `notify()` message, with Undo, shows in the pill. `Toast.jsx` is gone.
  - Sound effects are synthesised with Web Audio, off by default, toggled inside the island and remembered on the device.
  - The morph uses a small spring in `island.js`, not framer-motion, so it can be interrupted mid-flight. It honours reduced motion.
  - The logo moved to the top of the left rail.
- **School sports → High school:** if a team has a MaxPreps link saved, its card shows the record, league place, rankings, streak, last game, next 3 games and all results. `netlify/functions/feeds.mjs` (`kind=maxpreps`) reads the `__NEXT_DATA__` JSON on the team's MaxPreps schedule page, cached 30 min. This is fragile: it breaks if MaxPreps changes its site. UI: `MaxPrepsLive` in `src/pages/hobbies/SchoolSports.jsx`.
- **Sports betting** (`Betting.jsx`): live ESPN lines (moneyline, spread, total) plus a pick tracker. ESPN's scoreboard rejects date ranges, so it fetches one day at a time.
- **College sports** via ESPN: 13 sports, listed in `src/lib/leagues.js`.
- **Hobbies system:**
  - Compass icon in the left rail opens a flyout.
  - Setup step 3 is a hobby checklist, and there's a Settings → Hobbies card.
  - Pages live at `/hobbies/:id`. They're listed in `src/lib/hobbies.js` and the pages are in `src/pages/hobbies/`.
  - Per-hobby data is saved via `/api/hobby?id=` (Blobs key `hobby/<id>`, 60KB max) with the hook `useHobbyData`.
  - Live data:
    - Open-Meteo is called from the browser.
    - NOAA tides, ESPN and MaxPreps go through `/api/feeds`.
    - The `useLive` hook in `src/lib/live.js` caches responses for 15 min.
- **Stock deck** (`src/pages/StockDeck.jsx`): TradingView watchlist (up to 9 tickers, big chart plus mini cards) and a Pitch decks tab.
- **Leaderboard** (`Leaderboard.jsx`): demo friends only for now.
- **Demo mode:**
  - `src/lib/api.js` uses `demoApi` from `src/lib/demo.js` when `VITE_DEMO=true`.
  - The demo persona is Alex Rivera, with 20 fake contacts. Nothing is really sent.
- **Look:** Aurora gradient background with navy Engage buttons. Setup flow: Engage → name → connections → hobbies → opening logo animation (`src/components/Intro.jsx`).

## Ideas not built yet
- A real shared leaderboard (it uses demo friends only right now).
- Attaching a pitch deck to outreach emails.


## Accounts (Dec 2026)

- Sign-in is "Continue with Google" (`/api/gmail/connect` → `/api/gmail/callback`). Signing in also connects that person's Gmail. No passwords; `auth-login` is gone.
- Each person's data lives under `u/<hash of email>/` in Blobs. The owner (`OWNER_EMAIL`, default vonnjames@gmail.com, in `_lib/config.mjs`) keeps the original unprefixed keys, so nothing moved.
- `_lib/store.mjs` throws if data is read with no user set. Requests get a user from `protect()`; scheduled jobs use `forEachUser()`.
- Shared across the site: `vault/key`, `site/session-secret`, `users/index`, `keys/google`. Only the owner can change the Google app keys.
- The site's `ANTHROPIC_API_KEY` and `GMAIL_SENDER_NAME` apply to the owner only. Everyone else pastes their own AI key in Settings.
- New users get neutral starter templates with their own name (`starterTemplates` in `src/lib/templates.js`); the owner keeps the original ones.
- While the Google app is unverified, only Test users in Google Cloud (max 100) can sign in.
