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
3. In the Apps Script editor's left menu, click **Services (+)**, choose **Drive API**, click **Add**. (This lets it read numbers from screenshots.)
4. Click **Deploy → New deployment**, gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, approve the permissions, and copy the **Web app URL** (ends in `/exec`).
6. Send the URL to Claude (it goes into `config.js`), or paste it there yourself.

## How submissions work

- A player taps **Add / update my details** and uploads their in-game **Details** screenshot. The numbers are read and filled in automatically; they check them and add HQ and arena power.
- **Known player + screenshot that matches** → marked **Approved** at once; their row updates on the site immediately.
- **New name, no screenshot, or numbers that don't match the screenshot** → **Pending** in the Submissions tab. Set Status to **Approved** or **Rejected** yourself. The "Checked by" column says what the screenshot showed.
- Screenshots are kept in the Drive folder "Venus Phoenix screenshots".
- To turn instant updates off, set `AUTO_APPROVE_KNOWN_PLAYERS = false` in the script.
- After changing the script: **Deploy → Manage deployments → Edit → Version: New version → Deploy** (keeps the same URL).

## Updates from Claude

When you send new screenshots in Claude, `roster.json` is updated. Approved player entries are layered on top of `roster.json`, so both kinds of update show together.
