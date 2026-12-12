'use strict';
const crypto = require('crypto');
const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOK_ = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
exports.dbReady = () => !!(URL_() && TOK_());

async function raw(path, body) {
  const r = await fetch(URL_() + path, { method: 'POST', headers: { Authorization: 'Bearer ' + TOK_(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('db: ' + (j.error || r.status));
  return j;
}
exports.cmd = async (...c) => (await raw('', c.map(String))).result;
exports.pipe = async (cs) => (await raw('/pipeline', cs.map((c) => c.map(String)))).map((x) => x.result);

/* ---------- respon ---------- */
exports.send = (res, code, obj, extra) => {
  res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extra) Object.keys(extra).forEach((k) => res.setHeader(k, extra[k]));
  res.end(JSON.stringify(obj));
};
exports.ip = (req) => String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'x').split(',')[0].trim().slice(0, 64);
exports.rate = async (key, max, ttl) => {
  const n = Number(await exports.cmd('INCR', key));
  if (n === 1) await exports.cmd('EXPIRE', key, ttl);
  return n <= max;
};
exports.body = (req) => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } } return b && typeof b === 'object' ? b : null; };

/* ---------- sandi & sesi ---------- */
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
exports.hashPass = (pw) => { const salt = crypto.randomBytes(16); const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }); return 'scrypt$' + salt.toString('hex') + '$' + h.toString('hex'); };
exports.checkPass = (pw, stored) => { try { const [t, s, h] = String(stored).split('$'); if (t !== 'scrypt') return false; const x = crypto.scryptSync(String(pw), Buffer.from(s, 'hex'), 64, { N: 16384, r: 8, p: 1 }); return crypto.timingSafeEqual(x, Buffer.from(h, 'hex')); } catch (e) { return false; } };
exports.checkUser = (u) => eq(crypto.createHash('sha256').update(String(u)).digest('hex'), crypto.createHash('sha256').update(String(process.env.ADMIN_USER || '')).digest('hex'));
const b64 = (s) => Buffer.from(s).toString('base64url');
const sig = (p) => crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(p).digest('base64url');
exports.mkSession = () => { const p = b64(JSON.stringify({ exp: Date.now() + 8 * 3600e3, n: crypto.randomBytes(8).toString('hex') })); return p + '.' + sig(p); };
exports.cookie = (v, age) => 'zto_s=' + v + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + age;
exports.authed = (req) => {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) return false;
  const m = /(?:^|;\s*)zto_s=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return false;
  const [p, s] = m[1].split('.'); if (!p || !s || !eq(s, sig(p))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
};
exports.sameOrigin = (req) => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch (e) { return false; } };

