'use strict';
// Mode admin lewat Telegram + pintu masuk semua fitur tambahan (reseller, siaran, follow-up).
const L = require('./_lib');
const U = require('./_tgu');
const R = require('./_tgr');
const B = require('./_tgb');
const { esc, rp, short, clean, num, stockVal, match } = U;
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && require('crypto').timingSafeEqual(x, y); };

const HELP = '🛠️ <b>Mode admin</b>\n\n<b>Vendor</b>: <code>raflex off</code> · <code>reborn on</code>\n<b>Stok</b>: <code>stok gemini pro 1b 10, capcut private 3</code>\n<code>semua gemini habis kecuali gemini pro 1b sisa 3</code>\n<code>isi semua stok 20</code> · <code>gemini habis</code>\n<code>/stokvendor raflex</code> (ditanya satu per satu)\n<b>Lihat</b>: <code>cek gemini</code> · <code>status</code>\n<b>Tampil</b>: <code>sembunyikan canva owner</code> · <code>tampilkan canva owner</code>\n<b>Ubah</b>: <code>harga capcut pro 1b jadi 28rb</code> (juga modal, rs, vip, nama, hari, catatan)\n<b>Produk</b>: <code>/tambah Nama | Kategori | hari | harga | modal | vendor | stok</code> · <code>hapus nama produk</code>\n<b>Kategori</b>: <code>kategori tambah Nama</code> · <code>kategori hapus Nama</code>\n<b>Pengaturan</b>: <code>set contact.wa 6285...</code> · <code>lihat contact</code>\n<b>Pesanan</b>: <code>pesanan</code> · tombol Selesai/Batal di notifikasi\n<b>Reseller</b>: <code>reseller</code> · <code>reseller menunggu</code> · <code>reseller R001</code> · <code>tier R001 vip</code> · <code>saldo R001 +50000 catatan</code> · <code>blokir R001</code> · <code>kirim R001 teks</code> · <code>kode</code> · <code>atur</code>\n<b>Promo/siaran</b>: <code>promo teks | sampai 25/12</code> · <code>promo off</code> · <code>siaran teks</code> · <code>jalankan</code> (follow-up harian sekarang)\n<b>Lain</b>: <code>batasstok 3</code> · <code>riwayat</code> · <code>urungkan</code> · <code>keluar</code>\n\nSemua perubahan ditampilkan dulu, balas <b>ya</b> untuk menjalankan atau <b>batal</b>.';
const SETOK = /^(brand|contact|payment|social|bot|trust|show)\.[A-Za-z0-9_.]{1,60}$/;

