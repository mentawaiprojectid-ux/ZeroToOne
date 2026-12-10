'use strict';
// Bot Telegram Zero To One. Harga, stok, dan vendor ON/OFF dibaca langsung dari toko (sama dengan situs).
const crypto = require('crypto');
const L = require('./_lib');
const FAQ0 = require('./_tg_faq');

const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN || '';
const SECRET = () => process.env.TELEGRAM_WEBHOOK_SECRET || '';
const tg = (m, b) => fetch('https://api.telegram.org/bot' + TOKEN() + '/' + m, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json()).catch(() => ({}));
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rp = (n) => 'Rp' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const eq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };

const GR = {
  ai: { ico: '🤖', t: 'AI', line: 'Asisten pintar untuk kerja dan belajar.', cats: ['ChatGPT 6.1', 'Claude AI', 'Gemini Pro 4.0 + 5TB GDrive'] },
  ed: { ico: '🎨', t: 'Editing', line: 'Desain dan video jadi makin gampang.', cats: ['Canva Pro', 'CapCut Pro', 'AI Gemini Flow 1000 Credit', 'Famhead Gemini Inc 1000 Flow Credit'] },
  hb: { ico: '🎬', t: 'Hiburan', line: 'Film, musik, dan video favorit tanpa iklan.', cats: ['Netflix Premium', 'Spotify Premium', 'YouTube Premium'] },
  ms: { ico: '🎓', t: 'Mahasiswa', line: 'Alat bantu kuliah dengan harga ramah uang saku.', edu: 1, cats: ['ChatGPT 6.1', 'Claude AI', 'Gemini Pro 4.0 + 5TB GDrive', 'Canva Pro', 'Spotify Premium'] },
};

// durasi sebenarnya dari nama produk bila kolom hari tidak cocok
function nd(p) {
  const m = /\b(\d+)\s*(H|B|Th|Thn)\b/i.exec(String(p.name).replace(/\d+\s*H\s*Gar|Gar\s*\d+\s*H/gi, ' '));
  if (!m || /^1h$/i.test(m[0])) return p.days;
  const n = +m[1], u = m[2].toLowerCase(), d = u === 'h' ? n : u === 'b' ? (n === 12 ? 365 : n * 30) : n * 365;
  return Math.abs(d - p.days) > Math.max(5, d * 0.03) ? d : p.days;
}
const dd = (d) => (d <= 1 ? '1 hari' : d < 30 ? d + ' hari' : d === 30 ? '1 bulan' : d < 365 ? Math.round(d / 30) + ' bulan' : d === 365 ? '1 tahun' : Math.round(d / 365) + ' tahun');
const clean = (n) => String(n).replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();

function pick(prods, cat, edu) {
  const all = prods.filter((p) => norm(p.cat) === norm(cat)).map((p) => Object.assign({}, p, { d: nd(p), out: p.stock === 0 }));
  if (!all.length) return null;
  const on = all.filter((p) => !p.out), base = on.length ? on : all;
  const life = (p) => /lifetime/i.test(p.name);
  const gd = base.filter((p) => p.d >= 28 || life(p)), pool = gd.length ? gd : base;
  const per = (p) => p.price / Math.max(p.d || 180, 1);
  const wg = pool.filter((p) => !/tanpa/i.test(p.note || '') && /garansi/i.test(p.note || ''));
  let rec = (wg.length ? wg : pool).slice().sort((a, b) => per(a) - per(b))[0];
  if (edu) { const e = base.find((p) => life(p) && /6 bulan/i.test(p.note || '')); if (e) rec = e; }
  const cheap = base.slice().sort((a, b) => a.price - b.price || b.d - a.d)[0];
  return { all: all.slice().sort((a, b) => a.price - b.price), rec, cheap, ok: on.length > 0 };
}

