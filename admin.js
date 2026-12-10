/* Panel admin Zero To One. Semua perubahan dikirim ke server (login wajib). */
(function () {
  'use strict';
  const { esc, rp, dur, icon3d, GLYPH, calc, DEFPRICING } = window.ZC;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  let D = null, rev = 0, dirty = false, tab = 'produk', authed = false, orders = null, fq = '', fc = '', msg = '';
  const NEW = { 'payment.accounts': { bank: '', no: '', name: '' }, rules: { t: '', d: '' }, faq: { q: '', a: '', k: '' }, templates: { id: '', label: '', icon: 'chat', to: 'admin', text: '' }, testimoni: { nama: '', produk: '', tanggal: '', teks: '', img: '' }, stats: { n: '', l: '' }, 'trust.legal': { l: '', v: '' }, 'trust.links': { t: '', u: '' } };
  const ICONS = Object.keys(GLYPH);
  const toast = (m, bad) => { const t = document.createElement('div'); t.className = 'toast'; t.style.background = bad ? '#b91c1c' : ''; t.textContent = m; $('#toast-root').appendChild(t); setTimeout(() => t.remove(), 3400); };

  async function call(a, extra) {
    let r; try { r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'zto' }, body: JSON.stringify(Object.assign({ a }, extra || {})) }); } catch (e) { throw new Error('Tidak bisa terhubung ke server'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && a !== 'login') { authed = false; render(); throw new Error('Sesi berakhir, silakan login lagi'); }
    if (!r.ok) throw new Error(j.error === 'config' ? 'Server belum dikonfigurasi (cek Environment Variables di Vercel)' : j.error || 'Gagal (' + r.status + ')');
    return j;
  }
  const get = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), D);
  function set(p, v) { const ks = p.split('.'), last = ks.pop(); const o = ks.reduce((o, k) => o[k], D); o[last] = v; mark(); }
  function mark() { dirty = true; const s = $('#sv'); if (s) { s.disabled = false; s.textContent = 'Simpan perubahan'; } const d = $('#dt'); if (d) d.textContent = '● Belum disimpan'; }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- gambar ---------- */
  function readImg(file, kind) {
    return new Promise((ok, no) => { const fr = new FileReader(); fr.onerror = () => no(new Error('File tidak terbaca')); fr.onload = () => { const im = new Image(); im.onerror = () => no(new Error('Bukan gambar yang valid')); im.onload = () => {
      const max = kind === 'icon' ? 256 : 1400, k = Math.min(1, max / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      if (kind === 'icon') { x.drawImage(im, 0, 0, w, h); return ok(c.toDataURL('image/png')); }
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); let q = 0.9, d = c.toDataURL('image/jpeg', q); while (d.length > 600000 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); } ok(d); }; im.src = fr.result; }; fr.readAsDataURL(file); });
  }
  async function upload(file, kind) { const d = await readImg(file, kind); if (d.length > 780000) throw new Error('Gambar terlalu besar, coba yang lebih kecil'); return (await call('upload', { data: d })).url; }

  /* ---------- pembangun form ---------- */
  const F = (p, label, o) => { o = o || {}; const v = get(p), t = o.t || 's', a = ' data-p="' + p + '" data-t="' + t + '"';
    if (t === 'b') return '<div class="f ck"><label><input type="checkbox"' + a + (v ? ' checked' : '') + '>' + esc(label) + '</label></div>';
    if (o.sel) return '<div class="f"><label>' + esc(label) + '</label><select class="inp"' + a + '>' + o.sel.map((x) => '<option value="' + esc(x[0]) + '"' + (String(v) === String(x[0]) ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('') + '</select></div>';
    if (o.rows) return '<div class="f"><label>' + esc(label) + '</label><textarea class="inp" rows="' + o.rows + '"' + a + '>' + esc(t === 'l' ? (v || []).join('\n') : v) + '</textarea>' + (o.h ? '<small>' + esc(o.h) + '</small>' : '') + '</div>';
    return '<div class="f"><label>' + esc(label) + '</label><input class="inp" ' + (t === 'n' ? 'type="number" inputmode="decimal"' : t === 'c' ? 'type="color"' : '') + a + ' value="' + esc(v == null ? '' : v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + (o.h ? '<small>' + esc(o.h) + '</small>' : '') + '</div>'; };
  const UP = (p, label, kind) => { const v = get(p); return '<div class="f"><label>' + esc(label) + '</label><div class="up">' + (v ? '<img src="' + esc(v) + '" alt="">' : '') + '<label class="btn sm">Unggah gambar<input type="file" accept="image/*" hidden data-up="' + p + '" data-kind="' + (kind || '') + '"></label>' + (v ? '<button class="btn sm" data-clr="' + p + '">Hapus</button>' : '') + '</div></div>'; };
  const LIST = (p, title, fn) => { const a = get(p) || []; return '<div class="box glass"><h3>' + esc(title) + '</h3>' + a.map((x, i) => '<div class="item">' + fn(p + '.' + i, x, i) + '<div class="acts"><button class="btn mini" data-mv="' + p + '|' + i + '|-1">↑</button><button class="btn mini" data-mv="' + p + '|' + i + '|1">↓</button><button class="btn mini" data-del="' + p + '|' + i + '">Hapus</button></div></div>').join('') + '<button class="btn pri sm" data-add="' + p + '">＋ Tambah</button></div>'; };

  /* ---------- tab ---------- */
  const catNames = () => (D.cats || []).map((c) => c.name);
  const icon = (p, s) => { const c = (D.cats || []).find((x) => x.name === p.cat) || {}; return icon3d(c.icon, c.c1, c.c2, s, p.img || c.img); };
  const vkey = (v) => { const m = /[a-z0-9]+/.exec(String(v || '').toLowerCase()); return m ? m[0] : ''; };
  function vList() { const m = new Map(); D.products.forEach((p) => { const k = vkey(p.vendor); if (k && !m.has(k)) m.set(k, p.vendor); }); ['raflex', 'reborn'].forEach((k) => { if (!m.has(k)) m.set(k, k === 'raflex' ? 'Raflex.id' : 'Reborn Store'); }); return [...m]; }
  function vBox() {
    const V = D.vendorOn || (D.vendorOn = {}), L = vList();
    return '<div class="box glass"><h3>Vendor aktif</h3><p class="sub" style="margin:0 0 10px">Vendor OFF = semua produknya tampil <b>Stok kosong</b> di toko. Produk yang sama dari dua vendor otomatis menampilkan harga termurah dari vendor yang ON.</p><div class="row2">' +
      L.map(([k, n]) => '<button class="btn sm ' + (V[k] === false ? '' : 'pri') + '" data-vtog="' + k + '">' + esc(n) + ': ' + (V[k] === false ? 'OFF' : 'ON') + '</button>').join('') +
      '</div><div class="row2" style="margin-top:8px"><button class="btn sm" data-vall="1">ON semua</button><button class="btn sm" data-vall="0">OFF semua</button></div><h3 style="margin-top:14px">Isi semua stok</h3><p class="sub" style="margin:0 0 10px">Mengisi stok semua produk ke angka yang kamu tulis. Harga, nama, dan pengaturan lain tidak berubah. Isi 0 untuk mengosongkan semua.</p><div class="row2"><input class="inp" id="fillN" type="number" min="0" max="9999" value="20" inputmode="numeric" style="max-width:110px"><button class="btn sm pri" data-fillall="1">Isi semua stok</button></div></div>';
  }
  function tProduk() {
    const q = fq.toLowerCase(), rows = D.products.map((p, i) => [p, i]).filter(([p]) => (!fc || p.cat === fc) && (!q || (p.cat + ' ' + p.name + ' ' + (p.vendor || '')).toLowerCase().includes(q)));
    return vBox() + '<div class="box glass"><div class="row2"><input class="inp" id="fq" placeholder="Cari produk / vendor…" value="' + esc(fq) + '" style="flex:1 1 180px"><select class="inp" id="fc" style="flex:1 1 160px"><option value="">Semua kategori</option>' + catNames().map((c) => '<option' + (fc === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div><div class="row2" style="margin-top:10px"><button class="btn pri sm" data-act="padd">＋ Produk</button><button class="btn sm" data-act="cats">Kategori & SNK</button><button class="btn sm" data-act="formula">Atur rumus harga</button><button class="btn sm" data-act="recalc">Hitung ulang harga otomatis</button></div></div>' +
      rows.map(([p, i]) => '<div class="prow glass">' + icon(p, 48) + '<div class="mid"><b>' + esc(p.name || '(tanpa nama)') + '</b><small>' + esc(p.cat) + ' · ' + dur(p.days) + (p.vendor ? ' · vendor: ' + esc(p.vendor) : '') + '</small><div style="margin-top:4px"><span class="badge ' + (p.auto ? 'ok' : '') + '">' + (p.auto ? 'Rumus' : 'Manual') + '</span>' + (p.hidden ? '<span class="badge warn">Disembunyikan</span>' : '') + '<span class="badge">' + (typeof p.stock === 'number' ? 'Stok ' + p.stock : 'Stok ∞') + '</span>' + (p.group ? '<span class="badge">Grup</span>' : '') + (D.vendorOn && D.vendorOn[vkey(p.vendor)] === false ? '<span class="badge warn">Vendor OFF</span>' : '') + '</div></div><div style="text-align:right"><b>' + rp(p.price || 0) + '</b><br><small>modal ' + rp(p.modal || 0) + '</small></div><button class="btn sm" data-pstk="' + i + '">' + (p.stock === 0 ? 'Sediakan' : 'Kosongkan') + '</button><button class="btn sm" data-edit="' + i + '">Edit</button></div>').join('') || '<div class="box glass">Tidak ada produk.</div>';
  }
  function tPesanan() {
    if (!orders) return '<div class="box glass">Memuat pesanan…</div>';
    const st = { menunggu: 'warn', selesai: 'ok', batal: '' };
    const add = '<div class="box glass"><h3>Catat pembelian nyata</h3><small>Untuk pelanggan yang membeli lewat WhatsApp: muncul di notifikasi toko (nama disamarkan). Hanya catat pembelian yang benar-benar terjadi.</small><div class="g2"><div class="f"><label>Nama pelanggan</label><input class="inp" id="na"></div><div class="f"><label>Produk</label><select class="inp" id="np">' + D.products.filter((p) => !p.hidden).map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('') + '</select></div></div><button class="btn pri sm" data-act="oadd">Catat & tampilkan</button></div>';
    return add + '<div class="box glass"><button class="btn sm" data-act="orders">↻ Muat ulang</button> <small>Pesanan dibuat saat pembeli menekan “Sudah payment”. Stok baru berkurang setelah kamu menekan <b>Selesai</b>. Hanya pesanan Selesai (dan dicentang “tampil”) yang muncul di notifikasi publik, nama disamarkan.</small></div>' +
      (orders.map((o) => '<div class="box glass"><span class="badge ' + st[o.status] + '">' + esc(o.status) + '</span> <b>' + esc(o.id) + '</b> <small>' + new Date(o.ts).toLocaleString('id-ID') + '</small><div style="margin:6px 0">' + esc(o.prodName) + ' × ' + o.qty + ' — <b>' + rp(o.total) + '</b><br><small>' + esc(o.nama) + (o.email ? ' · ' + esc(o.email) : '') + (o.note ? ' · ' + esc(o.note) : '') + '</small></div><div class="row2"><button class="btn pri mini" data-os="' + o.id + '|selesai">Selesai</button><button class="btn mini" data-os="' + o.id + '|batal">Batal</button><button class="btn mini" data-os="' + o.id + '|menunggu">Menunggu</button><button class="btn mini" data-od="' + o.id + '">Hapus</button><label class="f ck" style="margin:0"><label><input type="checkbox" data-op="' + o.id + '"' + (o.pub ? ' checked' : '') + '>tampil di notifikasi</label></label></div></div>').join('') || '<div class="box glass">Belum ada pesanan.</div>');
  }
  function tToko() {
    return '<div class="box glass"><h3>Profil usaha</h3><div class="g2">' + F('brand.name', 'Nama usaha') + F('brand.owner', 'Pemilik') + '</div>' + F('brand.tagline', 'Judul utama (tagline)') + F('brand.desc', 'Deskripsi singkat', { rows: 3 }) + F('brand.url', 'Alamat situs (opsional)', { ph: 'https://…' }) + '</div>' +
      '<div class="box glass"><h3>Kontak</h3><div class="g2">' + F('contact.wa', 'WhatsApp Admin (62…)') + F('contact.waName', 'Nama Admin') + F('contact.ownerWa', 'WhatsApp Owner (62…)') + F('contact.ownerName', 'Nama Owner') + F('contact.telegramBot', 'Bot Telegram (tanpa @)') + F('contact.instagram', 'Instagram (tanpa @)') + F('contact.email', 'Email bisnis') + F('contact.jam', 'Jam layanan', { ph: 'Setiap hari 08.00–22.00 WIB' }) + '</div></div>' +
      '<div class="box glass"><h3>Tampilan</h3><div class="g2">' + F('theme.orange', 'Warna utama', { t: 'c' }) + F('theme.orange2', 'Warna kedua', { t: 'c' }) + F('theme.blur', 'Blur kaca (0–40)', { t: 'n' }) + F('theme.opacity', 'Ketebalan kaca (0,2–0,95)', { t: 'n' }) + F('theme.radius', 'Sudut kartu (8–36)', { t: 'n' }) + '</div>' + UP('theme.bgImage', 'Gambar latar (opsional)') + '</div>' +
      '<div class="box glass"><h3>Bagian halaman</h3>' + [['reseller', 'Reseller'], ['trust', 'Kepercayaan'], ['testimoni', 'Testimoni'], ['rules', 'Aturan & garansi'], ['faq', 'FAQ']].map((x) => F('show.' + x[0], 'Tampilkan ' + x[1], { t: 'b' })).join('') + F('social.enabled', 'Notifikasi pembelian nyata (pojok kiri bawah)', { t: 'b' }) + F('social.days', 'Tampilkan pesanan selesai dalam … hari terakhir', { t: 'n' }) + '</div>' + LIST('stats', 'Angka kepercayaan (isi yang NYATA)', (p) => '<div class="g2">' + F(p + '.n', 'Angka', { ph: '100+' }) + F(p + '.l', 'Label', { ph: 'Pelanggan' }) + '</div>');
  }
  function tBayar() {
    return '<div class="box glass"><h3>QRIS & rekening</h3><div class="g2">' + F('payment.holder', 'Atas nama') + F('payment.qrisName', 'Nama merchant QRIS') + '</div>' + UP('payment.qrisImage', 'Gambar QRIS') + '<small>Pastikan QRIS jelas dan seluruh kode terlihat. Setelah mengunggah, scan sendiri dari layar toko untuk mengujinya.</small></div>' +
      LIST('payment.accounts', 'Rekening / e-wallet', (p) => '<div class="g2">' + F(p + '.bank', 'Bank / e-wallet') + F(p + '.no', 'Nomor') + F(p + '.name', 'Atas nama (kosong = sama)') + '</div>') +
      '<div class="box glass"><h3>Pengaturan checkout</h3>' + F('payment.note', 'Pesan di layar pembayaran', { rows: 3 }) + F('payment.afterSteps', 'Langkah setelah “Sudah payment” (satu baris = satu langkah)', { rows: 5, t: 'l' }) + '<div class="g2">' + F('payment.kodeUnik', 'Kode unik (0 = mati)', { t: 'n' }) + F('payment.emailLabel', 'Label kolom email') + '</div>' + F('payment.askEmail', 'Minta email pembeli', { t: 'b' }) + '</div>';
  }
  function tKonten() {
    return LIST('rules', 'Aturan & garansi', (p) => F(p + '.t', 'Judul') + F(p + '.d', 'Isi', { rows: 4 })) + LIST('faq', 'FAQ (juga dipakai chatbot)', (p) => F(p + '.q', 'Pertanyaan') + F(p + '.a', 'Jawaban', { rows: 3 }) + F(p + '.k', 'Kata kunci chatbot')) +
      LIST('templates', 'Template chat WhatsApp', (p) => '<div class="g2">' + F(p + '.id', 'ID unik (huruf kecil)') + F(p + '.label', 'Nama tombol') + F(p + '.icon', 'Ikon', { sel: ICONS.map((x) => [x, x]) }) + F(p + '.to', 'Kirim ke', { sel: [['admin', 'Admin'], ['owner', 'Owner']] }) + '</div>' + F(p + '.text', 'Isi pesan ({produk} dan {nama} terisi otomatis)', { rows: 4 })) +
      LIST('testimoni', 'Testimoni (hanya pelanggan nyata, samarkan data pribadi di gambar)', (p) => '<div class="g2">' + F(p + '.nama', 'Nama / samaran') + F(p + '.produk', 'Produk') + F(p + '.tanggal', 'Tanggal') + '</div>' + F(p + '.teks', 'Kutipan (opsional)', { rows: 2 }) + UP(p + '.img', 'Screenshot (opsional)')) +
      '<div class="box glass"><h3>Kepercayaan</h3>' + F('trust.title', 'Judul') + F('trust.intro', 'Pengantar', { rows: 2 }) + F('trust.points', 'Poin keamanan (satu baris = satu poin)', { rows: 6, t: 'l' }) + '</div>' + LIST('trust.legal', 'Identitas usaha (mulai beroperasi, NIB, dll.)', (p) => '<div class="g2">' + F(p + '.l', 'Label') + F(p + '.v', 'Isi') + '</div>') + LIST('trust.links', 'Tautan resmi', (p) => '<div class="g2">' + F(p + '.t', 'Teks tombol') + F(p + '.u', 'URL (https://…)') + '</div>') +
      '<div class="box glass"><h3>Reseller</h3>' + F('reseller.title', 'Judul') + F('reseller.text', 'Penjelasan', { rows: 3 }) + F('reseller.cta', 'Teks tombol') + '</div><div class="box glass"><h3>Chatbot</h3>' + F('bot.name', 'Nama bot') + F('bot.hello', 'Sapaan', { rows: 2 }) + F('bot.fallback', 'Jawaban jika tidak paham', { rows: 2 }) + '</div>';
  }
  function tSistem() {
    return '<div class="box glass"><h3>Cadangan</h3><p class="sub" style="margin:0 0 10px">Unduh cadangan seluruh pengaturan & produk (termasuk harga modal). Simpan di tempat aman, jangan dibagikan.</p><div class="row2"><button class="btn pri sm" data-act="export">Unduh cadangan (.json)</button><label class="btn sm">Pulihkan dari cadangan<input type="file" accept="application/json" hidden data-imp="1"></label></div></div>' +
      '<div class="box glass"><h3>Perbarui katalog (tanpa menimpa)</h3><p class="sub" style="margin:0 0 10px">Memuat file katalog baru: produk yang sama diperbarui (stok tetap), produk baru ditambah, produk katalog lama yang tidak ada lagi dihapus. Pengaturan toko, pembayaran, testimoni, dan produk yang kamu tambah sendiri tidak disentuh.</p><label class="btn pri sm">Pilih file katalog<input type="file" accept="application/json" hidden data-merge="1"></label></div>' + +
      '<div class="box glass"><h3>Keamanan</h3><ul class="snk"><li>Username dan sandi diatur di Vercel (Environment Variables), bukan di file situs.</li><li>Ganti sandi: jalankan <code>node buat-sandi.js "sandi-baru"</code>, tempel hasilnya ke <code>ADMIN_PASS_HASH</code>, lalu Redeploy.</li><li>Untuk mengeluarkan semua sesi login: ganti <code>SESSION_SECRET</code> lalu Redeploy.</li><li>Sesi login berlaku 8 jam. Login dibatasi 5 percobaan per 15 menit.</li></ul><button class="btn sm" data-act="logout">Keluar</button></div>';
  }
  const TABS = [['produk', 'Produk'], ['pesanan', 'Pesanan'], ['toko', 'Toko'], ['bayar', 'Pembayaran'], ['konten', 'Konten'], ['sistem', 'Sistem']];
  function render() {
    const r = $('#root');
    if (!authed) { r.innerHTML = '<form class="login glass" id="lf" autocomplete="off"><h2 style="margin-bottom:6px">Panel Admin</h2><p class="sub" style="margin:0 0 10px">Khusus pemilik.</p><div class="f"><label for="lu">Username</label><input class="inp" id="lu" autocomplete="username" required></div><div class="f"><label for="lp">Sandi</label><input class="inp" id="lp" type="password" autocomplete="current-password" required></div><div class="err" id="le">' + esc(msg) + '</div><button class="btn pri block" type="submit">Masuk</button></form>'; return; }
    if (!D) { r.innerHTML = '<div class="ad"><div class="box glass" style="margin-top:20px">Memuat…</div></div>'; return; }
    const y = window.scrollY, f = { produk: tProduk, pesanan: tPesanan, toko: tToko, bayar: tBayar, konten: tKonten, sistem: tSistem }[tab];
    r.innerHTML = '<div class="ad-top glass"><b>Panel Admin</b><span class="dirty" id="dt">' + (dirty ? '● Belum disimpan' : '') + '</span><a class="btn sm" href="/" target="_blank" rel="noopener">Lihat toko</a><button class="btn pri sm" id="sv"' + (dirty ? '' : ' disabled') + '>Simpan perubahan</button></div><div class="ad"><div class="tabs">' + TABS.map((t) => '<button class="chip' + (tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div><div id="panel">' + f() + '</div></div>';
    window.scrollTo(0, y);
  }
  async function load() { try { const j = await call('get'); D = j.site; rev = D.rev || 0; ['brand', 'contact', 'payment', 'theme', 'show', 'social', 'trust', 'reseller', 'bot'].forEach((k) => { D[k] = D[k] || {}; }); ['stats', 'testimoni', 'rules', 'faq', 'templates', 'cats', 'products'].forEach((k) => { D[k] = D[k] || []; }); D.trust.points = D.trust.points || []; D.trust.legal = D.trust.legal || []; D.trust.links = D.trust.links || []; D.payment.accounts = D.payment.accounts || []; D.pricing = D.pricing || DEFPRICING(); dirty = false; render(); } catch (e) { toast(e.message, true); } }

  /* ---------- produk ---------- */
  function recalc(p) { const c = calc(p.modal, null, null, D.pricing); p.rs = c.reseller; p.vip = c.vip; if (p.auto) p.price = c.enduser; return c; }
  function pSheet(i) {
    const p = D.products[i], c = recalc(p), P = 'products.' + i;
    sheet('<h3>Edit produk</h3>' + F(P + '.name', 'Nama produk') + '<div class="g2">' + F(P + '.cat', 'Kategori', { sel: catNames().map((x) => [x, x]) }) + F(P + '.days', 'Durasi (hari)', { t: 'n' }) + F(P + '.vendor', 'Nama vendor (privat)') + F(P + '.modal', 'Harga dari vendor / modal (Rp)', { t: 'n' }) + '</div>' +
      '<div class="f"><label>Harga End User</label><select class="inp" data-p="' + P + '.auto" data-t="ab"><option value="a"' + (p.auto ? ' selected' : '') + '>Otomatis dari rumus SOP</option><option value="m"' + (p.auto ? '' : ' selected') + '>Manual (isi sendiri)</option></select></div>' + F(P + '.price', 'Harga End User (tampil di toko)', { t: 'n' }) + '<div class="pv" id="pv"></div>' +
      '<div class="g2">' + F(P + '.stock', 'Stok (kosongkan = tak terbatas, 0 = Stok kosong)', { t: 'n' }) + '</div>' + F(P + '.group', 'Kode grup (isi sama pada produk yang sama dari 2 vendor; kosongkan jika tidak digabung)', { ph: 'contoh: spotify-1b' }) + F(P + '.hidden', 'Sembunyikan dari toko', { t: 'b' }) + F(P + '.note', 'SNK tambahan khusus produk ini (satu baris = satu poin)', { rows: 3 }) + UP(P + '.img', 'Gambar khusus produk (opsional)', 'icon') +
      '<div class="row2" style="margin-top:12px"><button class="btn pri" data-close>Selesai</button><button class="btn" data-pdel="' + i + '">Hapus produk</button></div>');
    pvUpdate(i);
  }
  function pvUpdate(i) { const p = D.products[i], c = recalc(p), pv = $('#pv'); if (!pv) return; pv.innerHTML = '<div>End User rumus<b>' + rp(c.recE) + '</b></div><div>Reseller (privat)<b>' + rp(c.reseller) + '</b></div><div>VIP (privat)<b>' + rp(c.vip) + '</b></div><div>Laba End User<b>' + rp((p.price || 0) - (p.modal || 0)) + '</b></div>'; const pr = $('[data-p="products.' + i + '.price"]'); if (pr) { pr.value = p.price == null ? '' : p.price; pr.disabled = !!p.auto; } }
  function cSheet() {
    sheet('<h3>Kategori & SNK</h3><p class="sub" style="margin:0 0 8px">SNK tampil di kartu produk dan layar checkout semua produk di kategori ini.</p>' + D.cats.map((c, i) => '<div class="item"><div class="up">' + icon3d(c.icon, c.c1, c.c2, 48, c.img) + '</div>' + F('cats.' + i + '.name', 'Nama kategori', { h: 'Mengganti nama ikut memperbarui produk di dalamnya.' }) + '<div class="g2">' + F('cats.' + i + '.icon', 'Bentuk ikon 3D', { sel: ICONS.map((x) => [x, x]) }) + F('cats.' + i + '.c1', 'Warna atas', { t: 'c' }) + F('cats.' + i + '.c2', 'Warna bawah', { t: 'c' }) + '</div>' + UP('cats.' + i + '.img', 'Logo/ikon sendiri (menggantikan ikon 3D)', 'icon') + F('cats.' + i + '.notes', 'SNK (satu baris = satu poin)', { rows: 5, t: 'l' }) + '<div class="acts"><button class="btn mini" data-cdel="' + i + '">Hapus kategori</button></div></div>').join('') + '<div class="row2"><button class="btn sm" data-cadd="1">＋ Kategori</button><button class="btn pri" data-close>Selesai</button></div>', true);
  }
  function fSheet() {
    const P = D.pricing; sheet('<h3>Rumus harga (SOP)</h3><p class="sub" style="margin:0 0 8px">Dipakai untuk menghitung harga otomatis dari harga vendor. Perubahan berlaku saat menekan “Hitung ulang”.</p>' + P.tiers.map((t, i) => '<div class="item"><b>Mulai modal ' + rp(t.from) + '</b><div class="g2">' + F('pricing.tiers.' + i + '.from', 'Modal mulai dari', { t: 'n' }) + F('pricing.tiers.' + i + '.markup', 'Markup reseller', { t: 'n' }) + F('pricing.tiers.' + i + '.discMax', 'Diskon VIP maks', { t: 'n' }) + F('pricing.tiers.' + i + '.spread', 'Selisih End User', { t: 'n' }) + '</div></div>').join('') + '<div class="g2">' + F('pricing.minVip', 'Profit minimal VIP', { t: 'n' }) + F('pricing.minReseller', 'Profit minimal reseller', { t: 'n' }) + F('pricing.roundFrom', 'Pembulatan ...000 mulai dari (999999 = selalu ...900)', { t: 'n' }) + F('pricing.minRatio', 'End User minimal (x modal, mis. 1.5)', { t: 'n' }) + F('pricing.maxRatio', 'End User maksimal (x modal, mis. 2)', { t: 'n' }) + F('pricing.minLaba', 'Laba minimal End User (Rp)', { t: 'n' }) + '</div><div class="row2"><button class="btn" data-act="fdef">Kembalikan bawaan</button><button class="btn pri" data-close>Selesai</button></div>', true);
  }
  function sheet(html, wide) { const r = $('#sheet-root'); r.innerHTML = '<div class="scrim"><div class="sheet wide" role="dialog" aria-modal="true"><div class="grab"></div><button class="btn sm x" data-close aria-label="Tutup">✕</button>' + html + '</div></div>'; document.body.style.overflow = 'hidden'; }
  function closeSheet() { $('#sheet-root').innerHTML = ''; document.body.style.overflow = ''; render(); }

  /* ---------- event ---------- */
  document.addEventListener('submit', async (e) => { if (e.target.id !== 'lf') return; e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; try { await call('login', { u: $('#lu').value, p: $('#lp').value }); authed = true; msg = ''; D = null; render(); load(); } catch (er) { msg = er.message; $('#le').textContent = msg; b.disabled = false; } });
  document.addEventListener('input', (e) => {
    const t = e.target; if (t.id === 'fq') { fq = t.value; const s = t.selectionStart; render(); const n = $('#fq'); n.focus(); n.setSelectionRange(s, s); return; }
    const p = t.dataset && t.dataset.p; if (!p) return; const k = t.dataset.t; let v;
    if (k === 'b') v = t.checked; else if (k === 'n') v = t.value === '' ? (/\.stock$/.test(p) ? null : 0) : Number(t.value); else if (k === 'l') v = t.value.split('\n').map((x) => x.trim()).filter(Boolean); else if (k === 'ab') v = t.value === 'a'; else v = t.value;
    if (/^cats\.\d+\.name$/.test(p)) { const old = get(p); D.products.forEach((x) => { if (x.cat === old) x.cat = v; }); }
    set(p, v); const m = /^products\.(\d+)\./.exec(p); if (m) pvUpdate(+m[1]);
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'fc') { fc = t.value; render(); return; }
    if (t.dataset.p && (t.dataset.t === 'ab' || t.dataset.t === 'b' || t.tagName === 'SELECT') && /^products\./.test(t.dataset.p)) { const m = /^products\.(\d+)/.exec(t.dataset.p); pvUpdate(+m[1]); }
    if (t.dataset.p && /^cats\.\d+\.(icon|c1|c2)$/.test(t.dataset.p)) { const i = t.dataset.p.split('.')[1]; cSheet(); return; }
    if (t.dataset.up) { const f = t.files[0]; if (!f) return; toast('Mengunggah…'); try { const u = await upload(f, t.dataset.kind); set(t.dataset.up, u); reSheet(); toast('Gambar terunggah. Jangan lupa Simpan.'); } catch (er) { toast(er.message, true); } t.value = ''; }
    if (t.dataset.imp) { const f = t.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (!j || !Array.isArray(j.products)) throw new Error('Bukan file cadangan yang valid'); if (!j.brand || !j.payment || !j.contact) throw new Error('File ini hanya berisi katalog. Pakai tombol Perbarui katalog di bawah, bukan Pulihkan.'); if (!confirm('Timpa semua data di panel dengan isi cadangan? (Belum tersimpan sampai kamu menekan Simpan)')) return; D = j; mark(); render(); toast('Cadangan dimuat. Tekan Simpan untuk menerapkan.'); } catch (er) { toast(er.message, true); } t.value = ''; }
    if (t.dataset.merge) { const f = t.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j && Array.isArray(j.testimoni) && !Array.isArray(j.products)) { await importTesti(j.testimoni); t.value = ''; return; } mergeCatalog(j); } catch (er) { toast(er.message, true); } t.value = ''; return; }
    if (t.dataset.op) { try { await call('order-set', { id: t.dataset.op, pub: t.checked }); toast('Disimpan'); } catch (er) { toast(er.message, true); } }
  });
  async function importTesti(list) {
    if (!list.length || list.length > 30) throw new Error('File testimoni tidak valid');
    if (!confirm('Tambahkan ' + list.length + ' foto testimoni ke toko?')) return;
    toast('Mengunggah foto…'); const add = [];
    for (const t of list) { let img = ''; if (typeof t.imgData === 'string' && /^data:image\/jpeg;base64,/.test(t.imgData) && t.imgData.length < 780000) img = (await call('upload', { data: t.imgData })).url; if (!img) continue; add.push({ nama: String(t.nama || 'Pelanggan Zero To One'), produk: String(t.produk || ''), tanggal: String(t.tanggal || ''), teks: String(t.teks || ''), img }); }
    if (!add.length) throw new Error('Tidak ada foto yang valid');
    D.testimoni = (Array.isArray(D.testimoni) ? D.testimoni.filter((x) => x.img && !/^t[1-5]\.jpg$/.test(x.img)) : []).concat(add); mark(); render(); toast('Testimoni dimuat. Tekan Simpan.');
  }
  function mergeCatalog(j) {
    if (!j || !Array.isArray(j.products) || !Array.isArray(j.cats)) throw new Error('Bukan file katalog yang valid');
    const isSeed = (id) => /^(p\d{2,3}|n\d{1,2}|v\d{3})$/.test(id), old = new Map(D.products.map((p) => [p.id, p]));
    const keep = D.products.filter((p) => !isSeed(p.id)); let up = 0, add = 0;
    const seeded = j.products.map((n) => { const o = old.get(n.id); if (o) { up++; return Object.assign({}, n, { stock: typeof n.stock === 'number' ? n.stock : (o.stock == null ? null : o.stock) }); } add++; return Object.assign({}, n, { stock: typeof n.stock === 'number' ? n.stock : null }); });
    const del = D.products.filter((p) => isSeed(p.id) && !j.products.some((n) => n.id === p.id)).length;
    if (!confirm('Perbarui katalog?\n' + up + ' produk diperbarui, ' + add + ' ditambah, ' + del + ' dihapus, ' + keep.length + ' produk buatanmu dipertahankan. Rumus harga ikut diperbarui.')) return;
    const notes = confirm('Ganti juga SNK per kategori dengan yang baru?\nOK = ganti, Batal = pertahankan SNK milikmu.');
    const ocat = new Map(D.cats.map((c) => [c.name, c]));
    D.products = seeded.concat(keep);
    if (j.pricing && j.pricing.tiers) D.pricing = j.pricing;
    const cats = j.cats.map((n) => { const o = ocat.get(n.name); if (!o) return n; return Object.assign({}, o, { icon: n.icon, c1: n.c1, c2: n.c2, img: n.img || o.img, notes: notes ? n.notes : o.notes }); });
    D.cats.forEach((c) => { if (!j.cats.some((n) => n.name === c.name) && D.products.some((p) => p.cat === c.name)) cats.push(c); });
    D.cats = cats; mark(); render(); toast('Katalog dimuat. Periksa, lalu tekan Simpan.');
  }
  function reSheet() { const open = $('#sheet-root').firstChild; if (open) { const h = $('#sheet-root h3').textContent; if (/Edit produk/.test(h)) { const m = $('[data-pdel]'); pSheet(+m.dataset.pdel); } else if (/Kategori/.test(h)) cSheet(); else render(); } else render(); }
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button,[data-tab]'); if (!t) return; const d = t.dataset;
    try {
      if (d.tab) { tab = d.tab; render(); if (tab === 'pesanan') act('orders'); return; }
      if (t.id === 'sv') return save();
      if (d.close !== undefined) return closeSheet();
      if (d.edit) return pSheet(+d.edit);
      if (d.clr) { set(d.clr, ''); return reSheet(); }
      if (d.add) { const n = JSON.parse(JSON.stringify(NEW[d.add])); const a = get(d.add); a.push(n); mark(); return render(); }
      if (d.del) { const [p, i] = d.del.split('|'); if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = 'Yakin hapus?'; return; } get(p).splice(+i, 1); mark(); return render(); }
      if (d.mv) { const [p, i, dl] = d.mv.split('|'), a = get(p), j = +i + +dl; if (j < 0 || j >= a.length) return; [a[+i], a[j]] = [a[j], a[+i]]; mark(); return render(); }
      if (d.pdel) { if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = 'Yakin hapus?'; return; } D.products.splice(+d.pdel, 1); mark(); return closeSheet(); }
      if (d.cadd) { D.cats.push({ name: 'Kategori baru', icon: 'sparkle', c1: '#FF9A3C', c2: '#C2410C', img: '', notes: [] }); mark(); return cSheet(); }
      if (d.cdel) { const c = D.cats[+d.cdel]; if (D.products.some((x) => x.cat === c.name)) return toast('Pindahkan/hapus produk di kategori ini dulu', true); D.cats.splice(+d.cdel, 1); mark(); return cSheet(); }
      if (d.os) { const [id, st] = d.os.split('|'); const j = await call('order-set', { id, status: st }); if (j.stockInfo) { const p = D.products.find((x) => x.id === j.stockInfo.pid); if (p) p.stock = j.stockInfo.stock; rev = j.rev; } await act('orders'); return toast('Status diperbarui'); }
      if (d.od) { if (t.dataset.arm !== '1') { t.dataset.arm = '1'; t.textContent = 'Yakin?'; return; } await call('order-del', { id: d.od }); return act('orders'); }
      if (d.vtog) { D.vendorOn = D.vendorOn || {}; D.vendorOn[d.vtog] = D.vendorOn[d.vtog] === false; mark(); return render(); }
      if (d.vall !== undefined) { D.vendorOn = D.vendorOn || {}; vList().forEach(([k]) => { D.vendorOn[k] = d.vall === '1'; }); mark(); return render(); }
      if (d.fillall) { const n = Math.floor(Number(($('#fillN') || {}).value)); if (!(n >= 0 && n <= 9999)) return toast('Isi angka stok 0–9999', true); if (!confirm('Set stok SEMUA ' + D.products.length + ' produk menjadi ' + n + '?')) return; D.products.forEach((p) => { p.stock = n; }); mark(); render(); return toast('Stok semua produk = ' + n + '. Tekan Simpan.'); }
      if (d.pstk) { const p = D.products[+d.pstk]; p.stock = p.stock === 0 ? null : 0; mark(); return render(); }
      if (d.act) return act(d.act);
    } catch (er) { toast(er.message, true); }
  });
  async function act(a) {
    if (a === 'padd') { const id = 'p' + Math.random().toString(36).slice(2, 7); D.products.unshift({ id, cat: catNames()[0] || '', name: '', days: 30, vendor: '', modal: 0, rs: 0, vip: 0, auto: true, price: 0, stock: null, hidden: false, note: '' }); mark(); return pSheet(0); }
    if (a === 'cats') return cSheet(); if (a === 'formula') return fSheet();
    if (a === 'fdef') { D.pricing = DEFPRICING(); mark(); return fSheet(); }
    if (a === 'recalc') { let n = 0; D.products.forEach((p) => { const o = p.price; recalc(p); if (p.auto && o !== p.price) n++; }); mark(); render(); return toast(n + ' harga otomatis diperbarui. Tekan Simpan.'); }
    if (a === 'oadd') { const sel = $('#np'), nm = $('#na').value.trim(); if (!nm) return toast('Isi nama pelanggan', true); await call('order-add', { nama: nm, pid: sel.value, prodName: sel.options[sel.selectedIndex].text }); toast('Tercatat'); return act('orders'); }
    if (a === 'orders') { orders = (await call('orders')).orders; return render(); }
    if (a === 'export') { const b = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' }), u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = 'cadangan-toko-' + new Date().toISOString().slice(0, 10) + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); return; }
    if (a === 'logout') { await call('logout'); authed = false; D = null; orders = null; return render(); }
  }
  async function save() {
    const b = $('#sv'); b.disabled = true; b.textContent = 'Menyimpan…';
    try { D.products.forEach((p) => recalc(p)); const j = await call('save', { site: D, rev }); rev = j.rev; D.rev = rev; dirty = false; render(); toast('Tersimpan. Toko langsung diperbarui.'); }
    catch (er) { b.disabled = false; b.textContent = 'Simpan perubahan'; toast(er.message, true); }
  }
  (async () => { try { await call('me'); authed = true; render(); load(); } catch (e) { authed = false; render(); } })();
})();
