// Walk and Roll Lakoya 2026 RSVP endpoint.
// Bound to the RSVP Google Sheet. Run setup() once, then deploy as a web app
// (Execute as: Me, Who has access: Anyone).

var SHEET_NAME = 'RSVPs';
var TOTALS_NAME = 'Totals';
var HEADERS = ['Timestamp', 'Name', 'Head count', 'Email or phone', 'Contest'];

function text_(value) {
  return String(value == null ? '' : value).trim();
}

// appendRow parses strings like typed input: = + - @ become formulas, 07700900123 loses
// its zero, TRUE and 12/26 change type. A leading ' stores the text exactly as typed.
function safe_(s) {
  return s ? "'" + s : s;
}

function validateRsvp(p) {
  p = p || {};
  var name = text_(p.name);
  if (name.length < 1) return { ok: false, field: 'name', error: 'Please enter your name.' };
  if (name.length > 100) return { ok: false, field: 'name', error: 'Please shorten your name to 100 characters or fewer.' };

  var headcount = text_(p.headcount);
  if (!/^\d{1,2}$/.test(headcount) || Number(headcount) < 1 || Number(headcount) > 20) {
    return { ok: false, field: 'headcount', error: 'Head count must be a whole number from 1 to 20.' };
  }

  var contact = text_(p.contact);
  if (contact.length > 200) return { ok: false, field: 'contact', error: 'Please shorten the email or phone to 200 characters or fewer.' };

  return { ok: true, row: [safe_(name), Number(headcount), safe_(contact), p.contest === 'yes'] };
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return json_({ ok: true }); // honeypot: bots get a quiet success

  var result = validateRsvp(p);
  if (!result.ok) return json_({ ok: false, field: result.field, error: result.error });

  var rid = text_(p.rid).slice(0, 64);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var cache = CacheService.getScriptCache();
    if (rid && cache.get('rid:' + rid)) return json_({ ok: true }); // same tap sent twice
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME)
      .appendRow([new Date()].concat(result.row));
    if (rid) cache.put('rid:' + rid, '1', 600);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function doGet() {
  return json_({ ok: true, service: 'walk-and-roll-lakoya-rsvp' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run once from the Apps Script editor to create the two tabs.
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rsvps = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  rsvps.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  rsvps.setFrozenRows(1);
  rsvps.getRange('A2:A').setNumberFormat('m/d/yyyy h:mm am/pm');

  var totals = ss.getSheetByName(TOTALS_NAME) || ss.insertSheet(TOTALS_NAME);
  totals.getRange('A1:B3').setValues([
    ['RSVPs', '=COUNTA(RSVPs!B2:B)'],
    ['Total head count', '=SUM(RSVPs!C2:C)'],
    ['Contest entries', '=COUNTIF(RSVPs!E2:E,TRUE)']
  ]);
  totals.getRange('A1:A3').setFontWeight('bold');

  var extra = ss.getSheetByName('Sheet1');
  if (extra && extra.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(extra);
}
