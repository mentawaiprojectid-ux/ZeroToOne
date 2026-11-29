/* Pembuat hash sandi admin. Jalankan:  node buat-sandi.js "SANDI-BARU-KAMU"
   Hasilnya ditempel ke Vercel > Settings > Environment Variables > ADMIN_PASS_HASH. Jangan commit sandi aslinya. */
const L = require('./api/_lib');
const pw = process.argv[2];
if (!pw || pw.length < 16) { console.log('Pakai: node buat-sandi.js "sandi-minimal-16-karakter"'); process.exit(1); }
console.log(L.hashPass(pw));