const online = () => {
  const n = new Date(Date.now() + 7 * 3600e3), d = n.getUTCDay(), h = n.getUTCHours() + n.getUTCMinutes() / 60;
  return d === 0 ? false : d === 6 ? h >= 7 && h < 22 : h >= 12 && h < 22;
};
const wa = (s, msg) => 'https://wa.me/' + String((s.contact && s.contact.wa) || '6285152418663').replace(/\D/g, '') + '?text=' + encodeURIComponent(msg);
const storeUrl = (s, host) => (s.brand && s.brand.url) || ('https://' + host);

const menuKb = (s, host) => ({ inline_keyboard: [
  [{ text: '🤖 AI', callback_data: 'g:ai' }, { text: '🎨 Editing', callback_data: 'g:ed' }],
  [{ text: '🎬 Hiburan', callback_data: 'g:hb' }, { text: '🎓 Mahasiswa', callback_data: 'g:ms' }],
  [{ text: '❓ Tanya Jawab', callback_data: 'f' }, { text: '🛒 Cara Order', callback_data: 'o' }],
  [{ text: '💬 Chat Admin', url: wa(s, 'Halo Admin Zero To One, saya dari Telegram bot.') }, { text: '🌐 Katalog', url: storeUrl(s, host) }],
] });
const navKb = (s, back) => [[{ text: '⬅ Kembali', callback_data: back || 'm' }, { text: '🏠 Menu', callback_data: 'm' }]];

function vMenu(s, host, name) {
  const on = online();
  return { text: 'Halo kak' + (name ? ' ' + esc(name) : '') + ' 👋\nSelamat datang di <b>Zero To One</b> 🧡\nAkun premium AI, editing, dan hiburan — resmi, jelas, bergaransi.\n\n' + (on ? '🟢 Admin sedang online.' : '🌙 Admin sedang offline, pesanan dibalas saat admin kembali.') + '\n🕒 Sen–Jum 12.00–22.00 · Sab 07.00–22.00 · Minggu libur\n⚡ Bot ini aktif 24 jam, harga dan stok selalu terbaru.\n\nPilih menu di bawah 👇', kb: menuKb(s, host) };
}

function vGroup(s, prods, g) {
  const G = GR[g]; if (!G) return null;
  const rows = []; G.cats.forEach((c, i) => { const x = pick(prods, c, G.edu); if (x) rows.push([{ text: (x.ok ? '' : '⛔ ') + (s.cats.find((k) => norm(k.name) === norm(c)) || { name: c }).name + (x.ok ? ' · mulai ' + rp(x.cheap.price) : ' · stok kosong'), callback_data: 'p:' + g + ':' + i }]); });
  return { text: G.ico + ' <b>Paket ' + G.t + '</b>\n' + G.line + '\n\nPilih produk 👇', kb: { inline_keyboard: rows.concat(navKb(s, 'm')) } };
}