/* ---------- aksi: pratinjau dan eksekusi ---------- */
const pn = (s, id) => { const p = (s.products || []).find((x) => x.id === id); return p ? short(p.name, 46) : id; };
function describe(s, acts) {
  const out = [];
  acts.forEach((a) => {
    if (a.k === 'vendor') { const n = (s.products || []).filter((p) => L.vk(p.vendor) === a.v).length; out.push('• Vendor <b>' + esc(a.v) + '</b> → <b>' + (a.on ? 'ON' : 'OFF') + '</b> (' + n + ' produk ' + (a.on ? 'tampil lagi' : 'ikut tersembunyi/habis') + ')'); }
    if (a.k === 'stock') a.items.forEach(([id, v]) => { const p = s.products.find((x) => x.id === id); out.push('• ' + esc(pn(s, id)) + ': ' + (p && typeof p.stock === 'number' ? p.stock : '∞') + ' → <b>' + (v === null ? '∞' : v) + '</b>'); });
    if (a.k === 'hide') a.ids.forEach((id) => out.push('• ' + esc(pn(s, id)) + ' → <b>' + (a.val ? 'disembunyikan' : 'ditampilkan') + '</b>'));
    if (a.k === 'field') a.ids.forEach((id) => { const p = s.products.find((x) => x.id === id); out.push('• ' + esc(pn(s, id)) + ': ' + a.f + ' ' + esc(p ? String(p[a.f]) : '') + ' → <b>' + esc(String(a.val)) + '</b>'); });
    if (a.k === 'add') out.push('• Tambah produk: <b>' + esc(a.p.name) + '</b> · ' + esc(a.p.cat) + ' · ' + a.p.days + ' hari · ' + rp(a.p.price) + ' · vendor ' + esc(a.p.vendor || '-') + ' · stok ' + (a.p.stock === null ? '∞' : a.p.stock));
    if (a.k === 'del') a.ids.forEach((id) => out.push('• 🗑 HAPUS: ' + esc(pn(s, id))));
    if (a.k === 'cat+') out.push('• Tambah kategori <b>' + esc(a.name) + '</b>');
    if (a.k === 'cat-') out.push('• Hapus kategori <b>' + esc(a.name) + '</b> (kosong)');
    if (a.k === 'order') a.items.forEach((x) => out.push('• Pesanan ' + esc(x.label) + ' → <b>' + (a.op === 'hapus' ? '🗑 DIHAPUS' : a.op === 'selesai' ? 'selesai' : 'dibatalkan') + '</b>'));
    if (a.k === 'set') out.push('• Pengaturan <code>' + esc(a.path) + '</code> → <b>' + esc(String(a.val)) + '</b>');
  });
  return out;
}
function apply(s, acts) {
  let n = 0;
  acts.forEach((a) => {
    const P = (id) => s.products.find((x) => x.id === id);
    if (a.k === 'vendor') { s.vendorOn = s.vendorOn || {}; s.vendorOn[a.v] = !!a.on; n++; }
    if (a.k === 'stock') a.items.forEach(([id, v]) => { const p = P(id); if (p) { p.stock = v; n++; } });
    if (a.k === 'hide') a.ids.forEach((id) => { const p = P(id); if (p) { p.hidden = !!a.val; n++; } });
    if (a.k === 'field') a.ids.forEach((id) => { const p = P(id); if (p) { p[a.f] = a.val; n++; } });
    if (a.k === 'add') {
      const mx = s.products.reduce((m, p) => { const x = /^t(\d+)$/.exec(p.id); return x ? Math.max(m, +x[1]) : m; }, 0);
      if (!(s.cats || []).some((c) => c.name.toLowerCase() === a.p.cat.toLowerCase())) { s.cats = s.cats || []; s.cats.push({ name: a.p.cat, icon: 'chat', c1: '#F97316', c2: '#0C0C0D' }); }
      s.products.push(Object.assign({ id: 't' + String(mx + 1).padStart(3, '0') }, a.p)); n++;
    }
    if (a.k === 'del') { const set = new Set(a.ids); const b = s.products.length; s.products = s.products.filter((p) => !set.has(p.id)); n += b - s.products.length; }
    if (a.k === 'cat+') { if (!(s.cats || []).some((c) => c.name.toLowerCase() === a.name.toLowerCase())) { s.cats.push({ name: a.name, icon: 'chat', c1: '#F97316', c2: '#0C0C0D' }); n++; } }
    if (a.k === 'cat-') { s.cats = (s.cats || []).filter((c) => c.name.toLowerCase() !== a.name.toLowerCase()); n++; }
    if (a.k === 'set') { const ks = a.path.split('.'); let o = s; for (let i = 0; i < ks.length - 1; i++) { if (/^(__proto__|constructor|prototype)$/.test(ks[i])) return; if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = a.val; n++; }
  });
  return n;
}

/* ---------- membaca perintah ---------- */
const prodLine = (p, s) => '• ' + esc(short(p.name, 46)) + ' · ' + rp(p.price) + ' · stok <b>' + (typeof p.stock === 'number' ? p.stock : '∞') + '</b>' + (p.hidden ? ' · 🙈' : '') + (L.vk(p.vendor) && (s.vendorOn || {})[L.vk(p.vendor)] === false ? ' · vendor OFF' : '');
function view(s, q) {
  const r = match(s.products, q); if (!r.length) return 'Tidak ada produk yang cocok dengan "' + esc(q) + '".';
  return '🔎 <b>' + r.length + ' produk</b> cocok dengan "' + esc(q) + '"\n' + r.slice(0, 30).map((p) => prodLine(p, s)).join('\n') + (r.length > 30 ? '\n…dan ' + (r.length - 30) + ' lainnya' : '');
}
function parseAdmin(s, txt) {
  const raw = txt.trim().replace(/^\/(?=\w)/, '').replace(/@\w+bot\b/i, '').trim(), low = raw.toLowerCase().replace(/\s+/g, ' '), P = s.products || []; let m;
  const vs = U.vendors(s), fail = (e) => ({ err: e });
  // vendor ON/OFF
  m = /^(?:vendor )?([a-z0-9]+) (on|off|aktif|nonaktif|nyala|mati)$/.exec(low); let vv = null, on = null;
  if (m && vs.includes(m[1])) { vv = m[1]; on = /^(on|aktif|nyala)$/.test(m[2]); }
  m = /^(matikan|nonaktifkan|nyalakan|aktifkan|hidupkan) (?:vendor )?([a-z0-9]+)$/.exec(low); if (m && vs.includes(m[2])) { vv = m[2]; on = /^(nyalakan|aktifkan|hidupkan)$/.test(m[1]); }
  if (vv) return { acts: [{ k: 'vendor', v: vv, on }], label: 'vendor ' + vv + (on ? ' on' : ' off') };
  // semua X habis kecuali Y [sisa N]
  m = /^semua (.+?) (habis|kosong)(?: kecuali (.+?)(?: (?:sisa|stok|jadi)?\s?(\d+))?)?$/.exec(low.replace(/,/g, ' '));
  if (m) {
    const main = match(P, m[1]); if (!main.length) return fail('Tidak ada produk cocok dengan "' + m[1] + '".');
    const exc = m[3] ? match(P, m[3]) : []; if (m[3] && !exc.length) return fail('Pengecualian "' + m[3] + '" tidak cocok dengan produk mana pun.');
    const ex = new Set(exc.map((p) => p.id)), items = main.filter((p) => !ex.has(p.id)).map((p) => [p.id, 0]);
    if (m[4] !== undefined) exc.forEach((p) => items.push([p.id, +m[4]]));
    return { acts: [{ k: 'stock', items }], label: 'stok semua ' + m[1] + ' habis' + (m[3] ? ' kecuali ' + m[3] : '') };
  }
  // isi semua stok N
  m = /^(?:isi )?semua stok (\d+)$/.exec(low); if (m) return { acts: [{ k: 'stock', items: P.map((p) => [p.id, +m[1]]) }], label: 'isi semua stok ' + m[1] };
  m = /^kosongkan semua stok$/.exec(low); if (m) return { acts: [{ k: 'stock', items: P.map((p) => [p.id, 0]) }], label: 'kosongkan semua stok' };
  // stok batch / lihat
  m = /^(?:stok|stock) (.+)$/.exec(raw.toLowerCase().replace(/[ \t]+/g, ' '));
  const single = /^(.+?) (?:sisa |stok |jadi |= ?)?(\d+|habis|kosong|unlimited|tanpa batas|tak terbatas)$/;
  let parts = null;
  if (m) parts = m[1].split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  else if ((m = /^(.+?) (?:sisa|stok) (\d+|habis|kosong)$/.exec(low)) || (m = /^(.+?) (habis|kosong)$/.exec(low))) parts = [m[0].replace(/ (sisa|stok) /, ' ')];
  if (parts) {
    const items = [], bad = [];
    for (const part of parts) { const mm = single.exec(part); if (!mm) { bad.push(part); continue; } const ids = match(P, mm[1]); if (!ids.length) { bad.push('"' + mm[1] + '" tidak ketemu'); continue; } const v = stockVal(mm[2]); ids.forEach((p) => items.push([p.id, v])); }
    if (!bad.length) { const seen = new Map(); items.forEach(([id, v]) => seen.set(id, v)); return { acts: [{ k: 'stock', items: Array.from(seen.entries()) }], label: 'stok ' + parts.join(', ') }; }
    if (parts.length === 1 && !single.test(parts[0])) return { view: view(s, parts[0]) };
    return fail('Tidak bisa dibaca: ' + bad.join('; ') + '. Contoh: stok gemini pro 1b 10, capcut private 3');
  }
  if ((m = /^(?:cek|lihat|cari) (.+)$/.exec(low)) && !SETOK.test(m[1]) && !/^(contact|brand|payment|social|bot|trust|show)$/.test(m[1])) return { view: view(s, m[1]) };
  // tampil / sembunyi
  if ((m = /^(sembunyikan|sembunyi|hide|tampilkan|munculkan|show) (.+)$/.exec(low))) { const r = match(P, m[2]); if (!r.length) return fail('Tidak ada produk cocok dengan "' + m[2] + '".'); const hide = /^(sembunyi|hide)/.test(m[1]); return { acts: [{ k: 'hide', ids: r.map((p) => p.id), val: hide }], label: m[1] + ' ' + m[2] }; }
  // ubah field
  if ((m = /^(harga|modal|rs|reseller|vip|nama|hari|catatan) (.+?) (?:jadi|=|->|menjadi) (.+)$/.exec(raw.replace(/\s+/g, ' ')))) {
    const key = m[1].toLowerCase(), f = { harga: 'price', modal: 'modal', rs: 'rs', reseller: 'rs', vip: 'vip', nama: 'name', hari: 'days', catatan: 'note' }[key];
    const r = match(P, m[2]); if (!r.length) return fail('Tidak ada produk cocok dengan "' + m[2] + '".');
    let val = m[3].trim(); if (f === 'name' || f === 'note') { if (r.length > 1 && f === 'name') return fail('Nama hanya bisa diubah untuk 1 produk, sedangkan ada ' + r.length + ' yang cocok. Persempit nama produknya.'); val = val.slice(0, 160); } else { val = num(val); if (!(val >= 0) || val > 100000000) return fail('Angka tidak valid.'); if (f === 'days' && !(val >= 1 && val <= 3660)) return fail('Hari tidak valid.'); }
    return { acts: [{ k: 'field', ids: r.map((p) => p.id), f, val }], label: 'ubah ' + f + ' ' + m[2] };
  }
  // tambah produk
  if ((m = /^tambah\s+(.+\|.+)$/i.exec(raw))) {
    const a = m[1].split('|').map((x) => x.trim()); if (a.length < 5) return fail('Format: /tambah Nama | Kategori | hari | harga | modal | vendor | stok');
    const days = num(a[2]), price = num(a[3]), modal = num(a[4]); if (!a[0] || !a[1] || !(days >= 1) || !(price >= 0) || !(modal >= 0)) return fail('Data belum valid (hari/harga/modal harus angka).');
    const st = a[6] !== undefined && a[6] !== '' ? stockVal(a[6]) : null; if (st === undefined) return fail('Stok harus angka.');
    return { acts: [{ k: 'add', p: { cat: a[1].slice(0, 60), name: a[0].slice(0, 160), days, vendor: (a[5] || '').slice(0, 40), modal, rs: 0, vip: 0, auto: false, price, stock: st, hidden: false, note: '', group: '' } }], label: 'tambah ' + a[0] };
  }
  if ((m = /^hapus (?!kategori)(.+)$/.exec(low))) { const r = match(P, m[1]); if (!r.length) return fail('Tidak ada produk cocok dengan "' + m[1] + '".'); if (r.length > 10) return fail(r.length + ' produk cocok, terlalu banyak untuk dihapus sekaligus. Persempit nama.'); return { acts: [{ k: 'del', ids: r.map((p) => p.id) }], label: 'hapus ' + m[1], word: 'HAPUS' }; }
  if ((m = /^kategori (tambah|hapus) (.+)$/.exec(raw.replace(/\s+/g, ' ')))) {
    const nm = m[2].trim().slice(0, 60); if (m[1].toLowerCase() === 'tambah') return { acts: [{ k: 'cat+', name: nm }], label: 'kategori tambah ' + nm };
    const used = P.filter((p) => p.cat.toLowerCase() === nm.toLowerCase()).length; if (used) return fail('Kategori itu masih berisi ' + used + ' produk. Pindahkan/hapus produknya dulu.');
    if (!(s.cats || []).some((c) => c.name.toLowerCase() === nm.toLowerCase())) return fail('Kategori tidak ditemukan.'); return { acts: [{ k: 'cat-', name: nm }], label: 'kategori hapus ' + nm };
  }
  if ((m = /^set (\S+) (.+)$/.exec(raw))) { if (!SETOK.test(m[1])) return fail('Path hanya boleh diawali brand, contact, payment, social, bot, trust, atau show. Contoh: set contact.wa 6285152418663'); let v = m[2].trim(); if (/^(true|false)$/i.test(v)) v = v.toLowerCase() === 'true'; else if (/^\d{1,9}$/.test(v) && !/(wa|no|phone|hp)$/i.test(m[1])) v = +v; else v = v.slice(0, 300); return { acts: [{ k: 'set', path: m[1], val: v }], label: 'set ' + m[1] }; }
  if ((m = /^lihat ([a-z]+)$/.exec(low)) && /^(brand|contact|payment|social|bot|trust|show)$/.test(m[1])) return { view: '<b>' + m[1] + '</b>\n<pre>' + esc(JSON.stringify(s[m[1]] || {}, null, 1).replace(/"qrisImage":.*\n?/, '').slice(0, 1800)) + '</pre>' };
  return null;
}

/* ---------- AI: asisten admin yang mengerti kalimat bebas ---------- */
async function pendingOrders() {
  const ids = (await L.cmd('ZREVRANGE', 'zto:ord', 0, 79)) || [];
  return ids.length ? (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).map((v) => JSON.parse(v)).filter((o) => o.status === 'menunggu') : [];
}
function stockSummary(s) {
  const by = {}; s.products.forEach((p) => { const c = by[p.cat] || (by[p.cat] = { n: 0, out: 0, lim: 0, vend: new Set() }); c.n++; if (p.stock === 0) c.out++; else if (typeof p.stock === 'number') c.lim++; });
  const rows = Object.keys(by).map((k) => '• <b>' + esc(k) + '</b>: ' + (by[k].n - by[k].out) + ' tersedia' + (by[k].out ? ', <b>' + by[k].out + ' habis</b>' : '') + (by[k].lim ? ' (' + by[k].lim + ' bertanda jumlah)' : ''));
  const limited = s.products.filter((p) => typeof p.stock === 'number' && p.stock > 0).slice(0, 25).map((p) => '   – ' + esc(short(p.name, 42)) + ': <b>' + p.stock + '</b>');
  const off = U.vendors(s).filter((v) => (s.vendorOn || {})[v] === false);
  return '📦 <b>Ringkasan stok</b>' + (off.length ? '\n🔴 Vendor OFF: ' + off.join(', ') : '') + '\n' + rows.join('\n') + (limited.length ? '\n\n<b>Yang stoknya berupa angka:</b>\n' + limited.join('\n') : '\n\nSemua yang tersedia bersifat tak terbatas (∞).') + '\n\nMau diubah? Bilang saja, misalnya <i>"gemini habis semua"</i>.';
}
async function aiAdmin(H, s, text) {
  const key = process.env.GEMINI_API_KEY; if (!key) return null;
  if (!(await L.rate('rl:tgadmai:' + new Date().toISOString().slice(0, 10), 300, 90000))) return null;
  const prods = s.products.map((p) => p.id + '|' + short(p.name, 44) + '|' + L.vk(p.vendor) + '|' + (typeof p.stock === 'number' ? p.stock : 'inf') + '|' + p.price + (p.hidden ? '|hidden' : '')).join('\n').slice(0, 20000);
  const po = (await pendingOrders()).slice(0, 25), pol = po.map((o) => o.id + '|' + short(o.prodName, 30) + '|' + o.nama + '|' + o.total + (o.src === 'reseller' ? '|reseller' : '')).join('\n');
  const hist = ((await L.cmd('LRANGE', 'tg:hist', 0, 5)) || []).map((x) => JSON.parse(x)).reverse();
  const sys = 'Kamu adalah asisten admin pribadi untuk owner toko akun premium "Zero To One". Gaya bicara: santai, hangat, singkat (maks 3 kalimat), panggil "bos". Kamu mengerti bahasa sehari-hari dan typo. ' +
    'Tugasmu: (1) menjawab pertanyaan tentang stok, produk, vendor, pesanan HANYA dari DATA di bawah, jangan mengarang; (2) menyusun aksi perubahan. Semua aksi akan otomatis ditampilkan sebagai pratinjau dan hanya jalan setelah owner membalas "ya", jadi cukup susun aksinya tanpa meminta konfirmasi lagi. ' +
    'Jika permintaan ambigu atau produk yang dimaksud tidak jelas, tanyakan balik di "say" dan kosongkan acts. Jika owner hanya ngobrol, balas ramah di "say". ' +
    'Balas HANYA JSON: {"say":"teks","summary":false,"view":"","acts":[]}. Isi "summary":true bila owner minta gambaran/cek semua stok. Isi "view" dengan kata kunci produk bila owner ingin melihat daftar produk tertentu. ' +
    'Jenis aksi: {"k":"vendor","v":"raflex","on":false} ; {"k":"stock","items":[["id",angka_atau_null]]} (habis=0, tak terbatas=null) ; {"k":"hide","ids":["id"],"val":true} ; {"k":"field","ids":["id"],"f":"price|modal|rs|vip|days","val":angka} ; {"k":"order","ids":["id pesanan"],"op":"selesai|batal|hapus"}. ' +
    'Pakai HANYA id dari DATA. Vendor yang ada: ' + U.vendors(s).map((v) => v + '(' + ((s.vendorOn || {})[v] === false ? 'OFF' : 'ON') + ')').join(',') + '.\n\nPRODUK (id|nama|vendor|stok|harga):\n' + prods + '\n\nPESANAN MENUNGGU (id|produk|nama|total):\n' + (pol || '(tidak ada)');
  const contents = []; hist.forEach((h) => { contents.push({ role: 'user', parts: [{ text: h.u }] }); contents.push({ role: 'model', parts: [{ text: h.a }] }); }); contents.push({ role: 'user', parts: [{ text: String(text).slice(0, 500) }] });
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 15000);
  try {
    const j = await H.gem(key, { systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.2, maxOutputTokens: 4000, responseMimeType: 'application/json' } }, ac.signal);
    const raw = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map((p) => p.text || '').join('');
    const o = JSON.parse(String(raw || '').replace(/^```json|```$/g, '')), ids = new Set(s.products.map((p) => p.id)), vs = U.vendors(s), oid = new Map(po.map((x) => [x.id, x])), acts = [];
    (Array.isArray(o.acts) ? o.acts : []).slice(0, 10).forEach((a) => {
      if (a.k === 'vendor' && vs.includes(a.v) && typeof a.on === 'boolean') acts.push({ k: 'vendor', v: a.v, on: a.on });
      else if (a.k === 'stock' && Array.isArray(a.items)) { const it = a.items.filter((x) => Array.isArray(x) && ids.has(x[0]) && (x[1] === null || (Number.isInteger(x[1]) && x[1] >= 0 && x[1] < 100000))); if (it.length) acts.push({ k: 'stock', items: it.slice(0, 300) }); }
      else if (a.k === 'hide' && Array.isArray(a.ids) && typeof a.val === 'boolean') { const x = a.ids.filter((i) => ids.has(i)); if (x.length) acts.push({ k: 'hide', ids: x, val: a.val }); }
      else if (a.k === 'field' && /^(price|modal|rs|vip|days)$/.test(a.f) && Array.isArray(a.ids) && Number.isFinite(a.val) && a.val >= 0) { const x = a.ids.filter((i) => ids.has(i)); if (x.length) acts.push({ k: 'field', ids: x, f: a.f, val: Math.round(a.val) }); }
      else if (a.k === 'order' && /^(selesai|batal|hapus)$/.test(a.op) && Array.isArray(a.ids)) { const it = a.ids.filter((i) => oid.has(i)).map((i) => { const x = oid.get(i); return { id: i, label: '#' + i + ' ' + short(x.prodName, 28) + ' · ' + x.nama, src: x.src }; }); if (it.length) acts.push({ k: 'order', op: a.op, items: it }); }
    });
    const say = String(o.say || '').trim().slice(0, 600);
    await L.cmd('LPUSH', 'tg:hist', JSON.stringify({ u: String(text).slice(0, 300), a: (say || 'ok') + (acts.length ? ' [pratinjau ditampilkan]' : '') })); await L.cmd('LTRIM', 'tg:hist', 0, 5);
    return { say, summary: o.summary === true, view: String(o.view || '').slice(0, 80), acts };
  } catch (e) { return null; } finally { clearTimeout(to); }
}

