# i2 — meja kripto jangka panjang, saham sepuluh pasar dalam satu halaman, dan agen riset terjadwal

Alat bantu berpikir untuk investor perorangan yang berniat memegang aset bertahun-tahun. Tiap halaman adalah **satu
berkas HTML mandiri**: tanpa server, tanpa skrip dari luar, bisa dibuka langsung dari disk.

| Berkas | Isi | Patokan |
|---|---|---|
| `dist/index.html` | Kripto: koin untuk dipegang 5–10 tahun | Bitcoin |
| `dist/saham.html` | Saham sepuluh pasar dalam satu berkas, dengan pemilih pasar: IDX (61), Amerika Serikat (103), Kanada (72), Jepang (72), Hong Kong (68), Singapura (41), Australia (68), India (69), Inggris (77, harga dalam pence), Jerman (67) | Indeks pasar masing-masing (IHSG, S&P 500, S&P/TSX, Nikkei 225, Hang Seng, Straits Times, S&P/ASX 200, Nifty 50, FTSE 100, DAX Kursindex) |
| `dist/kripto.html` | Kripto, halaman riset: 28 koin besar dengan mesin yang sama dengan halaman saham (harga terhadap sejarahnya, teknikal, jejak arus, catatan agen) | Bitcoin |

> Bukan nasihat keuangan dan bukan jaminan untung. Kripto bisa turun 75% atau lebih, dan sebagian besar koin akhirnya
> mati. Saham bisa turun lebih dari separuh dan bertahun-tahun tidak kembali.

## Cara pakai

Buka `dist/index.html` di browser. Selesai. Semua saringan, skor, grafik, meja risiko, korelasi, dan lab kuantum berjalan
tanpa AI dan tanpa kunci apa pun. AI bersifat opsional: tekan **Pasang kunci AI** di kepala halaman mana pun, tempel kunci
Claude API milik Anda, lalu tekan tombol bertanda ✦. Kunci itu hanya untuk tombol ✦; kunci agen terjadwal dipasang terpisah
di GitHub (lihat "AI klik dan agen terjadwal" di bawah).

### Dua cara membuka

| Cara | Alamat | Kapan berubah |
|---|---|---|
| Berkas unduhan | `dist/index.html`, `dist/saham.html`, `dist/kripto.html` di perangkat Anda | Tidak pernah, sampai diunduh ulang |
| Alamat web (GitHub Pages) | `https://wibiar279-sketch.github.io/prediction-v1.0/` (kripto, meja langsung), `…/saham.html` (saham; pasar tertentu: `…/saham.html?pasar=usa`), `…/kripto.html` (kripto, riset) | Tiap cabang `main` berubah dan lolos pemeriksaan; halaman saham juga dua kali sehari dan riset kripto tiga kali sehari dengan data baru |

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

## Halaman saham: sepuluh pasar dalam satu berkas

`dist/saham.html` memuat semua pasar. Deret tombol di bawah bilah navigasi memilih pasar; tiap pasar tetap punya indeks
pembanding, mata uang, dan daftar sahamnya sendiri, dan datanya baru diurai saat pasar itu dibuka. Pasar, saham, dan
tema terakhir diingat di browser. Tombol IDR di kepala halaman menampilkan harga dalam rupiah (satu kurs harian untuk
semua tanggal; persen perubahan dan laporan keuangan tetap menurut mata uang aslinya); `?pasar=usa` di alamat membuka pasar tertentu. Sampai versi 2.10 tiap pasar punya
berkas sendiri (`saham-<pasar>.html`); berkas-berkas itu sudah tidak dibuat lagi. Halaman saham menjawab tiga pertanyaan secara terpisah:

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
markets/idx.json ──► tools/market/fetch.mjs ──► data/idx.json ──► build.mjs ──► dist/saham.html
 (daftar saham,       (GitHub Actions,            (penutupan         (data ditanam     (tidak menghubungi
  indeks pembanding)   dua kali sehari)            mingguan 20 th)    ke dalam HTML)    siapa pun saat dibuka)
