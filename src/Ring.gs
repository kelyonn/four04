// ---------- the daily ring: a browser notification sent straight from here, with no service in between ----------

/** 9 AM, every day. Rings with a sound only when something is on hold. */
function ring() {
  var w = fixes_('waiting'), n = w.length, fresh = w.filter(function (f) { return f.found === day_(); }).length, old = w.reduce(function (a, f) { return Math.max(a, Math.round((new Date(day_()) - new Date(f.found)) / 864e5)); }, 0), yours = fixes_('yours').length;
  var body = n ? [fresh ? fresh + ' new today' : '', old ? 'The oldest has waited ' + old + (old === 1 ? ' day' : ' days') : ''].filter(String).join('. ') + '.' : yours ? yours + (yours === 1 ? ' fix needs' : ' fixes need') + ' your last click on GitHub.' : 'Nobody on hold today.';
  ringAll_({ t: n ? n + (n === 1 ? ' call' : ' calls') + ' on hold' : 'All quiet', b: body, s: n || yours ? 0 : 1 });
}
function testRing() { return ringAll_({ t: 'It works', b: 'Tap me to open the switchboard.', s: 0 }); }

function devices_() { try { return JSON.parse(prop_('DEVICES') || '[]'); } catch (e) { return []; } }
/** Only real push services, so a crafted link can't point the bot anywhere else. */
function addDevice(code) {
 
  var d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(code)).getDataAsString());
  if (!/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[^\s]+$/.test(d.e) || b64_(d.p).length !== 65 || b64_(d.a).length !== 16) throw new Error('That does not look like a device.');
  var l = devices_().filter(function (x) { return x.e !== d.e; }); l.push({ e: d.e, p: d.p, a: d.a }); prop_('DEVICES', JSON.stringify(l.slice(-6))); return board();
}
function dropDevices() { prop_('DEVICES', '[]'); return board(); }

function ringAll_(msg) {
  var ok = 0, keep = devices_().filter(function (d) { var c = push_(d, JSON.stringify(msg)); if (c >= 200 && c < 300) ok++; else console.log('A device answered ' + c); return c !== 404 && c !== 410; });
  prop_('DEVICES', JSON.stringify(keep)); return ok;
}
function push_(d, text) {
  var pub = prop_('PUSH_PUB'), aud = d.e.match(/^https:\/\/[^\/]+/)[0];
  var head = b64url_(str_('{"typ":"JWT","alg":"ES256"}')) + '.' + b64url_(str_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://github.com/' + (prop_('LOGIN') || 'four04') })));
  var jwt = head + '.' + b64url_(ecSign_(sha_(str_(head)), big_(b64_(prop_('PUSH_KEY')))));
  try {
    return UrlFetchApp.fetch(d.e, { method: 'post', muteHttpExceptions: true, contentType: 'application/octet-stream', payload: signed_(seal_(d, str_(text), rand_(32), rand_(16))), headers: { TTL: '43200', Urgency: 'normal', Topic: 'daily', 'Content-Encoding': 'aes128gcm', Authorization: 'vapid t=' + jwt + ', k=' + pub } }).getResponseCode();
  } catch (e) { return 0; }
}
function pushKeys_() {
  if (prop_('PUSH_KEY')) return; var k = rand_(32), d = big_(k); if (d === B_(0) || d >= EC.N) return pushKeys_();
  prop_('PUSH_KEY', b64url_(k)); prop_('PUSH_PUB', b64url_(point_(ecMul_(d, EC.G))));
}

/** Message encryption for browser push (RFC 8291 and 8188). Only the device can read it. */
function seal_(d, text, priv, salt) {
  var ua = b64_(d.p), auth = b64_(d.a), k = big_(priv) % EC.N, me = point_(ecMul_(k, EC.G)), x = ua.slice(1, 33), y = ua.slice(33);
  var P = [big_(x), big_(y)]; if (mod_(P[1] * P[1] - (P[0] * P[0] * P[0] + EC.A * P[0] + EC.B), EC.P) !== B_(0)) throw new Error('Bad device key.');
  var shared = bytes_(ecMul_(k, P)[0], 32);
  var ikm = hkdf_(auth, shared, str_('WebPush: info\0').concat(ua, me), 32), key = hkdf_(salt, ikm, str_('Content-Encoding: aes128gcm\0'), 16), iv = hkdf_(salt, ikm, str_('Content-Encoding: nonce\0'), 12);
  return salt.concat([0, 0, 16, 0, 65], me, gcm_(key, iv, text.concat([2])));
}
// bytes here are plain numbers 0 to 255; Google's own functions use -128 to 127
function signed_(b) { return b.map(function (x) { return x > 127 ? x - 256 : x; }); }
function plus_(b) { return Array.prototype.map.call(b, function (x) { return x & 255; }); }
function str_(s) { return plus_(Utilities.newBlob(s).getBytes()); }
function sha_(b) { return plus_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed_(b))); }
function hmac_(key, b) { return plus_(Utilities.computeHmacSha256Signature(signed_(b), signed_(key))); }
function hkdf_(salt, ikm, info, n) { return hmac_(hmac_(salt, ikm), info.concat([1])).slice(0, n); }
function rand_(n) { var s = ''; for (var i = 0; i < 4; i++) s += Utilities.getUuid(); return sha_(str_(s)).slice(0, n); }
function b64url_(b) { return Utilities.base64EncodeWebSafe(signed_(b)).replace(/=+$/, ''); }
function b64_(s) { s = String(s).replace(/=+$/, ''); while (s.length % 4) s += '='; return plus_(Utilities.base64DecodeWebSafe(s)); }
function big_(b) { return BigInt('0x' + b.map(function (x) { return (x + 256).toString(16).slice(1); }).join('')); }
function bytes_(n, len) { var h = n.toString(16); while (h.length < len * 2) h = '0' + h; return h.match(/../g).map(function (x) { return parseInt(x, 16); }); }
function point_(p) { return [4].concat(bytes_(p[0], 32), bytes_(p[1], 32)); }

