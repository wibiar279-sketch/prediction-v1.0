# Uji mundur skor

Menjawab satu pertanyaan: **apakah kriteria halaman ini pernah benar?** Hasilnya ditampilkan di halaman sebagai
"Rapor uji mundur" dan disimpan bertanggal di `src/js/content/backtest.js` (ringkas) dan
`research/backtest-result.json` (lengkap).

## Mengulang

```bash
npm run backtest:fetch              # candle mingguan semua pasangan USDT dari arsip publik Binance → research/cache/ (tidak di-commit)
node tools/backtest/fetch.mjs --llama   # riwayat harian fee, pendapatan, dan stablecoin dari DefiLlama (butuh api.llama.fi dan stablecoins.llama.fi)
npm run backtest                    # hitung, tulis research/backtest-result.json dan src/js/content/backtest.js
npm run build                       # tanam hasilnya ke dist/index.html
```

Di balik proxy: awali dengan `NODE_USE_ENV_PROXY=1`. Hasilnya deterministik (acak-ulang memakai benih tetap). Tanpa data
DefiLlama, bagian fee dilewati dan halaman menuliskannya sebagai "belum diuji".

## Cara

1. **Semesta tanpa bias selamat.** Semua pasangan USDT yang pernah ada di arsip `data.binance.vision`, termasuk yang
   sudah dihapus. Dibuang: stablecoin, mata uang fiat, emas bertoken, token berbungkus, token berpengungkit
   (`…UP/DOWN/BULL/BEAR`), dan 122 saham/ETF bertoken yang didaftarkan sejak Juni 2026 (`NVDAB`, `TSLAB`, `SPYB`, …).
   38 ganti nama disambung (MATIC→POL, LEND→AAVE, TON→GRAM, NANO→XNO, …) hanya bila harganya memang bersambung;
   pemecahan token (BNX, QUICK, SUN, STRAX, DREP, COCOS) disesuaikan; kode yang dipakai ulang oleh koin lain (LUNA, VEN)
   dipisah. Peleburan ke koin yang sudah ada (AGIX dan OCEAN ke FET, NU dan KEEP ke T) dihitung "hilang", bukan mati.
   Daftar lengkapnya ada di `meta.catatanData` pada berkas hasil.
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

## Hasil (17 Des 2026; 553 koin, 155 sudah berhenti; 2017–2026)

Angka dasar, sebelum skor apa pun: dalam 3 tahun hanya **11,3%** koin mengalahkan Bitcoin, koin tengah menghasilkan
**0,15×** hasil Bitcoin, **12,8%** turun 90% atau lebih, dan 12% hilang dari bursa.

### Kriteria dari harga

| Klaim | Diukur pada | Hubungan searah klaim (selang 90%) | Arah benar | Putusan |
|---|---|---|---|---|
| Lebih tua dan sudah melewati pasar turun → lebih jarang mati | turun ≥ 90%, 3 th | +0,124 (0,095 … 0,153) | 6/6 | didukung, sedang |
| Di bawah 2 tahun → lebih sering mati | turun ≥ 90%, 3 th | +0,110 (0,068 … 0,152) | 6/6 | didukung, sedang |
| Ramai diperdagangkan → lebih jarang mati | turun ≥ 90%, 3 th | +0,017 (−0,003 … 0,038) | 5/6 | belum terbukti |
| Sudah jatuh ≥ 90% dari puncak → jarang kembali | vs Bitcoin, 3 th | +0,128 (0,101 … 0,165) | 9/9 | didukung, sedang |
| Baru mengungguli Bitcoin → terus unggul | vs Bitcoin, 1 th | −0,096 (−0,160 … −0,019) | 3/11 | **terbantah**, kecil |
| Sama, jangka 3 tahun | vs Bitcoin, 3 th | −0,068 (−0,127 … −0,018) | 2/7 | **terbantah**, kecil |

Likuiditas: volume kecil hampir tidak menambah peluang turun 90%, tetapi kuat menambah peluang **hilang dari bursa**
(bila "hilang" dihitung gagal: +0,177, selang 0,109 … 0,262).

### Kriteria dari fee, pendapatan, dan stablecoin (DefiLlama)