```

Alur `.github/workflows/market-data.yml` dijadwalkan di cabang `main`:

| Jadwal | Yang ditangkap |
|---|---|
| Senin–Sabtu 18.23 WIB (11.23 UTC) | Penutupan Asia hari itu; Sabtu sebagai cadangan untuk penutupan Jumat |
| Selasa–Sabtu 04.37 WIB (Senin–Jumat 21.37 UTC) | Penutupan Eropa dan Amerika, sesudah New York tutup |
| Tiap hari 15.37 WIB (08.37 UTC), kripto saja | Hari kripto habis pukul 07.00 WIB, dan sumbernya baru mengisi angkanya siang |

GitHub sering terlambat menjalankan jadwal: pada 22 dan 23 Des 2026 jadwal sore baru mulai sekitar 01.00 WIB. Halaman
menulis jam jadwal **dan** kapan data terakhir benar-benar berubah. Pengambil data membuang batang harga sesi yang belum
tutup, jadi tiap pasar selalu memakai penutupan final terakhirnya. Bila alurnya terlambat sampai lewat tengah malam waktu bursa, sumber
mengosongkan penutupan hari sebelumnya; penutupan itu lalu dibaca dari ringkasan di jawaban yang sama, dan data yang
sudah lebih baru tidak pernah ditimpa oleh yang lebih lama, baik per pasar maupun per saham. Alur itu menyimpan data dan halaman yang berubah ke
repositori, memanggil alur penerbitan Pages, lalu membandingkan yang tayang dengan yang disimpan. Bila sumber menolak satu pasar, data terakhir pasar itu tetap dipakai,
pasar lain tetap diperbarui, dan kepala halaman menulis umur datanya. Saham yang gagal sendirian juga memakai data terakhirnya.

**Tanggal di kepala halaman** adalah penutupan terakhir yang datanya lengkap, bukan tanggal halaman dibuka. Hari libur bursa tidak
punya penutupan, dan satu hari kripto baru habis pukul 07.00 WIB besoknya; kalimat di bawah tanggalnya menjelaskan yang berlaku.

### Yang diperbaiki sebelum data dipakai

`tools/market/repair.mjs` bekerja sesudah pengambilan. Tidak satu pun dari ini menaksir harga:

| Kerusakan di sumber | Yang dilakukan |
|---|---|
| Penutupan satu hari kosong di tengah | Diisi dari penutupan yang pernah kita baca sendiri; bila tidak ada, harinya dicatat dan ditulis di halaman |
| Harga persis sama selama setahun lebih di awal riwayat | Dibuang dari hitungan, saham diberi tanda |
| Kurs rupiah basi atau tidak terbaca | Diadu dengan kurs silang lewat dolar pada hari yang sama; bila beda lebih dari 1%, kurs silangnya yang dipakai |
| Dividen yang luput (`divAdd`) atau khusus (`khusus`) | Ditulis tangan di `markets/<pasar>.json`, wajib dengan tautan pengumumannya |

### Robot QC

Sesudah halaman dibangun dan **sebelum** disimpan, `tools/qc/` menjalankan empat belas pemeriksaan: umur data, indeks yang membeku,
hari kosong (juga hari yang hilang dari seluruh satu pasar selagi pasar lain buka), kelengkapan daftar, bentuk seri, harga beku, lompatan, gerak sehari yang besar, kurs, dividen yang belum tercatat,
laporan keuangan yang janggal, catatan agen, kecocokan halaman dengan datanya, dan kunci yang terselip. Hasil terakhirnya selalu ada
di `docs/qc/terakhir.md`.

| Tingkat | Akibatnya |
|---|---|
| Lulus, catatan | Tidak ada. "Catatan" berarti hanya manusia yang bisa memastikannya |
| Awas | Halaman tetap terbit; sebabnya ditulis di laporan |
| Gagal | Data tetap disimpan, tetapi alurnya ditandai gagal |
| Gagal: kunci terselip, atau halaman tidak cocok dengan datanya | Tidak disimpan dan tidak terbit; yang tayang tetap halaman terakhir yang baik |

Batasnya: robot ini memeriksa kewajaran dan kecocokan di dalam data sendiri. Angka yang salah tetapi tampak wajar, atau jadwal yang
sama sekali tidak dijalankan GitHub, tidak akan ketahuan olehnya.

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

### Dividen

Tab "Dividen" di rincian saham menjawab: berapa kali setahun, berapa rupiah (atau dolar, yen, …) per saham, seberapa
rutin, dan apakah pernah dipangkas. Hitungannya di `src/js/domain/dividend.js`, dari ex-date dan nominal per saham yang
diambil bersama harga sejak akhir 2006 (sudah disesuaikan untuk stock split oleh sumbernya).

| Angka | Cara menghitung |
|---|---|
| Frekuensi | Pola tetap dicari lewat jarak setahun antarpembagian, jadi tidak meleset saat ex-date bergeser beberapa hari. Bila polanya berubah, yang ditulis adalah jumlah 12 bulan terakhir dan jumlah sebelumnya |
| Dividen 12 bulan | Satu putaran terakhir (misalnya empat pembagian untuk pembagi triwulanan), ditambah pembagian janggal dalam 365 hari terakhir |
| Janggal | Pembagian yang paling sedikit 2,5× dari hampir semua pembagian lain dalam tiga tahun di sekitarnya, tidak berulang di musim yang sama, dan tidak berlanjut; atau satu pembagian di atas 15% harga |
| Berikutnya | Tanggal pembagian tahun lalu ditambah setahun. Perkiraan dari pola, bukan jadwal |
| Perubahan, pertumbuhan | Antartahun kalender penuh, tanpa yang janggal; dikosongkan bila jumlah pembagiannya tidak sebanding |

Bagian khusus yang sudah dicocokkan dengan pengumuman emiten (`khusus` di `markets/<pasar>.json`) dipisahkan dari yang rutin, juga bila
hanya sebagian dari satu pembagian. Yang belum dicocokkan hanya bisa ditandai dari polanya, jadi dividen khusus pada pembagi yang jarang
membagi masih bisa terhitung rutin.

Yang janggal tidak dibuang: ia tetap tampil dan tetap ada di jumlah 12 bulan, tetapi dipisahkan, dan tidak ikut dalam
urutan "Dividen", pertumbuhan, dan perbandingan dividen terhadap laba. Tanggal pembayaran, jenis dividen (interim, final,
khusus), dan dividen yang sudah diumumkan tetapi belum ex-date tidak ada di sumbernya.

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

## Teknikal, jejak arus, dan "Ke depan"

Tiga blok di rincian tiap saham dan koin, semuanya dihitung dari harga dan volume harian oleh
`tools/market/lib.mjs` dan dibaca oleh `src/js/domain/technical.js`:

| Blok | Isi | Yang bukan |
|---|---|---|
| **Teknikal** | Tren (harga terhadap rata-rata 50 dan 200 hari, persilangan), RSI 14 hari, MACD, letak dalam rentang 60 hari, hasil 1/3/6 bulan, ATR | Bukan sinyal beli atau jual. Ambangnya (RSI 30/70 dan lain-lain) adalah kebiasaan umum, **belum diuji mundur** di halaman ini |
| **Jejak arus** ("bandarmologi" versi jujur) | Chaikin Money Flow 20 dan 60 hari, volume bersih hari naik lawan hari turun, hari volume melonjak, divergensi harga lawan arus, grafik volume bersih kumulatif | **Bukan data broker.** Ringkasan broker (siapa membeli, siapa menjual) tidak tersedia gratis dan legal untuk diambil otomatis; yang ditampilkan hanya jejak di harga dan volume, yang tidak bisa membedakan satu pelaku besar dari ribuan pelaku kecil |
| **Ke depan** | Sebaran hasil 1 dan 3 tahun berikutnya pada semua saat di masa lalu ketika seri yang sama berada di zona harga yang sama seperti sekarang: kuartil bawah, median, kuartil atas, terburuk, terbaik, seberapa sering positif | Bukan ramalan arah. Hanya tampil bila ada sedikitnya 8 pengamatan; pengamatannya saling tumpang tindih, jadi jumlah efektifnya lebih kecil |

## Halaman riset kripto

`dist/kripto.html` memakai kerangka dan kode yang sama dengan halaman saham, dengan profil `markets/kripto.json` (28
koin, patokan Bitcoin, harga harian dari sumber yang sama). Bedanya: tidak ada dividen dan laporan keuangan, Bitcoin
tidak dibandingkan dengan dirinya sendiri, dan lompatan harga mingguan baru ditandai mutu datanya di atas 6× (saham:
2,5×). Halaman kripto yang lama (`dist/index.html`: candle langsung, saringan fee, meja risiko, lab kuantum) tetap ada;
dua halaman itu saling bertaut.

**Harga langsung.** Angka harga di halaman ini mengalir selama halaman terbuka (`src/js/data/quotes.js`, `ui/live.js`):

| Urutan | Sumber | Dipakai untuk |
|---|---|---|
| 1 | Binance, satu WebSocket untuk semua koin (cermin `data-stream.binance.vision` dulu) | Semua koin yang punya pasangan USDT di sana; pembaruan tiap detik |
| 2 | CoinGecko, satu permintaan tiap menit | Koin yang tidak ada di Binance, atau semua koin bila Binance tidak terjangkau |
| 3 | Penutupan harian yang tertanam | Bila keduanya gagal; halaman mengatakannya |

Zona, skor, grafik, dan uji mundur **tetap** dihitung dari penutupan harian. Bila harga langsung sudah melewati batas
zona, halaman menulisnya sebagai kalimat dan tidak mengubah golongannya. Harga Binance yang lebih dari 3× atau kurang dari
sepertiga penutupan terakhir tidak dipakai, karena lebih mungkin simbolnya milik koin lain; koin itu ditanyakan ke CoinGecko.
Kesegaran dihitung per koin: yang berhenti diperbarui ditulis "harga lama". 1 USDT dianggap 1 dolar; bila keduanya lepas lebih
dari 1% (dibaca dari USDC/USDT), halaman memperingatkan tanpa mengoreksi. Sambungan ditutup saat tab tidak
dilihat. Kode jaringan ini hanya ikut di `kripto.html`; `saham.html` tidak memuatnya sama sekali.

Batas yang ditulis di halamannya sendiri: daftar hanya berisi koin yang masih hidup, sejarahnya pendek (kebanyakan mulai
2017, jadi hanya sekitar separuh koin punya riwayat yang cukup untuk dinilai murah atau mahal), dan uji mundurnya
berisi sedikit pengamatan.

## Agen riset: berjalan terjadwal, walau halaman ditutup

Halaman HTML yang ditutup tidak bisa menjalankan apa pun. Jadi agennya **tidak hidup di halaman**, melainkan di GitHub
Actions (`.github/workflows/agent.yml`), dan halamannya hanya menampilkan catatan yang sudah jadi:

```
agent/config.json ─► tools/agent/run.mjs ─────────────► data/agent/<pasar>.json ─► build.mjs ─► dist/saham.html
 (model, jumlah per    (GitHub Actions, Senin–Jumat       data/agent/log.json        (catatan       dist/kripto.html
  jalan, daftar pantau)  12.41 UTC; kode memilih target,   (ramalan + hasil nilai)    ditanam)
                         Claude API + pencarian web)