// the P-256 curve
function B_(n) { return BigInt(n); }
var EC = (function () { var P = B_(2) ** B_(256) - B_(2) ** B_(224) + B_(2) ** B_(192) + B_(2) ** B_(96) - B_(1); return { P: P, A: P - B_(3), B: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'), N: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'), G: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')] }; })();
function mod_(a, m) { return ((a % m) + m) % m; }
function inv_(a, m) { var r = mod_(a, m), s = m, x = B_(1), y = B_(0), q, t; while (s) { q = r / s; t = r - s * q; r = s; s = t; t = x - y * q; x = y; y = t; } return mod_(x, m); }
function ecAdd_(p, q) {
  if (!p) return q; if (!q) return p; var l, P = EC.P;
  if (p[0] === q[0]) { if (mod_(p[1] + q[1], P) === B_(0)) return null; l = (B_(3) * p[0] * p[0] + EC.A) * inv_(B_(2) * p[1], P); } else l = (q[1] - p[1]) * inv_(q[0] - p[0], P);
  l = mod_(l, P); var x = mod_(l * l - p[0] - q[0], P); return [x, mod_(l * (p[0] - x) - p[1], P)];
}
function ecMul_(k, p) { var r = null; while (k) { if (k & B_(1)) r = ecAdd_(r, p); p = ecAdd_(p, p); k >>= B_(1); } return r; }
function ecSign_(hash, d) { var k = big_(rand_(32)) % (EC.N - B_(1)) + B_(1), r = ecMul_(k, EC.G)[0] % EC.N; return bytes_(r, 32).concat(bytes_(mod_(inv_(k, EC.N) * (big_(hash) + r * d), EC.N), 32)); }

// AES-128 in GCM mode
var BOX = (function () { var s = [], p = 1, q = 1; do { p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; s[p] = (q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4)) & 255 ^ 99; } while (p !== 1); s[0] = 99; return s; })();
function aesKeys_(k) { var w = k.slice(), c = 1; while (w.length < 176) { var t = w.slice(-4); if (w.length % 16 === 0) { t = [BOX[t[1]] ^ c, BOX[t[2]], BOX[t[3]], BOX[t[0]]]; c = (c << 1) ^ (c & 128 ? 0x11b : 0); } for (var i = 0; i < 4; i++) w.push(w[w.length - 16] ^ t[i]); } return w; }
function aes_(w, b) {
  var s = b.map(function (x, i) { return x ^ w[i]; }), two = function (x) { return (x << 1) ^ (x & 128 ? 0x11b : 0); };
  for (var r = 1; r <= 10; r++) {
    var t = []; for (var i = 0; i < 16; i++) t[i] = BOX[s[(i + 4 * (i % 4)) % 16]];
    if (r < 10) for (var c = 0; c < 16; c += 4) { var a = t.slice(c, c + 4), e = a[0] ^ a[1] ^ a[2] ^ a[3]; for (var j = 0; j < 4; j++) t[c + j] = a[j] ^ e ^ two(a[j] ^ a[(j + 1) % 4]); }
    s = t.map(function (x, n) { return x ^ w[r * 16 + n]; });
  } return s;
}
function gcm_(key, iv, text) {
  var w = aesKeys_(key), H = big_(aes_(w, new Array(16).fill(0))), R = B_(0xe1) << B_(120), out = [];
  var ctr = function (n) { return iv.concat(bytes_(BigInt(n), 4)); };
  for (var i = 0; i < text.length; i += 16) { var k = aes_(w, ctr(2 + i / 16)); text.slice(i, i + 16).forEach(function (x, j) { out.push(x ^ k[j]); }); }
  var mul = function (x) { var z = B_(0), v = H; for (var n = B_(127); n >= B_(0); n--) { if (x >> n & B_(1)) z ^= v; v = v & B_(1) ? (v >> B_(1)) ^ R : v >> B_(1); } return z; }, y = B_(0);
  for (i = 0; i < out.length; i += 16) { var b = out.slice(i, i + 16); while (b.length < 16) b.push(0); y = mul(y ^ big_(b)); }
  y = mul(y ^ BigInt(out.length * 8)); return out.concat(bytes_(y ^ big_(aes_(w, ctr(1))), 16));
}
