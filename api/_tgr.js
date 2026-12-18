'use strict';
// Reseller: pendaftaran, ID, saldo (deposit/tarik), beli dengan harga reseller/VIP, dan perintah admin untuk reseller.
const crypto = require('crypto');
const L = require('./_lib');
const U = require('./_tgu');
const B = require('./_tgb');
const { esc, rp, short, clean, num } = U;

const CFG0 = { minDep: 10000, minWd: 10000, fee: 2000 };
const cfg = async () => { try { const t = await L.cmd('GET', 'rs:cfg'); return Object.assign({}, CFG0, t ? JSON.parse(t) : {}); } catch (e) { return CFG0; } };
const getR = async (chat) => { try { const t = await L.cmd('GET', 'rs:u:' + chat); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
const putR = (r) => L.cmd('SET', 'rs:u:' + r.chat, JSON.stringify(r));
const byId = async (id) => { const c = await L.cmd('GET', 'rs:id:' + String(id).toUpperCase()); return c ? getR(c) : null; };
const getSt = async (chat) => { try { const t = await L.cmd('GET', 'rs:st:' + chat); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
const setSt = (chat, o) => (o ? L.cmd('SET', 'rs:st:' + chat, JSON.stringify(o), 'EX', 1800) : L.cmd('DEL', 'rs:st:' + chat));
async function led(r, t, amt, note) { try { await L.cmd('LPUSH', 'rs:led:' + r.chat, JSON.stringify({ ts: Date.now(), t, amt, bal: r.saldo, note: String(note || '').slice(0, 80) })); await L.cmd('LTRIM', 'rs:led:' + r.chat, 0, 99); } catch (e) { /* abaikan */ } }
const tierName = (t) => (t === 'vip' ? 'VIP' : 'Reseller');
const tp = (p, r) => { const a = Number(p.rs) > 0 ? Number(p.rs) : Number(p.price), v = Number(p.vip) > 0 ? Number(p.vip) : a; return r.tier === 'vip' ? Math.min(v, a) : a; };
const needsData = (p) => /akun pembeli|invite email/i.test(p.name);
const rid = () => crypto.randomBytes(4).toString('hex');
const WAN = (t) => { let d = String(t).replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d; return /^62\d{8,13}$/.test(d) ? d : ''; };
const cancelKb = { inline_keyboard: [[{ text: '❌ Batal', callback_data: 'rx' }]] };

function panel(H, r) {
  if (r.status === 'pending') return { text: '⏳ Pendaftaran reseller kakak sedang ditinjau admin. Kami kabari begitu disetujui 🧡', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } };
  if (r.status === 'blokir') return { text: 'Akun reseller kakak sedang dinonaktifkan. Silakan hubungi admin untuk info lebih lanjut 🙏', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } };
  return { text: '🤝 <b>Panel Reseller</b>\n\n🆔 ID: <b>' + r.id + '</b> · ' + tierName(r.tier) + '\n👤 ' + esc(r.nama) + '\n💰 Saldo: <b>' + rp(r.saldo) + '</b>', kb: { inline_keyboard: [[{ text: '🛒 Beli (harga ' + tierName(r.tier) + ')', callback_data: 'rb:c' }], [{ text: '➕ Isi Saldo', callback_data: 'rd' }, { text: '💸 Tarik Saldo', callback_data: 'rw' }], [{ text: '📜 Riwayat', callback_data: 'rh' }, { text: '🏠 Menu', callback_data: 'm' }]] } };
}
async function notifyOwner(H, text, kb) { const ow = await U.owner(); if (ow) await H.send(ow, text, kb); }

/* ---------- pendaftaran ---------- */
async function startReg(c) {
  const { H, chat, s } = c; const r = await getR(chat);
  if (r) return H.show(chat, c.mid, panel(H, r));
  await setSt(chat, { step: 'r_nama' });
  await H.show(chat, 0, { text: '🤝 <b>Daftar Reseller Zero To One</b>\n\nReseller mendapat <b>harga khusus</b> dan bisa memesan lewat saldo. Pendaftaran ditinjau admin dulu.\n\nBoleh tahu <b>nama kakak</b>?', kb: cancelKb });
}
async function regText(c, st, txt) {
  const { H, chat, from } = c;
  if (st.step === 'r_nama') { if (txt.length < 2 || txt.length > 60 || /^\//.test(txt)) { await H.send(chat, 'Tulis nama kakak saja ya (2–60 huruf) 🙏', cancelKb); return true; } st.nama = txt.replace(/[\u0000-\u001F]/g, ''); st.step = 'r_wa'; await setSt(chat, st); await H.send(chat, 'Terima kasih 🧡 Sekarang <b>nomor WhatsApp</b> kakak (contoh: 081234567890).', cancelKb); return true; }
  if (st.step === 'r_wa') { const w = WAN(txt); if (!w) { await H.send(chat, 'Nomornya belum sesuai kak. Contoh: 081234567890 🙏', cancelKb); return true; } st.wa = w; st.step = 'r_kode'; await setSt(chat, st); await H.send(chat, 'Kalau punya <b>kode promo/undangan</b>, kirim sekarang. Kalau tidak punya, ketik <b>-</b>.', cancelKb); return true; }
  if (st.step === 'r_kode') {
    let kode = txt.trim().toUpperCase().slice(0, 30), note = '';
    if (kode === '-' || !kode) kode = ''; else { const t = await L.cmd('HGET', 'rs:codes', kode); if (t) note = 'Kode ' + kode + ' (saran tier: ' + tierName(t) + ')'; else { note = 'Kode "' + kode + '" tidak dikenali'; await H.send(chat, 'Kode itu tidak dikenali, jadi dilanjutkan tanpa kode ya kak 🙏'); } }
    const r = { chat: String(chat), id: '', nama: st.nama, wa: st.wa, tg: from && from.username ? '@' + from.username : '', tier: 'reseller', status: 'pending', saldo: 0, kode: kode || '', ts: Date.now() };
    await putR(r); await L.cmd('SADD', 'rs:preg', String(chat)); await setSt(chat, null);
    await H.send(chat, '✅ Pendaftaran terkirim, kak ' + esc(r.nama) + ' 🧡 Admin akan meninjau dan menentukan tingkat harga kakak. Kami kabari lewat bot ini.', { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] });
    await regNotify(H, r, note); return true;
  }
  return false;
}
const regNotify = (H, r, note) => notifyOwner(H, '🤝 <b>Pendaftar reseller</b>\n' + esc(r.nama) + ' · WA ' + esc(r.wa) + (r.tg ? ' · ' + esc(r.tg) : '') + (note ? '\n' + esc(note) : '') + '\nPilih tingkat harga:', { inline_keyboard: [[{ text: '✅ Reseller', callback_data: 'ra:' + r.chat + ':r' }, { text: '⭐ VIP', callback_data: 'ra:' + r.chat + ':v' }], [{ text: '❌ Tolak', callback_data: 'ra:' + r.chat + ':x' }]] });
async function approve(c, chatId, act) {
  const { H } = c; const r = await getR(chatId); if (!r) return 'Data tidak ditemukan';
  if (r.status !== 'pending') return 'Sudah diproses (' + r.status + ')';
  if (act === 'x') { r.status = 'ditolak'; await putR(r); await L.cmd('SREM', 'rs:preg', String(chatId)); await H.send(chatId, 'Mohon maaf kak, pendaftaran reseller belum bisa kami setujui saat ini 🙏 Kakak tetap bisa belanja dengan harga normal lewat bot.'); await U.log('tolak reseller ' + r.nama); return '❌ Ditolak: ' + r.nama; }
  r.tier = act === 'v' ? 'vip' : 'reseller'; r.status = 'aktif'; r.id = 'R' + String(await L.cmd('INCR', 'rs:seq')).padStart(3, '0');
  await putR(r); await L.cmd('SET', 'rs:id:' + r.id, String(chatId)); await L.cmd('SREM', 'rs:preg', String(chatId));
  const u = (await B.getU(chatId)) || {}; u.reseller = true; await B.putU(chatId, u);
  await H.send(chatId, '🎉 Selamat kak ' + esc(r.nama) + ', kakak resmi jadi <b>' + tierName(r.tier) + '</b> Zero To One!\nID reseller: <b>' + r.id + '</b>\n\nIsi saldo, lalu pesan produk dengan harga khusus lewat panel di bawah 👇', panel(H, r).kb);
  await U.log('setujui reseller ' + r.id + ' ' + tierName(r.tier)); return '✅ ' + r.nama + ' → ' + r.id + ' (' + tierName(r.tier) + ')';
}

/* ---------- deposit ---------- */
async function depAsk(c) { const { H, chat, mid } = c; const r = await getR(chat), k = await cfg(); if (!r || r.status !== 'aktif') return H.show(chat, mid, { text: 'Fitur ini untuk reseller aktif ya kak 🙏', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } }); await setSt(chat, { step: 'dep_amt' }); await H.show(chat, 0, { text: '➕ <b>Isi saldo</b>\nBerapa nominalnya? (minimal <b>' + rp(k.minDep) + '</b>)\nContoh: <code>50000</code> atau <code>50rb</code>', kb: cancelKb }); }
async function depText(c, st, txt) {
  const { H, chat, s, host } = c; const k = await cfg();
  if (st.step === 'dep_amt') {
    const n = num(txt); if (!(n >= k.minDep) || n > 50000000) { await H.send(chat, 'Nominal minimal ' + rp(k.minDep) + ' ya kak. Contoh: 50000 atau 50rb 🙏', cancelKb); return true; }
    st.amt = n; st.step = 'dep_proof'; await setSt(chat, st);
    const pay = s.payment || {}, ac = (pay.accounts || []).map((x) => '• ' + esc(x.bank) + ': <code>' + esc(x.no) + '</code>').join('\n');
    if (pay.qrisImage && !/^https?:/.test(pay.qrisImage)) await H.tg('sendPhoto', { chat_id: chat, photo: 'https://' + host + '/' + String(pay.qrisImage).replace(/^\/+/, ''), caption: 'QRIS ' + (pay.qrisName || 'Zero To One') });
    await H.send(chat, '💳 Transfer <b>' + rp(n) + '</b> lewat QRIS (gambar di atas) atau:\n' + ac + (pay.holder ? '\na.n. <b>' + esc(pay.holder) + '</b>' : '') + '\n\nSetelah transfer, <b>kirim foto bukti transfer</b> di sini. Saldo masuk setelah admin memeriksa.', cancelKb); return true;
  }
  if (st.step === 'dep_proof') { await H.send(chat, 'Kirim <b>foto bukti transfer</b> ya kak 📷 (atau tekan Batal).', cancelKb); return true; }
  return false;
}
async function photo(c) {
  const { H, chat, m } = c; const st = await getSt(chat); if (!st || st.step !== 'dep_proof') return false;
  const r = await getR(chat); if (!r || r.status !== 'aktif') return false;
  const fid = m.photo ? m.photo[m.photo.length - 1].file_id : (m.document && /^image\//.test(m.document.mime_type || '') ? m.document.file_id : '');
  if (!fid) { await H.send(chat, 'Kirim sebagai foto/gambar ya kak 🙏'); return true; }
  if (!(await L.rate('rl:dep:' + chat, 5, 3600))) { await H.send(chat, 'Terlalu banyak permintaan. Coba lagi nanti ya kak 🙏'); return true; }
  const id = 'D' + rid(); const d = { id, chat: String(chat), rid: r.id, amt: st.amt, ts: Date.now(), status: 'menunggu' };
  await L.cmd('SET', 'rs:dep:' + id, JSON.stringify(d), 'EX', 2592000); await L.cmd('SADD', 'rs:pdep', id); await setSt(chat, null);
  await H.send(chat, '✅ Bukti diterima. Permintaan isi saldo <b>' + rp(d.amt) + '</b> sedang diperiksa admin 🧡');
  const ow = await U.owner(); if (ow) await H.tg('sendPhoto', { chat_id: ow, photo: fid, parse_mode: 'HTML', caption: '➕ <b>Deposit</b> ' + r.id + ' · ' + esc(r.nama) + '\nNominal: <b>' + rp(d.amt) + '</b>\nCocokkan dengan mutasi, lalu:', reply_markup: { inline_keyboard: [[{ text: '✅ Setujui ' + rp(d.amt), callback_data: 'dp:y:' + id }, { text: '❌ Tolak', callback_data: 'dp:n:' + id }]] } });
  return true;
}
async function depDecide(c, ok, id) {
  const { H } = c; if (!(await U.lock('dep' + id, 10))) return 'Sedang diproses';
  const t = await L.cmd('GET', 'rs:dep:' + id); if (!t) return 'Data deposit tidak ditemukan';
  const d = JSON.parse(t); if (d.status !== 'menunggu') return 'Sudah diproses (' + d.status + ')';
  const r = await getR(d.chat); if (!r) return 'Reseller tidak ditemukan';
  d.status = ok ? 'disetujui' : 'ditolak'; await L.cmd('SET', 'rs:dep:' + id, JSON.stringify(d), 'EX', 2592000); await L.cmd('SREM', 'rs:pdep', id);
  if (ok) { r.saldo += d.amt; await putR(r); await led(r, 'deposit', d.amt, 'isi saldo'); await H.send(r.chat, '✅ Saldo bertambah <b>' + rp(d.amt) + '</b>. Saldo sekarang: <b>' + rp(r.saldo) + '</b> 🧡', panel(H, r).kb); }
  else await H.send(r.chat, 'Mohon maaf kak, bukti isi saldo ' + rp(d.amt) + ' belum bisa kami verifikasi 🙏 Silakan hubungi admin atau coba kirim ulang.');
  await U.log('deposit ' + r.id + ' ' + d.amt + ' ' + d.status); return (ok ? '✅ Disetujui ' : '❌ Ditolak ') + rp(d.amt) + ' · ' + r.id;
}

/* ---------- tarik saldo ---------- */
async function wdAsk(c) { const { H, chat, mid } = c; const r = await getR(chat), k = await cfg(); if (!r || r.status !== 'aktif') return H.show(chat, mid, { text: 'Fitur ini untuk reseller aktif ya kak 🙏', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } }); await setSt(chat, { step: 'wd_amt' }); await H.show(chat, 0, { text: '💸 <b>Tarik saldo</b>\nSaldo: <b>' + rp(r.saldo) + '</b>\nMinimal tarik <b>' + rp(k.minWd) + '</b>, biaya admin <b>' + rp(k.fee) + '</b> (dipotong dari jumlah yang ditarik).\n\nBerapa yang mau ditarik?', kb: cancelKb }); }
async function wdText(c, st, txt) {
  const { H, chat } = c; const k = await cfg(), r = await getR(chat); if (!r) return false;
  if (st.step === 'wd_amt') {
    const n = num(txt); if (!(n >= k.minWd) || n <= k.fee) { await H.send(chat, 'Minimal tarik ' + rp(k.minWd) + ' ya kak 🙏', cancelKb); return true; }
    if (n > r.saldo) { await H.send(chat, 'Saldo kakak ' + rp(r.saldo) + ', belum cukup untuk jumlah itu 🙏', cancelKb); return true; }
    st.amt = n; st.step = 'wd_dest'; await setSt(chat, st);
    await H.send(chat, 'Diterima: tarik <b>' + rp(n) + '</b>, biaya ' + rp(k.fee) + ', jadi yang masuk <b>' + rp(n - k.fee) + '</b>.\nKirim <b>tujuan transfer</b> (bank/e-wallet, nomor, atas nama).', cancelKb); return true;
  }
  if (st.step === 'wd_dest') {
    if (txt.length < 6 || txt.length > 200) { await H.send(chat, 'Tulis bank/e-wallet, nomor, dan atas nama ya kak 🙏', cancelKb); return true; }
    if (!(await U.lock('wd' + chat, 8))) return true;
    const r2 = await getR(chat); if (r2.saldo < st.amt) { await setSt(chat, null); await H.send(chat, 'Saldo tidak mencukupi 🙏'); return true; }
    const id = 'W' + rid(); const w = { id, chat: String(chat), rid: r2.id, amt: st.amt, fee: k.fee, net: st.amt - k.fee, dest: txt.slice(0, 200), ts: Date.now(), status: 'menunggu' };
    r2.saldo -= w.amt; await putR(r2); await led(r2, 'tarik', -w.amt, 'tarik ditahan ' + id);
    await L.cmd('SET', 'rs:wd:' + id, JSON.stringify(w), 'EX', 2592000); await L.cmd('SADD', 'rs:pwd', id); await setSt(chat, null);
    await H.send(chat, '✅ Permintaan tarik <b>' + rp(w.amt) + '</b> dikirim. Saldo ditahan sementara, sisa <b>' + rp(r2.saldo) + '</b>. Admin akan mentransfer <b>' + rp(w.net) + '</b> ke tujuan kakak 🧡');
    await notifyOwner(H, '💸 <b>Tarik saldo</b> ' + r2.id + ' · ' + esc(r2.nama) + '\nJumlah: ' + rp(w.amt) + ' − biaya ' + rp(w.fee) + ' = <b>transfer ' + rp(w.net) + '</b>\nTujuan: ' + esc(w.dest) + '\nSetelah transfer, tekan Selesai.', { inline_keyboard: [[{ text: '✅ Sudah ditransfer', callback_data: 'wd:y:' + id }, { text: '❌ Tolak (kembalikan saldo)', callback_data: 'wd:n:' + id }]] });
    return true;
  }
  return false;
}
async function wdDecide(c, ok, id) {
  const { H } = c; if (!(await U.lock('wdd' + id, 10))) return 'Sedang diproses';
  const t = await L.cmd('GET', 'rs:wd:' + id); if (!t) return 'Data tidak ditemukan';
  const w = JSON.parse(t); if (w.status !== 'menunggu') return 'Sudah diproses (' + w.status + ')';
  const r = await getR(w.chat); w.status = ok ? 'selesai' : 'ditolak'; await L.cmd('SET', 'rs:wd:' + id, JSON.stringify(w), 'EX', 2592000); await L.cmd('SREM', 'rs:pwd', id);
  if (!ok && r) { r.saldo += w.amt; await putR(r); await led(r, 'refund', w.amt, 'tarik ditolak ' + id); }
  if (r) await H.send(r.chat, ok ? '✅ Penarikan <b>' + rp(w.net) + '</b> sudah ditransfer ke tujuan kakak 🧡' : 'Penarikan belum bisa diproses, saldo <b>' + rp(w.amt) + '</b> dikembalikan. Sisa saldo: <b>' + rp(r.saldo) + '</b> 🙏');
  await U.log('tarik ' + w.rid + ' ' + w.amt + ' ' + w.status); return (ok ? '✅ Selesai ' : '❌ Ditolak ') + rp(w.amt) + ' · ' + w.rid;
}

/* ---------- beli dengan saldo ---------- */
const catList = (s) => (s.cats || []).map((x) => x.name);
async function buyCats(c) {
  const { H, chat, mid, s } = c; const r = await getR(chat); if (!r || r.status !== 'aktif') return H.show(chat, mid, { text: 'Fitur ini untuk reseller aktif ya kak 🙏', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } });
  const rows = []; catList(s).forEach((n, i) => { const k = (s.products || []).filter((p) => !p.hidden && H.norm(p.cat) === H.norm(n) && L.avail(s, p)).length; if (k) rows.push([{ text: n + ' (' + k + ')', callback_data: 'rb:l:' + i }]); });
  await H.show(chat, mid, { text: '🛒 <b>Beli</b> · harga ' + tierName(r.tier) + '\nSaldo: <b>' + rp(r.saldo) + '</b>\nPilih kategori 👇', kb: { inline_keyboard: rows.concat([[{ text: '⬅ Panel', callback_data: 'rs' }]]) } });
}
async function buyList(c, i) {
  const { H, chat, mid, s } = c; const r = await getR(chat); if (!r || r.status !== 'aktif') return;
  const n = catList(s)[i]; if (!n) return buyCats(c);
  const list = (s.products || []).filter((p) => !p.hidden && H.norm(p.cat) === H.norm(n) && L.avail(s, p)).sort((a, b) => tp(a, r) - tp(b, r)).slice(0, 40);
  await H.show(chat, mid, { text: '<b>' + esc(n) + '</b>\nHarga ' + tierName(r.tier) + ' · (angka) = sisa stok', kb: { inline_keyboard: list.map((p) => [{ text: short(p.name, 34) + ' · ' + rp(tp(p, r)) + (typeof p.stock === 'number' ? ' (' + p.stock + ')' : ''), callback_data: 'rb:p:' + p.id }]).concat([[{ text: '⬅ Kategori', callback_data: 'rb:c' }]]) } });
}
async function buyQty(c, pid) {
  const { H, chat, mid, s } = c; const r = await getR(chat); const p = (s.products || []).find((x) => x.id === pid);
  if (!r || !p || !L.avail(s, p)) return H.show(chat, mid, { text: 'Produk itu baru saja habis 🙏', kb: { inline_keyboard: [[{ text: '⬅ Kategori', callback_data: 'rb:c' }]] } });
  const max = typeof p.stock === 'number' ? p.stock : 10, qs = [1, 2, 3, 5, 10].filter((q) => q <= max);
  await H.show(chat, mid, { text: '<b>' + esc(clean(p.name)) + '</b>\nHarga: <b>' + rp(tp(p, r)) + '</b> per akun' + (typeof p.stock === 'number' ? ' · stok ' + p.stock : '') + '\nSaldo: ' + rp(r.saldo) + '\n\nMau beli berapa?', kb: { inline_keyboard: [qs.map((q) => ({ text: String(q), callback_data: 'rb:q:' + pid + ':' + q })), [{ text: '⬅ Kembali', callback_data: 'rb:c' }]] } });
}
async function buyConfirm(c, pid, qty) {
  const { H, chat, mid, s } = c; const r = await getR(chat); const p = (s.products || []).find((x) => x.id === pid);
  if (!r || !p || !L.avail(s, p)) return H.show(chat, mid, { text: 'Produk itu baru saja habis 🙏', kb: { inline_keyboard: [[{ text: '⬅ Kategori', callback_data: 'rb:c' }]] } });
  qty = Math.max(1, Math.min(10, +qty || 1));
  if (needsData(p)) { await setSt(chat, { step: 'b_email', pid, qty }); return H.show(chat, 0, { text: 'Produk ini memakai <b>akun/undangan email</b>. Kirim <b>email</b> yang akan dipakai (milik pelanggan kakak).', kb: cancelKb }); }
  return buyShow(c, p, r, qty, '');
}
async function buyShow(c, p, r, qty, email) {
  const { H, chat, mid } = c; const total = tp(p, r) * qty, ok = r.saldo >= total;
  await H.show(chat, email ? 0 : mid, { text: '🧾 <b>Konfirmasi pembelian</b>\n' + esc(clean(p.name)) + '\nJumlah: ' + qty + ' × ' + rp(tp(p, r)) + '\n<b>Total: ' + rp(total) + '</b>' + (email ? '\nEmail: ' + esc(email) : '') + '\n\nSaldo: ' + rp(r.saldo) + (ok ? '\nSisa setelah beli: ' + rp(r.saldo - total) : '\n⚠️ Saldo kurang ' + rp(total - r.saldo)), kb: { inline_keyboard: (ok ? [[{ text: '✅ Beli sekarang', callback_data: 'rb:y:' + p.id + ':' + qty }]] : [[{ text: '➕ Isi saldo', callback_data: 'rd' }]]).concat([[{ text: '❌ Batal', callback_data: 'rx' }]]) } });
}
async function buyDo(c, pid, qty) {
  const { H, chat, mid } = c; if (!(await U.lock('buy' + chat, 8))) return;
  const r = await getR(chat); const site = await L.getSite(); const p = site && (site.products || []).find((x) => x.id === pid);
  qty = Math.max(1, Math.min(10, +qty || 1));
  if (!r || r.status !== 'aktif' || !p || !L.avail(site, p) || (typeof p.stock === 'number' && p.stock < qty)) return H.show(chat, mid, { text: 'Maaf kak, stok produk itu tidak mencukupi 🙏', kb: { inline_keyboard: [[{ text: '⬅ Kategori', callback_data: 'rb:c' }]] } });
  const unit = tp(p, r), total = unit * qty; if (r.saldo < total) return H.show(chat, mid, { text: 'Saldo belum cukup 🙏', kb: { inline_keyboard: [[{ text: '➕ Isi saldo', callback_data: 'rd' }]] } });
  const st = await getSt(chat); const email = st && st.pid === pid && st.email ? st.email : '';
  if (needsData(p) && !email) return H.show(chat, mid, { text: 'Email belum diisi. Ulangi dari awal ya kak 🙏', kb: { inline_keyboard: [[{ text: '⬅ Kategori', callback_data: 'rb:c' }]] } });
  r.saldo -= total; await putR(r);
  if (typeof p.stock === 'number') { p.stock -= qty; await L.putSite(site); }
  const d = new Date(Date.now() + 7 * 3600e3), id = 'ZTO-' + String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const o = { id, ts: Date.now(), pid: p.id, prodName: p.name, cat: p.cat, days: p.days, qty, price: unit, uniq: 0, total, nama: r.nama, wa: r.wa, email, note: ('Reseller ' + r.id + ' (' + tierName(r.tier) + ') · ' + (r.tg || 'TG ' + r.chat)).slice(0, 300), status: 'menunggu', pub: false, src: 'reseller', rid: r.id, stockApplied: true, paidSaldo: total };
  await L.cmd('SET', 'ord:' + id, JSON.stringify(o), 'EX', 7776000); await L.cmd('ZADD', 'zto:ord', o.ts, id);
  await led(r, 'beli', -total, id + ' ' + short(p.name, 30)); await setSt(chat, null);
  await H.show(chat, mid, { text: '✅ <b>Pesanan dibuat</b> #' + id + '\n' + esc(clean(p.name)) + ' × ' + qty + '\nTerpotong: ' + rp(total) + ' · sisa saldo <b>' + rp(r.saldo) + '</b>\n\nAdmin akan mengirim akses lewat bot ini atau WhatsApp 🧡', kb: panel(H, r).kb });
  await notifyOwner(H, '🛒 <b>Pesanan reseller</b> #' + id + '\n' + r.id + ' · ' + esc(r.nama) + ' (' + tierName(r.tier) + ') · WA ' + esc(r.wa) + '\n' + esc(clean(p.name)) + ' × ' + qty + ' = <b>' + rp(total) + '</b> (sudah dipotong dari saldo)' + (email ? '\nEmail: ' + esc(email) : '') + '\n\nKirim akses: <code>kirim ' + r.id + ' teks</code>, lalu tekan Selesai.', { inline_keyboard: [[{ text: '✅ Selesai', callback_data: 'ao:s:' + id }, { text: '❌ Tolak & refund', callback_data: 'ao:b:' + id }]] });
  await U.log('order reseller ' + r.id + ' ' + id + ' ' + total); U.lowCheck(H, site);
}
async function refund(H, o) {
  if (!o || o.src !== 'reseller' || o.refunded) return null;
  const r = await byId(o.rid); if (!r) return null;
  o.refunded = true; await L.cmd('SET', 'ord:' + o.id, JSON.stringify(o), 'EX', 7776000);
  r.saldo += o.paidSaldo || 0; await putR(r); await led(r, 'refund', o.paidSaldo || 0, 'pesanan ditolak ' + o.id);
  await H.send(r.chat, 'Pesanan <b>#' + o.id + '</b> belum bisa diproses. Saldo <b>' + rp(o.paidSaldo || 0) + '</b> dikembalikan. Sisa saldo: <b>' + rp(r.saldo) + '</b> 🙏'); return r;
}
async function history(c) {
  const { H, chat, mid } = c; const r = await getR(chat); if (!r) return;
  const rows = ((await L.cmd('LRANGE', 'rs:led:' + chat, 0, 9)) || []).map((x) => JSON.parse(x));
  await H.show(chat, mid, { text: '📜 <b>Riwayat saldo</b> (10 terakhir)\n' + (rows.length ? rows.map((x) => '• ' + U.wib(x.ts).slice(5) + ' · ' + x.t + ' ' + (x.amt >= 0 ? '+' : '') + rp(x.amt) + ' → ' + rp(x.bal) + (x.note ? '\n   <i>' + esc(x.note) + '</i>' : '')).join('\n') : 'Belum ada transaksi.') + '\n\nSaldo: <b>' + rp(r.saldo) + '</b>', kb: { inline_keyboard: [[{ text: '⬅ Panel', callback_data: 'rs' }]] } });
}

/* ---------- pintu masuk dari bot ---------- */
async function text(c, txt, isOwner) {
  const { H, chat } = c; const t = txt.trim();
  const st = await getSt(chat);
  if (/^\/batal\b/i.test(t) || /^(batal|cancel)$/i.test(t)) { if (st) { await setSt(chat, null); await H.send(chat, 'Oke kak, dibatalkan 🙏', { inline_keyboard: [[{ text: '🤝 Panel', callback_data: 'rs' }, { text: '🏠 Menu', callback_data: 'm' }]] }); return true; } return false; }
  if (st) {
    if (st.step.startsWith('r_')) return regText(c, st, t);
    if (st.step.startsWith('dep_')) return depText(c, st, t);
    if (st.step.startsWith('wd_')) return wdText(c, st, t);
    if (st.step === 'b_email') {
      if (!/^\S+@\S+\.\S+$/.test(t)) { await H.send(chat, 'Format email belum sesuai kak 🙏', cancelKb); return true; }
      st.email = t.slice(0, 120); st.step = 'b_ok'; await setSt(chat, st);
      const r = await getR(chat), p = (c.s.products || []).find((x) => x.id === st.pid); if (!r || !p) return true;
      await buyShow(c, p, r, st.qty, st.email); return true;
    }
  }
  if (/^\/reseller\b/i.test(t) && !(isOwner && c.admin)) { await startReg(c); return true; }
  if (/^\/(saldo)\s*$/i.test(t)) { const r = await getR(chat); if (r) { await H.show(chat, 0, panel(H, r)); return true; } return false; }
  if (/^\/riwayat\s*$/i.test(t) && (await getR(chat))) { await history(c); return true; }
  if (/^\/isisaldo\b/i.test(t)) { await depAsk(c); return true; }
  if (/^\/tarik\b/i.test(t)) { await wdAsk(c); return true; }
  if (/^\/beli\b/i.test(t) && (await getR(chat))) { await buyCats(c); return true; }
  return false;
}
async function callback(c, d, isOwner) {
  const { H, chat, mid } = c; const a = d.split(':');
  if (d === 'rs') { await setSt(chat, null); await startReg(c); return true; }
  if (d === 'rx') { await setSt(chat, null); const r = await getR(chat); await H.show(chat, mid, r ? panel(H, r) : { text: 'Dibatalkan 🙏', kb: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'm' }]] } }); return true; }
  if (d === 'rd') { await depAsk(c); return true; }
  if (d === 'rw') { await wdAsk(c); return true; }
  if (d === 'rh') { await history(c); return true; }
  if (a[0] === 'rb') { if (a[1] === 'c') await buyCats(c); else if (a[1] === 'l') await buyList(c, +a[2]); else if (a[1] === 'p') await buyQty(c, a[2]); else if (a[1] === 'q') await buyConfirm(c, a[2], a[3]); else if (a[1] === 'y') await buyDo(c, a[2], a[3]); return true; }
  if (isOwner && a[0] === 'ra') { const msg = await approve(c, a[1], a[2]); await H.show(chat, mid, { text: msg }); return true; }
  if (isOwner && a[0] === 'dp') { const msg = await depDecide(c, a[1] === 'y', a[2]); await H.tg('editMessageCaption', { chat_id: chat, message_id: mid, caption: msg }); return true; }
  if (isOwner && a[0] === 'wd') { const msg = await wdDecide(c, a[1] === 'y', a[2]); await H.show(chat, mid, { text: msg }); return true; }
  return false;
}