Sampel jauh lebih kecil: 136 koin ber-fee dan 22 jaringan ber-stablecoin, kebanyakan baru sejak 2021. Klaim, jangka
(104 minggu, bukan 156, karena riwayatnya pendek), dan jumlah koin minimum per tanggal ditulis sebelum datanya dianalisis.

| Klaim | Diukur pada | Hubungan searah klaim (selang 90%) | Arah benar | Koin-tanggal | Putusan |
|---|---|---|---|---|---|
| Fee besar → lebih jarang mati (15 poin) | turun ≥ 90%, 2 th | −0,054 (−0,280 … 0,059) | 2/3 | 149 | data kurang |
| Fee besar → hasil lebih baik | vs Bitcoin, 2 th | +0,060 (−0,031 … 0,164) | 5/7 | 287 | belum terbukti |
| Fee sedang naik → hasil lebih baik | vs Bitcoin, 1 th | +0,052 (−0,056 … 0,142) | 6/9 | 464 | belum terbukti |
| Pendapatan protokol nol → hasil lebih buruk | vs Bitcoin, 2 th | −0,071 (−0,135 … −0,008) | 2/6 | 255 | **terbantah**, kecil |
| Stablecoin bertambah → hasil lebih baik (10 poin) | vs Bitcoin, 1 th | −0,305 (−0,342 … −0,267) | 0/6 | 86 | **terbantah**, besar |
| Mata rantai terlemah makin kuat → hasil lebih baik | vs Bitcoin, 2 th | +0,076 (−0,008 … 0,153) | 5/7 | 287 | belum terbukti |

Mata rantai terlemah vs rata-rata: selisih hubungan +0,021 (−0,010 … 0,061), lebih tajam di 5 dari 7 tanggal →
**belum terbukti**. Hanya tiga dari lima mata rantai (pakai, tumbuh, pendapatan ada/nol) yang bisa dihitung dari data lama.

Bacaan: yang didukung sejarah adalah **penolakan** (terlalu muda, sudah jatuh 90%). Yang berbau pertumbuhan (baru
mengungguli Bitcoin, stablecoin melonjak) justru berbalik. Fee dan rantai nilai arahnya benar tetapi belum bisa
dibedakan dari kebetulan.

## Akibat pada skor (v2.3)

Atas keputusan pemakai, dua kriteria yang terbantah (momentum 5 poin, stablecoin 10 poin) dicabut dari "Ruang naik" dan
15 poinnya dipindah ke "belum jatuh 90% dari puncak" (15 bila belum, 0 bila sudah). Ini **penyetelan sesudah melihat
data**: tabel di atas tidak lagi boleh dibaca sebagai bukti bebas untuk kriteria pengganti. Bukti yang sah baru ada bila
ciri itu tetap benar pada tanggal pembentukan sesudah 7 Des 2026; jalankan ulang `npm run backtest` kelak dan bandingkan.
Catatan: halaman menghitung jarak dari puncak dengan harga tertinggi sepanjang masa dari CoinGecko bila ada; uji ini
memakai harga tertinggi di Binance. Untuk koin yang terdaftar di Binance sesudah puncaknya, halaman lebih keras.

### Pergeseran pada data nyata (17 Des 2026)

Skor 31 koin dihitung dua kali dengan kode skor halaman itu sendiri: v2.2 (commit `f840f96`) dan v2.3. Halaman hasil
build lalu dijalankan di Chromium dengan data yang sama; 31 dari 31 koin dan urutannya cocok dengan hitungan.

Sumber (semuanya publik): harga, nilai pasar, suplai, dan jarak dari puncak dari CoinGecko; candle mingguan dari arsip
publik Binance (bulanan sampai 30 Nov, harian 1–16 Des); fee, pendapatan, dan stablecoin dari DefiLlama. Saat itu
Bitcoin 64% di bawah puncaknya.

| | v2.2 | v2.3 |
|---|---|---|
| Bertahan dan masih punya ruang | 5 | 8 |
| Tahan banting, ruang naik sempit | 11 | 8 |
| Ruang lebar, rawan mati | 4 | 5 |
| Lemah di keduanya | 10 | 9 |
| Gugur di saringan | 1 | 1 |

