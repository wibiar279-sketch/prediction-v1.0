# i2 — meja kripto jangka panjang, dan halaman saham per pasar

Alat bantu berpikir untuk investor perorangan yang berniat memegang aset bertahun-tahun. Tiap halaman adalah **satu
berkas HTML mandiri**: tanpa server, tanpa skrip dari luar, bisa dibuka langsung dari disk.

| Berkas | Isi | Patokan |
|---|---|---|
| `dist/index.html` | Kripto: koin untuk dipegang 5–10 tahun | Bitcoin |
| `dist/saham-idx.html` | Saham Bursa Efek Indonesia (61 saham) | IHSG |
| `dist/saham-usa.html` | Saham Amerika Serikat (103 saham) | S&P 500 |
| `dist/saham-can.html` | Saham Kanada, Bursa Toronto (72 saham) | S&P/TSX |
| `dist/saham-jpn.html` | Saham Jepang, Bursa Tokyo (72 saham) | Nikkei 225 |
| `dist/saham-hkg.html` | Saham Hong Kong (68 saham) | Hang Seng |
| `dist/saham-sgp.html` | Saham Singapura (41 saham) | Straits Times |
| `dist/saham-aus.html` | Saham Australia (68 saham) | S&P/ASX 200 |
| `dist/saham-ind.html` | Saham India, NSE (69 saham) | Nifty 50 |
| `dist/saham-gbr.html` | Saham Inggris, Bursa London, harga dalam pence (77 saham) | FTSE 100 |
| `dist/saham-deu.html` | Saham Jerman, Xetra (67 saham) | DAX Kursindex (indeks harga) |

> Bukan nasihat keuangan dan bukan jaminan untung. Kripto bisa turun 75% atau lebih, dan sebagian besar koin akhirnya
> mati. Saham bisa turun lebih dari separuh dan bertahun-tahun tidak kembali.

## Cara pakai

Buka `dist/index.html` di browser. Selesai. Semua saringan, skor, grafik, meja risiko, korelasi, dan lab kuantum berjalan
tanpa AI dan tanpa kunci apa pun. AI bersifat opsional: tempel kunci Claude API milik Anda di Pengaturan (ikon roda gigi).

### Dua cara membuka

| Cara | Alamat | Kapan berubah |
|---|---|---|
| Berkas unduhan | `dist/index.html` dan `dist/saham-<pasar>.html` di perangkat Anda | Tidak pernah, sampai diunduh ulang |
| Alamat web (GitHub Pages) | `https://wibiar279-sketch.github.io/prediction-v1.0/` (kripto) dan `…/saham-<pasar>.html` untuk tiap pasar saham | Tiap cabang `main` berubah dan lolos pemeriksaan; halaman saham juga tiap malam hari bursa |

Alamat web baru hidup setelah dua langkah sekali saja oleh pemilik repo:

1. Di GitHub: **Settings → Pages → Build and deployment → Source**, pilih **GitHub Actions**.
2. Gabungkan kode ke cabang `main` (alur `.github/workflows/pages.yml` berjalan sendiri sesudah itu).

Yang perlu diketahui: alamat itu publik (siapa pun yang tahu bisa membukanya; halaman tidak berisi data pribadi dan kunci
API tetap di browser masing-masing). Catatan, keranjang, dan pengaturan tersimpan per alamat, jadi yang dibuat di berkas
unduhan tidak muncul di alamat web. Nomor versi tertulis di kaki halaman pada kedua cara.

## Isi halaman, dan apa yang diramalkan tiap bagian

Tiap bagian menjawab satu pertanyaan, dan tiap ramalan diuji terhadap masa lalu **di layar**. Bila ujinya gagal, halaman menulisnya.

