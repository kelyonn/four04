// ---------- working out the new address ----------
// Two separate proofs, or the link is left alone.

function findNew_(w) {
  var g = ghFile_(w.url);
  return g ? movedFile_(w, g) : movedPage_(w);
}

/** A file inside a GitHub project: its own history says where it went. */
function movedFile_(w, g) {
  var info = gh_('get', '/repos/' + g.repo); if (info.code !== 200) return null;
  var repo = info.json.full_name, br = info.json.default_branch, tree = tree_(repo, br), path = decode_(g.path), first = path, why = [], dir = g.kind === 'tree'; if (!tree.full) return null;
  for (var hop = 0; hop < 6 && !tree.has[path]; hop++) {
    var c = gh_('get', '/repos/' + repo + '/commits?per_page=1&sha=' + encodeURIComponent(br) + '&path=' + encodeURIComponent(path));
    var sha = c.json && c.json[0] && c.json[0].sha; if (!sha) break;
    var files = (gh_('get', '/repos/' + repo + '/commits/' + sha).json || {}).files || [], to = null, asDir = {};
    files.forEach(function (f) {
      if (f.status !== 'renamed' || !f.previous_filename) return;
      if (f.previous_filename === path) to = f.filename;
      var tail = f.previous_filename.indexOf(path + '/') === 0 && f.previous_filename.slice(path.length);
      if (tail && f.filename.slice(-tail.length) === tail) asDir[f.filename.slice(0, -tail.length)] = 1;
    });
    if (!to && Object.keys(asDir).length === 1) to = Object.keys(asDir)[0]; // a whole folder moved, all to one place
    if (!to) { var same = sameFile_(repo, sha, path, files, tree); if (!same) return null; to = same; why.push('An identical file sits at the new place'); }
    else if (!why.length) why.push('The project\'s history shows the move');
    path = to;
  }
  if (path === first || !tree.has[path]) return null;
  if (!isText_(path) && !dir) return null;
  why.push('The new file is there now');
  var url = 'https://github.com/' + repo + '/' + (dir ? 'tree' : 'blob') + '/' + br + '/' + enc_(path);
  var hash = (w.raw.match(/#.*/) || [''])[0];
  if (hash) { var t = raw_(repo, path); if (!t || !heading_(t.text, hash)) return null; why.push('The section it points to is still there'); url += hash; }
  var raw = url;
  if (!/^https?:/i.test(w.raw)) raw = (w.raw[0] === '/' ? '/' + enc_(path) : rel_(w.file, path)) + hash;
  return { url: url, raw: raw, why: why };
}
function isText_(p) { return !/\.(png|jpe?g|gif|svg|ico|webp|mp4|zip)$/i.test(p); }
function sameFile_(repo, sha, path, files, tree) {
  var was = files.filter(function (f) { return f.filename === path && f.status === 'removed'; })[0]; if (!was || !was.sha) return null;
  var name = path.split('/').pop(), hit = tree.list.filter(function (p) { return p.split('/').pop() === name; });
  if (hit.length !== 1) return null;
  var now = gh_('get', '/repos/' + repo + '/contents/' + enc_(hit[0]));
  return now.json && now.json.sha === was.sha ? hit[0] : null;
}
function heading_(md, hash) {
  var want = decode_(hash.slice(1)).toLowerCase().replace(/^user-content-/, '');
  if (/^l\d+/.test(want)) return false; // line numbers drift, so never carry them over
  return md.split('\n').some(function (l) { var m = l.match(/^#{1,6}\s+(.*?)\s*#*\s*$/); return m && slugOf_(m[1]) === want || new RegExp('(id|name)=["\']' + want.replace(/[^\w-]/g, '\\$&') + '["\']', 'i').test(l); });
}
function slugOf_(h) { return h.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-'); }
function rel_(from, to) {
  var a = from.split('/').slice(0, -1), b = to.split('/'); while (a.length && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); }
  return a.map(function () { return '..'; }).concat(b).map(function (s) { return s === '..' ? s : encodeURIComponent(s); }).join('/');
}

/** A page on some website: compare the last saved copy with pages that exist there now. */
function movedPage_(w) {
  var url = w.url.split('#')[0], hash = (w.url.match(/#.*/) || [''])[0], old = saved_(url); if (!old) return null;
  var host = url.match(/^https?:\/\/[^\/]+/i)[0], home = page_(host + '/'), none = page_(host + '/four04-no-such-page'), sent = sentTo_(url), tries = [];
  if (sent) tries.push(sent);
  near_(url, old, home).forEach(function (u) { if (tries.indexOf(u) < 0) tries.push(u); });
  var good = [];
  tries.slice(0, 9).forEach(function (u) {
    var end = settle_(u); if (!end || bareUrl_(end) === bareUrl_(url) || bareUrl_(end) === bareUrl_(host)) return;
    if (good.some(function (x) { return bareUrl_(x.url) === bareUrl_(end); })) return;
    var now = page_(end); if (!now) return;
    if (none && alike_(now, none, null) > .8) return; // the site answers "fine" to anything, so its answer proves nothing
    var why = [], s = alike_(old, now, home), t = title_(old, home), same = t && t === title_(now, home);
    if (u === sent) why.push('The site itself used to send visitors there');
    if (same) why.push('Same title as the saved copy from ' + old.year);
    if (s >= .55) why.push(Math.round(s * 100) + '% of the old text is still there');
    if (why.length < 2) return;
    if (hash) { if (now.ids.indexOf(decode_(hash.slice(1))) < 0) return; why.push('The section it points to is still there'); }
    good.push({ url: end + hash, why: why, s: s, sent: u === sent });
  });
  good.sort(function (a, b) { return (b.sent - a.sent) || b.s - a.s; });
  if (!good.length || good[1] && !good[0].sent && good[0].s - good[1].s < .15) return null; // two pages fit equally well: not sure
  return { url: good[0].url, why: good[0].why };
}
function bareUrl_(u) { return u.split('#')[0].replace(/^https?:\/\/(www\.)?/i, '').replace(/\/(index\.html?)?$/i, '').toLowerCase(); }

function get_(u, follow) { try { return UrlFetchApp.fetch(clean_(u), { muteHttpExceptions: true, followRedirects: follow !== false }); } catch (e) { return null; } }
function page_(u) { var r = get_(u); return r && r.getResponseCode() === 200 && isHtml_(r) ? read_(r.getContentText()) : null; }
function isHtml_(r) { var h = r.getHeaders(); return /html/i.test(String(h['Content-Type'] || h['content-type'] || '')); }
function read_(html) {
  html = html.slice(0, 600000); var pick = function (re) { var m = html.match(re); return m ? plain_(m[1]) : ''; };
  var ids = [], m, re = /\s(?:id|name)\s*=\s*["']?([^"'\s>]+)/gi; while ((m = re.exec(html))) ids.push(m[1]);
  var links = []; re = /<a\s[^>]*?href\s*=\s*["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi; while ((m = re.exec(html)) && links.length < 800) links.push([m[1], plain_(m[2])]);
  return { title: pick(/<title[^>]*>([\s\S]*?)<\/title>/i), h1: pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i), text: plain_(html.replace(/<(script|style|noscript|svg|nav|header|footer)[\s\S]*?<\/\1>/gi, ' ')), ids: ids, links: links };
}
function plain_(s) {
  return s.replace(/<[^>]+>/g, ' ').replace(/&(nbsp|#160);/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;|&#34;/g, '"').replace(/&#(39|x27);|&apos;|&rsquo;/g, "'").replace(/[¶#]\s*$/, '').replace(/\s+/g, ' ').trim();
}
function norm_(s) { return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
/** The page's own name, without the site's name around it. */
function title_(p, home) {
  var site = home ? home.title.split(/\s+[|–—·:»-]\s+/).map(norm_) : [];
  var parts = p.title.split(/\s+[|–—·:»-]\s+/).map(norm_).filter(function (t) { return t && site.indexOf(t) < 0; }), t = parts[0] || norm_(p.h1);
  return t.length < 4 || /^(home|index|docs?|documentation|page not found|not found|404.*|error.*|welcome|untitled|redirecting.*|overview|introduction)$/.test(t) ? '' : t;
}
function grams_(t) { var w = norm_(t).split(' '), o = {}; for (var i = 0; i + 4 <= w.length && i < 6000; i++) o[w.slice(i, i + 4).join(' ')] = 1; return o; }
/** How much of page a's own text is also on page b. Text that is on every page of the site doesn't count. */
function alike_(a, b, home) {
  var A = grams_(a.text), B = grams_(b.text), H = home ? grams_(home.text) : {}, n = 0, hit = 0;
  Object.keys(A).forEach(function (k) { if (H[k]) return; n++; if (B[k]) hit++; }); return n < 30 ? 0 : hit / n;
}

/** The newest copy the Internet Archive kept from when the page still worked. */
function saved_(url) {
  var r = get_('https://web.archive.org/cdx/search/cdx?output=json&fl=timestamp&filter=statuscode:200&filter=mimetype:text/html&limit=-1&url=' + encodeURIComponent(url)), t; if (!r || r.getResponseCode() !== 200) return null;
  try { t = JSON.parse(r.getContentText())[1][0]; } catch (e) { return null; }
  if (t.slice(0, 8) >= day_(new Date(Date.now() - 14 * 864e5)).replace(/-/g, '')) return null; // it worked for someone in the last two weeks, so it may only be hiding from this bot
  var p = page_('https://web.archive.org/web/' + t + 'id_/' + url); if (p) p.year = t.slice(0, 4); return p;
}
/** Where the old address forwarded to, back when it still did. */
function sentTo_(url) {
  var r = get_('https://web.archive.org/cdx/search/cdx?output=json&fl=timestamp&filter=statuscode:30[1278]&limit=-1&url=' + encodeURIComponent(url)), t; if (!r || r.getResponseCode() !== 200) return null;
  try { t = JSON.parse(r.getContentText())[1][0]; } catch (e) { return null; }
  r = get_('https://web.archive.org/web/' + t + 'id_/' + url, false); if (!r) return null;
  var h = r.getHeaders(), m = String(h.Location || h.location || '').match(/\/web\/\d+(?:id_)?\/(https?:\/\/.+)$/i); return m ? m[1] : null;
}
/** Follows forwards by hand, so the fix points at the final address. */
function settle_(u) {
  for (var i = 0; i < 5; i++) {
    var r = get_(u, false); if (!r) return null; var c = r.getResponseCode(); if (c === 200) return u; if ([301, 302, 303, 307, 308].indexOf(c) < 0) return null;
    var h = r.getHeaders(), to = abs_(u, String(h.Location || h.location || '')); if (!to) return null; u = to;
  } return null;
}
function abs_(base, to) {
  if (/^https?:\/\//i.test(to)) return to.split('#')[0]; if (!to || /^[a-z][a-z0-9+.-]*:/i.test(to)) return null;
  var host = base.match(/^https?:\/\/[^\/]+/i)[0]; if (/^\/\//.test(to)) return base.match(/^https?:/i)[0] + to;
  var dir = to[0] === '/' ? '' : base.split(/[?#]/)[0].slice(host.length).split('/').slice(0, -1).join('/'), q = to.split('#')[0], slash = /\/$/.test(q.split('?')[0]) ? '/' : '';
  return host + '/' + join_(dir, q.split('?')[0]) + slash.replace(/^\/$/, join_(dir, q.split('?')[0]) ? '/' : '') + (q.indexOf('?') > 0 ? '?' + q.split('?')[1] : '');
}
/** Pages on the same site whose address or link text looks like the old page. Best eight. */
function near_(url, old, home) {
  var host = url.match(/^https?:\/\/[^\/]+/i)[0], bits = url.split(/[?]/)[0].slice(host.length).split('/').filter(String), pool = {};
  var stop = { the: 1, a: 1, of: 1, to: 1, and: 1, 'in': 1, html: 1, htm: 1, index: 1, en: 1, docs: 1, doc: 1, latest: 1, stable: 1, how: 1, your: 1 };
  var words = function (s) { return norm_(decode_(s).replace(/([a-z])([A-Z])/g, '$1 $2')).split(' ').filter(function (x) { return x.length > 1 && !stop[x]; }); };
  var want = {}; words(bits.slice(-2).join(' ') + ' ' + (title_(old, home) || '')).forEach(function (x) { want[x] = 1; });
  var add = function (u, text) {
    if (!u || u.indexOf(host) !== 0 || /\.(png|jpe?g|svg|css|js|xml|pdf|zip)(\?|$)/i.test(u)) return; u = u.split('#')[0];
    var hit = {}, w = words(u.slice(host.length).split('/').slice(-3).join(' ') + ' ' + (text || '')); w.forEach(function (x) { if (want[x]) hit[x] = 1; });
    var n = Object.keys(hit).length; if (n) pool[u] = Math.max(pool[u] || 0, n - w.length * .03);
  };
  var maps = [host + '/sitemap.xml']; if (bits.length > 1) maps.push(host + '/' + bits[0] + '/sitemap.xml');
  for (var i = 0; i < maps.length && i < 6; i++) {
    var r = get_(maps[i]); if (!r || r.getResponseCode() !== 200) continue; var x = r.getContentText().slice(0, 4000000), locs = x.match(/<loc>\s*[^<\s]+/gi) || [];
    if (/<sitemapindex/i.test(x)) locs.slice(0, 4).forEach(function (l) { maps.push(l.replace(/<loc>\s*/i, '')); }); else locs.forEach(function (l) { add(l.replace(/<loc>\s*/i, '').replace(/&amp;/g, '&')); });
  }
  for (var k = bits.length - 1, seen = 0; k >= 0 && seen < 2; k--) { // the closest pages above it that still work
    var up = k ? host + '/' + bits.slice(0, k).join('/') + '/' : host + '/', p = k ? page_(up) : home; if (!p) continue; seen++;
    p.links.forEach(function (l) { add(abs_(up, l[0]), l[1]); });
  }
  return Object.keys(pool).sort(function (a, b) { return pool[b] - pool[a]; }).slice(0, 8);
}