```

Tiap jalan: kode menilai ramalan lama yang sudah jatuh tempo, memilih beberapa saham atau koin (daftar pantau dulu, lalu
yang sedang "murah" dan paling lama belum diriset), lalu untuk tiap target mengirim satu permintaan ke Claude API dengan
pencarian web sisi-server. Jawaban harus lewat satu alat berskema ketat, lalu dibersihkan kode sebelum disimpan.

**Isi satu catatan:** ringkasan, alasan harga bisa naik dan turun, berita, orang penting (direksi, komisaris, pendiri,
pemilik) dan langkah bisnisnya, transaksi orang dalam, struktur kepemilikan, arus (asing/institusi/on-chain) bila ada
sumbernya, rumor, tiga skenario 12 bulan, dan peluang mengalahkan patokan dalam 13 dan 52 minggu.

**Pagar yang dipaksakan kode, bukan hanya diminta di prompt:**

- Berita, orang, transaksi, dan rumor wajib punya alamat sumber `https` dan tanggal; alasan naik dan turun wajib punya alamat
  sumber. Yang tidak punya dibuang. Rumor dipisah dari fakta dan hanya bisa "terkonfirmasi" bila sumbernya resmi.
- "Transaksi orang dalam" ditandai **dilaporkan resmi** bila tautannya ke bursa atau regulator, dan **menurut media** bila tidak;
  yang bersumber forum atau gosip dibuang. Agen tidak
  mencari, menebak, atau memakai informasi material yang belum diumumkan, dan tidak menuduh siapa pun melakukan
  perdagangan orang dalam tanpa putusan regulator yang dikutip.
- Tentang orang: hanya hal yang berhubungan dengan bisnis. Kehidupan pribadi, keluarga, kesehatan, dan gosip pribadi
  dilarang di prompt dan disaring lagi oleh kode.
- Isi halaman web diperlakukan sebagai data, bukan perintah. Teks agen ditampilkan sebagai teks (di-escape), tautan
  hanya `https`, dan halaman tidak pernah menghubungi agen.
- Saran beli, jual, tahan, dan target harga dilarang di prompt dan disaring kode. Tuduhan perdagangan orang dalam atau manipulasi hanya
  diterima bila sumbernya bursa atau regulator. Jumlah butir yang dibuang ditulis di catatannya.
- **Batasnya:** saringan anjuran dan hal pribadi (`src/js/domain/pagar.js`, dipakai agen dan AI klik) mencocokkan pola kalimat, bukan memahami
  maknanya. Pada uji buta terakhir (25 Des 2026, kalimatnya ditulis tanpa melihat polanya), **26 dari 40 kalimat terlarang lolos** dan 5 dari
  40 kalimat wajar ikut terbuang (3 di antaranya peringkat analis, yang memang sengaja dibuang). Celahnya lalu ditambal, tetapi versi
  yang sudah ditambal belum diuji buta lagi, jadi anggap kalimat yang disusun halus masih sering lolos. Lapis pertamanya perintah
  kepada model; saringan ini lapis kedua, dan pembacanya lapis ketiga.

**Agen dinilai kode.** Tiap peluang yang ditulis agen dicatat di `data/agent/log.json`. Setelah 13 dan 52
minggu penuh, kode (bukan agen) membandingkannya dengan harga yang terjadi dan menghitung skor Brier, lalu membandingkannya
dengan dua patokan: menebak 50% terus (0,25), dan menebak angka dasarnya terus. Bagian "Agen" di halaman menampilkan rekam jejak itu apa adanya, dan menulis "belum
bisa dinilai" sampai ada sedikitnya 20 ramalan yang jatuh tempo.

### Menyalakan agen

1. Buat kunci di Claude Console, lalu simpan sebagai secret repositori bernama `ANTHROPIC_API_KEY` (Settings → Secrets
   and variables → Actions → New repository secret). Kunci tidak pernah ditulis di kode, di berkas, atau di halaman.
2. Jadwal hanya berjalan di cabang `main`. Untuk mencoba sekali: tab Actions → "Agen riset" → Run workflow (isian
   `only` menerima misalnya `idx:BBCA,kripto:ETH`).

Tanpa secret itu alurnya tetap berjalan, menulis "belum ada kunci", dan selesai tanpa biaya.

Setelan di `agent/config.json`: `model` (sekarang `claude-haiku-5-5`, pilihan pemilik repo; `claude-sonnet-5-5` dan
`claude-opus-5-5` juga bisa), `maxPerRun` (4 target per jalan), `searchesPerItem` (5), `staleDays` (catatan lebih muda
dari ini tidak diriset ulang; 14), `markets`, dan `watch` (kode yang selalu didahulukan per pasar).

**Biaya (taksiran, bukan tagihan):** dengan Haiku 5.5 sekitar US$0,06 per target, hampir semuanya biaya pencarian web
(5 pencarian × US$0,01), jadi kira-kira US$5 per bulan untuk 4 target tiap hari kerja. Angka sebenarnya tergantung
panjang hasil pencarian; tiap jalan menulis pemakaian token dan taksiran biayanya di ringkasan alur. Dengan hitungan
kasar yang sama, Sonnet 5.5 sekitar US$19–23 dan Opus 5.5 sekitar US$30–40 per bulan.

**Harga yang dibayar untuk model hemat:** Haiku lebih mungkin salah membaca atau salah merangkum sumber. Kesalahan itu
tidak terlihat di tagihan; yang terlihat hanya rapor ramalan di bagian "Agen" setelah 13 minggu. Buka tautan sumber
sebelum mempercayai sebuah butir.

Panduan pemakaian bergambar: `docs/i2-cara-pakai.pptx`.

**Yang belum terbukti:** agen ini baru diuji dengan klien tiruan (uji unit) dan belum pernah dijalankan terhadap API
sungguhan, karena kunci hanya boleh ada di secret milik pemilik repo. Jalan pertama adalah ujian sebenarnya.

**Pilihan lain yang dipertimbangkan.** Hermes Agent (Nous Research) punya penjadwal bawaan, tetapi harus hidup di mesin
yang menyala terus (VPS atau layanan awan berbayar) dan tetap butuh kunci model; itu menambah server yang harus dirawat
untuk hasil yang sama. Claude Managed Agents dengan jadwal juga bisa, dengan biaya waktu sesi di atas token. GitHub
Actions dipilih karena repositori ini sudah memakainya untuk data pasar, gratis untuk repo publik, dan hasilnya
tersimpan sebagai berkas yang bisa diperiksa di riwayat git.

## AI klik dan agen terjadwal

Ada dua AI. Isinya setara, jalurnya terpisah, dan kuncinya tidak pernah bercampur.

| | ✦ AI klik (v3.5) | Agen terjadwal |
|---|---|---|
| Yang memanggil | Anda, dengan menekan tombol | Jadwal di GitHub Actions |
| Tempat kuncinya | Laci **Pasang kunci AI** di kepala tiap halaman; tinggal di browser Anda | Secret `ANTHROPIC_API_KEY` di GitHub |
| Untuk kode mana | Semua saham dan koin, satu per klik, dan pertanyaan bebas | 4 sekali jalan, dipilih kode |
| Hasilnya terlihat oleh | Anda saja, di browser itu | Semua pembuka situs |
| Saat halaman ditutup | Berhenti | Tetap jalan |
| Taksiran biaya | ±US$0,31 per riset (Teliti, Sonnet 5.5) atau ±US$0,07 (Hemat, Haiku 5.5); pertanyaan ±US$0,12 atau ±US$0,03 | ±US$0,06 per target (Haiku 5.5) |

Yang lebih ketat pada AI klik: alamat sumber tidak ditulis model. Ia hanya menunjuk nomor, dan kode mengambil alamatnya dari hasil
pencarian yang dikirim API, jadi alamat karangan tidak bisa masuk (salah membaca isi halamannya tetap mungkin). Catatan disimpan
sebelum langkah kedua, jadi yang sudah dibayar tidak hilang bila langkah itu gagal. Perintah, bentuk hasil, dan saringan isinya
satu kode dengan agen (`src/js/ai/laporan.js`, `src/js/domain/pagar.js`).

Ramalan AI klik dicatat di browser dan dinilai kode dari penutupan akhir minggu ke-13 dan ke-52, saat halaman pasarnya dibuka sesudah minggu itu
lewat, terpisah dari rapor agen. Tidak dicatat bila data harganya lebih tua dari 11 hari (kripto 3 hari) atau harga awalnya tidak terbaca. Hasil AI tidak pernah mengubah zona, skor, saringan, atau grafik.

**Yang belum terbukti:** alur utamanya diuji di Chromium dengan API tiruan. Terhadap API sungguhan belum, karena tidak ada kunci di
lingkungan pengembangan. Klik pertama Anda adalah ujian sebenarnya; langkahnya ada di `docs/UJI-SAMBUNGAN.md`.

## Struktur repo

```
src/
  index.html          kerangka halaman kripto (tempat {{CSP}}, {{CSS}}, {{JS}} diisi saat build)
  saham.html          kerangka halaman saham dan halaman riset kripto (sama, ditambah {{DATA}}, {{NET}}, dan {{TITLE}})
  styles/             tokens → base → layout → components → charts → sections
  fonts/              Fredoka (judul), Plus Jakarta Sans, DM Mono; ketiganya SIL OFL 1.1 (ditanam sebagai base64 saat build)
  js/
    config.js         semua ambang, alamat, dan tarif di satu tempat
    content/          daftar koin, tesis awal, glosarium, catatan bertanggal
    core/             bus peristiwa, DOM, format angka, jaringan, RNG berbenih, state, penyimpanan
    domain/           saringan + skor, rantai nilai, statistik, kaitan dengan Bitcoin, kerucut ramalan, rapor ramalan
    risk/             hitungan portofolio: sumbangan risiko, VaR/CVaR, uji tekanan, kipas
    quantum/          QAE, QAOA, lab uji maju, VaR kuantum
    data/             pemuat: pasar, riwayat mingguan, candle multi-rentang + WebSocket, harga langsung (quotes.js), fundamental, makro
    ai/               klien Claude (streaming SSE), anggaran, prompt, riset dua langkah, fakta makro; klik.js (AI klik di halaman
                      saham dan riset kripto) dan laporan.js (perintah dan bentuk hasil, dipakai juga oleh agen)
    ui/               tiap bagian halaman + grafik kanvas
    main.js           penyambung peristiwa dan titik mulai halaman kripto
    saham.js          titik mulai halaman saham; satu-satunya kode jaringannya pemanggil API Claude (ai/client.js)
    kripto.js         titik mulai halaman riset kripto = mesin yang sama + harga langsung (ui/live.js)
                      (hitungan keduanya: domain/equity.js, dividend.js, fundamental.js, technical.js,
                      agentlog.js, pagar.js; tampilan: ui/equity.js, ui/research.js, ui/klik.js, ui/aiset.js)
    selftest.js       61 uji hitungan yang bisa dijalankan dari halaman ("Uji diri")
