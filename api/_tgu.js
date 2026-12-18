'use strict';
// Utilitas bersama untuk fitur admin, reseller, dan siaran bot Telegram.
const L = require('./_lib');
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rp = (n) => 'Rp' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const clean = (n) => String(n == null ? '' : n).replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
const short = (n, k) => { n = clean(n); k = k || 40; return n.length <= k ? n : n.slice(0, k).replace(/\s+\S*$/, '') + '…'; };
const wib = (ms) => new Date((ms || Date.now()) + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);

// "28rb", "28k", "28.000", "1,5jt", "28000"
function num(v) {
  v = String(v == null ? '' : v).toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(v)) return +v.replace(/\./g, '');
  const m = /^(\d+(?:[.,]\d+)?)(rb|ribu|k|jt|juta)?$/.exec(v); if (!m) return NaN;
  let n = parseFloat(m[1].replace(',', '.')); const u = m[2] || '';
  if (/jt|juta/.test(u)) n *= 1e6; else if (/rb|ribu|k/.test(u)) n *= 1000;
  return Math.round(n);
}
// nilai stok: angka, habis/kosong = 0, unlimited = null; selain itu undefined
function stockVal(v) {
  v = String(v || '').trim().toLowerCase();
  if (/^(habis|kosong|0)$/.test(v)) return 0;
  if (/^(unlimited|tak terbatas|tanpa batas|tidak terbatas|null)$/.test(v)) return null;
  if (/^\d{1,5}$/.test(v)) return +v; return undefined;
}

/* ---------- pencocokan produk dari kalimat ---------- */
const STOP = new Set(['produk', 'akun', 'paket', 'yang', 'semua', 'di', 'dan', 'untuk', 'nya', 'tipe', 'jenis']);
const AL = { chatgpt: ['gpt', 'chatgpt'], gpt: ['gpt', 'chatgpt'] };
const ptoks = (p) => (clean(p.name) + ' ' + clean(p.cat) + ' ' + String(p.vendor || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
function qtok(q) {
  q = String(q).toLowerCase().replace(/(\d+)\s*(hari|hr|h|bulan|bln|b|tahun|thn|th)\b/g, (m, n, u) => ' ' + n + (/^(h|hr|hari)$/.test(u) ? 'h' : /^(b|bln|bulan)$/.test(u) ? 'b' : 'th') + ' ');
  return q.replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !STOP.has(w));
}
function match(prods, q) {
  const w = qtok(q); if (!w.length) return [];
  const semi = w.some((x) => x.startsWith('semi'));
  return prods.filter((p) => {
    const t = ptoks(p);
    if (w.includes('private') && !semi && t.some((x) => x.startsWith('semi'))) return false;
    return w.every((x) => (AL[x] || [x]).some((a) => t.some((y) => y === a || (a.length >= 4 && y.startsWith(a)))));
  });
}
const vendors = (s) => { const set = new Set(Object.keys(s.vendorOn || {})); (s.products || []).forEach((p) => { const k = L.vk(p.vendor); if (k) set.add(k); }); return Array.from(set); };

/* ---------- log & undo ---------- */
async function log(line) { try { await L.cmd('LPUSH', 'tg:log', wib() + ' · ' + String(line).slice(0, 200)); await L.cmd('LTRIM', 'tg:log', 0, 199); } catch (e) { /* abaikan */ } }
async function snapshot(site) { try { await L.cmd('LPUSH', 'tg:undo', JSON.stringify(site)); await L.cmd('LTRIM', 'tg:undo', 0, 4); } catch (e) { /* abaikan */ } }
async function saveSite(mut, label) {
  const cur = await L.getSite(); if (!cur) throw new Error('site');
  await snapshot(cur);
  const next = JSON.parse(JSON.stringify(cur)); const out = mut(next);
  const ns = L.fill(L.cleanSite(next)); ns.rev = cur.rev; await L.putSite(ns);
  await log(label); return { site: ns, out };
}
async function lock(key, sec) { try { return (await L.cmd('SET', 'lk:' + key, '1', 'NX', 'EX', String(sec || 8))) === 'OK'; } catch (e) { return false; } }
const owner = async () => String((await L.cmd('GET', 'tg:owner')) || '');
const lowThr = async () => { const n = Number(await L.cmd('GET', 'tg:low')); return Number.isFinite(n) && n >= 0 && (await L.cmd('EXISTS', 'tg:low')) ? n : 3; };

/* ---------- pesanan: ubah status dengan stok konsisten dengan panel admin ---------- */
async function orderSet(id, st) {
  const t = await L.cmd('GET', 'ord:' + id); if (!t) return { err: 'Pesanan tidak ditemukan' };
  const o = JSON.parse(t);
  const applyStock = st === 'selesai' && !o.stockApplied, restore = st === 'batal' && o.stockApplied;
  let site = null;
  if (applyStock || restore) {
    site = await L.getSite(); const p = site && (site.products || []).find((x) => x.id === o.pid);
    if (p && typeof p.stock === 'number') { p.stock = Math.max(0, p.stock + (applyStock ? -o.qty : o.qty)); await L.putSite(site); }
    o.stockApplied = applyStock;
  }
  if (st === 'selesai' && o.status !== 'selesai') o.doneAt = Date.now();
  o.status = st; await L.cmd('SET', 'ord:' + id, JSON.stringify(o), 'EX', 7776000);
  return { o, site };
}
async function lowCheck(H, site) {
  try {
    const ow = await owner(); if (!ow) return; const thr = await lowThr(); if (thr < 1) return;
    const lows = (site.products || []).filter((p) => !p.hidden && typeof p.stock === 'number' && p.stock > 0 && p.stock <= thr && L.avail(site, p));
    const fresh = []; for (const p of lows) { const key = p.id + ':' + p.stock; if (Number(await L.cmd('SADD', 'tg:lowsent', key)) === 1) fresh.push(p); }
    if (fresh.length) await H.send(ow, '⚠️ <b>Stok menipis</b> (batas ≤' + thr + ')\n' + fresh.slice(0, 20).map((p) => '• ' + esc(short(p.name, 48)) + ': <b>' + p.stock + '</b>').join('\n') + '\n\nIsi stok: <code>stok nama produk 10</code>');
  } catch (e) { /* abaikan */ }
}
module.exports = { esc, rp, clean, short, wib, num, stockVal, match, qtok, vendors, log, snapshot, saveSite, lock, owner, lowThr, orderSet, lowCheck };
