// ---------- the switchboard page ----------

function doGet() {
  var url = ScriptApp.getService().getUrl(); if (/\/exec$/.test(url)) prop_('URL', url);
  return HtmlService.createHtmlOutputFromFile('Board').setTitle('four04').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function board() {
 
  var key = !!prop_('GITHUB_KEY') && !!prop_('LOGIN'), all = key ? fixes_() : [], look = String(prop_('LOOKED') || '').split('|');
  var keep = { waiting: 1, approved: 1, sending: 1, yours: 1, stuck: 1 };
  return {
    ready: key, me: prop_('LOGIN') || '', paused: key ? paused_() : '', cap: CAP.week, week: key ? sentWeek_() : 0, devices: devices_().length, look: look[0] || '', read: Number(look[1] || 0),
    sheet: prop_('SHEET') ? 'https://docs.google.com/spreadsheets/d/' + prop_('SHEET') : '', url: prop_('URL') || '', pushKey: prop_('PUSH_PUB') || '',
    ringPage: prop_('RING_PAGE') || (prop_('LOGIN') ? 'https://' + prop_('LOGIN').toLowerCase() + '.github.io/four04/' : ''),
    fixes: all.filter(function (f) { return keep[f.status]; }).map(lite_),
    log: all.filter(function (f) { return !keep[f.status]; }).sort(function (a, b) { return (a.decided || a.checked || a.found) < (b.decided || b.checked || b.found) ? 1 : -1; }).slice(0, 40).map(lite_)
  };
}
function lite_(f) {
  return { id: f.id, status: f.status, repo: f.repo, stars: Number(f.stars) || 0, file: f.file, line: f.line, old: f.old, neu: f.neu, why: f.why ? f.why.split('|') : [], label: f.label, days: Math.max(0, Math.round((new Date(day_()) - new Date(f.found)) / 864e5)), title: f.title, body: f.body, pr: f.pr, note: f.note, hand: f.hand, when: (f.sent || f.decided || f.checked || f.found).slice(0, 10), left: f.status === 'approved' ? Math.max(0, 10 - Math.floor((Date.now() - new Date(f.decided).getTime()) / 1000)) : 0 };
}
function approve(id, title, body) {
 
  locked_(function () {
    var f = fix_(id); if (f.status !== 'waiting' && f.status !== 'stuck') throw new Error('Already answered.');
    f.status = 'approved'; f.note = ''; f.decided = new Date().toISOString();
    if (title && title.trim()) f.title = title.trim().slice(0, 200); if (body && body.trim()) f.body = body.trim().slice(0, 4000);
    put_('Fixes', f);
  });
  later_(); return true;
}
function leave(id) { locked_(function () { var f = fix_(id); if (f.status !== 'waiting' && f.status !== 'stuck') throw new Error('Already answered.'); f.status = 'left'; f.decided = new Date().toISOString(); put_('Fixes', f); }); return true; }
function undo(id) { locked_(function () { var f = fix_(id); if (f.status !== 'approved' && f.status !== 'left') throw new Error('Too late, it already went out.'); f.status = 'waiting'; f.decided = ''; put_('Fixes', f); }); return true; }
function sendNow() { sendApproved(); return board(); }
function pause(on) { if (on) prop_('PAUSED', 'you'); else { prop_('PAUSED', null); prop_('RESUMED', new Date().toISOString()); } return board(); }