/* ---------- eksekusi dengan konfirmasi ---------- */
async function propose(c, p) {
  const { H, chat, s } = c;
  if (p.err) return H.send(chat, '⚠️ ' + esc(p.err));
  if (p.view) return H.send(chat, p.view);
  const lines = describe(s, p.acts);
  if (!lines.length) return H.send(chat, 'Tidak ada yang berubah.');
  await L.cmd('SET', 'tg:pend', JSON.stringify({ acts: p.acts, label: p.label, word: p.word || '' }), 'EX', 900);
  await H.send(chat, '📝 <b>Pratinjau</b> (' + lines.length + ' perubahan)\n' + lines.slice(0, 25).join('\n') + (lines.length > 25 ? '\n…dan ' + (lines.length - 25) + ' lainnya' : '') + '\n\n' + (p.word ? 'Ketik <b>' + p.word + '</b> untuk menghapus permanen, atau <b>batal</b>.' : 'Balas <b>ya</b> untuk menjalankan, atau <b>batal</b>.'));
}
async function bulkOrder(H, id, op) {
  if (op === 'hapus') { const tt = await L.cmd('GET', 'ord:' + id); if (!tt) return 0; const o = JSON.parse(tt); if (o.src === 'reseller' || o.stockApplied) { const r = await U.orderSet(id, 'batal'); if (r.o && r.o.src === 'reseller') await R.refund(H, r.o); } await L.cmd('DEL', 'ord:' + id); await L.cmd('ZREM', 'zto:ord', id); return 1; }
  const r = await U.orderSet(id, op === 'selesai' ? 'selesai' : 'batal'); if (r.err) return 0;
  if (op === 'batal' && r.o.src === 'reseller') await R.refund(H, r.o);
  return 1;
}
async function runPending(c, said) {
  const { H, chat } = c; const t = await L.cmd('GET', 'tg:pend'); if (!t) { await H.send(chat, 'Tidak ada perubahan yang menunggu.'); return; }
  const p = JSON.parse(t);
  if (p.word && said !== p.word) { await H.send(chat, 'Untuk menghapus, ketik persis <b>' + p.word + '</b>, atau <b>batal</b>.'); return; }
  await L.cmd('DEL', 'tg:pend');
  const siteActs = p.acts.filter((a) => a.k !== 'order'), ordActs = p.acts.filter((a) => a.k === 'order');
  let msg = '';
  if (siteActs.length) { const r = await U.saveSite((site) => apply(site, siteActs), 'admin bot: ' + p.label); msg += '✅ <b>' + r.out + '</b> perubahan toko disimpan, katalog dan bot langsung memakai data baru.\nSalah? ketik <code>urungkan</code>.'; U.lowCheck(H, r.site); }
  if (ordActs.length) { let n = 0; for (const a of ordActs) for (const x of a.items) { n += await bulkOrder(H, x.id, a.op); } msg += (msg ? '\n' : '') + '✅ <b>' + n + '</b> pesanan diproses.'; await U.log('admin bot pesanan: ' + p.label); }
  await H.send(chat, msg || 'Tidak ada yang berubah.');
}