| Bagian | Pertanyaan yang dijawab | Yang melihat ke depan | Cara diuji |
|---|---|---|---|
| Ringkasan pasar | Sedang di fase apa pasar ini? | Jarak Bitcoin dari puncak dibanding dasar siklus lalu | Tafsiran pola, ditandai bukan ramalan |
| Saringan + dua skor | Koin mana yang layak diperiksa? | Daya tahan dan ruang naik (sengaja tidak dijumlah) | Bobot = pilihan rancangan. Sudah diuji mundur (lihat Rapor uji mundur): umur dan −90% dari puncak didukung; momentum dan stablecoin terbantah lalu dicabut dari skor (v2.3) dan diganti "belum jatuh 90% dari puncak"; fee belum terbukti; ETF, suplai, unlock tidak bisa diuji |
| Rincian koin | Ada alasan memegang ini alih-alih Bitcoin? | Putusan aturan + kaitan dengan Bitcoin | Aturan tetap; AI hanya boleh setuju atau lebih hati-hati |
| Rantai nilai (tab "Kenapa naik?") | Lewat jalan apa nilai koin ini bisa naik, dan jalan itu tersambung atau tidak? | Syarat yang harus terjadi supaya naik + tanda alasannya patah | Aturan tetap dari data yang sama dengan skor; putusan ikut mata rantai terlemah; uji mundur pada 136 koin ber-fee belum membuktikannya (arah benar, selang masih memuat nol) |
| Grafik multi-rentang | Seberapa liar koin ini bergerak? | Kerucut ramalan (pita 50% dan 90%) pada 1 detik – 1 minggu | Uji maju: cakupan pita vs hasil nyata, dibanding pita "gejolak tetap" |
| Pembanding di grafik | Koin ini unggul atau kalah dari BTC dan ETH? | Garis persen perubahan sejak candle paling kiri; korelasi, beta, nisbah gejolak | Catatan masa lalu, bukan ramalan; daftar pembanding dari 4 kriteria tertulis yang dihitung ulang (`domain/benchmark.js`) |
| Rencana beli | Berapa rupiah per bulan per koin? | – | Hitungan langsung |
| Meja risiko | Kalau rencana ini saya jalankan, seberapa sakit jatuhnya? | VaR/CVaR, uji tekanan 6 krisis nyata, kipas 3 tahun | Dari sejarah; arah dinolkan; batasan ditulis di tempat |
| Korelasi | Apa yang benar-benar berkaitan? | – | Selang 95% (Fisher z), koreksi Benjamini–Hochberg |
| Makro & dana besar | Suasana apa yang melatari? | – (daya ramalnya kecil, ditulis terang) | Tidak masuk skor |
| Lab kuantum | Apakah logika kuantum menambah sesuatu? | Peluang mengalahkan Bitcoin 52 minggu; VaR sebulan | Uji maju skor Brier vs angka dasar; aturan menang-kalah ditulis di muka |
| Rapor ramalan AI | Apakah peluang dari AI lebih baik dari menebak? | Tiga peluang per riset | Dinilai otomatis setelah 12 bulan (skor Brier) |

### Lab kuantum: simulasi, bukan komputer kuantum

Browser tidak punya qubit. Yang dijalankan adalah tiruan vektor keadaan di prosesor biasa:

- **Estimasi amplitudo** (tanpa estimasi fase, Suzuki dkk. 2020) untuk peluang sebuah koin mengalahkan Bitcoin.
- **QAOA** (keadaan awal Dicke + pencampur XY) untuk memilih keranjang, diadu dengan hitung-semua.
- **VaR portofolio** lewat estimasi amplitudo + bagi dua (gagasan Woerner & Egger 2019), diadu dengan hitungan pasti dan
  undian Monte Carlo berjumlah panggilan sama, plus percobaan skala galat (teori: −1 lawan −0,5 pada skala log-log).

Tidak ada angka lab yang masuk saringan, skor, putusan, meja risiko, atau AI. Kalimat hasilnya mengikuti angka terukur.

## Halaman saham per pasar

Satu pasar = satu berkas HTML (`dist/saham-<pasar>.html`), supaya tiap pasar punya indeks pembanding, mata uang, dan
daftar sahamnya sendiri. Yang sudah ada: sepuluh pasar (lihat tabel di atas). Halaman-halaman itu saling bertaut lewat
deret tombol di bawah bilah navigasi, asal berkasnya berada di folder yang sama. Halaman saham menjawab tiga pertanyaan secara terpisah:

1. **Harga:** dibanding sejarahnya sendiri, saham ini sedang murah atau mahal? Ukurannya harga dibagi rata-rata 200
   minggu, lalu dicari persentilnya dalam seluruh sejarah nisbah itu. 20% terendah = "murah", 20% tertinggi = "mahal".
2. **Rekam jejak:** dalam 3, 5, dan 10 tahun, hasil harganya mengalahkan indeks pasarnya atau tidak?
3. **Laporan keuangan:** murahnya karena pasar sedang takut, atau karena bisnisnya memburuk? Enam pemeriksaan dibaca dari
   beberapa tahun buku terakhir (lihat "Laporan keuangan" di bawah).

Lalu halaman itu **menguji dirinya sendiri**: bagian "Uji mundur" memeriksa, tanpa mengintip ke depan, apakah "murah"
menurut ukuran (1) pernah berarti sesuatu di pasar itu. Hasilnya ditulis apa adanya, termasuk bila tidak mendukung.

**Kenapa datanya tidak diambil dari browser seperti kripto.** Tidak ada sumber harga saham gratis yang mengizinkan
permintaan langsung dari halaman web tanpa kunci. Jadi pengambilan data dipindah ke GitHub Actions:

```
markets/idx.json ──► tools/market/fetch.mjs ──► data/idx.json ──► build.mjs ──► dist/saham-idx.html
 (daftar saham,       (GitHub Actions, tiap       (penutupan         (data ditanam     (tidak membuka koneksi
  indeks pembanding)   malam hari bursa)           mingguan 20 th)    ke dalam HTML)    ke mana pun)
```

Alur `.github/workflows/market-data.yml` berjalan tiap malam hari bursa di cabang `main` (11.23 UTC). Pengambil data
membuang batang harga sesi yang belum tutup, jadi tiap pasar selalu memakai penutupan final terakhirnya: bursa Asia
hari itu, bursa Eropa dan Amerika hari sebelumnya. Alur itu menyimpan data dan halaman yang berubah ke
repositori, lalu memanggil alur penerbitan Pages. Bila sumber menolak satu pasar, data terakhir pasar itu tetap dipakai,
pasar lain tetap diperbarui, dan kepala halaman menulis umur datanya.

### Laporan keuangan

Tujuannya satu: membedakan "murah" dari "bermasalah". Untuk tiap emiten diambil empat tahun buku terakhir, angka 12
bulan terakhir, dan neraca kuartal terakhir (`tools/market/fundamentals.mjs` → `data/fund/<pasar>.json`), lalu
`src/js/domain/fundamental.js` menjalankan enam pemeriksaan:

| Pemeriksaan | Lolos bila | Catatan |
|---|---|---|
| Laba di setiap tahun buku | semua tahun buku dan 12 bulan terakhir laba | |
| Daya tahan laba | laba 12 bulan terakhir ≥ 70% rata-rata tahun-tahun sebelumnya | |
| Pendapatan | tahun buku terakhir ≥ tahun buku pertama yang ada | nominal, tanpa penyesuaian inflasi |
| Arus kas bebas | positif di lebih dari separuh tahun | dilewati untuk bank dan lembaga keuangan |
| Utang | utang bersih ≤ ekuitas | dilewati untuk bank dan lembaga keuangan |
| ROE | laba ÷ ekuitas ≥ 8% | |

Golongannya: **lolos semua**, **campuran**, **lemah** (12 bulan terakhir rugi, atau separuh lebih gagal), atau **data
kurang**. Ringkasan pasar lalu memisahkan saham murah menjadi "murah, laporan lolos semua" dan "murah, laporan lemah".

PER dan PBV ditulis **hanya bila bisa dipercaya**. PER dihitung dua jalan (harga ÷ laba per saham, dan nilai pasar ÷
laba bersih); bila keduanya berselisih lebih dari 20%, hasilnya di bawah 1,5×, atau ada stock split dalam 90 hari
terakhir, PER tidak ditulis dan halaman menyebut alasannya. Emiten yang melapor dalam mata uang lain dari harga sahamnya
(batu bara Indonesia berdolar AS, saham Tiongkok di Hong Kong, dan seterusnya) dikonversi dengan kurs penutupan terakhir.
Saham yang satu unitnya di bursa bukan satu saham di laporan diberi isian `unitsPerShare` di profil pasar (CDI ResMed di
Australia: 10; Berkshire Hathaway kelas B: 1.500).