markets/              satu berkas per pasar (sepuluh bursa saham dan kripto): pembanding, akhiran simbol, daftar
agent/config.json     setelan agen riset: model, jumlah target per jalan, daftar pantau
data/                 potret harga per pasar, laporan keuangan di data/fund/, catatan dan log ramalan agen di data/agent/
                      (ditulis GitHub Actions; jangan disunting tangan)
tests/                uji unit (node:test) untuk ramalan, risiko, kuantum, AI/SSE, inti, saham, pengolah data pasar
tools/                check-layers (penjaga arsitektur), smoke dan smoke-saham (Chromium), mock-network,
                      backtest/ (uji mundur skor kripto; hasilnya ditanam lewat src/js/content/backtest.js),
                      market/ (pengambil dan pembersih harga saham, pengambil laporan keuangan),
                      agent/ (agen riset terjadwal: pemilih target, prompt, pembersih jawaban, saringan isi, penilai ramalan),
                      qc/ (robot pemeriksa data), ci/ (simpan dan terbitkan hasil alur, diuji di repo tiruan)
research/             cara, hasil, dan batas uji mundur (README.md) + hasil lengkap (backtest-result.json)
docs/                 KEPUTUSAN.md (apa yang sudah diputuskan dan kenapa), QC.md (pemeriksaan besar 24 Des 2026), qc/terakhir.md
                      (hasil robot QC, ditulis mesin), daftar periksa sambungan, i2-cara-pakai.pptx, dan i2-cara-kerja.pptx
                      (arsip v2.4: sebelum ada halaman saham dan data otomatis)