- Ruang naik: naik di 14 koin, turun di 17. Daya tahan tidak berubah di satu koin pun.
- Enam koin pindah kelompok: ETH, SOL, LINK (tahan banting → masih punya ruang), TAO dan KAS (lemah → ruang lebar),
  ADA (ruang lebar → lemah).
- 17 dari 31 koin sudah jatuh 90% atau lebih dari puncaknya dan mendapat 0 dari 15.
- **Sembilan koin berada kurang dari 2 poin persen dari batas 90%**: SUI −90,02%, LTC −90,22%, ONDO −90,49%,
  JUP −90,77%, TON −91,02%, UNI −91,29% di satu sisi; KAS −89,37%, PENDLE −89,05%, NEAR −88,87% di sisi lain.
  Untuk koin-koin ini 15 poin ditentukan oleh gerak harga sehari, bukan oleh sesuatu yang diuji. Halaman menulisnya
  di baris kriteria itu (v2.3.1).
- Ini potret satu hari di tengah pasar turun yang dalam; bukan bukti bahwa kriteria baru meramal lebih baik.

### Kriteria fee (v2.3.2)

Data nyata yang sama memperlihatkan fee US$6 ribu setahun mendapat 8 dari 15 poin karena sedang naik. Sejak v2.3.2
poin arah tidak boleh melebihi poin besaran. Akibatnya pada 17 Des 2026: Daya tahan turun di 21 koin, tiga koin (AVAX,
DOT, SUI) pindah dari "tahan banting" ke "lemah di keduanya", sehingga kelompok itu menjadi 5 dan "lemah" menjadi 12.
Perubahan ini tidak bersandar pada uji mundur: klaim `fee` menguji besaran saja (data kurang) dan klaim `tumbuh`
menguji arah saja (belum terbukti); cara menggabungkannya menjadi poin tidak pernah diuji.

## Batas, ditulis terang

- **Bukan uji 5–10 tahun.** Data hanya cukup untuk 1–3 tahun; halaman ini menuju jangka yang lebih panjang.
- **Dua sampai tiga putaran pasar**, semuanya masa ketika Bitcoin mengungguli hampir semua koin.
- **Hanya Binance.** Koin yang mati sebelum terdaftar tidak terlihat → angka kematian masih terlalu rendah. Umur dan
  volume diukur di Binance, bukan sejak koin lahir atau di seluruh pasar.
- **Tidak bisa diuji** dengan data yang ada: harga dibanding pendapatan dan pengenceran (butuh jumlah koin beredar pada
  tanggal itu), pendapatan yang benar-benar sampai ke pemegang token, ETF, pedagang berizin, aktivitas pengembang,
  unlock, peringkat nilai pasar (tidak ada catatan "keadaannya pada tanggal itu").
- **Data fee tidak bebas bias selamat.** DefiLlama mengisi mundur riwayat protokol yang masih dilacaknya; protokol yang
  mati dan dihapus tidak ikut. Pemetaan protokol → kode koin lewat kode yang sama, diperiksa satu per satu: kode yang
  proyeknya berbeda (XAI, ALPHA, SLP, MASK, ADX, LIT, …) dibuang; daftar ada di `fee.pemetaan` pada berkas hasil.
- **Stablecoin: hanya ±14 jaringan per tanggal** (86 koin-tanggal). Arahnya konsisten (0 dari 6 tanggal mendukung
  klaim), tetapi sampel sekecil itu mudah digerakkan beberapa koin.
- **Tidak dipakai menyetel bobot.** Dua belas klaim ditulis di muka; 83 pasangan ciri × hasil × jangka lain ikut dihitung
  dan disimpan apa adanya, tanpa putusan. Label besar-kecil efek (|ρ| < 0,05 sangat kecil, < 0,1 kecil, < 0,2 sedang)
  ditambahkan sesudah hasil dilihat dan hanya membantu membaca.
- Hubungan terbesar sekitar 0,1–0,15: cukup untuk **membuang yang buruk**, tidak cukup untuk memilih pemenang.