/* ---------- stok terpandu ---------- */
async function wizStart(c, q) {
  const { H, chat, s } = c; q = String(q || '').trim().toLowerCase();
  if (!q) { await H.send(chat, 'Pilih vendor: ' + U.vendors(s).map((v) => '<code>/stokvendor ' + v + '</code>').join(' · ') + '\nAtau sebut produk, misalnya <code>/stokvendor gemini</code>.'); return; }
  let ids = s.products.filter((p) => L.vk(p.vendor) === q); if (!ids.length) ids = match(s.products, q);
  if (!ids.length) { await H.send(chat, 'Tidak ada produk untuk "' + esc(q) + '".'); return; }
  const w = { ids: ids.map((p) => p.id), i: 0, ch: [], q };
  await L.cmd('SET', 'tg:wiz', JSON.stringify(w), 'EX', 7200);
  await H.send(chat, '📦 <b>Stok terpandu</b> · ' + ids.length + ' produk\nBalas <b>angka</b> = stok baru · <b>0</b> = habis · <b>-</b> = lewati · <b>tak</b> = tak terbatas · <b>kembali</b> · <b>selesai</b> = tinjau perubahan.');
  await wizAsk(c, w);
}
async function wizAsk(c, w) {
  const { H, chat, s } = c; if (w.i >= w.ids.length) return wizFinish(c, w);
  const p = s.products.find((x) => x.id === w.ids[w.i]);
  await H.send(chat, '(' + (w.i + 1) + '/' + w.ids.length + ') <b>' + esc(short(p.name, 56)) + '</b>\nStok sekarang: <b>' + (typeof p.stock === 'number' ? p.stock : '∞') + '</b>' + (p.hidden ? ' · 🙈' : ''));
}
async function wizFinish(c, w) {
  const { H, chat, s } = c; await L.cmd('DEL', 'tg:wiz');
  if (!w.ch.length) { await H.send(chat, 'Tidak ada perubahan stok.'); return; }
  await propose(c, { acts: [{ k: 'stock', items: w.ch }], label: 'stok terpandu ' + w.q });
}
async function wizText(c, w, txt) {
  const { H, chat } = c; const t = txt.trim().toLowerCase();
  if (t === 'selesai' || t === 'stop' || t === 'cukup') { await wizFinish(c, w); return true; }
  if (t === 'kembali') { w.i = Math.max(0, w.i - 1); w.ch = w.ch.filter((x) => x[0] !== w.ids[w.i]); await L.cmd('SET', 'tg:wiz', JSON.stringify(w), 'EX', 7200); await wizAsk(c, w); return true; }
  if (t === '-' || t === 'skip' || t === 'lewati') { w.i++; }
  else if (t === 'tak') { w.ch.push([w.ids[w.i], null]); w.i++; }
  else { const v = stockVal(t); if (v === undefined || v === null) { await H.send(chat, 'Balas angka, 0, -, tak, kembali, atau selesai ya.'); return true; } w.ch.push([w.ids[w.i], v]); w.i++; }
  if (w.i >= w.ids.length) { await wizFinish(c, w); return true; }
  await L.cmd('SET', 'tg:wiz', JSON.stringify(w), 'EX', 7200); await wizAsk(c, w); return true;
}