Yang harus diketahui:

- **Ambangnya dipilih sebelum melihat hasil dan tidak diuji mundur.** Sumbernya hanya memuat empat tahun buku dan tidak
  mencatat kapan tiap angka terbit, jadi uji tanpa mengintip ke depan tidak bisa dibuat. Ini pemeriksaan kewajaran,
  bukan sinyal yang terbukti.
- **Satu kali tengok ke belakang** ditanam di bagian Uji mundur tiap halaman: emiten digolongkan hanya dari tahun-tahun
  buku sebelum yang terakhir, lalu hasil harganya terhadap indeks dicatat sampai sekarang. Per 18 Des 2026, golongan
  "lolos semua" unggul atas "lemah" di empat pasar, seri di satu, dan kalah di empat (lihat `CHANGELOG.md`). Jadi
  **lolos semua tidak berarti hasil harga yang lebih baik**: pemeriksaan ini menggambarkan apa yang dibeli dan seberapa
  rapuh, bukan meramal hasil.
- Angkanya ringkasan pihak ketiga, bukan laporan asli emiten. Aksi korporasi (pemisahan anak usaha, penjualan unit)
  membuat pendapatan tampak "menyusut" padahal bisnisnya tidak memburuk; satu kali rugi karena penurunan nilai aset
  membuat laba tampak "anjlok". Pemeriksaan yang gagal berarti "baca laporan aslinya", bukan "hindari".
- Aturan utang ≤ ekuitas keras terhadap usaha padat modal (utilitas, jalan tol, menara, properti sewa), terhadap
  pabrikan yang punya lengan pembiayaan (otomotif), dan terhadap perusahaan yang ekuitasnya habis karena pembelian
  kembali saham. Ekuitas negatif menggagalkan pemeriksaan utang saja; ROE-nya tidak dihitung.
- Sumbernya tidak memberi laba per saham, jadi PER di sini = nilai pasar ÷ laba bersih 12 bulan terakhir, dan pemeriksaan
  silang dua jalan baru bekerja bila angka itu tersedia. Penjaga yang tersisa: batas kewajaran, jumlah saham kuartalan
  yang harus cocok dengan tahunan, dan jeda 90 hari sesudah stock split.
- Laporan keuangan disegarkan kira-kira seminggu sekali (berkas yang umurnya belum 6 hari dilewati). Bila sumber menolak,
  alur tidak gagal: halaman memakai laporan terakhir dan menulis tanggalnya; tanpa berkas laporan, halaman kembali
  menjadi halaman harga saja.

### Saringan gabungan

Di atas daftar saham ada satu pilihan yang menyisakan hanya saham yang memenuhi beberapa syarat sekaligus:

| Saringan | Syarat |
|---|---|
| Murah | harga di zona murah terhadap sejarahnya sendiri |
| Murah + rekam jejak kuat | itu, dan mengalahkan indeks di semua rentang (3, 5, 10 tahun) yang datanya ada |
| Murah + laporan lolos semua | zona murah, dan semua pemeriksaan laporan keuangan lolos |
| Murah + laporan lemah | zona murah, dan laporan keuangan golongan "lemah" (daftar yang perlu dibaca paling hati-hati) |
| Murah + lolos semua + rekam jejak kuat | ketiga ukuran sekaligus |

Tombol "Tampilkan di tabel" di petak ringkasan memasang saringan yang sama. Selama saringan aktif, di atas tabel tampil
keterangan: arti saringan, hasil tengok ke belakang untuk gabungan itu di pasar tersebut, dan tombol "Tampilkan semua".

Yang harus diketahui:

- **Saringan hanya memilih baris; ini bukan daftar beli.** Dua ukuran yang digabung tidak menjadi lebih terbukti karena
  digabung.
