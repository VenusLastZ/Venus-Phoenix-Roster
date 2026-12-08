/**
 * Venus Phoenix roster – player submissions with screenshot reading
 *
 * Setup (once):
 * 1. Open a Google Sheet → Extensions → Apps Script. Paste this whole file. Save.
 * 2. In the Apps Script editor, left menu "Services" (+) → add "Drive API" → Add.
 *    (Needed to read numbers from screenshots.)
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Deploy.
 * 4. Copy the Web app URL (ends in /exec) and give it to Claude, or paste it into config.js.
 *
 * How it works
 * - A player uploads their in-game Details screenshot; the numbers are read automatically.
 * - If the player's name is already on the roster and the screenshot's total power matches
 *   what they send, the row is marked Approved straight away and shows on the site.
 * - Anything else (new names, no screenshot, numbers that don't match) waits as Pending.
 *   Change Status to Approved or Rejected yourself.
 */

const ROSTER_URL = 'https://venuslastz.github.io/Venus-Phoenix-Roster/roster.json';
const AUTO_APPROVE_KNOWN_PLAYERS = true;

const SHEET_NAME = 'Submissions';
const FOLDER_NAME = 'Venus Phoenix screenshots';
const HEADERS = ['Timestamp', 'Status', 'Name', 'Country', 'Org server', 'HQ', 'Arena (M)',
  'Total power', 'Kills', 'Structure', 'Tech', 'Hero', 'Mod vehicle', 'Screenshot', 'Note', 'Checked by'];
const FIELDS = ['name', 'country', 'org', 'hq', 'arena', 'power', 'kills', 'structure', 'tech', 'hero', 'mod'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Pending', 'Approved', 'Rejected'], true).build();
    sh.getRange('B2:B').setDataValidation(rule);
  }
  return sh;
}

function getFolder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function text_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 40);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // never stored as a formula
  return s;
}

function num_(v) {
  if (v === '' || v == null) return '';
  const n = Number(String(v).replace(/[^0-9.]/g, ''));
  return isFinite(n) && String(v).replace(/[^0-9.]/g, '') !== '' ? n : '';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function rosterNames_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('names');
  if (hit) return JSON.parse(hit);
  try {
    const d = JSON.parse(UrlFetchApp.fetch(ROSTER_URL + '?t=' + Date.now(), { muteHttpExceptions: true }).getContentText());
    const names = (d.members || []).map(m => String(m.name));
    cache.put('names', JSON.stringify(names), 600);
    return names;
  } catch (e) { return []; }
}

function decodeShot_(shot) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(shot || ''));
  if (!m || m[2].length > 8000000) return null;
  return Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'shot');
}

/** Reads the in-game Details screen with Google's OCR. */
function readShot_(blob) {
  const file = Drive.Files.create({ name: 'venus-ocr-tmp', mimeType: 'application/vnd.google-apps.document' },
    blob, { ocrLanguage: 'en' });
  let txt = '';
  try { txt = DocumentApp.openById(file.id).getBody().getText(); }
  finally { try { Drive.Files.remove(file.id); } catch (e) { DriveApp.getFileById(file.id).setTrashed(true); } }

  const out = {};
  const lines = txt.split(/\n/).map(s => s.trim()).filter(Boolean);
  // Game numbers always carry thousands separators, which keeps names like "519812" out.
  const nums = s => (s.match(/\d{1,3}(?:[,.]\d{3})+/g) || []).map(x => Number(x.replace(/[,.]/g, '')));
  const powIdx = lines.findIndex(l => /^power$/i.test(l));
  const before = powIdx >= 0 ? lines.slice(0, powIdx) : lines;
  const after = powIdx >= 0 ? lines.slice(powIdx + 1) : [];
  const top = [].concat.apply([], before.map(nums));
  if (top.length >= 1) out.power = top[0];
  if (top.length >= 2) out.kills = top[1];
  // Labelled rows; also works when the text lists all labels first and the numbers after.
  const keys = ['structure', 'tech', 'troop', 'hero', 'mod'];
  const vals = [].concat.apply([], after.map(nums));
  keys.forEach((k, i) => { if (vals[i] != null) out[k] = vals[i]; });
  delete out.troop;
  // Name: a line that matches someone already on the roster.
  const names = rosterNames_();
  for (const l of before) {
    const hit = names.find(n => n.toLowerCase() === l.toLowerCase() || (l.length > 3 && n.toLowerCase().indexOf(l.toLowerCase()) === 0));
    if (hit) { out.name = hit; break; }
  }
  return out;
}

function doPost(e) {
  const d = JSON.parse((e.postData && e.postData.contents) || '{}');
  if (d.website) return json_({ ok: true }); // spam trap

  if (d.action === 'ocr') {
    const blob = decodeShot_(d.shot);
    if (!blob) return json_({ ok: false, error: 'No screenshot received.' });
    try { return json_({ ok: true, fields: readShot_(blob) }); }
    catch (err) { return json_({ ok: false, error: 'Could not read the screenshot.' }); }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const name = text_(d.name, 40);
    const power = num_(d.power);
    if (!name || !power) return json_({ ok: false, error: 'Name and total power are required.' });

    let link = '', checked = '', status = 'Pending';
    const blob = decodeShot_(d.shot);
    if (blob) {
      blob.setName(name + ' ' + new Date().toISOString());
      link = getFolder_().createFile(blob).getUrl();
      try {
        const seen = readShot_(blob);
        if (seen.power) checked = seen.power === power ? 'Screenshot matches' : 'Screenshot shows ' + seen.power;
        const known = rosterNames_().some(n => n.toLowerCase() === name.toLowerCase());
        if (AUTO_APPROVE_KNOWN_PLAYERS && known && seen.power === power) status = 'Approved';
      } catch (err) { checked = 'Screenshot not readable'; }
    }

    getSheet_().appendRow([new Date(), status, name, text_(d.country, 30), text_(d.org, 20),
      num_(d.hq), num_(d.arena), power, num_(d.kills), num_(d.structure), num_(d.tech),
      num_(d.hero), num_(d.mod), link, text_(d.note, 200), checked]);
    return json_({ ok: true, status: status });
  } finally {
    lock.releaseLock();
  }
}

/** The roster site reads approved entries (newest per player). */
function doGet() {
  const values = getSheet_().getDataRange().getValues();
  const latest = {};
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (String(r[1]).trim() !== 'Approved' || !r[2]) continue;
    const rec = { at: r[0] instanceof Date ? r[0].getTime() : 0 };
    FIELDS.forEach((f, j) => { const v = r[j + 2]; if (v !== '' && v != null) rec[f] = String(v).replace(/^'/, ''); });
    const key = rec.name.toLowerCase();
    if (!latest[key] || latest[key].at <= rec.at) latest[key] = rec;
  }
  return json_({ members: Object.keys(latest).map(k => { const m = latest[k]; delete m.at; return m; }) });
}