/* ---------- ringkasan & pesanan ---------- */
async function status(c) {
  const { H, chat, s } = c; const P = s.products, vs = U.vendors(s), thr = await U.lowThr();
  const out = P.filter((p) => p.stock === 0).length, low = P.filter((p) => typeof p.stock === 'number' && p.stock > 0 && p.stock <= thr).length, hid = P.filter((p) => p.hidden).length;
  const ids = (await L.cmd('ZREVRANGE', 'zto:ord', 0, 79)) || []; let pend = 0;
  if (ids.length) (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).forEach((v) => { try { if (JSON.parse(v).status === 'menunggu') pend++; } catch (e) { /* abaikan */ } });
  const bc = await L.cmd('GET', 'tg:bc'), users = await B.allUsers(), promo = await B.getPromo();
  await H.send(chat, '📊 <b>Status toko</b> (rev ' + (s.rev || 0) + ')\n• Vendor: ' + vs.map((v) => v + ' ' + ((s.vendorOn || {})[v] === false ? '🔴OFF' : '🟢ON')).join(' · ') + '\n• Produk: ' + P.length + ' · stok habis ' + out + ' · menipis(≤' + thr + ') ' + low + ' · tersembunyi ' + hid + '\n• Pesanan menunggu: <b>' + pend + '</b>\n• Pengguna bot: ' + users.length + ' (aktif menerima: ' + users.filter(([, u]) => !u.optout && !u.blocked).length + ')\n• Promo aktif: ' + (promo ? esc(promo.text) : 'tidak ada') + (bc ? '\n• Siaran tertunda: ' + JSON.parse(bc).left.length + ' penerima (ketik <code>lanjutsiaran</code>)' : ''));
}
async function orders(c) {
  const { H, chat } = c; const ids = (await L.cmd('ZREVRANGE', 'zto:ord', 0, 39)) || []; const list = ids.length ? (await L.cmd('MGET', ...ids.map((i) => 'ord:' + i))).filter(Boolean).map((v) => JSON.parse(v)).filter((o) => o.status === 'menunggu').slice(0, 8) : [];
  if (!list.length) { await H.send(chat, 'Tidak ada pesanan yang menunggu 🎉'); return; }
  for (const o of list) await H.send(chat, '🛒 #' + o.id + ' · ' + U.wib(o.ts).slice(5) + '\n' + esc(clean(o.prodName)) + (o.qty > 1 ? ' × ' + o.qty : '') + ' · ' + rp(o.total) + '\n' + esc(o.nama) + ' · ' + esc(o.wa || '') + (o.src === 'reseller' ? ' · reseller ' + o.rid : ''), { inline_keyboard: [[{ text: '✅ Selesai', callback_data: 'ao:s:' + o.id }, { text: '❌ Batal', callback_data: 'ao:b:' + o.id }]] });
}

