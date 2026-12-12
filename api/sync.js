'use strict';
// Sambungan kalkulator <-> toko. Dilindungi kunci khusus (SYNC_KEY), terpisah dari sandi admin.
// POST {mode:'dry'|'apply', products:[{id,name,cat,vendor,days,enduser,reseller,vip}]}  -> pratinjau / terapkan daftar produk
// GET  ?orders=1&since=<ms>  -> pesanan toko untuk dicatat di kalkulator.  GET ?ping=1 -> cek sambungan.
const crypto = require('crypto');
const L = require('./_lib');
const ORIGIN = () => process.env.SYNC_ORIGIN || 'https://ztocalculator.vercel.app';
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const nk = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001F]/g, '').trim().slice(0, n);
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const noteOf = (name) => { const s = String(name).toLowerCase(); if (/no ?gar|tanpa garansi/.test(s)) return 'Tanpa garansi'; const m = s.match(/\bgar(?:ansi)?\s*(\d+)\s*(?:h|hr|hari)\b/); if (m) return 'Garansi ' + m[1] + ' hari'; if (/ful+ ?gar|full ?garansi|sesuai (?:durasi|paket)/.test(s)) return 'Full garansi sesuai durasi'; return ''; };

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN()); res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-sync-key'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.setHeader('Access-Control-Max-Age', '600');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (!L.dbReady()) return L.send(res, 503, { error: 'db' });
  const key = process.env.SYNC_KEY || '';
  if (key.length < 24) return L.send(res, 503, { error: 'belum-aktif' });
  const o = req.headers.origin; if (o && o !== ORIGIN()) return L.send(res, 403, { error: 'origin' });
  try {
    const ip = L.ip(req), given = req.headers['x-sync-key'] || '';
    if (!given || !same(given, key)) { const ok = await L.rate('rl:syncf:' + ip, 10, 3600); return L.send(res, ok ? 401 : 429, { error: ok ? 'kunci' : 'rate' }); }
    if (!(await L.rate('rl:sync:' + ip, 120, 3600))) return L.send(res, 429, { error: 'rate' });

    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      if (q.get('ping')) { const s = await L.getSite(); return L.send(res, 200, { ok: true, products: s ? (s.products || []).length : 0 }); }
      if (q.get('orders')) {
        const since = Math.max(Date.now() - 90 * 864e5, Number(q.get('since')) || 0);
        const ids = await L.cmd('ZREVRANGEBYSCORE', 'zto:ord', '+inf', since, 'LIMIT', 0, 300); let list = [];
        if (ids && ids.length) list = (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).map((v) => JSON.parse(v));
        return L.send(res, 200, { orders: list.map((x) => ({ id: x.id, ts: x.ts, doneAt: x.doneAt || null, status: x.status, pid: x.pid, prodName: x.prodName, cat: x.cat, days: x.days, qty: x.qty || 1, price: x.price, total: x.total, nama: x.nama || '', wa: x.wa || '', email: x.email || '', via: x.wa ? 'telegram' : x.manual ? 'manual' : 'web' })) });
      }
      return L.send(res, 400, { error: 'perintah' });
    }
    if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
    const b = L.body(req); if (!b || !Array.isArray(b.products) || !b.products.length) return L.send(res, 400, { error: 'body' });
    const s = await L.getSite(); if (!s) return L.send(res, 503, { error: 'empty' });
    s.products = s.products || []; s.cats = s.cats || [];
    const inc = [], seen = new Set();
    b.products.slice(0, 400).forEach((c) => {
      const cid = txt(c && c.id, 40), name = txt(c && c.name, 140), price = int(c && c.enduser, 0, 5e7, 0);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(cid) || !name || price <= 0 || seen.has(cid)) return; seen.add(cid);
      inc.push({ cid, name, cat: txt(c.cat, 60) || 'Lainnya', vendor: txt(c.vendor, 60), days: int(c.days, 1, 3650, 30), price, rs: int(c.reseller, 0, 5e7, 0), vip: int(c.vip, 0, 5e7, 0) });
    });
    if (!inc.length) return L.send(res, 400, { error: 'kosong' });
    const synced = s.products.filter((p) => p.src === 'calc');
    if (synced.length >= 20 && inc.length < synced.length * 0.5 && !b.force) return L.send(res, 409, { error: 'terlalu-sedikit', kirim: inc.length, ada: synced.length });

    const byCid = new Map(), byName = new Map();
    s.products.forEach((p) => { if (p.cid) byCid.set(p.cid, p); const k = nk(p.name); if (k && !byName.has(k)) byName.set(k, p); });
    const used = new Set(), changes = [], sum = { baru: 0, ubah: 0, hilang: 0, kembali: 0, sama: 0 }, newCats = [];
    let maxN = 0; s.products.forEach((p) => { const m = /^c(\d+)$/.exec(p.id); if (m) maxN = Math.max(maxN, Number(m[1])); });
    const catName = (n) => { const hit = s.cats.find((x) => nk(x.name) === nk(n)); if (hit) return hit.name; if (!newCats.includes(n)) { newCats.push(n); s.cats.push({ name: n, icon: 'chat', c1: '#F97316', c2: '#0C0C0D', img: '', notes: [] }); } return n; };
    const add = (t, n, d) => { if (changes.length < 100) changes.push({ t, n, d }); };

    inc.forEach((c) => {
      const cat = catName(c.cat); let p = byCid.get(c.cid);
      if (!p) { const q = byName.get(nk(c.name)); if (q && !used.has(q) && (!q.cid || q.cid === c.cid)) p = q; }
      if (!p) {
        s.products.push({ id: 'c' + String(++maxN).padStart(3, '0'), cid: c.cid, src: 'calc', cat, name: c.name, days: c.days, vendor: c.vendor, modal: 0, rs: c.rs, vip: c.vip, auto: false, price: c.price, stock: null, hidden: false, note: noteOf(c.name), group: '' });
        sum.baru++; add('baru', c.name, rp(c.price)); return;
      }
      used.add(p);
      const d = []; if (p.price !== c.price) d.push(rp(p.price) + ' → ' + rp(c.price));
      if (p.name !== c.name) d.push('nama'); if (p.cat !== cat) d.push('kategori'); if ((p.vendor || '') !== c.vendor) d.push('vendor'); if (p.days !== c.days) d.push('durasi ' + p.days + '→' + c.days + ' hr');
      if (Number(p.rs) !== c.rs || Number(p.vip) !== c.vip) d.push('harga reseller');
      const back = p.gone === true;
      p.cid = c.cid; p.src = 'calc'; p.name = c.name; p.cat = cat; p.vendor = c.vendor; p.days = c.days; p.price = c.price; p.rs = c.rs; p.vip = c.vip; p.auto = false;
      if (back) { p.gone = false; p.hidden = false; sum.kembali++; add('kembali', c.name, 'tampil lagi'); }
      else if (d.length) { sum.ubah++; add('ubah', c.name, d.join(', ')); } else sum.sama++;
    });
    const incIds = new Set(inc.map((c) => c.cid));
    s.products.forEach((p) => { if (p.src === 'calc' && p.cid && !incIds.has(p.cid) && !p.gone) { p.gone = true; p.hidden = true; sum.hilang++; add('hilang', p.name, 'disembunyikan'); } });
    const out = { mode: b.mode === 'apply' ? 'apply' : 'dry', summary: sum, newCats, changes };
    if (b.mode === 'apply') { const t = await L.putSite(s); out.applied = true; out.rev = t.rev; }
    L.send(res, 200, out);
  } catch (e) { L.send(res, 500, { error: 'server' }); }
};