/* ---------- perintah admin untuk reseller ---------- */
async function admin(c, low, raw) {
  const { H, chat } = c; let m;
  const say = (t, kb) => H.send(chat, t, kb);
  const line = (r) => '<b>' + (r.id || '(menunggu)') + '</b> · ' + esc(r.nama) + ' · ' + tierName(r.tier) + ' · ' + rp(r.saldo) + ' · ' + r.status;
  if ((m = /^reseller(?:\s+(menunggu|r\d+))?$/.exec(low))) {
    if (m[1] === 'menunggu') { const ids = (await L.cmd('SMEMBERS', 'rs:preg')) || []; if (!ids.length) { await say('Tidak ada pendaftar yang menunggu.'); return true; } for (const i of ids) { const r = await getR(i); if (r) await regNotify(H, r, r.kode ? 'Kode ' + r.kode : ''); } return true; }
    if (m[1]) { const r = await byId(m[1]); if (!r) { await say('ID tidak ditemukan.'); return true; } const rows = ((await L.cmd('LRANGE', 'rs:led:' + r.chat, 0, 4)) || []).map((x) => JSON.parse(x)); await say(line(r) + '\nWA ' + esc(r.wa) + (r.tg ? ' · ' + esc(r.tg) : '') + '\n' + rows.map((x) => '• ' + U.wib(x.ts).slice(5) + ' ' + x.t + ' ' + (x.amt >= 0 ? '+' : '') + rp(x.amt) + ' → ' + rp(x.bal)).join('\n')); return true; }
    const ids = (await L.cmd('SMEMBERS', 'rs:list')) || []; const rs = (await Promise.all(ids.map(getR))).filter(Boolean).sort((x, y) => String(x.id).localeCompare(String(y.id)));
    const pend = Number(await L.cmd('SCARD', 'rs:preg'));
    await say('🤝 <b>Reseller</b> (' + rs.length + ')\n' + (rs.map(line).join('\n') || '—') + (pend ? '\n\n⏳ Menunggu persetujuan: ' + pend + ' (ketik <code>reseller menunggu</code>)' : '')); return true;
  }
  if ((m = /^tier\s+(r\d+)\s+(vip|reseller|biasa)$/.exec(low))) { const r = await byId(m[1]); if (!r) { await say('ID tidak ditemukan.'); return true; } r.tier = m[2] === 'vip' ? 'vip' : 'reseller'; await putR(r); await U.log('tier ' + r.id + ' ' + r.tier); await say('✅ ' + r.id + ' → ' + tierName(r.tier)); await H.send(r.chat, 'Tingkat harga kakak sekarang: <b>' + tierName(r.tier) + '</b> 🧡'); return true; }
  if ((m = /^saldo\s+(r\d+)\s+([+-]?\s*[\d.,]+\s*(?:rb|ribu|k|jt|juta)?)(?:\s+(.+))?$/.exec(low))) {
    const r = await byId(m[1]); if (!r) { await say('ID tidak ditemukan.'); return true; }
    const neg = /^-/.test(m[2].trim()), n = num(m[2].replace(/[+-]/g, '')); if (!(n > 0)) { await say('Nominal tidak valid.'); return true; }
    const amt = neg ? -n : n; if (r.saldo + amt < 0) { await say('Saldo tidak boleh minus (saldo ' + rp(r.saldo) + ').'); return true; }
    r.saldo += amt; await putR(r); await led(r, 'koreksi', amt, m[3] || 'oleh admin'); await U.log('saldo ' + r.id + ' ' + amt);
    await say('✅ ' + r.id + ' saldo ' + (amt >= 0 ? '+' : '') + rp(amt) + ' → <b>' + rp(r.saldo) + '</b>'); await H.send(r.chat, 'Saldo kakak ' + (amt >= 0 ? 'bertambah ' : 'berkurang ') + '<b>' + rp(Math.abs(amt)) + '</b>' + (m[3] ? ' (' + esc(m[3]) + ')' : '') + '. Saldo sekarang: <b>' + rp(r.saldo) + '</b>'); return true;
  }
  if ((m = /^(blokir|buka)\s+(r\d+)$/.exec(low))) { const r = await byId(m[2]); if (!r) { await say('ID tidak ditemukan.'); return true; } r.status = m[1] === 'blokir' ? 'blokir' : 'aktif'; await putR(r); await U.log(m[1] + ' ' + r.id); await say('✅ ' + r.id + ' → ' + r.status); return true; }
  if ((m = /^kirim\s+(r\d+)\s+([\s\S]+)$/i.exec(raw.replace(/^\//, '')))) { const r = await byId(m[1]); if (!r) { await say('ID tidak ditemukan.'); return true; } const ok = await H.send(r.chat, '📩 <b>Pesan dari admin Zero To One</b>\n\n' + esc(m[2].trim())); await say(ok ? '✅ Terkirim ke ' + r.id : 'Gagal kirim (mungkin bot diblokir).'); return true; }
  if ((m = /^kode(?:\s+(tambah|hapus)\s+([a-z0-9_-]{3,30})(?:\s+(vip|reseller))?)?$/.exec(low))) {
    if (!m[1]) { const h = (await L.cmd('HGETALL', 'rs:codes')) || []; const o = []; for (let i = 0; i < h.length; i += 2) o.push('• <code>' + esc(h[i]) + '</code> → ' + tierName(h[i + 1])); await say('🎟️ <b>Kode promo</b>\n' + (o.join('\n') || 'Belum ada.') + '\n\nTambah: <code>kode tambah HEMAT vip</code>'); return true; }
    if (m[1] === 'tambah') { await L.cmd('HSET', 'rs:codes', m[2].toUpperCase(), m[3] || 'reseller'); await say('✅ Kode ' + m[2].toUpperCase() + ' → ' + tierName(m[3] || 'reseller')); } else { await L.cmd('HDEL', 'rs:codes', m[2].toUpperCase()); await say('✅ Kode dihapus.'); }
    return true;
  }
  if ((m = /^atur(?:\s+reseller)?(?:\s+(minisi|mintarik|biaya)\s+(\S+))?$/.exec(low))) {
    const k = await cfg(); if (!m[1]) { await say('⚙️ <b>Aturan saldo</b>\nMinimal isi: ' + rp(k.minDep) + '\nMinimal tarik: ' + rp(k.minWd) + '\nBiaya tarik: ' + rp(k.fee) + '\n\nUbah: <code>atur minisi 10000</code>, <code>atur mintarik 10000</code>, <code>atur biaya 2000</code>'); return true; }
    const n = num(m[2]); if (!(n >= 0)) { await say('Angka tidak valid.'); return true; }
    k[m[1] === 'minisi' ? 'minDep' : m[1] === 'mintarik' ? 'minWd' : 'fee'] = n; await L.cmd('SET', 'rs:cfg', JSON.stringify(k)); await U.log('atur ' + m[1] + ' ' + n); await say('✅ Tersimpan.'); return true;
  }
  return false;
}
module.exports = { text, callback, photo, admin, refund, getR, byId };
