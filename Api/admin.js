'use strict';
const crypto = require('crypto');
const L = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!L.dbReady() || !process.env.ADMIN_USER || !process.env.ADMIN_PASS_HASH || !process.env.SESSION_SECRET) return L.send(res, 503, { error: 'config' });
  if (!L.sameOrigin(req) || req.headers['x-requested-with'] !== 'zto') return L.send(res, 403, { error: 'origin' });
  const b = L.body(req); if (!b || typeof b.a !== 'string') return L.send(res, 400, { error: 'body' });
  try {
    if (b.a === 'login') {
      const ip = L.ip(req);
      if (!(await L.rate('rl:login:' + ip, 5, 900)) || !(await L.rate('rl:login:all', 60, 900))) return L.send(res, 429, { error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' });
      const okU = L.checkUser(b.u), okP = L.checkPass(b.p, process.env.ADMIN_PASS_HASH);
      if (!(okU && okP)) { await new Promise((r) => setTimeout(r, 600)); return L.send(res, 401, { error: 'Username atau sandi salah.' }); }
      return L.send(res, 200, { ok: true }, { 'Set-Cookie': L.cookie(L.mkSession(), 28800) });
    }
    if (b.a === 'logout') return L.send(res, 200, { ok: true }, { 'Set-Cookie': L.cookie('', 0) });
    if (!L.authed(req)) return L.send(res, 401, { error: 'auth' });
    if (b.a === 'me') return L.send(res, 200, { ok: true });
    if (b.a === 'get') {
      let s = await L.getSite();
      if (!s) { s = L.cleanSite(require('./_seed')); await L.putSite(s); }
      return L.send(res, 200, { site: s });
    }
    if (b.a === 'save') {
      const cur = (await L.getSite()) || { rev: 0 };
      if (Number(b.rev) !== Number(cur.rev)) return L.send(res, 409, { error: 'Data sudah berubah di tempat lain. Muat ulang panel lalu ulangi.' });
      const raw = JSON.stringify(b.site || {}); if (raw.length > 900000) return L.send(res, 413, { error: 'Data terlalu besar' });
      const s = L.fill(L.cleanSite(b.site)); s.rev = cur.rev; await L.putSite(s);
      return L.send(res, 200, { ok: true, rev: s.rev });
    }
    if (b.a === 'upload') {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=]+)$/.exec(String(b.data || ''));
      if (!m) return L.send(res, 400, { error: 'Format gambar tidak didukung' });
      if (m[2].length > 800000) return L.send(res, 413, { error: 'Gambar terlalu besar (maks ±550 KB)' });
      const id = crypto.randomBytes(9).toString('base64url');
      await L.cmd('SET', 'img:' + id, m[1] + '|' + m[2]);
      return L.send(res, 200, { url: '/api/img?id=' + id });
    }
    if (b.a === 'orders') {
      const ids = await L.cmd('ZREVRANGE', 'zto:ord', 0, 79); let list = [];
      if (ids && ids.length) list = (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).map((v) => JSON.parse(v));
      return L.send(res, 200, { orders: list });
    }
    if (b.a === 'order-add') {
      const nama = String(b.nama || '').replace(/[\u0000-\u001F]/g, '').trim().slice(0, 60), pr = String(b.prodName || '').replace(/[\u0000-\u001F]/g, '').trim().slice(0, 120);
      if (!nama || !pr) return L.send(res, 400, { error: 'Isi nama dan produk' });
      const d = new Date(), id = 'ZTO-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      const o = { id, ts: Date.now(), pid: String(b.pid || '').slice(0, 40), prodName: pr, cat: '', days: 0, qty: 1, price: 0, uniq: 0, total: 0, nama, email: '', note: 'Dicatat manual', status: 'selesai', pub: true, manual: true };
      await L.cmd('SET', 'ord:' + id, JSON.stringify(o), 'EX', 7776000); await L.cmd('ZADD', 'zto:ord', o.ts, id);
      return L.send(res, 200, { ok: true, id });
    }
    if (b.a === 'order-set' || b.a === 'order-del') {
      const id = String(b.id || ''); if (!/^ZTO-\d{6}-[0-9A-F]{6}$/.test(id)) return L.send(res, 400, { error: 'id' });
      if (b.a === 'order-del') { await L.cmd('DEL', 'ord:' + id); await L.cmd('ZREM', 'zto:ord', id); return L.send(res, 200, { ok: true }); }
      const t = await L.cmd('GET', 'ord:' + id); if (!t) return L.send(res, 404, { error: 'tidak ada' });
      const o = JSON.parse(t), st = String(b.status || o.status);
      if (!['menunggu', 'selesai', 'batal'].includes(st)) return L.send(res, 400, { error: 'status' });
      if (typeof b.pub === 'boolean') o.pub = b.pub;
      let site = null, stockInfo = null;
      const applyStock = st === 'selesai' && !o.stockApplied, restore = st === 'batal' && o.stockApplied;
      if (applyStock || restore) {
        site = await L.getSite(); const p = site && (site.products || []).find((x) => x.id === o.pid);
        if (p && typeof p.stock === 'number') { p.stock = Math.max(0, p.stock + (applyStock ? -o.qty : o.qty)); await L.putSite(site); stockInfo = { pid: p.id, stock: p.stock }; }
        o.stockApplied = applyStock;
      }
      if (st === 'selesai' && o.status !== 'selesai') o.doneAt = Date.now();
      o.status = st; await L.cmd('SET', 'ord:' + id, JSON.stringify(o), 'EX', 7776000);
      return L.send(res, 200, { ok: true, order: o, rev: stockInfo ? site.rev : undefined, stockInfo });
    }
    L.send(res, 400, { error: 'aksi' });
  } catch (e) { L.send(res, 500, { error: 'Kesalahan server' }); }
};