- Bagian Uji mundur memuat tengok ke belakang untuk gabungan ini ("Digabung dengan harga"). Per 18 Des 2026, di sepuluh
  pasar digabung, saham yang saat itu murah dan lolos semua (65 saham) hasil tengahnya −5% terhadap indeks; yang murah
  dan lemah (45 saham) +3%. Per pasar jumlahnya terlalu kecil untuk menyimpulkan apa pun (lihat `CHANGELOG.md`).
- Makin banyak syarat, makin sedikit saham yang tersisa. Sedikit bukan berarti terpilih dengan baik: bisa saja sisanya
  tiga saham dari satu sektor yang sedang jatuh bersama.
- Saringan tidak diingat sesudah halaman dimuat ulang.

**Menambah pasar** (misalnya Australia): buat `markets/<pasar>.json` berisi akhiran simbol, indeks pembanding, dan daftar
saham, lalu dorong. Alur data mengambil semua berkas di `markets/`, jadi tidak ada kode atau alur yang perlu diubah.
Saham yang simbolnya di sumber berbeda dari kode tampilnya diberi isian `symbol` berisi simbol lengkap (contoh:
`BRK.B` ditulis `BRK-B`, `RCI.B` ditulis `RCI-B.TO`). Sesudah pengambilan pertama, baca catatan alurnya: saham yang
riwayatnya tidak ada di sumber sebaiknya dikeluarkan dari daftar.

Tiga penjaga yang berlaku untuk semua pasar:

- **Mata uang.** Saham yang diperdagangkan dalam mata uang lain dari pasarnya ditolak (contoh: Jardine Matheson di
  Singapura dan Compass di London berdolar AS). Harga London ditulis dalam pence; `sourceCurrency` di profil pasar
  menyebut nama mata uang menurut sumbernya bila berbeda dari yang ditampilkan.
- **Indeks pembanding harus indeks harga.** Harga saham di sini tidak menghitung dividen, jadi pembandingnya juga tidak
  boleh. DAX yang biasa dikutip menghitung dividen; karena itu Jerman memakai DAX Kursindex. Profil pasar boleh memberi
  pembanding cadangan (`benchmark.fallback`) dan catatan (`benchmark.note`) yang ikut tampil di halaman.
- **Imbal dividen di atas 15%** diberi tanda tanya: hampir selalu dividen khusus sekali bayar atau galat data.

**Batas yang harus diketahui sebelum memakainya:**

- Sumbernya titik data tidak resmi Yahoo Finance. Bisa salah, terlambat, atau berhenti kapan saja, dan ketentuannya
  untuk pemakaian pribadi. Repositori dan alamat web ini publik; menerbitkan ulang datanya adalah keputusan pemilik repo.
- Penyesuaian stock split dari sumber kadang keliru. Titik yang jelas salah (melompat lalu langsung kembali) ditambal
  otomatis; lompatan yang menetap ditandai "data ?" dan sahamnya tidak ikut uji mundur. Tanda itu juga mengenai
  kejadian asli seperti pemisahan anak usaha (contoh: Altria melepas Philip Morris International pada 2008).
- **Laporan keuangan hanya pemeriksaan kasar** atas empat tahun terakhir dan belum diuji mundur (lihat di atas). Tata
  kelola, mutu aset, dan prospek usaha tidak terbaca dari angka ringkasan.
- Daftar sahamnya dipilih tangan dan berisi saham yang masih ada hari ini, jadi uji mundurnya terlalu optimistis.
- Dividen tidak dihitung dalam hasil, hanya ditampilkan sebagai imbal 12 bulan terakhir.

## Struktur repo

