'use strict';
const crypto = require('crypto');
const L = require('./_lib');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!L.dbReady()) return L.send(res, 503, { error: 'db' });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: 'origin' });
  const b = L.body(req); if (!b) return L.send(res, 400, { error: 'body' });
  try {
    if (!(await L.rate('rl:ord:' + L.ip(req), 12, 3600))) return L.send(res, 429, { error: 'rate' });
    const s = await L.getSite(); if (!s) return L.send(res, 503, { error: 'empty' });
    const p = (s.products || []).find((x) => x.id === String(b.pid || '')); if (!p || p.hidden) return L.send(res, 400, { error: 'produk' });
    const qty = Math.max(1, Math.min(10, parseInt(b.qty, 10) || 1));
    if (!L.avail(s, p) || (typeof p.stock === 'number' && p.stock < qty)) return L.send(res, 409, { error: 'stok' });
    const uniq = Math.max(0, Math.min(Number((s.payment || {}).kodeUnik) || 0, parseInt(b.uniq, 10) || 0));
    const d = new Date(), id = 'ZTO-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const o = { id, ts: Date.now(), pid: p.id, prodName: p.name, cat: p.cat, days: p.days, qty, price: p.price, uniq, total: p.price * qty + uniq,
      nama: String(b.nama || '').replace(/[\u0000-\u001F]/g, '').slice(0, 60), email: String(b.email || '').slice(0, 120), note: String(b.note || '').replace(/[\u0000-\u0008\u000B-\u001F]/g, '').slice(0, 300), status: 'menunggu', pub: true };
    await L.cmd('SET', 'ord:' + id, JSON.stringify(o), 'EX', 7776000);
    await L.cmd('ZADD', 'zto:ord', o.ts, id);
    L.send(res, 200, { id, total: o.total });
  } catch (e) { L.send(res, 500, { error: 'server' }); }
};
