'use strict';
// Pekerjaan harian: follow-up otomatis, siaran tertunda, cek stok menipis, ringkasan untuk owner.
const crypto = require('crypto');
const L = require('./_lib');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET || '';
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String((req.query && req.query.key) || '');
  if (secret.length < 16 || !given || !eq(given, secret)) return L.send(res, 403, { error: 'forbidden' });
  if (!L.dbReady() || !process.env.TELEGRAM_BOT_TOKEN) return L.send(res, 503, { error: 'env' });
  try {
    const s = await L.getSite(); if (!s) return L.send(res, 200, { ok: true, skipped: 'no site' });
    const H = require('./telegram').H, B = require('./_tgb');
    const r = await B.runDaily(H, s); return L.send(res, 200, { ok: true, sent: r.sent, skipped: r.skipped, users: r.total });
  } catch (e) { return L.send(res, 500, { error: 'gagal' }); }
};