```
src/
  index.html          kerangka halaman kripto (tempat {{CSP}}, {{CSS}}, {{JS}} diisi saat build)
  saham.html          kerangka halaman saham (sama, ditambah {{DATA}} dan {{TITLE}})
  styles/             tokens → base → layout → components → charts → sections
  fonts/              Plus Jakarta Sans, DM Mono (ditanam sebagai base64 saat build)
  js/
    config.js         semua ambang, alamat, dan tarif di satu tempat
    content/          daftar koin, tesis awal, glosarium, catatan bertanggal
    core/             bus peristiwa, DOM, format angka, jaringan, RNG berbenih, state, penyimpanan
    domain/           saringan + skor, rantai nilai, statistik, kaitan dengan Bitcoin, kerucut ramalan, rapor ramalan
    risk/             hitungan portofolio: sumbangan risiko, VaR/CVaR, uji tekanan, kipas
    quantum/          QAE, QAOA, lab uji maju, VaR kuantum
    data/             pemuat: pasar, riwayat mingguan, candle multi-rentang + WebSocket, fundamental, makro
    ai/               klien Claude (streaming SSE), anggaran, prompt, riset dua langkah, fakta makro
    ui/               tiap bagian halaman + grafik kanvas
    main.js           penyambung peristiwa dan titik mulai halaman kripto
    saham.js          titik mulai halaman saham (hitungan: domain/equity.js dan domain/fundamental.js; tampilan: ui/equity.js)
    selftest.js       61 uji hitungan yang bisa dijalankan dari halaman ("Uji diri")
markets/              satu berkas per pasar saham: indeks pembanding, akhiran simbol, daftar saham
data/                 potret harga per pasar, dan laporan keuangan di data/fund/ (ditulis GitHub Actions; jangan disunting tangan)
tests/                uji unit (node:test) untuk ramalan, risiko, kuantum, AI/SSE, inti, saham, pengolah data pasar
tools/                check-layers (penjaga arsitektur), smoke dan smoke-saham (Chromium), mock-network,
                      backtest/ (uji mundur skor kripto; hasilnya ditanam lewat src/js/content/backtest.js),
                      market/ (pengambil dan pembersih harga saham, pengambil laporan keuangan)
research/             cara, hasil, dan batas uji mundur (README.md) + hasil lengkap (backtest-result.json)
build.mjs             esbuild → satu berkas per halaman; menghitung hash CSP
dist/                 hasil build (ikut di-commit supaya bisa langsung dibuka)
```

### Aturan lapisan

`config/content (0) → core (1) → domain/quantum/risk (2) → data (3) → ai (4) → ui (5) → main/saham (6)`

Sebuah modul hanya boleh mengimpor dari lapisannya sendiri atau lapisan di bawahnya. Lapisan bawah memberi tahu lapisan
atas lewat peristiwa di `core/bus.js` (`emit('render')` dan sejenisnya), bukan dengan memanggil UI. `npm run layers`
menggagalkan build bila aturan ini dilanggar. Modul di `domain/`, `risk/`, dan `quantum/` murni: tanpa DOM, tanpa
jaringan, acaknya berbenih, jadi bisa diuji dan hasilnya bisa diulang.

## Mengembangkan

```bash
npm install
```

```bash
npm run check
```

```bash
npm run smoke
```

| Perintah | Isi |
|---|---|
| `npm run build` | `dist/index.html` dan `dist/saham-<pasar>.html` untuk tiap `data/<pasar>.json` (diperkecil) |
| `npm run dev` | build tanpa diperkecil, untuk membaca galat |
| `npm test` | uji unit |
| `npm run lint` | ESLint |
| `npm run layers` | penjaga aturan lapisan |
| `npm run check` | lint + lapisan + uji + build |
| `npm run backtest:fetch` lalu `npm run backtest` | unduh sejarah harga dari arsip publik Binance dan hitung ulang Rapor uji mundur (lihat `research/README.md`) |
| `npm run smoke` | buka hasil build di Chromium dengan jaringan tiruan (butuh Playwright); tambah `-- --mobile` untuk lebar ponsel |
| `npm run smoke:saham` | bangun halaman saham dari data tiruan dan buka di Chromium, layar lebar dan ponsel, dengan dan tanpa laporan keuangan |
| `npm run market:fetch -- idx` | ambil ulang harga satu pasar ke `data/` (butuh jaringan ke sumbernya; biasanya dijalankan GitHub Actions) |
| `npm run market:fund -- idx` | ambil ulang laporan keuangan satu pasar ke `data/fund/`; `FUND_FORCE=1` untuk mengabaikan batas umur 6 hari |