function line(p) { return esc(clean(p.name)) + ' — <b>' + rp(p.price) + '</b>'; }
function vProduct(s, prods, g, i, host) {
  const G = GR[g], cn = G && G.cats[i]; if (!cn) return null;
  const x = pick(prods, cn, G.edu); if (!x) return null;
  const nm = (s.cats.find((k) => norm(k.name) === norm(cn)) || { name: cn }).name;
  let t = '<b>' + esc(nm) + '</b>\n';
  if (!x.ok) t += '\n⛔ <b>Stok kosong</b> untuk saat ini. Tekan tombol tanya admin di bawah untuk dikabari saat tersedia.\n';
  else {
    t += '\n⭐ <b>Rekomendasi</b> (' + dd(x.rec.d) + ')\n' + line(x.rec) + '\n' + esc(x.rec.note || '') + '\n';
    if (x.cheap.id !== x.rec.id) t += '\n💸 <b>Paling terjangkau</b> (' + dd(x.cheap.d) + ')\n' + line(x.cheap) + '\n' + esc(x.cheap.note || '') + '\n';
  }
  t += '\n📋 <b>Semua pilihan</b>\n' + x.all.map((p) => '• ' + (p.out ? '⛔ ' : '') + line(p).replace('</b>', '</b>' + (p.out ? ' (stok kosong)' : ''))).join('\n');
  if (t.length > 3800) t = t.slice(0, 3800).replace(/\n[^\n]*$/, '') + '\n…lihat lengkap di katalog.';
  t += '\n\nHarga bisa berubah, stok dikonfirmasi admin sebelum bayar.';
  const kb = [];
  if (x.ok) {
    kb.push([{ text: '🛒 Pesan Rekomendasi · ' + rp(x.rec.price), url: wa(s, 'Halo Zero To One, saya mau pesan:\n• ' + clean(x.rec.name) + '\n• Harga: ' + rp(x.rec.price) + '\n(dari Telegram bot)') }]);
    if (x.cheap.id !== x.rec.id) kb.push([{ text: '🛒 Pesan Termurah · ' + rp(x.cheap.price), url: wa(s, 'Halo Zero To One, saya mau pesan:\n• ' + clean(x.cheap.name) + '\n• Harga: ' + rp(x.cheap.price) + '\n(dari Telegram bot)') }]);
  }
  kb.push([{ text: '🛍 Pilih varian lain / tanya admin', url: wa(s, 'Halo Zero To One, saya mau tanya ' + nm + ' (dari Telegram bot)') }]);
  kb.push([{ text: '🌐 Buka katalog', url: storeUrl(s, host) }]);
  return { text: t, kb: { inline_keyboard: kb.concat(navKb(s, 'g:' + g)) } };
}

const faqList = (s) => FAQ0.concat((s.faq || []).map((f) => ({ q: f.q, k: f.k || '', a: esc(f.a) })));
function vFaqList(s) { const F = faqList(s); return { text: '❓ <b>Tanya Jawab</b>\nPilih pertanyaan 👇', kb: { inline_keyboard: F.map((f, i) => [{ text: f.q.slice(0, 60), callback_data: 'q:' + i }]).concat(navKb(s, 'm')) } }; }
function vFaq(s, i) { const f = faqList(s)[i]; if (!f) return null; const a = typeof f.a === 'function' ? f.a(s) : f.a; return { text: '❓ <b>' + esc(f.q) + '</b>\n\n' + a, kb: { inline_keyboard: [[{ text: '💬 Tanya admin', url: wa(s, 'Halo Zero To One, saya mau tanya: ' + f.q + ' (dari Telegram bot)') }]].concat(navKb(s, 'f')) } }; }
function vOrder(s, host) {
  const p = s.payment || {};
  return { text: '🛒 <b>Cara order</b>\n\n1️⃣ Pilih produk di menu, lalu tekan <b>Pesan</b>. Chat WhatsApp admin terbuka dengan pesanan terisi otomatis.\n2️⃣ Admin konfirmasi stok dan total bayar.\n3️⃣ Bayar lewat QRIS' + ((p.accounts || []).length ? ' atau transfer (' + p.accounts.map((a) => esc(a.bank)).join(', ') + ')' : '') + '.\n4️⃣ Kirim <b>bukti pembayaran</b> ke admin.\n5️⃣ Akses/undangan dikirim 5–15 menit pada jam layanan.\n\nBisa juga pesan langsung di katalog.', kb: { inline_keyboard: [[{ text: '🌐 Pesan di katalog', url: storeUrl(s, host) }], [{ text: '💬 Chat Admin', url: wa(s, 'Halo Admin Zero To One, saya dari Telegram bot.') }]].concat(navKb(s, 'm')) } };
}

function route(s, prods, data, host, name) {
  const a = String(data || '').split(':');
  if (a[0] === 'g') return vGroup(s, prods, a[1]);
  if (a[0] === 'p') return vProduct(s, prods, a[1], +a[2], host);
  if (a[0] === 'f') return vFaqList(s);
  if (a[0] === 'q') return vFaq(s, +a[1]);
  if (a[0] === 'o') return vOrder(s, host);
  return vMenu(s, host, name);
}

