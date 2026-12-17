# Uji PDF berpassword di GitHub Pages

Jalankan setelah versi di cabang utama selesai diterbitkan. Skrip memeriksa halaman Indonesia dan Inggris terhadap HTML di checkout ini, dengan normalisasi akhir baris. Gunakan Node.js 22 atau lebih baru, Python 3.11 atau lebih baru, Google Chrome dan Microsoft Edge.

Dari direktori utama repo, jalankan perintah berikut dalam lingkungan pengujian. Jika Python tidak tersedia sebagai `python`, atur variabel `TEST_PYTHON` ke lokasi interpreter.

```sh
npm install --prefix _tests --no-save --package-lock=false playwright@1.66.0
python -m pip install "pypdf[crypto]==6.21.4"
node _tests/live-password.mjs
```

Skrip membuat PDF BCA dan Jago sintetis di memori dengan enkripsi AES-128 dan AES-256. Setiap eksekusi memakai satu kata sandi acak untuk semua file. Pengujian mencakup kolom kosong, kata sandi salah dan benar, saldo, ekspor CSV, serta impor sesudah jaringan diputus. Skenario gabungan hanya menguji dua file dengan kata sandi yang sama.

Setiap sesi harus mencatat satu GET awal tanpa isi permintaan, tanpa permintaan HTTP tambahan atau WebSocket. Pemeriksaan penyimpanan mencakup localStorage, sessionStorage, IndexedDB dan Cache Storage dalam profil uji. Cakupan ini terbatas pada aktivitas aplikasi yang terlihat oleh Playwright.

Periksa delapan hasil PASS di terminal. Laporan lokal `_tests/live-password.json` diabaikan Git. Jangan sertakan dokumen pribadi dalam pengujian.
