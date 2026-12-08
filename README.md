# Venus Phoenix Roster (server 715)

A sortable member roster for Venus Phoenix with HD PNG / SVG export and a form for players to send their own details.

## Files

| File | What it is |
|---|---|
| `index.html` | The roster page |
| `roster.json` | The member data (Claude updates this) |
| `config.js` | Where the submissions link goes |
| `logo.webp` | Venus Alliance crest |
| `apps-script/Code.gs` | The Google Sheet script for player submissions (not used by the site itself) |

## Step 1 — Put the site on GitHub Pages

1. On github.com (account **VenusLastZ**), create a new public repository, e.g. `Venus-Phoenix-Roster`.
2. Click **Add file → Upload files** and upload `index.html`, `roster.json`, `config.js`, `logo.webp` (and `README.md` if you like). Commit.
3. Go to **Settings → Pages**, set **Source: Deploy from a branch**, branch `main`, folder `/ (root)`, Save.
4. After a minute the site is live at `https://venuslastz.github.io/Venus-Phoenix-Roster/`.

## Step 2 — Switch on player submissions (Google Sheet)

1. Create a new Google Sheet, e.g. "Venus Phoenix submissions".
2. In the Sheet: **Extensions → Apps Script**. Delete what is there and paste everything from `apps-script/Code.gs`. Save.
3. Click **Deploy → New deployment**, choose type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy**, approve the permissions (Sheets + Drive), and copy the **Web app URL** (ends in `/exec`).
5. On GitHub, open `config.js` → pencil icon → paste the URL between the quotes:
   ```js
   window.VENUS_CONFIG = { submitUrl: "https://script.google.com/macros/s/XXXX/exec" };
   ```
   Commit.

## How approvals work

- A player taps **Add / update my details**, fills in their numbers (and can attach a screenshot), and sends.
- A new row appears in the **Submissions** tab with Status **Pending**; screenshots go to the Drive folder "Venus Phoenix screenshots".
- Set Status to **Approved** → the player's numbers show on the site on the next page load (they replace that player's row, or add a new player).
- **Rejected** or **Pending** rows never show.
- If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the same URL keeps working.

## Updates from Claude

When you send new screenshots in Claude, `roster.json` is updated. Approved player entries are layered on top of `roster.json`, so both kinds of update show together.