CLAUDE.md             petunjuk yang dibaca otomatis oleh Claude Code di awal percakapan baru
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
| `npm run build` | `dist/index.html`, `dist/saham.html` (semua pasar saham), `dist/kripto.html` (diperkecil) |
| `npm run dev` | build tanpa diperkecil, untuk membaca galat |
| `npm test` | uji unit |
| `npm run lint` | ESLint |
| `npm run layers` | penjaga aturan lapisan |
| `npm run check` | lint + lapisan + uji + build |
| `npm run backtest:fetch` lalu `npm run backtest` | unduh sejarah harga dari arsip publik Binance dan hitung ulang Rapor uji mundur (lihat `research/README.md`) |
| `npm run smoke` | buka hasil build di Chromium dengan jaringan tiruan (butuh Playwright); tambah `-- --mobile` untuk lebar ponsel |
| `npm run smoke:saham` | bangun halaman saham dari data tiruan dan buka di Chromium, layar lebar dan ponsel, dengan dan tanpa laporan keuangan |
| `npm run market:fetch -- idx` | ambil ulang harga satu pasar ke `data/` (butuh jaringan ke sumbernya; biasanya dijalankan GitHub Actions) |
| `npm run qc` | jalankan robot QC atas `data/` dan `dist/` sekarang; menulis `docs/qc/terakhir.md` |
| `npm run market:fund -- idx` | ambil ulang laporan keuangan satu pasar ke `data/fund/`; `FUND_FORCE=1` untuk mengabaikan batas umur 6 hari |