async function show(chat, mid, v) {
  const b = { chat_id: chat, text: v.text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: v.kb };
  if (mid) { const r = await tg('editMessageText', Object.assign({}, b, { message_id: mid })); if (r && (r.ok || /not modified/i.test(r.description || ''))) return; }
  await tg('sendMessage', b);
}

function byText(s, txt) {
  const t = norm(txt), w = String(txt).toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 2);
  const F = faqList(s); let best = -1, sc = 0;
  F.forEach((f, i) => { const ks = String(f.k || '').toLowerCase().split(/\s+/).filter(Boolean); const n = ks.filter((k) => w.includes(k) || t.includes(norm(k)) && k.length > 3).length; if (n > sc) { sc = n; best = i; } });
  return sc ? best : -1;
}

module.exports = async (req, res) => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (!TOKEN() || !SECRET()) return L.send(res, 503, { error: 'env' });
  if (req.method === 'GET') {
    const q = String((req.query && req.query.setup) || '');
    if (!q || !eq(q, SECRET())) return L.send(res, 403, { error: 'forbidden' });
    const r1 = await tg('setWebhook', { url: 'https://' + host + '/api/telegram', secret_token: SECRET(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
    const r2 = await tg('setMyCommands', { commands: [{ command: 'start', description: 'Mulai / menu utama' }, { command: 'menu', description: 'Buka menu produk' }, { command: 'harga', description: 'Lihat daftar harga' }] });
    const r3 = await tg('setMyDescription', { description: 'Zero To One — akun premium AI, editing, dan hiburan. Lihat harga, tanya jawab, dan pesan langsung. Aktif 24 jam.' });
    return L.send(res, 200, { webhook: r1.ok === true, commands: r2.ok === true, description: r3.ok === true, url: 'https://' + host + '/api/telegram' });
  }
  if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
  if (!eq(req.headers['x-telegram-bot-api-secret-token'] || '', SECRET())) return L.send(res, 403, { error: 'forbidden' });
  try {
    const u = L.body(req) || {};
    const s = L.dbReady() ? await L.getSite() : null;
    const cq = u.callback_query, m = u.message;
    if (!cq && !(m && m.chat)) return L.send(res, 200, { ok: true });
    const chat = cq ? cq.message && cq.message.chat.id : m.chat.id, from = (cq || m).from || {};
    if (cq) await tg('answerCallbackQuery', { callback_query_id: cq.id });
    if (!chat) return L.send(res, 200, { ok: true });
    if (!s) { await tg('sendMessage', { chat_id: chat, text: 'Katalog belum siap, coba lagi sebentar ya kak 🙏' }); return L.send(res, 200, { ok: true }); }
    const prods = L.publicSite(s, []).products;
    let v;
    if (cq) v = route(s, prods, cq.data, host, from.first_name);
    else {
      const txt = String(m.text || '').trim();
      if (!txt || /^\/(start|menu|harga)\b/i.test(txt) || /^(menu|harga|katalog|halo|hai|hi|p|assalamualaikum)\b/i.test(txt)) v = vMenu(s, host, from.first_name);
      else { const i = byText(s, txt); v = i >= 0 ? vFaq(s, i) : null; if (!v) { v = vMenu(s, host, from.first_name); v.text = 'Maaf kak, aku belum paham pertanyaannya 🙏 Pilih lewat tombol di bawah, atau langsung chat admin ya.\n\n' + v.text; } }
    }
    await show(chat, cq && cq.message ? cq.message.message_id : 0, v || vMenu(s, host, from.first_name));
  } catch (e) { /* selalu 200 agar Telegram tidak mengulang kiriman */ }
  L.send(res, 200, { ok: true });
};
