# Riwayat perubahan

## 2.2 — 17 Des 2026

### Baru
- **Rapor uji mundur**: kriteria berbasis harga diadu dengan candle mingguan semua pasangan USDT yang pernah ada di
  Binance (698 koin, 176 sudah berhenti; 2017–2026), tanpa bias selamat dan tanpa mengintip masa depan. Enam klaim
  ditulis di muka dengan aturan putusan tetap: umur, saringan di bawah 2 tahun, dan peringatan jatuh 90% **didukung**;
  likuiditas didukung tetapi efeknya sangat kecil; poin "lebih kuat dari Bitcoin 6 dan 12 bulan" **terbantah**.
- Angka dasar ditampilkan di halaman: dalam 3 tahun 11,5% koin mengalahkan Bitcoin, 12,6% turun 90% atau lebih.
- `tools/backtest/` (unduh, mesin murni, penjalan) dan `research/README.md` (cara, hasil, batas, cara mengulang).

### Diubah
- Keterangan kriteria momentum kini menyebut hasil uji mundurnya. Bobotnya **belum** diubah: itu keputusan pemakai.
- Metodologi tidak lagi menyebut semua bobot "belum diuji balik"; ditulis mana yang sudah dan mana yang belum.

### Belum
- Fee, harga dibanding pendapatan, stablecoin, dan ambang rantai nilai belum diuji (butuh riwayat DefiLlama).

## 2.1 — 17 Des 2026

### Baru
- **Rantai nilai** (tab pertama di rincian koin, "Kenapa naik?"): tiap koin dibaca sebagai rantai sebab-akibat dari
  pemakaian berbayar sampai harga, dengan status per mata rantai, alasan nilainya bisa naik, yang menahannya, syarat
  yang harus terjadi, dan tanda alasannya patah. Koin jenis uang memakai rantai tersendiri (kelangkaan dan pemegang).
  Sebelumnya kolom "Kenapa bisa naik" hanya terisi untuk 5 dari 31 koin.
- Tombol "Salin ke catatan tesis" mengisi kolom catatan yang masih kosong dari rantai nilai, tanpa menimpa tulisan.
- Lembar data yang dikirim ke AI kini memuat rantai nilai, jadi komentar dan riset AI bisa merujuknya.

### Diperbaiki
- Grafik garis di layar sempit: label ujung diganti baris legenda dan label sumbu x tidak lagi bertabrakan.

## 2.0 — 16 Des 2026

### Struktur
- Satu berkas 3.385 baris dipecah menjadi modul ES berlapis (`src/js/…`) dan dirakit kembali oleh `build.mjs` menjadi
  satu berkas mandiri `dist/index.html` dengan hash CSP yang dihitung saat build.
- Lapisan data, AI, dan kuantum tidak lagi memanggil UI; mereka mengumumkan peristiwa lewat `core/bus.js`.
- Ditambah: ESLint, uji unit (`node:test`), penjaga lapisan, uji asap Chromium dengan jaringan tiruan, dan CI.

### Baru
- **Grafik multi-rentang**: candle 1 detik – 1 minggu, pembaruan langsung lewat WebSocket (cadangan: tanya ulang
  berkala), volume, rata-rata 20/50, skala log, geser dan perbesar, garis silang, tabel data.
- **Kerucut ramalan** (simulasi historis tersaring, gejolak EWMA) dengan **uji maju** yang hasilnya ditulis di samping
  grafik: cakupan pita 90% dan 50%, dibanding pita gejolak-tetap, plus uji "apakah arah bisa ditebak".
- **Meja risiko**: sumbangan risiko per koin, beta dan porsi gerak yang dijelaskan Bitcoin, VaR/CVaR dari sejarah,
  penurunan terdalam, uji tekanan pada enam krisis nyata dan tiga guncangan andaian, kipas tiga tahun.
- **Lab kuantum**: VaR portofolio lewat estimasi amplitudo + bagi dua, diadu dengan hitungan pasti dan Monte Carlo,
  dan percobaan skala galat. Kalimat hasilnya mengikuti kemiringan yang terukur.
- Tampilan gelap dan terang dengan token warna; palet deret grafik diuji untuk buta warna pada kedua permukaan.

### Diperbaiki
- Klien AI: jawaban dialirkan (SSE) dengan batas waktu total dan batas diam; alat pencarian web versi terbaru dengan
  mundur otomatis; model cadangan sisi-server untuk penolakan pengaman; biaya dihitung menurut model yang benar-benar
  melayani dan token cache dihargai benar; `effort` rendah untuk langkah merapikan.
- Warna tidak lagi ditulis tangan di JS (palet donat 17 warna, biru/jingga korelasi, putih di kanvas): semuanya token.
- Ruas rencana beli diwarnai menurut peran (Bitcoin, Ethereum, satelit), bukan menurut urutan.
- Daftar pantau digulung di tempat dengan kepala tabel menempel; rincian koin ikut terlihat saat daftar digulir.

### Dihapus
- Huruf hias Fredoka (±37 KB), tiga tema warna lama, latar bergradasi dan bercak dekoratif.
- Gaya CSS yang tidak dipakai (`.flow`, `.news`, lingkar skor lama, `--ma1/--ma2`).
- Nama dan rujukan lama di komentar dan teks ("i1", nama berkas pra-modul).

### Tetap
- Kunci penyimpanan di browser tidak berubah: isian, tesis, riset AI, ramalan, keranjang, dan rencana dari versi 1.x
  terbaca apa adanya.
- Saringan, dua skor, putusan aturan, korelasi, dan lab uji maju menghitung angka yang sama (47 uji diri tetap lulus).

## 1.1 dan sebelumnya
Versi satu-berkas. Catatan rancangannya tersimpan sebagai komentar di modul yang bersangkutan.
