# Zero To One — Toko + Panel Admin (Vercel)

Folder `api/` WAJIB ada (fungsi server Vercel). Semua file lain datar.

## Pasang (sekali saja)
1. Upload isi ZIP ini ke repo GitHub (folder `api/` ikut), lalu Import ke Vercel.
2. Vercel > Storage > buat **Upstash Redis** (gratis) > hubungkan ke proyek (otomatis mengisi KV_REST_API_URL / KV_REST_API_TOKEN).
3. Vercel > Settings > Environment Variables, isi 3 variabel (nilai dari chat, JANGAN taruh di file/GitHub):
   - `ADMIN_USER`
   - `ADMIN_PASS_HASH`
   - `SESSION_SECRET`
4. Redeploy.
5. Buka toko, **ketuk logo 3x** atau langsung `/kelola-zto7k2q` > login. Data awal (10 produk, SNK, dll.) terisi otomatis saat login pertama.

## Pakai
- Semua diedit di panel: produk (vendor, harga modal -> harga otomatis rumus SOP, bisa manual), stok, kategori & SNK, QRIS/rekening, testimoni, template WA, tema.
- Tekan **Simpan perubahan** -> toko langsung berubah.
- Pesanan: muncul saat pembeli menekan "Sudah payment". Tekan **Selesai** setelah bukti bayar masuk WA -> stok berkurang & muncul notifikasi pembelian nyata (nama disamarkan).
- Cadangan: tab Sistem > Unduh cadangan.

## Ganti sandi
`node buat-sandi.js "sandi-baru-minimal-16-karakter"` -> tempel hasil ke `ADMIN_PASS_HASH` -> Redeploy.
Ganti `SESSION_SECRET` untuk mengeluarkan semua sesi.

## Catatan
- Keamanan ada di login server (bukan di nama halaman). Login dibatasi 5x/15 menit.
- Pesanan otomatis terhapus setelah 90 hari. Gambar disimpan di Redis (batas ~600 KB/gambar).
- Screenshot tidak bisa dicegah 100%; testimoni sudah di-blur permanen di gambar.
