# Role Voting App

A tiny, free, one-time-use voting app for electing **Leader**, **Deputy**, and **Auditor** from a
group of up to 10 people. Voters use their own devices; results are tallied centrally and revealed
on demand. Hosted on GitHub Pages, backed by a free Firebase Realtime Database.

## How it works

1. The organizer opens `admin.html`, creates a session, and enters everyone's name (max 10).
2. The organizer shares the voter link (shown in the console) with all voters.
3. Voting runs in three rounds, in order: **Leader → Deputy → Auditor**.
   - Before opening each round, the organizer can uncheck anyone who shouldn't be eligible for
     that specific role.
   - Whoever wins a role is automatically removed from the pool of all later rounds.
4. Votes are anonymous — only the chosen candidate is recorded, not who voted.
5. The organizer clicks **Reveal Results** to show the tally. If there's a tie, the organizer picks
   the winner manually.
6. After Auditor is decided, everyone sees the final summary.

## One-time setup (you only need to do this once)

### 1. Create a free Firebase project
1. Go to the [Firebase console](https://console.firebase.google.com/) and create a new project
   (no billing required — the free "Spark" plan is enough).
2. In the left sidebar, go to **Build → Realtime Database** → **Create Database**.
   - Choose any region.
   - Start in **test mode** (or set the rules below).
3. Go to **Project settings** (gear icon) → scroll to **Your apps** → click the **Web** icon (`</>`)
   to register a new web app. No hosting setup needed — just copy the config object shown.

### 2. Fill in `firebase-config.js`
Open [firebase-config.js](firebase-config.js) and replace the placeholder values with the config
object Firebase gave you (`apiKey`, `authDomain`, `databaseURL`, `projectId`, etc.).

> **Note:** this key will be visible in your page's source code. That's normal for Firebase web
> apps and is fine for a low-stakes, one-time vote among trusted people. Don't reuse this project
> for anything sensitive.

### 3. Set database rules
In the Firebase console under **Realtime Database → Rules**, use:

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

This keeps things simple (no login required) since this is meant for casual, rare use.

### 4. Enable GitHub Pages
In this repo's GitHub settings → **Pages**, set the source to the `main` branch (root folder).
Your app will be live at `https://<your-username>.github.io/<repo-name>/`.

## Running a vote

1. Organizer opens `admin.html` on the published GitHub Pages URL → **Create New Session**.
2. Enter all names → **Save Names & Continue**.
3. Copy the voter link shown and send it to everyone (e.g. via group chat).
4. For each round: review the eligible pool, uncheck anyone who shouldn't be a candidate for that
   role, then **Open Voting**.
5. Once everyone has voted, click **Reveal Results**. Resolve a tie if one occurs.
6. Click **Next Role** to move on, repeating for Deputy and Auditor.
7. Final winners are shown to everyone automatically.

## Files

| File | Purpose |
|---|---|
| `admin.html` / `admin.js` | Organizer console — setup, pool editing, opening/revealing rounds |
| `index.html` / `app.js` | Voter view — cast a vote, see results once revealed |
| `firebase-config.js` | Your Firebase project config (fill in once) |
| `styles.css` | Shared styling |

## Limitations (by design, for a rare/low-stakes one-off)

- No real authentication — anyone with the voter link can vote, and a vote can't be tied back to
  a person (anonymous by design).
- A device can only vote once per role via a `localStorage` flag — this prevents accidental
  double-taps, not determined cheating.
- Database rules are wide open; clean up or delete the Firebase project after your vote if you'd
  like to tidy up.