/* ---------- pintu masuk ---------- */
async function ownerText(c, txt, isOwner) {
  const { H, chat } = c; const low = txt.toLowerCase().replace(/^\/(?=\w)/, '').replace(/@\w+bot\b/, '').trim();
  let m;
  if (/^admin\b/.test(low)) {
    if (!isOwner) return false;
    const code = process.env.TELEGRAM_ADMIN_CODE || '';
    if (code.length < 8) { await H.send(chat, 'Kode admin belum diatur di server (TELEGRAM_ADMIN_CODE, minimal 8 karakter).'); return true; }
    if (!(await L.rate('rl:tgadm:' + chat, 5, 3600))) { await H.send(chat, 'Terlalu banyak percobaan. Coba lagi 1 jam lagi.'); return true; }
    const given = txt.replace(/^\/?admin\s*/i, '');
    if (c.m && c.m.message_id) H.tg('deleteMessage', { chat_id: chat, message_id: c.m.message_id });
    if (!given || !eq(given, code)) { await H.send(chat, 'Kode salah.'); return true; }
    await L.cmd('SET', 'tg:adm', String(chat)); await U.log('masuk mode admin');
    await H.send(chat, '🔓 <b>Mode admin aktif.</b> Tetap aktif sampai kamu ketik <code>keluar</code>.\nKetik <code>bantuan</code> untuk daftar perintah.', { keyboard: [[{ text: 'status' }, { text: 'pesanan' }], [{ text: 'bantuan' }, { text: 'keluar' }]], resize_keyboard: true }); return true;
  }
  if (!isOwner || String((await L.cmd('GET', 'tg:adm')) || '') !== String(chat)) return false;
  c.admin = true;
  if (/^(keluar|\/keluar|logout)$/.test(low)) { await L.cmd('DEL', 'tg:adm'); await L.cmd('DEL', 'tg:pend'); await L.cmd('DEL', 'tg:wiz'); await L.cmd('DEL', 'tg:hist'); await H.send(chat, '🔒 Keluar dari mode admin. Sampai jumpa, bos!', { remove_keyboard: true }); return true; }
  if (/^(bantuan|help|menu admin)$/.test(low)) { await H.send(chat, HELP); return true; }
  const wz = await L.cmd('GET', 'tg:wiz'); if (wz && !/^\/(?!stokvendor)/.test(txt)) { return wizText(c, JSON.parse(wz), txt); }
  if (/^(ya|y|ok|oke|lanjut|gas|setuju)$/.test(low)) { await runPending(c, ''); return true; }
  if (txt.trim() === 'HAPUS') { await runPending(c, 'HAPUS'); return true; }
  if (/^(batal|cancel|tidak)$/.test(low)) { await L.cmd('DEL', 'tg:pend'); await L.cmd('DEL', 'tg:wiz'); await H.send(chat, 'Dibatalkan, tidak ada yang diubah.'); return true; }
  if (/^status$/.test(low)) { await status(c); return true; }
  if (/^(?:coba |tolong |kasih |cek |lihat |update )*(?:semua |seluruh )?stok(?: semua| yang ada| saat ini| sekarang)?(?: ya| dong| bung| bos)?$/.test(low)) { await H.send(chat, stockSummary(c.s)); return true; }
  if (/^pesanan$/.test(low)) { await orders(c); return true; }
  if (/^riwayat$/.test(low)) { const l = (await L.cmd('LRANGE', 'tg:log', 0, 14)) || []; await H.send(chat, '🕘 <b>Riwayat perubahan</b>\n' + (l.map((x) => '• ' + esc(x)).join('\n') || '—')); return true; }
  if (/^urungkan$/.test(low)) { const t = await L.cmd('LPOP', 'tg:undo'); if (!t) { await H.send(chat, 'Tidak ada yang bisa diurungkan.'); return true; } const snap = JSON.parse(t), cur = await L.getSite(); const ns = L.fill(L.cleanSite(snap)); ns.rev = cur.rev; await L.putSite(ns); await U.log('urungkan'); await H.send(chat, '↩️ Dikembalikan ke kondisi sebelum perubahan terakhir. (Perubahan panel admin di antaranya ikut kembali.)'); return true; }
  if ((m = /^batasstok(?: (\d+))?$/.exec(low))) { if (m[1] === undefined) { await H.send(chat, 'Batas stok menipis sekarang: ≤' + (await U.lowThr()) + '. Ubah: <code>batasstok 3</code> (0 = matikan).'); return true; } await L.cmd('SET', 'tg:low', m[1]); await H.send(chat, '✅ Batas stok menipis: ≤' + m[1]); return true; }
  if ((m = /^stokvendor(?: (.+))?$/.exec(low))) { await wizStart(c, m[1]); return true; }
  if ((m = /^selesai (zto-\d{6}-[0-9a-f]{6})$/.exec(low))) { await orderCb(c, 's', m[1].toUpperCase()); return true; }
  if ((m = /^batalpesanan (zto-\d{6}-[0-9a-f]{6})$/.exec(low))) { await orderCb(c, 'b', m[1].toUpperCase()); return true; }
  if ((m = /^promo(?: (.+))?$/.exec(txt.replace(/^\//, '').trim().replace(/\s+/g, ' ')))) {
    const v = m[1] || ''; if (!v) { const p = await B.getPromo(); await H.send(chat, p ? '🏷️ Promo aktif: ' + esc(p.text) + (p.until ? ' (sampai ' + U.wib(p.until).slice(0, 10) + ')' : '') : 'Tidak ada promo aktif. Atur: <code>promo Diskon Canva Rp5rb | sampai 25/12</code>'); return true; }
    if (/^off$/i.test(v)) { await L.cmd('DEL', 'tg:promo'); await H.send(chat, '✅ Promo dimatikan.'); return true; }
    const pm = /^(.+?)(?:\s*\|\s*sampai\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?)?$/i.exec(v); let until = 0;
    if (pm[2]) { const y = pm[4] ? (+pm[4] < 100 ? 2000 + +pm[4] : +pm[4]) : new Date().getUTCFullYear(); until = Date.UTC(y, +pm[3] - 1, +pm[2], 16, 59, 59); }
    await L.cmd('SET', 'tg:promo', JSON.stringify({ text: pm[1].trim().slice(0, 200), until })); await U.log('promo ' + pm[1].slice(0, 60)); await H.send(chat, '✅ Promo aktif dan akan ikut di follow-up & siaran. Pastikan promonya memang berlaku ya.'); return true;
  }
  if ((m = /^siaran (.+)$/s.exec(txt.replace(/^\//, '').trim()))) { const targets = await B.bcPrepare(); if (!targets.length) { await H.send(chat, 'Belum ada penerima.'); return true; } await L.cmd('SET', 'tg:bcpend', JSON.stringify({ text: m[1].slice(0, 1500), n: targets.length }), 'EX', 900); await H.send(chat, '📣 <b>Pratinjau siaran</b> → ' + targets.length + ' penerima\n\n' + esc(m[1].slice(0, 1500)).replace(/\{nama\}/g, 'Budi') + '\n\n<i>(ditambah tombol Menu & Berhenti + catatan /stop)</i>\nBalas <b>kirim</b> untuk mengirim, atau <b>batal</b>. Maksimal 2–3 siaran per minggu ya, supaya tidak dianggap spam.'); return true; }
  if (/^kirim$/.test(low)) { const t = await L.cmd('GET', 'tg:bcpend'); if (!t) { await H.send(chat, 'Tidak ada siaran yang menunggu.'); return true; } await L.cmd('DEL', 'tg:bcpend'); const j = JSON.parse(t), targets = await B.bcPrepare(); const r = await B.bcStart(H, c.s, j.text, targets); await U.log('siaran ' + targets.length); await H.send(chat, '📣 Siaran dimulai. Terkirim ' + (r ? r.sent : targets.length) + (r && r.left.length ? ', sisa ' + r.left.length + ' (ketik <code>lanjutsiaran</code>)' : ', selesai ✅') + (r && r.fail ? ' · gagal ' + r.fail : '')); return true; }
  if (/^lanjutsiaran$/.test(low)) { const r = await B.bcPump(H, c.s, Date.now() + 8000); await H.send(chat, r ? 'Terkirim ' + r.sent + ', sisa ' + r.left.length : 'Tidak ada siaran tertunda.'); return true; }
  if (/^jalankan$/.test(low)) { await H.send(chat, '⏳ Menjalankan follow-up harian…'); const r = await B.runDaily(H, c.s); await H.send(chat, '✅ Selesai: terkirim ' + r.sent + ', dilewati ' + r.skipped + '.'); return true; }
  if (await R.admin(c, low, txt)) return true;
  const p = parseAdmin(c.s, txt);
  if (p && !(p.err && /Tidak ada produk cocok|tidak ketemu|Tidak bisa dibaca/.test(p.err) && process.env.GEMINI_API_KEY && !/^\//.test(txt))) { await propose(c, p); return true; }
  if (!/^\//.test(txt)) {
    H.tg('sendChatAction', { chat_id: chat, action: 'typing' });
    const a = await aiAdmin(H, c.s, txt);
    if (a) {
      if (a.say) await H.send(chat, esc(a.say));
      if (a.summary) await H.send(chat, stockSummary(c.s));
      if (a.view) { const v = view(c.s, a.view); if (v) await H.send(chat, v); }
      if (a.acts.length) await propose(c, { acts: a.acts, label: 'AI: ' + txt.slice(0, 80) });
      if (a.say || a.summary || a.view || a.acts.length) return true;
    }
  }
  await H.send(chat, 'Maaf bos, saya belum nangkep maksudnya 🙏 Coba kalimat lain, atau ketik <code>bantuan</code>. (Kalau AI sedang tidak aktif, perintah pasti seperti <code>raflex off</code> tetap bisa.)');
  return true;
}
async function orderCb(c, act, id) {
  const { H, chat, mid } = c;
  const r = await U.orderSet(id, act === 's' ? 'selesai' : 'batal');
  if (r.err) { await H.send(chat, r.err); return; }
  const o = r.o; let extra = '';
  if (act === 'b' && o.src === 'reseller') { const rr = await R.refund(H, o); if (rr) extra = ' · saldo ' + rr.id + ' dikembalikan'; }
  if (act === 's' && o.src === 'reseller') { const rr = await R.byId(o.rid); if (rr) await H.send(rr.chat, '✅ Pesanan <b>#' + o.id + '</b> sudah selesai diproses. Jika akses belum kamu terima, hubungi admin 🧡'); }
  if (act === 's' && o.src === 'telegram') await H.send(chat, '✅ #' + id + ' ditandai selesai' + (r.site ? ' (stok dikurangi)' : ''));
  const msg = (act === 's' ? '✅ Selesai' : '❌ Dibatalkan') + ' · #' + id + extra;
  if (mid) await H.show(chat, mid, { text: msg }); else await H.send(chat, msg);
  if (r.site) U.lowCheck(H, r.site);
}
async function callback(c, isOwner) {
  const { H, chat, cq } = c; const d = String(cq.data || '');
  if (d === 'fu:stop') { await B.userText(H, chat, '/stop'); return true; }
  if (isOwner && /^ao:[sb]:ZTO-\d{6}-[0-9A-F]{6}$/.test(d)) { await orderCb(c, d.charAt(3), d.slice(5)); return true; }
  return R.callback(c, d, isOwner);
}
exports.handle = async (c) => {
  const { H, chat, cq, m } = c;
  const ch = (cq && cq.message && cq.message.chat) || (m && m.chat) || {}; if (ch.type !== 'private') return false;
  const own = await U.owner(), isOwner = own && own === String(chat);
  c.isOwner = isOwner;
  if (cq) { c.mid = cq.message ? cq.message.message_id : 0; if (!isOwner) await B.touch(H, chat, c.from, c); return callback(c, isOwner); }
  c.mid = 0; if (!isOwner) await B.touch(H, chat, c.from, c);
  const txt = String(m.text || '').trim();
  if ((m.photo || m.document) && (await R.photo(c))) return true;
  if (!txt) return false;
  if (await B.userText(H, chat, txt)) return true;
  if (isOwner || /^\/?admin\b/i.test(txt)) { if (await ownerText(c, txt, isOwner)) return true; }
  return R.text(c, txt, isOwner);
};
exports.markBought = B.markBought;
exports.noteCat = async (chat, cat) => { const u = await B.getU(chat); if (u && cat && u.cat !== cat) { u.cat = cat; await B.putU(chat, u); } };
