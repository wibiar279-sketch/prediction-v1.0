# Uji mundur skor

Menjawab satu pertanyaan: **apakah kriteria halaman ini pernah benar?** Hasilnya ditampilkan di halaman sebagai
"Rapor uji mundur" dan disimpan bertanggal di `src/js/content/backtest.js` (ringkas) dan
`research/backtest-result.json` (lengkap).

## Mengulang

```bash
npm run backtest:fetch   # unduh candle mingguan semua pasangan USDT dari arsip publik Binance → research/cache/ (tidak di-commit)
npm run backtest         # hitung, tulis research/backtest-result.json dan src/js/content/backtest.js
npm run build            # tanam hasilnya ke dist/index.html
```

Di balik proxy: `NODE_USE_ENV_PROXY=1 npm run backtest:fetch`. Hasilnya deterministik (acak-ulang memakai benih tetap).

## Cara

1. **Semesta tanpa bias selamat.** Semua pasangan USDT yang pernah ada di arsip `data.binance.vision`, termasuk yang
   sudah dihapus. Dibuang: stablecoin, mata uang fiat, token berbungkus, token berpengungkit (`…UP/DOWN/BULL/BEAR`).
   Ganti nama disambung (MATIC→POL, LEND→AAVE, …) hanya bila harganya memang bersambung; pemecahan token (BNX, QUICK,
   SUN, STRAX, DREP, COCOS) disesuaikan; kode yang dipakai ulang oleh koin lain (LUNA, VEN) dipisah. Daftar lengkapnya
   ada di `meta.catatanData` pada berkas hasil.
2. **Tanpa mengintip.** Tiap 1 Januari dan 1 Juli, ciri tiap koin dihitung hanya dari candle yang sudah tutup sebelum
   tanggal itu (`featuresAt`). Aturan halaman yang memakai tanggal tetap ("sudah melewati pasar turun 2022") diganti
   dengan penurunan yang benar-benar sudah dialami koin itu sebelum tanggal pembelian.
3. **Hasil** 52, 104, dan 156 minggu kemudian: `x` = selisih imbal hasil log terhadap Bitcoin; `mati` = harga dolar
   turun 90% atau lebih; `hilang` = berhenti diperdagangkan tanpa jatuh sedalam itu (tidak dihitung mati maupun hidup;
   uji kepekaan menghitungnya sebagai gagal).
4. **Ukuran.** Korelasi peringkat (Spearman) antara ciri dan hasil **per tanggal**, lalu dirata-rata. Selang 90% dari
   acak-ulang per tahun pembentukan (4.000 ulangan), karena tanggal dalam satu tahun saling bertumpang.
5. **Aturan putusan, ditulis sebelum hasil dilihat** (`CLAIMS` di `tools/backtest/run.mjs`):
   - *didukung*: arah sesuai klaim, selang 90% tidak memuat nol, arah benar di ≥ 75% tanggal, data ≥ 3 tahun;
   - *terbantah*: arah berlawanan dan selang 90% tidak memuat nol;
   - *belum terbukti*: selain itu; *data kurang*: di bawah 3 tahun.
6. **Tabel kelompok** selalu dibandingkan dengan koin lain pada tanggal yang sama. Menggabung semua tahun menyesatkan
   (paradoks Simpson): koin muda menumpuk di tahun ketika semua koin naik.

## Hasil (17 Des 2026; 698 koin, 176 sudah berhenti; 2017–2026)

| Klaim | Diukur pada | Hubungan searah klaim (selang 90%) | Arah benar | Putusan |
|---|---|---|---|---|
| Lebih tua dan sudah melewati pasar turun → lebih jarang mati | turun ≥ 90%, 3 th | +0,126 (0,096 … 0,156) | 6/6 | didukung, sedang |
| Di bawah 2 tahun → lebih sering mati | turun ≥ 90%, 3 th | +0,109 (0,058 … 0,159) | 6/6 | didukung, sedang |
| Ramai diperdagangkan → lebih jarang mati | turun ≥ 90%, 3 th | +0,022 (0,007 … 0,036) | 5/6 | didukung, sangat kecil |
| Sudah jatuh ≥ 90% dari puncak → jarang kembali | vs Bitcoin, 3 th | +0,115 (0,081 … 0,163) | 9/9 | didukung, sedang |
| Baru mengungguli Bitcoin → terus unggul | vs Bitcoin, 1 th | −0,091 (−0,159 … −0,011) | 3/11 | **terbantah**, kecil |
| Sama, jangka 3 tahun | vs Bitcoin, 3 th | −0,073 (−0,133 … −0,018) | 2/7 | **terbantah**, kecil |

Angka dasar, sebelum skor apa pun: dalam 3 tahun hanya 11,5% koin mengalahkan Bitcoin, koin tengah menghasilkan 0,15×
hasil Bitcoin, 12,6% turun 90% atau lebih, dan 15% hilang dari bursa.

## Batas, ditulis terang

- **Bukan uji 5–10 tahun.** Data hanya cukup untuk 1–3 tahun; halaman ini menuju jangka yang lebih panjang.
- **Dua sampai tiga putaran pasar**, semuanya masa ketika Bitcoin mengungguli hampir semua koin.
- **Hanya Binance.** Koin yang mati sebelum terdaftar tidak terlihat → angka kematian masih terlalu rendah. Umur dan
  volume diukur di Binance, bukan sejak koin lahir atau di seluruh pasar.
- **Belum diuji:** fee, harga dibanding pendapatan, stablecoin di jaringan, dan ambang rantai nilai (butuh riwayat
  DefiLlama; `fetch.mjs --llama` sudah disiapkan, `fees.mjs` masih kosong). **Tidak bisa diuji** dengan data yang ada:
  pendapatan ke pemegang token, ETF, pedagang berizin, aktivitas pengembang, suplai beredar, unlock, peringkat nilai
  pasar (tidak ada catatan "keadaannya pada tanggal itu").
- **Tidak dipakai menyetel bobot.** Enam klaim ditulis di muka; 42 pasangan ciri × hasil × jangka lain ikut dihitung
  dan disimpan apa adanya, tanpa putusan. Label besar-kecil efek (|ρ| < 0,05 sangat kecil, < 0,1 kecil, < 0,2 sedang)
  ditambahkan sesudah hasil dilihat dan hanya membantu membaca.
- Hubungan terbesar sekitar 0,1–0,15: cukup untuk **membuang yang buruk**, tidak cukup untuk memilih pemenang.