/* ---------- pembersihan data ---------- */
const BAD = /^(__proto__|constructor|prototype)$/;
const URLK = new Set(['img', 'qrisImage', 'bgImage', 'u']);
const COLK = new Set(['c1', 'c2', 'orange', 'orange2']);
const safeUrl = (v) => { v = String(v || '').trim(); return /^(https?:\/\/[^\s"'<>\\]{1,500}|\/api\/img\?id=[A-Za-z0-9_-]{6,48}|[A-Za-z0-9][A-Za-z0-9._\-\/]{0,100}\.(?:png|jpe?g|webp|svg|gif))$/i.test(v) ? v : ''; };
function cl(v, key, d) {
  if (d > 7) return null;
  if (typeof v === 'string') {
    if (URLK.has(key)) return safeUrl(v);
    if (COLK.has(key)) return /^#[0-9a-f]{6}$/i.test(v) ? v : '#F97316';
    if (key === 'wa' || key === 'ownerWa') return v.replace(/\D/g, '').slice(0, 15);
    return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, 4000);
  }
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean' || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 600).map((x) => cl(x, key, d + 1));
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).slice(0, 80).forEach((k) => { if (/^[A-Za-z0-9_]{1,40}$/.test(k) && !BAD.test(k)) o[k] = cl(v[k], k, d + 1); }); return o; }
  return null;
}
const TOP = ['brand', 'contact', 'payment', 'show', 'stats', 'trust', 'testimoni', 'rules', 'reseller', 'faq', 'bot', 'templates', 'theme', 'social', 'cats', 'products', 'pricing', 'vendorOn'];
exports.cleanSite = (s) => { const o = {}; TOP.forEach((k) => { if (s && s[k] !== undefined) o[k] = cl(s[k], k, 0); }); return o; };
const PRIV = ['modal', 'vendor', 'rs', 'vip', 'auto', 'ovE', 'group', 'cid', 'src', 'gone'];
const vk = (v) => { const m = /[a-z0-9]+/.exec(String(v || '').toLowerCase()); return m ? m[0] : ''; };
exports.vk = vk;
exports.avail = (s, p) => p.stock !== 0 && !(vk(p.vendor) && (s.vendorOn || {})[vk(p.vendor)] === false);
exports.publicSite = (s, recent) => {
  const o = {}; TOP.forEach((k) => { if (k !== 'pricing' && k !== 'vendorOn' && s[k] !== undefined) o[k] = s[k]; });
  const vis = (s.products || []).filter((p) => !p.hidden), gm = new Map(), out = [];
  vis.forEach((p) => { const g = String(p.group || ''); if (g) { if (!gm.has(g)) gm.set(g, []); gm.get(g).push(p); } });
  const pub = (p, ok) => { const q = {}; Object.keys(p).forEach((k) => { if (!PRIV.includes(k) && k !== 'hidden') q[k] = p[k]; }); if (!ok) q.stock = 0; return q; };
  const done = new Set();
  vis.forEach((p) => {
    const g = String(p.group || '');
    if (!g) return out.push(pub(p, exports.avail(s, p)));
    if (done.has(g)) return; done.add(g);
    const L = gm.get(g), ok = L.filter((x) => exports.avail(s, x)), pool = ok.length ? ok : L;
    const w = pool.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
    out.push(pub(w, ok.length > 0));
  });
  o.products = out; o.rev = s.rev || 0; o.recent = recent || []; return o;
};
exports.mask = (n) => { n = String(n || '').trim(); if (!n) return 'Pelanggan'; const p = n.split(/\s+/)[0]; return p.length <= 2 ? p[0] + '***' : p[0] + '***' + p[p.length - 1]; };
const FILL = ['brand', 'contact', 'payment', 'theme', 'show', 'social', 'trust', 'reseller', 'bot'], FILLA = ['stats', 'testimoni', 'rules', 'faq', 'templates'];
exports.fill = (s) => { if (!s) return s; let d; try { d = require('./_seed'); } catch (e) { return s; }
  FILL.forEach((k) => { if (!s[k] || typeof s[k] !== 'object' || !Object.keys(s[k]).length) s[k] = JSON.parse(JSON.stringify(d[k] || {})); });
  FILLA.forEach((k) => { if (!Array.isArray(s[k])) s[k] = JSON.parse(JSON.stringify(d[k] || [])); });
  if (!s.brand.name) s.brand = Object.assign({}, d.brand, s.brand, { name: d.brand.name });
  if (!s.vendorOn || typeof s.vendorOn !== 'object' || Array.isArray(s.vendorOn)) s.vendorOn = { raflex: true, reborn: true };
  if (!s.pricing || !s.pricing.tiers) s.pricing = JSON.parse(JSON.stringify(d.pricing)); return s; };
exports.getSite = async () => { const t = await exports.cmd('GET', 'zto:site'); return t ? exports.fill(JSON.parse(t)) : null; };
exports.putSite = async (s) => { s.rev = (s.rev || 0) + 1; s.updatedAt = Date.now(); await exports.cmd('SET', 'zto:site', JSON.stringify(s)); return s; };