Sambungan langsung dari browser ke sumber data tidak tercakup uji di atas (uji asap memakai jaringan tiruan). Untuk memeriksanya dari
jaringan sendiri, ikuti `docs/UJI-SAMBUNGAN.md` (5 menit, tanpa biaya).

CI (`.github/workflows/ci.yml`) menjalankan semuanya dan menolak bila isi `dist/` tidak sama dengan hasil build dari `src/` dan `data/`.

## Sumber data

Halaman saham: lihat "Halaman saham per pasar" di atas (diambil GitHub Actions, bukan browser).

Halaman kripto: semua gratis dan tanpa kunci, dipanggil langsung dari browser:
CoinGecko dan CoinPaprika (pasar), Binance (candle; cermin `data-api.binance.vision` dicoba dulu; WebSocket untuk candle
langsung dengan cadangan tanya-ulang berkala), DefiLlama (fee, TVL, stablecoin), NY Fed (suku bunga), gold-api.com,
open.er-api.com (kurs), GitHub (aktivitas pengembang, atas klik).

## Keamanan

- **CSP ketat** ditanam saat build: skrip hanya yang hash-nya cocok, sambungan hanya ke alamat di daftar `CONNECT`
  (`build.mjs`). Menambah sumber data berarti menambah satu baris di sana.
- **Kunci API tidak pernah ada di kode atau repo.** Kunci Claude ditempel pengguna dan disimpan di `sessionStorage`
  (atau `localStorage` bila dipilih), lalu dikirim hanya ke `api.anthropic.com`.
- Semua teks dari jaringan dan dari AI di-escape sebelum masuk DOM. Jawaban AI melewati penjaga: sumber diambil kode dari
  hasil pencarian (bukan dari tulisan AI), angka yang tidak ada di lembar data ditandai, fakta tanpa sumber dipisah.
- Dana investasi, keranjang, dan catatan hanya disimpan di browser; tidak dikirim ke mana pun, termasuk ke AI.

Catatan jujur: memanggil API dari browser berarti kunci terlihat oleh siapa pun yang memegang perangkat itu. Ini wajar
untuk alat pribadi satu-pengguna; untuk dibagikan ke orang lain, taruh kunci di server perantara.

## AI (opsional)

- Model: `claude-sonnet-5-5` (mode Teliti) atau `claude-haiku-5-5` (mode Hemat; juga dipakai untuk langkah merapikan).
- Jawaban dialirkan (SSE), jadi permintaan panjang tidak putus oleh batas waktu dan kemajuan terlihat di layar.
- Pencarian web memakai versi alat terbaru, mundur ke versi lama bila API menolaknya.
- **Model cadangan sisi-server diaktifkan** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`) untuk mode
  Teliti: bila pengaman menolak sebuah permintaan, Anthropic mengalihkannya ke model lain. Biaya dihitung menurut model
  yang benar-benar melayani. Untuk mematikannya, kosongkan `AI_FALLBACK_BETA` di `src/js/config.js`.
- Batas belanja bulanan dijaga di browser; tiap tombol menampilkan taksiran biayanya sebelum ditekan.

## Batasan yang perlu diketahui

- Tidak ada metode yang terbukti menemukan pemenang besar sebelum naik. Bukti ilmiah yang ada berlaku untuk hitungan
  minggu sampai bulan, bukan 5–10 tahun.
- Sejarah kripto pendek dan daftar hanya berisi koin yang selamat: angka risiko cenderung **terlalu optimistis**.
- Kerucut dan kipas meramal **lebar** gerakan, bukan arah. Arah sengaja dinolkan.
- Grafik detik–jam ada untuk memahami gejolak dan memilih waktu mencicil, bukan untuk keluar-masuk.
- Indeks minggu memakai pembulatan waktu UTC; candle mingguan Binance dibuka Senin. Selisihnya konsisten antar koin dan
  tidak memengaruhi korelasi, tetapi tanggal uji tekanan dibaca dalam ketelitian satu minggu.

## Lisensi

MIT — lihat `LICENSE`.
