'use strict';
// Pengguna bot, follow-up otomatis (H+1, H+3, H+7), siaran promo, /stop dan /lanjut.
const L = require('./_lib');
const U = require('./_tgu');
const { esc, rp, short } = U;
const DAY = 86400e3;

async function getU(chat) { try { const t = await L.cmd('HGET', 'tg:u', String(chat)); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
async function putU(chat, u) { try { await L.cmd('HSET', 'tg:u', String(chat), JSON.stringify(u)); } catch (e) { /* abaikan */ } }

// dipanggil tiap pesan masuk: mencatat orang yang pernah memakai bot
async function touch(H, chat, from, c) {
  const u = (await getU(chat)) || { first: Date.now(), n: 0 };
  u.name = String((from && from.first_name) || u.name || '').slice(0, 40); u.un = (from && from.username) || u.un || '';
  u.last = Date.now(); u.fu = 0; u.n = (u.n || 0) + 1; u.blocked = false;
  const d = c && c.cq && String(c.cq.data || '');
  if (d && /^p:/.test(d)) { const a = d.split(':'), G = H.GR[a[1]], cn = G && G.cats[+a[2]]; if (cn) u.cat = cn; }
  else if (c && c.ctxCat) u.cat = c.ctxCat;
  await putU(chat, u);
}
async function markBought(chat) { const u = (await getU(chat)) || { first: Date.now() }; u.bought = Date.now(); await putU(chat, u); }

async function userText(H, chat, txt) {
  if (/^\/stop\b/i.test(txt)) {
    const u = (await getU(chat)) || { first: Date.now() }; u.optout = true; await putU(chat, u);
    await H.send(chat, 'Baik kak, pesan promo dan pengingat dari bot dihentikan 🙏 Kakak tetap bisa memakai bot kapan saja. Kalau mau menerima info lagi, ketik /lanjut.'); return true;
  }
  if (/^\/lanjut\b/i.test(txt)) {
    const u = (await getU(chat)) || { first: Date.now() }; u.optout = false; await putU(chat, u);
    await H.send(chat, 'Siap kak 🧡 Info dan pengingat dari Zero To One aktif lagi. Kapan pun mau berhenti, ketik /stop.'); return true;
  }
  return false;
}

/* ---------- promo nyata yang diatur owner ---------- */
async function getPromo() { try { const t = await L.cmd('GET', 'tg:promo'); if (!t) return null; const p = JSON.parse(t); if (p.until && Date.now() > p.until) return null; return p; } catch (e) { return null; } }
const promoLine = (p) => (p ? '\n\n🏷️ <b>Promo:</b> ' + esc(p.text) + (p.until ? ' (sampai ' + new Date(p.until + 7 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/') + ')' : '') : '');

const footer = '\n\n<i>Tidak mau menerima pesan ini? Ketik /stop</i>';
function kbFu(H, s, u) {
  const rows = [];
  if (u.cat) { const gi = Object.keys(H.GR).map((g) => [g, H.GR[g].cats.findIndex((c) => c === u.cat)]).find((x) => x[1] >= 0); if (gi) rows.push([{ text: '🛒 Lihat ' + short(u.cat, 28), callback_data: 'p:' + gi[0] + ':' + gi[1] }]); }
  rows.push([{ text: '🏠 Menu', callback_data: 'm' }, { text: '💬 Tanya Dinda', url: H.wa(s, 'Halo Zero To One, saya dari Telegram bot.') }]);
  rows.push([{ text: '🔕 Berhenti', callback_data: 'fu:stop' }]);
  return { inline_keyboard: rows };
}
function cheapestIn(H, s, cat) {
  const list = (s.products || []).filter((p) => !p.hidden && L.avail(s, p) && (!cat || H.norm(p.cat) === H.norm(cat)));
  return list.sort((a, b) => a.price - b.price)[0] || null;
}
function fuText(H, s, u, stage, promo) {
  const nm = u.name ? ' ' + esc(u.name) : '', cat = u.cat ? esc(u.cat) : '';
  if (stage === 1) return 'Halo kak' + nm + ' 😊 Ini dari Zero To One. Kemarin kakak sempat ' + (cat ? 'lihat <b>' + cat + '</b>' : 'mampir ke bot kami') + '. Ada yang masih ingin dijelaskan, misalnya jenis akun atau garansinya? Kalau perlu, tinggal tekan tombol di bawah, stok dan harga kami cek langsung 🧡' + promoLine(promo) + footer;
  if (stage === 2) { const p = cheapestIn(H, s, u.cat); const hint = p ? 'Kalau kemarin terasa berat di harga, ada opsi lebih ringan: <b>' + esc(short(p.name, 42)) + '</b> mulai <b>' + rp(p.price) + '</b> (stok dicek saat kakak pesan). ' : 'Kalau kemarin terasa berat di harga, ada pilihan durasi lebih singkat atau tipe Sharing yang lebih ringan. '; return 'Halo kak' + nm + ' 🧡 ' + hint + 'Tiap paket kami jelaskan jenis akun, durasi, dan garansinya di awal, jadi kakak bisa memilih dengan tenang.' + promoLine(promo) + footer; }
  return 'Halo kak' + nm + ' 😊 Ini pesan terakhir dari kami supaya tidak mengganggu. Kapan pun kakak butuh akun premium, ketik <i>menu</i> dan kami bantu cek stok serta harga terbarunya. Terima kasih sudah mampir ke Zero To One 🧡' + promoLine(promo) + footer;
}
async function sendSafe(H, chat, text, kb, u) {
  const r = await H.tg('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: kb });
  if (r && r.ok === false && (r.error_code === 403 || /blocked|deactivated|not found/i.test(r.description || ''))) { if (u) { u.blocked = true; await putU(chat, u); } return false; }
  return !!(r && r.ok);
}

async function allUsers() { const h = await L.cmd('HGETALL', 'tg:u'); const out = []; if (Array.isArray(h)) for (let i = 0; i < h.length; i += 2) { try { out.push([h[i], JSON.parse(h[i + 1])]); } catch (e) { /* abaikan */ } } return out; }

async function followUps(H, s, deadline) {
  const promo = await getPromo(), now = Date.now(); let sent = 0, skipped = 0;
  const users = await allUsers(), ow = await U.owner();
  for (const [chat, u] of users) {
    if (Date.now() > deadline) break;
    if (String(chat) === ow) { skipped++; continue; }
    if (u.optout || u.blocked || u.reseller) { skipped++; continue; }
    if (u.bought && now - u.bought < 14 * DAY) { skipped++; continue; }
    const days = Math.floor((now - (u.last || now)) / DAY), stage = u.fu || 0;
    const want = stage === 0 && days >= 1 ? 1 : stage === 1 && days >= 3 ? 2 : stage === 2 && days >= 7 ? 3 : 0;
    if (!want || days > 14) { skipped++; continue; }
    if (u.fuAt && now - u.fuAt < 20 * 3600e3) { skipped++; continue; }
    const fl = (u.fl || []).filter((t) => now - t < 30 * DAY); if (fl.length >= 6) { skipped++; continue; }
    if (await sendSafe(H, chat, fuText(H, s, u, want, promo), kbFu(H, s, u), u)) { u.fu = want; u.fuAt = now; fl.push(now); u.fl = fl; sent++; await putU(chat, u); }
  }
  return { sent, skipped, total: users.length };
}

/* ---------- siaran dari owner ---------- */
async function bcPrepare(text) {
  const ow = await U.owner(); const users = (await allUsers()).filter(([c, u]) => !u.optout && !u.blocked && c !== ow).map(([c]) => c);
  return users;
}
async function bcStart(H, s, text, targets) {
  await L.cmd('SET', 'tg:bc', JSON.stringify({ text, left: targets, sent: 0, fail: 0, ts: Date.now() }), 'EX', 604800);
  return bcPump(H, s, Date.now() + 8000);
}
async function bcPump(H, s, deadline) {
  const t = await L.cmd('GET', 'tg:bc'); if (!t) return null; const j = JSON.parse(t);
  if (!(await U.lock('bcpump', 12))) return j;
  const kb = { inline_keyboard: [[{ text: '🏠 Menu & Harga', callback_data: 'm' }, { text: '🔕 Berhenti', callback_data: 'fu:stop' }]] };
  while (j.left.length && Date.now() < deadline) {
    const batch = j.left.splice(0, 20);
    const res = await Promise.all(batch.map(async (c) => { const u = (await getU(c)) || {}; const txt = esc(j.text).replace(/\{nama\}/g, esc(u.name || 'kak')) + footer; return sendSafe(H, c, txt, kb, u); }));
    res.forEach((ok) => { if (ok) j.sent++; else j.fail++; });
    await new Promise((r) => setTimeout(r, 700));
  }
  if (j.left.length) await L.cmd('SET', 'tg:bc', JSON.stringify(j), 'EX', 604800); else await L.cmd('DEL', 'tg:bc');
  return j;
}

/* ---------- pekerjaan harian (cron) ---------- */
async function digest(H, s, fu) {
  const ow = await U.owner(); if (!ow) return;
  const ids = (await L.cmd('ZREVRANGE', 'zto:ord', 0, 79)) || []; let pend = 0;
  if (ids.length) (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).forEach((v) => { try { if (JSON.parse(v).status === 'menunggu') pend++; } catch (e) { /* abaikan */ } });
  const [pd, pw, pr] = await Promise.all([L.cmd('SCARD', 'rs:pdep'), L.cmd('SCARD', 'rs:pwd'), L.cmd('SCARD', 'rs:preg')]);
  const thr = await U.lowThr(); const lows = (s.products || []).filter((p) => !p.hidden && typeof p.stock === 'number' && p.stock > 0 && p.stock <= thr && L.avail(s, p));
  const t = '📋 <b>Ringkasan harian</b>\n• Pesanan menunggu: <b>' + pend + '</b>\n• Deposit menunggu: <b>' + pd + '</b> · Penarikan: <b>' + pw + '</b> · Pendaftar reseller: <b>' + pr + '</b>\n• Stok menipis (≤' + thr + '): <b>' + lows.length + '</b>' + (lows.length ? '\n' + lows.slice(0, 10).map((p) => '   – ' + esc(short(p.name, 40)) + ' (' + p.stock + ')').join('\n') : '') + '\n• Follow-up terkirim: <b>' + fu.sent + '</b> dari ' + fu.total + ' pengguna';
  await H.send(ow, t);
}
async function runDaily(H, s) {
  const deadline = Date.now() + 40000;
  const fu = await followUps(H, s, deadline);
  try { await bcPump(H, s, Date.now() + 10000); } catch (e) { /* abaikan */ }
  try { await U.lowCheck(H, s); } catch (e) { /* abaikan */ }
  await digest(H, s, fu); return fu;
}
module.exports = { getU, putU, touch, markBought, userText, getPromo, promoLine, followUps, bcPrepare, bcStart, bcPump, runDaily, allUsers };
