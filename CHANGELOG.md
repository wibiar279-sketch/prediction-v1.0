# Riwayat perubahan

## 2.3.2 — 17 Des 2026

### Diubah (skor "Daya tahan", kriteria fee)
- Kriteria fee tetap 15 poin = besaran fee setahun (sampai 8) + arahnya (sampai 7), tetapi **poin arah kini tidak boleh
  melebihi poin besaran**. Sebelumnya fee yang sedang naik dari hampir nol mendapat poin arah penuh: Polkadot dengan
  fee US$6 ribu setahun mendapat 8 dari 15. Baris kriterianya menulis bila poin arah dibatasi.
- Pada data 17 Des 2026: Daya tahan turun di 21 dari 31 koin (1 sampai 6 poin), tidak naik di satu pun. Tiga koin
  pindah dari "tahan banting" ke "lemah di keduanya": AVAX, DOT, SUI. Ruang naik tidak berubah.

### Yang perlu diingat
- Ini perbaikan nalar, **bukan** hasil uji mundur. Uji mundur menguji besaran fee dan arah fee secara terpisah dan
  belum bisa memastikan keduanya; gabungan keduanya menjadi poin tidak pernah diuji, sebelum maupun sesudah perubahan ini.
- Koin alat bayar yang punya data fee (XRP, DOGE, LTC, BCH) ikut turun, padahal fee murah adalah tujuan rancangannya.
  Koin alat bayar tanpa data fee (KAS) tidak dinilai di kriteria ini. Ketidakseragaman itu sudah ada sebelumnya dan
  belum diputuskan.

## 2.3.1 — 17 Des 2026

Halaman untuk pertama kalinya dijalankan dengan data nyata (bukan data tiruan uji asap). Tiga cacat terlihat dan diperbaiki.

### Diperbaiki
- **TON berganti nama jadi Gram di Binance (29 Jun 2026).** Halaman masih meminta `TONUSDT`, sehingga riwayat harga,
  candle langsung, dan kedalaman pasarnya kosong. Koin kini punya isian `bn` (simbol pasangan di Binance); `sym` tetap
  `TON` supaya catatan dan isian tersimpan tetap terbaca. Riwayat di bawah nama baru baru 25 minggu.
- **Fee Render tidak ditemukan.** DefiLlama mencatatnya sebagai "Render Network BME"; nama itu ditambahkan.

### Ditambah
- **Catatan "dekat batas" pada kriteria "belum jatuh 90% dari puncak".** Kriteria ini hanya dua tingkat (15 atau 0).
  Bila harga kurang dari 2 poin persen dari batas, barisnya menulis bahwa poin itu bisa berbalik dalam sehari.
  Pada 17 Des 2026, 9 dari 31 koin berada di jarak itu.
- `research/README.md`: pergeseran skor v2.2 → v2.3 pada data nyata 31 koin, beserta sumbernya.

## 2.3 — 17 Des 2026

### Diubah (skor "Ruang naik")
- Dua kriteria yang terbantah uji mundur dicabut poinnya: **"lebih kuat dari Bitcoin 6 dan 12 bulan" (5)** dan
  **"stablecoin di jaringannya bertambah" (10)**. Datanya tetap ditampilkan di tab Skor sebagai keterangan bertanda
  "terbantah uji mundur", tidak masuk pembagi.
- Lima belas poin itu dipindah ke kriteria baru **"belum jatuh 90% dari puncak" (15)**: 15 bila belum, 0 bila sudah.
  Dua tingkat saja, persis seperti yang diuji (didukung di 9 dari 9 tanggal).
- Rantai nilai: stablecoin tidak lagi menentukan status mata rantai "pemakaian bertambah" (hanya laju fee); untuk koin
  jenis uang, "tidak kalah dari Bitcoin" tetap dibaca dari hasil 6 dan 12 bulan tetapi ditulis sebagai keadaan
  sekarang, bukan ramalan.

### Yang perlu diingat
- Penggantian ini dibuat **sesudah** hasil uji mundur dilihat. Rapor uji mundur karena itu bukan lagi bukti bebas
  untuk kriteria pengganti; halaman menuliskannya di kriteria itu, di rapor, dan di metodologi.
- Skor Ruang naik semua koin bergeser. Koin yang sudah jatuh 90% dari puncaknya kehilangan sampai 15 poin; jaringan
  yang dulu mendapat poin dari stablecoin yang tumbuh kehilangan poin itu.

## 2.2 — 17 Des 2026

### Baru
- **Rapor uji mundur**: klaim halaman diadu dengan sejarah, tanpa bias selamat dan tanpa mengintip masa depan. Sumber:
  candle mingguan semua pasangan USDT yang pernah ada di Binance (553 koin, 155 sudah berhenti; 2017–2026) dan riwayat
  harian fee, pendapatan, dan stablecoin dari DefiLlama (136 koin ber-fee, 22 jaringan). Dua belas klaim ditulis di
  muka dengan aturan putusan tetap:
  - **didukung**: umur, saringan di bawah 2 tahun, peringatan jatuh 90% dari puncak;
  - **terbantah**: "lebih kuat dari Bitcoin 6 dan 12 bulan" (5 poin), "stablecoin bertambah" (10 poin; sampel kecil),
    dan "pendapatan nol = rantai putus";
  - **belum terbukti**: likuiditas, besar fee, arah fee, dan "mata rantai terlemah lebih tajam daripada rata-rata".
- Angka dasar ditampilkan di halaman: dalam 3 tahun 11,3% koin mengalahkan Bitcoin, 12,8% turun 90% atau lebih.
- `tools/backtest/` (unduh, mesin murni, uji fee, penjalan) dan `research/README.md` (cara, hasil, batas, cara mengulang).

### Diubah
- Keterangan tiap kriteria yang punya klaim teruji (umur, likuiditas, fee, stablecoin, momentum) kini menyebut hasil
  uji mundurnya. Bobot **belum** diubah: itu keputusan pemakai, dan menyetel bobot pada data yang sama akan menipu.
- Catatan kaki tab "Kenapa naik?" menyebut bahwa rantai nilai belum terbukti lewat uji mundur.
- Metodologi tidak lagi menyebut semua bobot "belum diuji balik"; ditulis mana yang sudah dan mana yang belum.

### Diperbaiki
- Chip status di kepala halaman melipat di layar sempit (daftar sumber yang gagal tidak lagi melebarkan halaman).

### Belum
- Harga dibanding pendapatan, pengenceran, ETF, dan unlock tidak bisa diuji: tidak ada catatan jumlah koin beredar dan
  status tiap koin dari waktu ke waktu.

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