Sambungan langsung dari browser ke sumber data tidak tercakup uji di atas (uji asap memakai jaringan tiruan). Untuk memeriksanya dari
jaringan sendiri, ikuti `docs/UJI-SAMBUNGAN.md` (5 menit; tanpa biaya, kecuali langkah tambahan AI klik, ±US$0,07).

CI (`.github/workflows/ci.yml`) menjalankan semuanya dan menolak bila isi `dist/` tidak sama dengan hasil build dari `src/` dan `data/`.

## Sumber data

Halaman saham dan riset kripto: lihat "Halaman saham: sepuluh pasar dalam satu berkas" di atas (diambil GitHub Actions, bukan browser).
Tambahan di riset kripto: harga langsung dari Binance (WebSocket) dan CoinGecko.

Halaman kripto: semua gratis dan tanpa kunci, dipanggil langsung dari browser:
CoinGecko dan CoinPaprika (pasar), Binance (candle; cermin `data-api.binance.vision` dicoba dulu; WebSocket untuk candle
langsung dengan cadangan tanya-ulang berkala), DefiLlama (fee, TVL, stablecoin), NY Fed (suku bunga), gold-api.com,
open.er-api.com (kurs), GitHub (aktivitas pengembang, atas klik).

## Keamanan

- **CSP ketat** ditanam saat build: skrip hanya yang hash-nya cocok, sambungan hanya ke alamat di daftar `CONNECT`
  (`build.mjs`). Menambah sumber data berarti menambah satu baris di sana.
