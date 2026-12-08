/**
 * Venus Phoenix roster – player submissions
 *
 * Paste this whole file into Extensions → Apps Script of a Google Sheet,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 *
 * - Players' entries arrive in the "Submissions" tab with Status = Pending.
 * - Change Status to "Approved" and the entry shows on the roster site.
 * - "Rejected" (or Pending) entries never show.
 * - Screenshots are saved in a Drive folder named "Venus Phoenix screenshots".
 */

const SHEET_NAME = 'Submissions';
const FOLDER_NAME = 'Venus Phoenix screenshots';
const HEADERS = ['Timestamp', 'Status', 'Name', 'Country', 'Org server', 'HQ', 'Arena (M)',
  'Total power', 'Kills', 'Structure', 'Tech', 'Hero', 'Mod vehicle', 'Screenshot', 'Note'];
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

// Text is stored as plain text, never as a formula.
function text_(v, max) {
  let s = String(v == null ? '' : v).trim().slice(0, max || 40);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function num_(v) {
  if (v === '' || v == null) return '';
  const n = Number(String(v).replace(/[^0-9.]/g, ''));
  return isFinite(n) ? n : '';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** A player sends their details. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.website) return json_({ ok: true }); // spam trap
    const name = text_(d.name, 40);
    const power = num_(d.power);
    if (!name || !power) return json_({ ok: false, error: 'Name and total power are required.' });

    let link = '';
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(d.shot || ''));
    if (m && m[2].length < 8000000) {
      const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + ' ' + new Date().toISOString());
      link = getFolder_().createFile(blob).getUrl();
    }

    getSheet_().appendRow([new Date(), 'Pending', name, text_(d.country, 30), text_(d.org, 20),
      num_(d.hq), num_(d.arena), power, num_(d.kills), num_(d.structure), num_(d.tech),
      num_(d.hero), num_(d.mod), link, text_(d.note, 200)]);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/** The roster site reads approved entries (newest per player). */
function doGet() {
  const sh = getSheet_();
  const values = sh.getDataRange().getValues();
  const latest = {};
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (String(r[1]).trim() !== 'Approved' || !r[2]) continue;
    const rec = { at: r[0] instanceof Date ? r[0].getTime() : 0 };
    FIELDS.forEach((f, j) => { const v = r[j + 2]; if (v !== '' && v != null) rec[f] = String(v).replace(/^'/, ''); });
    const key = rec.name.toLowerCase();
    if (!latest[key] || latest[key].at <= rec.at) latest[key] = rec;
  }
  const members = Object.keys(latest).map(k => { const m = latest[k]; delete m.at; return m; });
  return json_({ members: members });
}
