/* Zero To One — toko. Data dari /api/site (panel admin); cadangan: site-data.js */
(function () {
  'use strict';
  const Z = window.ZC, esc = Z.esc, rp = Z.rp, dur = Z.dur, icon3d = Z.icon3d, tIcon = Z.tIcon;
  const $ = (s, r) => (r || document).querySelector(s);
  const ADMIN = 'kelola-zto7k2q.html';
  const api = () => Promise.race([fetch('/api/site', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject())), new Promise((_, j) => setTimeout(j, 4500))])
    .then((d) => { if (!d || d.empty || !d.brand) return Promise.reject(); d._api = true; return d; }).catch(() => window.SITE_DATA);
  api().then(start);

  function start(S) {
    const PR = (S.products || []).filter((p) => !p.hidden), CATS = {}; (S.cats || []).forEach((c) => { CATS[c.name] = c; });
    const C = S.contact || {}, P = S.payment || {}, TPL = S.templates || [], FAQ = S.faq || [], SHOW = S.show || {};
    const state = { cat: 'all', q: '', to: 'auto' };
    const num = (v) => (/^\d{8,15}$/.test(v || '') ? v : '');
    const dest = (to) => (to === 'owner' ? { wa: num(C.ownerWa), name: C.ownerName || 'Owner' } : { wa: num(C.wa), name: C.waName || 'Admin' });
    const waLink = (t, to) => 'https://wa.me/' + dest(to).wa + (t ? '?text=' + encodeURIComponent(t) : '');
    const tgLink = () => { const u = C.telegramBot || C.telegram; return u ? 'https://t.me/' + u : ''; };
    const soldOut = (p) => p.stock === 0 || p.ready === false;
    const cats = () => [...new Set(PR.map((p) => p.cat))];
    const catIcon = (p, size) => { const c = CATS[p.cat] || {}; return icon3d(c.icon, c.c1, c.c2, size, p.img || c.img); };
    const snk = (p) => ((CATS[p.cat] || {}).notes || []).concat(String(p.note || '').split('\n').filter(Boolean));
    const lineList = (a) => '<ul class="snk">' + a.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    function toast(m) { const r = $('#toast-root'), t = document.createElement('div'); t.className = 'toast'; t.textContent = m; r.appendChild(t); setTimeout(() => t.remove(), 2800); }
    function openWA(text, to) { if (!dest(to).wa) { toast('Nomor WhatsApp belum diisi'); return; } window.open(waLink(text, to), '_blank', 'noopener'); }
    function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(ok || 'Disalin'), () => toast('Salin manual dari kotak teks')); }

    /* ---------- tema ---------- */
    const T = Object.assign({ orange: '#F97316', orange2: '#FF9A3C', blur: 24, opacity: 0.62, radius: 24, bgImage: '' }, S.theme || {});
    (function () { const r = document.documentElement.style; r.setProperty('--or', T.orange); r.setProperty('--or2', T.orange2); r.setProperty('--blur', T.blur + 'px'); r.setProperty('--ga', T.opacity); r.setProperty('--r', T.radius + 'px');
      if (T.bgImage) { document.body.style.backgroundImage = 'linear-gradient(rgba(255,244,234,.55),rgba(255,227,204,.55)),url("' + String(T.bgImage).replace(/["\\)]/g, '') + '")'; document.body.style.backgroundSize = 'cover'; document.body.style.backgroundPosition = 'center'; } })();

    /* ---------- kerangka ---------- */
    const B = S.brand || {};
    document.title = B.name + ' — ' + String(B.tagline || '').replace(/\.$/, '');
    const md = document.querySelector('meta[name=description]'); if (md) md.content = B.desc || '';
    $('#brand-name').textContent = B.name || '';
    $('#top-wa').addEventListener('click', (e) => { e.preventDefault(); contactSheet({}); });
    let taps = 0, tt = 0; $('.brand').addEventListener('click', (e) => { taps = Date.now() - tt < 700 ? taps + 1 : 1; tt = Date.now(); if (taps >= 3) { e.preventDefault(); location.href = '/' + ADMIN; } });
    const showTesti = SHOW.testimoni !== false && (S.testimoni || []).length;
    const nav = [['#produk', 'Produk']]; if (SHOW.reseller !== false) nav.push(['#reseller', 'Reseller']); if (SHOW.trust !== false) nav.push(['#percaya', 'Kepercayaan']); if (showTesti) nav.push(['#testimoni', 'Testimoni']); if (SHOW.rules !== false) nav.push(['#aturan', 'Aturan']); if (SHOW.faq !== false) nav.push(['#faq', 'FAQ']);
    $('#nav').innerHTML = nav.map((n) => '<a href="' + n[0] + '">' + n[1] + '</a>').join('');

    function page() {
      const ig = C.instagram ? '<a class="btn" href="https://instagram.com/' + esc(C.instagram) + '" target="_blank" rel="noopener">' + tIcon('ig', 26) + 'Instagram</a>' : '';
      let h = '<section class="hero"><div class="wrap"><div class="card glass"><h1>' + esc(B.tagline) + '</h1><p>' + esc(B.desc) + '</p><div class="row"><a class="btn pri" href="#produk">Lihat produk</a><button class="btn" data-contact="1">Chat WhatsApp</button>' + (tgLink() ? '<a class="btn" href="' + tgLink() + '" target="_blank" rel="noopener">Asisten 24/7 Telegram</a>' : '') + (SHOW.reseller !== false ? '<button class="btn" data-tpl="reseller">Join Reseller</button>' : '') + ig + '</div>' +
        ((S.stats || []).length ? '<div class="stats">' + S.stats.map((s) => '<div class="stat glass"><b>' + esc(s.n) + '</b><span>' + esc(s.l) + '</span></div>').join('') + '</div>' : '') + '</div></div></section>';
      h += '<section id="produk"><div class="wrap"><h2>Produk</h2><p class="sub">Harga sudah final. Pilih produk, bayar lewat QRIS atau transfer, lalu konfirmasi via WhatsApp.</p><div class="tools"><input class="inp search" id="q" type="search" placeholder="Cari produk…" aria-label="Cari produk" autocomplete="off"><div class="chips" id="cats"></div></div><div class="grid" id="grid"></div></div></section>';
      const R = S.reseller || {};
      if (SHOW.reseller !== false) h += '<section id="reseller"><div class="wrap"><div class="reseller glass"><div style="flex:1 1 280px"><h2>' + esc(R.title) + '</h2><p class="sub" style="margin:0">' + esc(R.text) + '</p></div><button class="btn dark" data-tpl="reseller">' + esc(R.cta || 'Join Reseller') + '</button></div></div></section>';
      if (SHOW.trust !== false) { const Tr = S.trust || {}; h += '<section id="percaya"><div class="wrap"><h2>' + esc(Tr.title) + '</h2><p class="sub">' + esc(Tr.intro) + '</p><div class="cols"><div class="card glass"><ul class="ok">' + (Tr.points || []).map((p) => '<li><span>' + esc(p) + '</span></li>').join('') + '</ul></div>' +
        '<div class="card glass"><h3>Identitas usaha</h3><dl class="kv"><dt>Nama usaha</dt><dd>' + esc(B.name) + '</dd><dt>Pemilik</dt><dd>' + esc(B.owner) + '</dd>' + (C.jam ? '<dt>Jam layanan</dt><dd>' + esc(C.jam) + '</dd>' : '') + (Tr.legal || []).map((x) => '<dt>' + esc(x.l) + '</dt><dd>' + esc(x.v) + '</dd>').join('') + '</dl>' +
        '<div class="row" style="margin-top:14px">' + (C.instagram ? '<a class="btn sm" href="https://instagram.com/' + esc(C.instagram) + '" target="_blank" rel="noopener">Instagram @' + esc(C.instagram) + '</a>' : '') + (C.email ? '<a class="btn sm" href="mailto:' + esc(C.email) + '">' + esc(C.email) + '</a>' : '') + (Tr.links || []).map((l) => '<a class="btn sm" href="' + esc(l.u) + '" target="_blank" rel="noopener">' + esc(l.t) + '</a>').join('') + '</div></div></div></div></section>'; }
      if (showTesti) h += '<section id="testimoni"><div class="wrap"><h2>Kata pelanggan</h2><p class="sub">Testimoni dari pelanggan nyata. Data pribadi disamarkan.</p><div class="cols">' + S.testimoni.map((t, i) => '<div class="card glass testi">' + (t.img ? '<img src="' + esc(t.img) + '" alt="Testimoni ' + esc(t.produk || '') + '" loading="lazy" draggable="false" data-zoom="' + i + '">' : '') + (t.teks ? '<p>“' + esc(t.teks) + '”</p>' : '') + '<div class="who">' + esc(t.nama) + ' <span>' + esc([t.produk, t.tanggal].filter(Boolean).join(' · ')) + '</span></div></div>').join('') + '</div></div></section>';
      if (SHOW.rules !== false) h += '<section id="aturan"><div class="wrap"><h2>Aturan & garansi</h2><p class="sub">Baca sebelum membeli. SNK khusus tiap produk ada di kartu produk.</p><div class="cols">' + (S.rules || []).map((r) => '<div class="card glass"><h3>' + esc(r.t) + '</h3><p style="white-space:pre-line">' + esc(r.d) + '</p></div>').join('') + '</div></div></section>';
      if (SHOW.faq !== false) h += '<section id="faq"><div class="wrap"><h2>Pertanyaan umum</h2><div style="margin-top:14px">' + FAQ.map((f) => '<details class="faq glass"><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>').join('') + '</div></div></section>';
      $('#app').innerHTML = h;
      $('#foot').innerHTML = '<b>' + esc(B.name) + '</b> — ' + esc(B.owner) + '<div class="links">' + (dest('admin').wa ? '<a href="' + waLink('', 'admin') + '" target="_blank" rel="noopener">WhatsApp ' + esc(dest('admin').name) + '</a>' : '') + (tgLink() ? '<a href="' + tgLink() + '" target="_blank" rel="noopener">Telegram Asisten 24/7</a>' : '') + (C.instagram ? '<a href="https://instagram.com/' + esc(C.instagram) + '" target="_blank" rel="noopener">Instagram</a>' : '') + (C.email ? '<a href="mailto:' + esc(C.email) + '">' + esc(C.email) + '</a>' : '') + '</div><div>© ' + new Date().getFullYear() + ' ' + esc(B.name) + '. Harga dan stok dapat berubah sewaktu-waktu. Data pesanan hanya dipakai untuk memproses pesananmu.</div>';
    }

    function list() {
      $('#cats').innerHTML = ['all'].concat(cats()).map((c) => '<button class="chip' + (state.cat === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === 'all' ? '' : catIcon({ cat: c }, 22)) + (c === 'all' ? 'Semua' : esc(c)) + '</button>').join('');
      const q = state.q.trim().toLowerCase(), rows = PR.filter((p) => (state.cat === 'all' || p.cat === state.cat) && (!q || (p.cat + ' ' + p.name).toLowerCase().includes(q)));
      $('#grid').innerHTML = rows.length ? rows.map((p) => { const s = snk(p), low = typeof p.stock === 'number' && p.stock > 0 && p.stock <= 10;
        return '<article class="prod glass"><div class="ph">' + catIcon(p, 56) + '<div class="cat">' + esc(p.cat) + '</div></div><h3>' + esc(p.name) + '</h3><div class="dur">Durasi ' + dur(p.days) + (low ? ' · <b>Sisa ' + p.stock + '</b>' : '') + '</div><div class="pr">' + rp(p.price) + '</div><button class="btn pri" data-buy="' + esc(p.id) + '"' + (soldOut(p) ? ' disabled>Stok kosong' : '>Beli sekarang') + '</button><button class="btn sm" data-ask="' + esc(p.id) + '">Tanya stok dulu</button>' + (s.length ? '<details class="snkd"><summary>Lihat SNK</summary>' + lineList(s) + '</details>' : '') + '</article>'; }).join('') : '<div class="empty glass" style="grid-column:1/-1">Produk tidak ditemukan.</div>';
    }

    /* ---------- sheet ---------- */
    function sheet(html) { closeSheet(); const r = $('#sheet-root'); r.innerHTML = '<div class="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button class="btn sm x" data-close aria-label="Tutup">✕</button>' + html + '</div></div>'; document.body.style.overflow = 'hidden'; $('.scrim', r).addEventListener('mousedown', (e) => { if (e.target.classList.contains('scrim')) closeSheet(); }); return $('.sheet', r); }
    function closeSheet() { $('#sheet-root').innerHTML = ''; document.body.style.overflow = ''; }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

    function checkout(id) {
      const p = PR.find((x) => x.id === id); if (!p || soldOut(p)) return;
      const mx = typeof p.stock === 'number' ? Math.min(10, p.stock) : 10, s = snk(p);
      const sh = sheet('<div class="hd">' + catIcon(p, 48) + '<h3>Pesan ' + esc(p.name) + '</h3></div><p class="sub" style="margin:0 0 6px">' + esc(p.cat) + ' · ' + dur(p.days) + ' · ' + rp(p.price) + '</p><form id="cf" autocomplete="off"><div class="field"><label for="c-q">Jumlah</label><select class="inp" id="c-q">' + Array.from({ length: mx }, (_, i) => '<option>' + (i + 1) + '</option>').join('') + '</select></div><div class="field"><label for="c-n">Nama</label><input class="inp" id="c-n" required maxlength="60" placeholder="Nama kamu"></div>' +
        (P.askEmail ? '<div class="field"><label for="c-e">' + esc(P.emailLabel) + '</label><input class="inp" id="c-e" type="email" maxlength="120" placeholder="nama@email.com"></div>' : '') + '<div class="field"><label for="c-t">Catatan (opsional)</label><textarea class="inp" id="c-t" maxlength="300"></textarea></div>' +
        (s.length ? '<div class="sum"><b>SNK produk</b>' + lineList(s) + '</div>' : '') + '<label class="agree"><input type="checkbox" id="c-ok" required> <span>Saya sudah membaca dan menyetujui SNK serta aturan &amp; garansi toko.</span></label><button class="btn pri block" type="submit">Lanjut ke pembayaran</button></form>');
      $('#cf', sh).addEventListener('submit', (e) => { e.preventDefault(); pay(p, { qty: +$('#c-q', sh).value, nama: $('#c-n', sh).value.trim(), email: P.askEmail ? $('#c-e', sh).value.trim() : '', note: $('#c-t', sh).value.trim() }); });
    }

    function pay(p, o) {
      const uniq = P.kodeUnik > 0 ? 1 + Math.floor(Math.random() * P.kodeUnik) : 0, total = p.price * o.qty + uniq;
      const accs = (P.accounts || []).filter((a) => a.no).map((a) => '<div class="acc"><div><b>' + esc(a.bank) + ' · ' + esc(a.no) + '</b><small>a.n. ' + esc(a.name || P.holder) + '</small></div><button class="btn sm" data-copy="' + esc(a.no) + '">Salin</button></div>').join('');
      const sh = sheet('<h3>Pembayaran</h3><div class="sum"><div>' + esc(p.name) + ' × ' + o.qty + '</div><div class="t"><span>Total</span><span>' + rp(total) + '</span></div>' + (uniq ? '<small>Termasuk kode unik ' + rp(uniq) + '. Bayar tepat sesuai total.</small>' : '') + '</div>' +
        '<div class="qris" id="qr"><img src="' + esc(P.qrisImage) + '" alt="QRIS"></div><p style="text-align:center;font-size:14px">Penerima: <b>' + esc(P.qrisName || P.holder) + '</b></p>' + (accs ? '<h3 style="margin-top:14px;font-size:16px">Atau transfer</h3>' + accs : '') +
        '<div class="warn">' + esc(P.note) + '</div><button class="btn pri block" id="go">✔ Sudah payment — lanjut konfirmasi</button><button class="btn block" style="margin-top:8px" id="more">Pilihan chat lain (tanya dulu, dll)</button><button class="btn block" style="margin-top:8px" data-close>Batal</button>');
      $('#qr img', sh).addEventListener('error', function () { this.parentNode.textContent = 'QRIS belum dipasang. Gunakan transfer di bawah.'; });
      $('#more', sh).onclick = () => contactSheet({ pid: p.id, nama: o.nama });
      $('#go', sh).onclick = async function () {
        this.disabled = true; this.textContent = 'Menyiapkan…'; let id = 'ZTO-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Array.from(crypto.getRandomValues(new Uint8Array(3))).map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(), tot = total;
        if (S._api) { try { const r = await fetch('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: p.id, qty: o.qty, nama: o.nama, email: o.email, note: o.note, uniq }) }); const j = await r.json(); if (r.ok && j.id) { id = j.id; tot = j.total; } else if (j.error === 'stok') { toast('Maaf, stok tidak cukup. Muat ulang halaman.'); this.disabled = false; this.textContent = '✔ Sudah payment — lanjut konfirmasi'; return; } } catch (e) { /* lanjut tanpa server */ } }
        confirmStep(p, o, id, tot);
      };
    }

    function confirmStep(p, o, id, total) {
      const msg = 'Halo kak, aku sudah melakukan pembayaran.\n\nNo. pesanan: ' + id + '\nProduk: ' + p.name + ' (' + dur(p.days) + ') × ' + o.qty + '\nTotal: ' + rp(total) + '\nNama: ' + o.nama + (o.email ? '\nEmail: ' + o.email : '') + (o.note ? '\nCatatan: ' + o.note : '') + '\n\nBukti pembayaran aku lampirkan di chat ini 🙏';
      const steps = (P.afterSteps && P.afterSteps.length ? P.afterSteps : ['Tekan “Salin data pesanan”.', 'Tekan “Buka WhatsApp Admin” (chat terisi otomatis; jika tidak, tempel pesannya).', 'Lampirkan screenshot / bukti pembayaran di chat WhatsApp lalu kirim.', 'Tunggu verifikasi admin. Akses dikirim setelah bukti pembayaran diterima.']);
      const sh = sheet('<h3>Konfirmasi pembayaran (wajib)</h3><p class="sub" style="margin:0 0 8px">Pesanan <b>' + esc(id) + '</b> dicatat. Pesanan baru diproses setelah bukti bayar kamu kirim ke WhatsApp.</p><ol class="steps">' + steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol><textarea class="inp" id="ms" readonly rows="9">' + esc(msg) + '</textarea>' +
        '<div class="row" style="margin-top:12px"><button class="btn block" id="cp">1. Salin data pesanan</button><button class="btn pri block" id="wa">2. Buka WhatsApp ' + esc(dest('admin').name) + '</button></div><button class="btn block" style="margin-top:8px" data-close>Selesai</button>');
      $('#cp', sh).onclick = () => { $('#ms', sh).select(); copy(msg, 'Data pesanan disalin'); }; $('#wa', sh).onclick = () => openWA(msg, 'admin');
    }

    /* ---------- hubungi (template WhatsApp) ---------- */
    const fill = (t, prod, nama) => String(t).replace(/\{produk\}/g, prod ? prod.name + ' (' + dur(prod.days) + ')' : '(sebutkan produk)').replace(/\{nama\}/g, nama || '(nama kamu)');
    function contactSheet(o) {
      state.to = 'auto'; const tg = tgLink(), A = dest('admin'), W = dest('owner');
      const opts = '<option value="">— Belum pilih produk —</option>' + cats().map((c) => '<optgroup label="' + esc(c) + '">' + PR.filter((p) => p.cat === c).map((p) => '<option value="' + esc(p.id) + '"' + (o.pid === p.id ? ' selected' : '') + '>' + esc(p.name) + ' — ' + rp(p.price) + '</option>').join('') + '</optgroup>').join('');
      const sh = sheet('<h3>Hubungi kami</h3><p class="sub" style="margin:0 0 4px">Pilih pesan siap pakai, lalu WhatsApp terbuka otomatis dengan isi chatnya.</p><div class="field"><label for="k-p">Produk (opsional)</label><select class="inp" id="k-p">' + opts + '</select></div><div class="field"><label for="k-n">Nama (opsional)</label><input class="inp" id="k-n" maxlength="60" value="' + esc(o.nama || '') + '" placeholder="Nama kamu"></div>' +
        '<div class="field"><label>Kirim ke</label><div class="chips" id="k-to"><button type="button" class="chip on" data-to="auto">Otomatis</button><button type="button" class="chip" data-to="admin">' + esc(A.name) + '</button><button type="button" class="chip" data-to="owner">' + esc(W.name) + '</button></div></div>' +
        '<div class="tpls">' + TPL.map((t) => '<button type="button" class="tpl glass" data-t="' + esc(t.id) + '">' + tIcon(t.icon, 40) + '<span>' + esc(t.label) + '</span></button>').join('') + '</div>' + (tg ? '<a class="tpl glass wide" href="' + tg + '" target="_blank" rel="noopener">' + tIcon('tg', 40) + '<span>Asisten 24/7 di Telegram<small>Tanya kapan saja lewat bot</small></span></a>' : ''));
      $('#k-to', sh).addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (!b) return; state.to = b.dataset.to; sh.querySelectorAll('#k-to .chip').forEach((c) => c.classList.toggle('on', c === b)); });
      sh.querySelector('.tpls').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const t = TPL.find((x) => x.id === b.dataset.t), prod = PR.find((x) => x.id === $('#k-p', sh).value); openWA(fill(t.text, prod, $('#k-n', sh).value.trim()), state.to === 'auto' ? t.to : state.to); });
    }

    /* ---------- chatbot ---------- */
    function bot() {
      const root = $('#bot-root'), Bt = S.bot || {}, tg = tgLink();
      root.innerHTML = '<button class="fab" id="fab" aria-label="Buka chat">💬</button><div class="bot glass" id="bot" role="dialog" aria-label="' + esc(Bt.name) + '"><header><span>' + esc(Bt.name) + '</span><span class="row" style="gap:6px"><button class="btn sm" data-contact="1">WA</button>' + (tg ? '<a class="btn sm" href="' + tg + '" target="_blank" rel="noopener">Telegram 24/7</a>' : '') + '<button class="btn sm" id="bx" aria-label="Tutup">✕</button></span></header><div class="msgs" id="msgs"></div><div class="qs" id="qs"></div><form id="bf"><input class="inp" id="bi" placeholder="Ketik pertanyaan…" maxlength="120" aria-label="Pertanyaan"><button class="btn pri sm" type="submit">Kirim</button></form></div>';
      const msgs = $('#msgs'), add = (t, w) => { const m = document.createElement('div'); m.className = 'm ' + w; m.textContent = t; msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; };
      $('#qs').innerHTML = FAQ.slice(0, 5).map((f, i) => '<button class="chip" data-q="' + i + '">' + esc(f.q) + '</button>').join('');
      let started = false; const toggle = (on) => { $('#bot').classList.toggle('on', on); if (on && !started) { started = true; add(Bt.hello, 'b'); } };
      $('#fab').onclick = () => toggle(!$('#bot').classList.contains('on')); $('#bx').onclick = () => toggle(false);
      const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9\u00C0-\u024F ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
      function answer(t) { add(t, 'u'); const w = words(t); let best = null, bs = 0; FAQ.forEach((f) => { const kw = words((f.k || '') + ' ' + f.q), sc = w.reduce((s, x) => s + (kw.some((k) => k === x || (x.length > 4 && (k.includes(x) || x.includes(k)))) ? 1 : 0), 0); if (sc > bs) { bs = sc; best = f; } });
        setTimeout(() => { if (best) add(best.a, 'b'); else { add(Bt.fallback, 'b'); const m = document.createElement('div'); m.className = 'm b'; m.innerHTML = '<button class="btn pri sm" data-contact="1">Chat WhatsApp</button>' + (tg ? ' <a class="btn sm" href="' + tg + '" target="_blank" rel="noopener">Bot Telegram</a>' : ''); msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight; } }, 250); }
      $('#qs').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) answer(FAQ[+b.dataset.q].q); });
      $('#bf').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#bi'), v = i.value.trim(); if (v) { i.value = ''; answer(v); } });
    }

    /* ---------- notifikasi pembelian NYATA (dari pesanan yang dikonfirmasi admin) ---------- */
    function social() {
      const rc = (S.recent || []).slice(0, 6); if (!rc.length || (S.social || {}).enabled === false) return;
      const ago = (ts) => { const m = Math.max(1, Math.round((Date.now() - ts) / 60000)); return m < 60 ? m + ' menit lalu' : m < 1440 ? Math.round(m / 60) + ' jam lalu' : Math.round(m / 1440) + ' hari lalu'; };
      const box = document.createElement('div'); box.className = 'sp glass'; box.setAttribute('role', 'status'); document.body.appendChild(box); let i = 0;
      const show = () => { const r = rc[i++ % rc.length]; box.innerHTML = '<span>🛍️</span><div><b>' + esc(r.who) + '</b> membeli ' + esc(r.prod) + '<small>' + ago(r.ts) + '</small></div><button aria-label="Tutup">✕</button>'; box.classList.add('on'); setTimeout(() => box.classList.remove('on'), 5500); };
      box.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { box.remove(); clearInterval(iv); } }); const iv = setInterval(show, 14000); setTimeout(show, 6000);
    }

    /* ---------- event ---------- */
    document.addEventListener('click', (e) => {
      const z = e.target.closest('[data-zoom]');
      if (z) { const t = S.testimoni[+z.dataset.zoom]; sheet('<img src="' + esc(t.img) + '" alt="" draggable="false" style="width:100%;border-radius:14px">'); return; }
      const t = e.target.closest('[data-buy],[data-contact],[data-ask],[data-tpl],[data-cat],[data-close],[data-copy]'); if (!t) return;
      if (t.dataset.buy) checkout(t.dataset.buy);
      else if (t.dataset.contact !== undefined) contactSheet({});
      else if (t.dataset.ask) contactSheet({ pid: t.dataset.ask });
      else if (t.dataset.tpl) { const tp = TPL.find((x) => x.id === t.dataset.tpl); if (tp) openWA(fill(tp.text, null, ''), tp.to); }
      else if (t.dataset.cat) { state.cat = t.dataset.cat; list(); }
      else if (t.hasAttribute('data-close')) closeSheet();
      else if (t.dataset.copy) copy(t.dataset.copy, 'Nomor disalin');
    });
    document.addEventListener('contextmenu', (e) => { if (e.target.closest('.testi,[data-zoom],.sheet img')) e.preventDefault(); });
    document.addEventListener('input', (e) => { if (e.target.id === 'q') { state.q = e.target.value; list(); } });
    page(); list(); bot(); social();
    const dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)'); const setLogo = () => { $('#logo').src = dark && dark.matches ? 'logo-mark-dark.png' : 'logo-mark-light.png'; }; setLogo(); if (dark && dark.addEventListener) dark.addEventListener('change', setLogo);
  }
})();