- **Kunci API tidak pernah ada di kode atau repo.** Kunci Claude ditempel pengguna dan disimpan di `sessionStorage`
  (atau `localStorage` bila dipilih), lalu dikirim hanya ke `api.anthropic.com`. Yang tidak berbentuk kunci API Claude (`sk-ant-…`) ditolak, tidak
  disimpan, dan tidak dikirim.
- Semua teks dari jaringan dan dari AI di-escape sebelum masuk DOM. Jawaban AI melewati penjaga: sumber diambil kode dari
  hasil pencarian (bukan dari tulisan AI), angka yang tidak ada di lembar data ditandai, fakta tanpa sumber dipisah.
- Dana investasi dan keranjang hanya disimpan di browser; tidak dikirim ke mana pun, termasuk ke AI. **Catatan tesis** yang Anda tulis di Kripto
  langsung ikut dikirim ke Anthropic saat Anda menekan tombol AI untuk koin itu, sebagai bahan jawabannya.
- **Agen terjadwal** memakai kunci terpisah yang hanya ada sebagai secret GitHub Actions (`ANTHROPIC_API_KEY`); kunci itu
  tidak pernah masuk ke halaman.
- **Halaman saham tidak menghubungi siapa pun saat dibuka.** Satu-satunya alamat yang diizinkan (`KLIK` di `build.mjs`) adalah
  `api.anthropic.com`, dan hanya dihubungi sesudah tombol AI klik ditekan. Sampai v3.4 halaman ini `connect-src 'none'`; itu
  yang dikorbankan untuk AI klik. Riset kripto juga boleh menghubungi tiga alamat harga langsung (`LIVE`); yang terkirim ke sana
  hanya daftar koin, sama untuk semua orang.
- **Kunci yang disimpan bisa dibaca halaman lain di alamat yang sama.** Browser memisahkan simpanan menurut alamat situs, dan semua
  situs GitHub Pages satu akun berada di `<akun>.github.io`. Ekstensi browser juga bisa membacanya. Karena itu bawaannya kunci
  tidak disimpan, dan sebaiknya dipakai kunci khusus dengan batas belanja sendiri. Dua hal yang mudah terlewat: membuka kembali tab yang baru
  ditutup bisa mengembalikan kuncinya (tekan "Hapus kunci" di komputer bersama), dan bila halaman dibuka sebagai berkas unduhan di Chrome,
  kunci yang disimpan bisa dibaca berkas HTML lain yang Anda buka dari komputer itu.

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
- Grafik detik–jam ada untuk memahami gejolak, bukan untuk keluar-masuk.
- Indeks minggu memakai pembulatan waktu UTC; candle mingguan Binance dibuka Senin. Selisihnya konsisten antar koin dan
  tidak memengaruhi korelasi, tetapi tanggal uji tekanan dibaca dalam ketelitian satu minggu.

## Lisensi

MIT — lihat `LICENSE`.
