# Care Guide Sports Day 2026: live tournament site

Live schedule, teams, brackets and results for Care Guide Sports Day 2026
(Saturday 12 December 2026, Metroplex Sporting Complex, Dhaka).

- **View** (public, no login): `https://<github-user>.github.io/careguide-sportsday/`
- **Admin** (Google sign-in, approved emails only): add `#/admin` to the link
- **TV mode** for a big screen: add `#/tv`

Every result or change an admin publishes appears on every open page within a second or two.

## What is inside

| Part | Where |
|---|---|
| Seed data (teams, draw, times) | `src/data/seed-data.json` |
| Player photos taken from the staff directory | `public/players/*.jpg`, listed in `src/data/photo-map.json` |
| Scheduler (clash-free times) + tests | `src/lib/scheduler.ts`, `src/lib/__tests__/` |
| Firestore security rules | `firestore.rules` |
| Deploy to GitHub Pages | `.github/workflows/deploy.yml` |

Stack: Vite, React, TypeScript, Tailwind, Framer Motion, dnd-kit, Firebase (Firestore + Google Auth).

## Run it on your computer

```bash
npm install
npm run dev        # opens on http://localhost:5173/careguide-sportsday/
npm test           # scheduler + bracket tests
```

Without Firebase settings the site runs in **demo mode**: it shows the seed data, and the Admin
panel works but only saves in your own browser. Handy for trying things out.

Preview a moment on event day by adding `?at=08:15` before the `#`, for example
`http://localhost:5173/careguide-sportsday/?at=08:15#/`. LIVE badges and "Now playing" follow that time.

## One-time Firebase setup

1. Go to <https://console.firebase.google.com>, **Add project** (Google Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable.**
3. **Authentication → Settings → Authorized domains → Add domain:** `<github-user>.github.io`
4. **Build → Firestore Database → Create database** (production mode, region `asia-south1` or nearest).
5. **Firestore → Rules:** paste everything from `firestore.rules`, then **Publish**.
6. **Project settings (gear) → Your apps → Web (`</>`)**, register an app, and copy the config values.
7. Put them in a file called `.env` (copy `.env.example`) for local use, and as GitHub secrets for the live site:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
   (GitHub repo → Settings → Secrets and variables → Actions → New repository secret).
   These web keys are not passwords; the security rules decide who can write.

### Add the first owner

In **Firestore → Start collection**: collection `admins`, document ID = your Google email in
lowercase, field `role` (string) = `owner`. After that, add other admins from the **Admins** tab.

### Load the data

Sign in at `#/admin` → **Import / export → Seed live database from seed-data.json**. Do this once.
It writes the teams, draw, times and photos. Do not press it again on event day: it resets results.

## Deploy

Every push to `main` builds, runs the tests and publishes to GitHub Pages
(repo → Settings → Pages → Source: **GitHub Actions**). If you rename the repo, nothing else
needs changing: the workflow uses the repo name as the site path.

## How admins work

- **Teams**: drag players between teams and the pool. Lock a team so Shuffle leaves it alone.
- **Draw**: drag teams between bracket slots. Random draw keeps locked teams in place.
  After adding or removing teams, use **Rebuild bracket**, then **Recalculate times**.
- **Results**: pick the winner, type the score, Save. It goes live straight away and the winner
  moves into the next round. Changing an earlier result asks before clearing later ones.
- **Schedule**: change match minutes or courts, then **Recalculate times** to see what moves and
  the new finish time. Drag a match to another court or nudge its time; that pins it.
- **Players & photos**: click a photo to upload a new one (goes live at once).
- **Admins**: any admin can give or remove admin access by email. Only an owner can add or remove an owner.
- **Clash checker** (top of every tab): anyone booked in two matches, matches outside the day, etc.
- Everything except results and photos is a **draft** until you press **Publish**.
  **Activity** shows who changed what and has **Undo last publish**.
- **Import / export**: JSON backup, import, and **Export PDF** (A4 landscape) for printing.

## Logo

Put the Care Guide logo at `public/careguide-logo.png` to use the original artwork. Until then the
site uses a vector version of the same lighthouse mark.
