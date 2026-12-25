// four04: finds dead links in GitHub READMEs and sends a fix only after you approve it.
// Everything runs in your own Google account. The GitHub key lives in Project Settings > Script properties > GITHUB_KEY.

var CAP = {
  week: 3,          // pull requests sent in any 7 days
  hold: 12,         // fixes waiting before it stops looking for more
  nightRepos: 25,   // projects read per night
  linksPerRepo: 80, // links tried per project
  days: 3,          // different days a link has to fail before it counts as dead
  minStars: 300,
  maxMs: 4.5 * 60 * 1000 // Google stops a run at 6 minutes
};

/** Run once by hand after adding GITHUB_KEY. Safe to run again. */
function setup() {
  var who = checkKey_();
  sheet_('Fixes'); sheet_('Watch'); sheet_('Projects');
  pushKeys_();
  var want = { look: 2, chase: 4, ring: 9 };
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  Object.keys(want).forEach(function (fn) { ScriptApp.newTrigger(fn).timeBased().everyDays(1).atHour(want[fn]).create(); });
  console.log('Ready. Pull requests will go out as ' + who.login + '. It looks at 2 AM, works out fixes at 4 AM and rings at 9 AM.');
  if (who.wide) console.log('This key can do more than it needs: ' + who.scopes + '. Only public_repo is needed.');
}

/** Stops everything. Nothing on hold is lost. */
function switchOff() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  console.log('Off. Run setup to switch it on again.');
}

function checkKey_() {
  var r = gh_('get', '/user');
  if (r.code !== 200) throw new Error('GitHub did not accept the key (' + r.code + '). Check GITHUB_KEY in Script properties.');
  var scopes = String(r.headers['x-oauth-scopes'] || '');
  prop_('LOGIN', r.json.login);
  var list = scopes.split(/,\s*/).filter(String);
  if (list.indexOf('public_repo') < 0 && list.indexOf('repo') < 0) throw new Error('This key cannot open pull requests. It needs the public_repo box ticked, on a classic key.');
  return { login: r.json.login, scopes: scopes, wide: list.length > 1 || list[0] !== 'public_repo' };
}

// ---------- small helpers ----------
function prop_(k, v) {
  var p = PropertiesService.getScriptProperties();
  if (v === undefined) return p.getProperty(k);
  if (v === null) { p.deleteProperty(k); return null; }
  p.setProperty(k, String(v)); return v;
}
function day_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Kolkata', 'yyyy-MM-dd'); }
function clock_() { var t0 = Date.now(); return function () { return Date.now() - t0 > CAP.maxMs; }; }
function locked_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(25000)) throw new Error('Busy for a moment. Try again.');
  try { return fn(); } finally { SpreadsheetApp.flush(); l.releaseLock(); }
}

/** One GitHub request. Never throws for an HTTP error: look at .code. */
function gh_(method, path, body) {
  var key = prop_('GITHUB_KEY');
  if (!key) throw new Error('No GitHub key yet.');
  var r = UrlFetchApp.fetch('https://api.github.com' + path, {
    method: method, muteHttpExceptions: true, followRedirects: method === 'get',
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    contentType: 'application/json', payload: body ? JSON.stringify(body) : undefined
  });
  var h = {}, raw = r.getHeaders(); Object.keys(raw).forEach(function (k) { h[k.toLowerCase()] = raw[k]; });
  var out = { code: r.getResponseCode(), headers: h, json: null };
  try { out.json = JSON.parse(r.getContentText()); } catch (e) {}
  if ((out.code === 403 || out.code === 429) && (h['retry-after'] || h['x-ratelimit-remaining'] === '0')) {
    var e = new Error('GitHub asked for a pause.'); e.pause = true; throw e; // stop the run, never push through a limit
  }
  return out;
}
function enc_(p) { return String(p).split('/').map(encodeURIComponent).join('/'); }

// ---------- the sheet: one tab per list, one row per thing ----------
var COLS = {
  Fixes: ['id', 'status', 'repo', 'stars', 'file', 'line', 'old', 'neu', 'why', 'found', 'decided', 'sent', 'pr', 'title', 'body', 'note', 'branch', 'base', 'label', 'raw', 'rawNeu', 'hand', 'checked'],
  Watch: ['id', 'repo', 'file', 'line', 'raw', 'url', 'label', 'stars', 'days', 'last', 'state'],
  Projects: ['repo', 'looked', 'links', 'note']
};
function book_() {
  var id = prop_('SHEET'), b;
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  b = SpreadsheetApp.create('four04'); prop_('SHEET', b.getId()); return b;
}
function sheet_(name) {
  var b = book_(), s = b.getSheetByName(name);
  if (!s) {
    s = b.insertSheet(name); s.getRange(1, 1, s.getMaxRows(), COLS[name].length).setNumberFormat('@'); // plain text, so nothing turns into a date or a formula
    s.getRange(1, 1, 1, COLS[name].length).setValues([COLS[name]]); s.setFrozenRows(1);
  }
  return s;
}
function rows_(name) {
  var s = sheet_(name), n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, COLS[name].length).getValues().map(function (v, i) {
    var o = { _row: i + 2 }; COLS[name].forEach(function (c, j) { o[c] = String(v[j]); }); return o;
  });
}
function put_(name, o) {
  var s = sheet_(name), v = [COLS[name].map(function (c) { return o[c] === undefined || o[c] === null ? '' : String(o[c]); })];
  if (!o._row) o._row = s.getLastRow() + 1;
  if (o._row > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 200);
  s.getRange(o._row, 1, 1, v[0].length).setNumberFormat('@').setValues(v); return o;
}
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).slice(0, 6)
    .map(function (b) { return ((b + 256) % 256).toString(16).replace(/^(.)$/, '0$1'); }).join('');
}
