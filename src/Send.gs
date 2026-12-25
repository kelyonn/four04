// ---------- sending an approved fix ----------

function fixes_(status) { return rows_('Fixes').filter(function (f) { return !status || f.status === status; }); }
function fix_(id) { var f = fixes_().filter(function (x) { return x.id === id; })[0]; if (!f) throw new Error('That one is gone. Reload the page.'); return f; }
function sentWeek_() { var since = Date.now() - 7 * 864e5; return fixes_().filter(function (f) { return f.sent && new Date(f.sent).getTime() > since; }).length; }
function paused_() {
  if (prop_('PAUSED') === 'you') return 'you';
  var from = prop_('RESUMED') || '', last = fixes_().filter(function (f) { return (f.status === 'merged' || f.status === 'closed') && f.sent > from; }).sort(function (a, b) { return a.sent < b.sent ? 1 : -1; }).slice(0, 5);
  return last.filter(function (f) { return f.status === 'closed'; }).length >= 2 ? 'turned down' : '';
}

/** Sends what you approved at least ten seconds ago, up to the weekly limit. Also runs by itself, so closing the page is fine. */
function sendApproved() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendApproved') ScriptApp.deleteTrigger(t); });
  var soon = false;
  fixes_('approved').sort(function (a, b) { return a.decided < b.decided ? -1 : 1; }).forEach(function (f) {
    if (Date.now() - new Date(f.decided).getTime() < 9500) { soon = true; return; }
    if (paused_() || sentWeek_() >= CAP.week) return;
    sendOne_(f.id);
  });
  if (soon) later_();
}
function later_() { ScriptApp.newTrigger('sendApproved').timeBased().after(60 * 1000).create(); }

function sendOne_(id) {
  var f = locked_(function () { var x = fix_(id); if (x.status !== 'approved') return null; x.status = 'sending'; return put_('Fixes', x); }); if (!f) return;
  try {
    var no = stale_(f); if (no) return done_(f, 'gone', no);
    pull_(f);
  } catch (e) {
    if (e.pause) return done_(f, 'approved', 'GitHub asked for a pause, so it tries again tonight');
    done_(f, 'stuck', String(e.message).slice(0, 200));
  }
}
function done_(f, status, note) { f.status = status; f.note = note || ''; locked_(function () { put_('Fixes', f); }); }

/** Everything that could have changed while a fix waited. '' means it is still right. */
function stale_(f) {
  var p = gh_('get', '/repos/' + f.repo); if (p.code !== 200) return 'The project is no longer public';
  var no = refuses_(p.json); if (no) return 'The project ' + (/^(needs|takes|turns|wants)/.test(no) ? 'now ' + no : 'is ' + no);
  var doc = raw_(f.repo, f.file); if (!doc) return 'The README moved'; if (count_(doc.text, f.raw) === 0) return 'Someone already changed that link';
  if (!isDead_(f)) return 'The old link works again';
  var g = ghFile_(f.neu), ok = g ? gh_('get', '/repos/' + g.repo + '/contents/' + enc_(decode_(g.path)) + '?ref=' + encodeURIComponent(g.ref)).code === 200 : settle_(f.neu.split('#')[0]) !== null;
  if (!ok) return 'The new address stopped working';
  f.base = p.json.default_branch; return '';
}
function mark_(raw) { return new RegExp(raw.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&') + '(?=$|[\\s"\'<>\\])|]|[.,;:!](?:\\s|$))', 'g'); }
function count_(text, raw) { return (text.match(mark_(raw)) || []).length; }

function pull_(f) {
  var me = prop_('LOGIN'), name = f.repo.split('/')[1];
  var doc = raw_(f.repo, f.file); if (!doc.clean) throw new Error('This README uses unusual characters, so it was left alone.');
  var text = doc.text.replace(mark_(f.raw), function () { return f.rawNeu; });
  var fork = gh_('post', '/repos/' + f.repo + '/forks', { default_branch_only: true }); if (fork.code !== 202) throw new Error('GitHub would not make the copy (' + fork.code + ').');
  var mine = fork.json.full_name; if (mine.split('/')[0].toLowerCase() !== me.toLowerCase()) throw new Error('The copy landed in the wrong place.');
  var head = gh_('get', '/repos/' + f.repo + '/git/ref/heads/' + enc_(f.base)).json.object.sha, br = 'fix-link-' + f.id.slice(0, 6), ref;
  for (var i = 0; i < 6; i++) { ref = gh_('post', '/repos/' + mine + '/git/refs', { ref: 'refs/heads/' + br, sha: head }); if (ref.code === 201) break; if (ref.code === 422 && /already exists/i.test(JSON.stringify(ref.json))) break; Utilities.sleep(2500); }
  if (ref.code !== 201 && ref.code !== 422) throw new Error('GitHub would not make the branch (' + ref.code + ').');
  var there = raw_(mine, f.file, br); if (!there) throw new Error('The branch did not come up.');
  if (count_(there.text, f.raw)) {
    Utilities.sleep(1000);
    var c = gh_('put', '/repos/' + mine + '/contents/' + enc_(f.file), { message: f.title, content: Utilities.base64Encode(text, Utilities.Charset.UTF_8), sha: there.sha, branch: br });
    if (c.code !== 200) throw new Error('GitHub would not save the change (' + c.code + ').');
  }
  f.branch = me + ':' + br;
  var compare = 'https://github.com/' + f.repo + '/compare/' + enc_(f.base) + '...' + encodeURIComponent(me) + ':' + br + '?expand=1&title=' + encodeURIComponent(f.title) + '&body=' + encodeURIComponent(f.body);
  if (f.hand) { f.pr = compare; return done_(f, 'yours', f.hand); }
  Utilities.sleep(1000);
  var pr = gh_('post', '/repos/' + f.repo + '/pulls', { title: f.title, body: f.body, head: f.branch, base: f.base, maintainer_can_modify: true });
  if (pr.code === 201) { f.pr = pr.json.html_url; f.sent = new Date().toISOString(); return done_(f, 'sent', ''); }
  f.pr = compare; done_(f, 'yours', 'GitHub wants you to press the last button (' + pr.code + ')');
}

/** Nightly: how the sent ones are doing. */
function follow_(over) {
  fixes_().forEach(function (f) {
    if (over()) return;
    if (f.status === 'sending') return done_(f, 'approved', ''); // a run died halfway: the next try picks up the same branch
    if (f.status === 'yours') { var q = gh_('get', '/repos/' + f.repo + '/pulls?state=all&head=' + encodeURIComponent(f.branch)).json; if (q && q[0]) { f.pr = q[0].html_url; f.sent = q[0].created_at; done_(f, 'sent', ''); } return; }
    if (f.status !== 'sent') return;
    var m = f.pr.match(/\/pull\/(\d+)$/); if (!m) return;
    var p = gh_('get', '/repos/' + f.repo + '/pulls/' + m[1]).json; if (!p || p.state !== 'closed') return;
    done_(f, p.merged_at ? 'merged' : 'closed', '');
  });
}
/** Nightly: waiting fixes that sorted themselves out are taken off hold. */
function recheck_(over) {
  fixes_('waiting').sort(function (a, b) { return a.checked < b.checked ? -1 : 1; }).slice(0, 6).forEach(function (f) {
    if (over()) return; var no = stale_(f); f.checked = day_(); if (no) done_(f, 'gone', no); else put_('Fixes', f);
  });
}
