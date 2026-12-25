# Riwayat perubahan

## 3.5.0 — 25 Des 2026

AI yang dipanggil lewat klik kini ada di ketiga halaman, dengan tempat kuncinya sendiri. Lima belas robot memeriksanya dan lima belas robot
lain mencoba membantah temuannya. Yang terbukti dibetulkan sebelum terbit, lalu delapan robot memeriksa ulang dan tiga robot lagi mencoba
merusak perbaikannya. Daftar lengkap dan statusnya ada di `docs/QC.md`.

### Ditambah
- **✦ AI klik di Saham dunia dan Riset kripto.** Buka satu saham atau koin, tekan "Riset AI": berita, orang, transaksi orang dalam
  yang sudah dilaporkan, pemilik, arus dana, rumor, skenario, dan peluang, sama cakupannya dengan catatan agen, untuk kode mana
  pun. Ada juga kotak tanya bebas. Taksiran biaya tertulis di tombolnya, dan ada tombol Hentikan.
- **Tempat kunci API khusus AI klik**, di tombol "Pasang kunci AI" di kepala tiap halaman dan di bagian "AI klik". Terpisah dari
  kunci agen, yang tetap secret di GitHub. Bawaannya kunci tidak disimpan dan tidak ikut ke tab baru. Membuka kembali tab yang baru ditutup, atau memulihkan sesi
  browser, bisa mengembalikannya: di komputer bersama, tekan "Hapus kunci" sebelum pergi. Hanya teks berbentuk kunci API Claude
  (`sk-ant-…`) yang diterima; yang lain tidak disimpan dan tidak dikirim.
- Catatan AI klik tersimpan di browser (paling banyak 40). Bisa diunduh, dihapus satu per satu, atau dihapus semuanya untuk halaman yang
  sedang dibuka; catatan halaman lain tidak ikut.
- Peluang yang ditulis AI klik dicatat dan dinilai kode dari harga 13 dan 52 minggu kemudian, terpisah dari rapor agen. Tidak dicatat bila
  data harganya sudah lebih tua dari 11 hari (kripto 3 hari), karena AI akan "meramal" masa yang sebagian sudah lewat, atau bila harga awalnya
  tidak terbaca. Dinilai sesudah minggu terakhirnya lewat, bukan selagi harganya masih bergerak.

### Berubah
- **Saringan isi agen kini berlaku untuk semua AI**, termasuk yang sudah ada di Kripto langsung dan catatan lamanya: anjuran, target harga, hal
  pribadi, dan tuduhan tanpa sumber resmi dibuang, dan jumlah yang dibuang ditulis. Polanya ditambah untuk mata uang kesepuluh bursa. Saringannya
  mencocokkan pola kalimat, bukan memahami maknanya: pada uji buta terakhir 26 dari 40 kalimat terlarang lolos. Celah itu lalu ditambal, tetapi
  kalimat yang disusun halus tetap bisa lolos.
- Halaman saham tidak lagi `connect-src 'none'`: `api.anthropic.com` diizinkan, dan hanya dihubungi sesudah tombol AI ditekan.
- Batas dan hitungan belanja AI berlaku bersama untuk ketiga halaman dan semua tab yang terbuka. Batas diperiksa sebelum riset dimulai; riset yang
  sudah berjalan diselesaikan, jadi panggilan terakhir bisa sedikit melewatinya.
- **Rapor ramalan memakai dua patokan**, untuk agen maupun AI klik: menebak 50% terus (0,25), dan menebak angka dasarnya terus, yang lebih sulit
  dikalahkan. Jumlah kode yang berbeda juga ditulis.
- **Agen terjadwal:** jadwal, model, dan jumlah sasarannya tetap. Yang berubah: tanggal harga dan tanda "angka meragukan" ikut di perintahnya,
  peluang yang tidak masuk akal dibuang dan disebut (dulu diubah diam-diam), peluang yang ditulis "55" dibaca 0,55, sumber forum hanya untuk
  rumor, harga awal ramalannya penutupan saat ramalan dibuat, penilaiannya menunggu minggu terakhirnya lewat, dan biayanya dihitung menurut
  model yang benar-benar menjawab.

### Diperbaiki: sudah ada sebelum v3.5, di Kripto langsung
- Sambungan yang putus atau dihentikan di tengah jawaban tidak lagi ditulis "tidak ditagih", dan yang sempat terbaca masuk hitungan belanja.
- Pencarian web yang gagal di sisi Anthropic ditulis begitu, bukan menyalahkan jawabannya.
- Batas belanja "2,5" dibaca 2,5 di browser berbahasa apa pun; dulu bisa menjadi 25.
- Dua tab yang terbuka bersamaan tidak lagi saling menghapus riset dan ramalan.
- Keputusan The Fed yang menahan suku bunga tidak lagi hilang dari Fakta makro.
- Alamat web panjang di pertanyaan tidak melebarkan halaman ponsel, dan pertanyaan yang sedang diketik tidak hilang saat halaman digambar ulang.
- Kunci Claude yang salah tempel di kotak CoinGecko ditolak dan tidak dikirim; yang telanjur tersimpan di sana dihapus saat halaman dibuka.
- "Fakta" yang sumbernya hanya forum ditulis sebagai rumor beserta asalnya.
- Riset ulang yang gagal tidak lagi menghapus riset sebelumnya; yang lama tetap tampil dengan judul "Hasil riset sebelumnya".
- Browser bertanya dulu bila halaman ditutup atau dimuat ulang saat AI sedang bekerja.
- Simpanan AI yang rusak (riset, komentar, atau Fakta makro) tidak lagi mematikan seluruh halaman; yang rusak dilepas.
- Model yang tarifnya tidak dikenal tidak lagi mengulang pencarian berbayar sendiri sesudah galat, dan galatnya menyebut bahwa jawaban sebelumnya
  tetap ditagih.
- Kunci yang sedang diketik di kotak Fakta makro tidak terhapus selagi data dimuat, dan fokus papan ketik tidak hilang sesudah menekan tombol AI.
- Biaya di ringkasan agen ikut menghitung putaran yang selesai sebelum galat dan model yang digantikan di tengah jawaban.

### Belum diuji
- **AI klik dan agen terhadap API Claude sungguhan.** Semuanya diuji dengan API tiruan di Chromium, karena tidak ada kunci di lingkungan
  pengembangan. Langkah ujinya ada di `docs/UJI-SAMBUNGAN.md`.
- Safari, Firefox, dan ponsel sungguhan.

## 3.4.0 — 24 Des 2026

Hasil pemeriksaan besar oleh sepuluh robot pemeriksa dan sepuluh robot pembantah: 74 temuan, 73 terbukti, tidak ada yang
kritis. Perbaikannya lalu diperiksa lagi oleh robot yang tidak ikut menulisnya; yang baru sebagian dan 24 hal baru yang mereka
temukan dikerjakan juga. Daftar lengkap dan statusnya ada di `docs/QC.md`.

### Ditambah
- **Tanggal data dijelaskan di halaman.** Chip di kanan atas kini berbunyi "Penutupan …", dan di bawahnya tertulis kenapa
  tanggal itu bisa lebih tua dari hari ini: bursa libur, sesi belum selesai, atau (kripto) harinya baru habis pukul 07.00
  WIB besoknya. Libur biasa tidak lagi ditandai basi; tab yang dibiarkan terbuka menghitung ulang umurnya.
- **Robot QC di tiap pengambilan data.** Empat belas pemeriksaan (hari kosong, harga beku, lompatan, kurs, dividen yang
  luput, laporan yang janggal, kunci terselip, dan lain-lain) berjalan sebelum data disimpan. Hasilnya masuk ke repo di
  `docs/qc/terakhir.md`, dan alurnya ditandai gagal bila ada yang gagal.
- **Kripto diambil tiap hari pukul 15.37 WIB**, sesudah harinya lengkap di sumbernya. Sebelumnya selalu tertinggal sehari.
- Alur data memastikan halaman di situs sudah sama dengan yang di repo, bukan hanya memicu penerbitannya.

### Diperbaiki: angka
- **Kurs rupiah untuk euro** meleset sekitar 3% karena sumbernya basi; kini diperiksa silang lewat dolar. Kurs rupee India yang
  macet diisi dengan cara yang sama.
- **Hari yang kosong di sumber** (22 Des 2026 di hampir semua saham AS dan Kanada) diisi dari hasil terbaca sebelumnya bila ada;
  bila tidak, ditulis di halaman dan tidak dijadikan dasar "Hasil 1 bulan" yang salah hari.
- **Harga palsu yang beku bertahun-tahun** di awal riwayat (ANTM, TPIA, Nestle India, dan lainnya) dibuang dari hitungan; zona
  murahnya berubah.
- Tabel "penutupan tiap akhir tahun" memakai penutupan hari bursa terakhir tahun itu, bukan harga awal Januari.
- "Puncak" memakai penutupan harian, jadi tidak lagi lebih rendah daripada harga tertinggi 52 minggu.
- "Masih turun sampai" menghitung seluruh penurunan sesudah masuk zona murah; "Lama di zona" hanya minggu di dalam zona.
- Pengembalian modal dan dividen yang terselip di antara yang rutin dipisahkan (Reckitt, Qiagen, Thomson Reuters).
- Tiga dividen yang tidak ada di sumber (ITMG, TOWR, MEDC) dan yang belum tercatat ditandai atau ditambahkan dengan tautan.
- **Dividen khusus yang sudah diumumkan dipisahkan dari yang rutin**, dengan tautan pengumumannya: BlueScope, Suncorp, Thomson Reuters, dan
  NEXT. Urutan "Dividen" memakai yang rutin saja.
- PER dan PBV yang bertentangan dengan laporannya sendiri tidak ditulis, dan alasannya disebut; berlaku juga bila lompatan jumlah
  sahamnya terjadi di tahun buku yang lebih lama.
- "Jatuh terdalam" tidak lagi lebih dangkal daripada "dari puncak" bila puncaknya masih di rentang yang sama.
- Kurs yang tidak bisa diperiksa silang tidak menimpa kurs lama yang sudah terperiksa, dan sebabnya ditulis di halaman.

### Diperbaiki: Kripto langsung
- Grafik tidak lagi kehilangan candle sesudah dijeda atau putus sebentar; yang terlewat diambil ulang, juga untuk pembanding.
- Sesudah sambungan putus, grafik kembali ke aliran langsung; sebelumnya ia tetap memakai tanya berkala sampai halaman dimuat ulang.
- Bila data fee atau data pasar belum masuk atau gagal, putusannya "Belum bisa diputuskan", bukan "Lemah di keduanya"; di Peta lingkarannya
  putus-putus. Koin yang datanya kurang tidak digambar, dan jumlahnya ditulis.
- **Aturan jual dan ajakan membeli bertahap dihapus**, karena bertentangan dengan aturan tanpa anjuran. Penggantinya catatan
  sejarah penurunan Bitcoin yang dihitung dari harga mingguan, dan "Syarat gugur" yang Anda tulis sendiri di tab Catatan.
- Asal dan tanggal kurs rupiah ditulis. Kunci CoinGecko bisa dihapus. Legenda candle mengikuti gambarnya. Bila semua sumber
  gagal tertulis "Belum ada data".
- Tanggal The Fed dan uji mundur tidak mundur sehari di zona waktu barat UTC. Biaya Haiku di atas 100 ribu token dihitung
  menurut tarif jenjangnya.

### Diperbaiki: harga langsung, agen, dan ponsel
- Koin yang harganya berhenti diperbarui ditulis memakai harga lama, dan jamnya memakai tanggal bila bukan hari ini. Sambungan
  yang putus sebentar disambung lagi tiap 15 detik. Bila USDT lepas lebih dari 1% dari USDC, halaman memperingatkan.
- Agen: anjuran, target harga, dan hal pribadi disaring kode; butir tanpa tanggal dan alasan tanpa sumber dibuang; transaksi
  yang hanya diberitakan media ditandai "menurut media". Bila saldo API habis di tengah jalan, yang sudah jadi tetap tersimpan.
- PR yang digabung selagi data diambil tidak lagi membuat hasil pengambilan itu hilang.
- Agen: tuduhan perdagangan orang dalam atau manipulasi hanya diterima dari bursa atau regulator; jumlah butir yang dibuang ditulis di
  catatannya, dan tanggalnya memakai hari WIB.
- Pasar yang diam selagi pasar lain maju menulis umurnya ("10 hari lalu"), dan titik "Data otomatis" tidak hijau. Tab yang lama terbuka
  meminta dimuat ulang, bukan menuduh pembaruannya berhenti.
- Tabel di rincian saham muat di layar 360 dan 390 piksel dan di jendela laptop 1100 piksel, tanpa kolom yang hilang di tepi kanan.
- Kolom "Dividen 12 bln" di daftar menjadi "Dividen setahun", karena pada enam saham isinya satu putaran terakhir.
- Ponsel: daftar saham tidak terpotong, angka grafik tetap tampil sesudah diketuk, tab yang aktif tidak keluar layar.
- Sumbu grafik tidak lagi memuat angka kembar atau hanya satu angka.

### Belum diuji
- Penambalan candle dan sambung ulang baru diuji dengan Binance dan CoinGecko tiruan; agen dengan API tiruan.
- Saringan anjuran agen sesudah polanya ditambah belum diuji buta lagi. Sebelum itu 20 dari 30 anjuran karangan lolos.

## 3.3.0 — 24 Des 2026

### Ditambah
- **Harga langsung di Riset kripto.** Harga di kartu, tabel, dan rincian mengalir dari Binance selama halaman terbuka,
  lengkap dengan perubahan 24 jam dan jamnya, dalam USD atau IDR. Koin yang tidak ada di Binance diisi CoinGecko tiap
  menit; bila keduanya tidak terjangkau, halaman menampilkan penutupan harian dan mengatakannya.
- Zona, skor, dan grafik tetap dari penutupan harian. Bila harga langsung sudah melewati batas zona, halaman menuliskannya
  tanpa mengubah golongannya.
- **Data diambil dua kali sehari.** Pengambilan kedua dijadwalkan 04.37 WIB, sesudah New York tutup. Pengambilan sore
  yang terlambat sempat membuat AS dan Kanada tertinggal sehari; dengan pengambilan kedua keduanya maju dari 21 ke 23 Des.
- `CLAUDE.md` dan `docs/KEPUTUSAN.md`: petunjuk kerja, keputusan yang sudah diambil beserta alasannya, dan hal yang masih
  terbuka, supaya percakapan baru tidak mulai dari nol.

### Diperbaiki
- **Jadwal di halaman sekarang jujur:** dua jam jadwalnya ditulis, beserta keterangan bahwa GitHub bisa terlambat sampai
  sekitar 7 jam. Sebelumnya tertulis "sekitar pukul 18.23 WIB", padahal nyatanya mulai sekitar 01.00 WIB.
- Satu saham tidak bisa lagi mundur sendirian ketika sumber mengosongkan penutupan kemarin hanya untuk sebagian kode.

### Sudah dan belum diuji
- Sambungan sungguhan ke Binance dipastikan pemilik dari browsernya pada 24 Des 2026, sesudah versi ini terbit.
- Cadangannya (semua harga dari CoinGecko saat Binance diblokir) baru diuji dengan sumber tiruan.

## 3.2.2 — 23 Des 2026

### Diperbaiki
- **Pengambilan data sesudah tengah malam waktu bursa bisa memundurkan data.** Sumber mengosongkan penutupan hari
  sebelumnya selama beberapa jam (kira-kira sampai 09.30 WIB). Pada 23 Des 00.06 WIB akibatnya IDX tidak maju ke 22 Des
  dan Jepang mundur dari 22 ke 21 Des. Sekarang penutupan itu dibaca dari ringkasan di jawaban yang sama, hanya bila
  sesinya sudah tutup.
- **Data tidak pernah mundur lagi:** bila sumber kehilangan hari yang sudah pernah terbaca, berkas lama dipertahankan dan
  alurnya memberi peringatan.

## 3.2.1 — 22 Des 2026

### Ditambah
- **Status di kepala halaman saham dan riset kripto:** kapan data diperbarui sendiri, kapan terakhir berubah, dan apakah
  agen AI sudah menyala untuk pasar itu.
- **Data juga diambil hari Sabtu.** Sebelumnya penutupan Jumat di Eropa dan Amerika baru masuk Senin malam.
- Uji untuk alur GitHub Actions: langkah simpannya dijalankan di repositori tiruan, dan jadwal yang ditulis di halaman
  harus sama dengan cron-nya.
- Log pengambil data menyebut alasan tiap hari terakhir yang belum dipakai. Dengan itu ketahuan kenapa kripto tertinggal
  sehari: sumbernya belum mengisi penutupan hari itu, bukan kode ini yang membuangnya.

### Diperbaiki
- **Alur "Agen riset" gagal (galat 128) selama belum ada satu pun catatan tersimpan**, termasuk saat kunci API belum
  dipasang. Folder `data/agent` belum ada, sehingga `git add` menghentikan alur. Ditemukan dengan menjalankan alurnya.
- Taksiran biaya agen terlalu rendah untuk permintaan di atas 100 ribu token masuk: Haiku 5.5 lebih mahal di atas ukuran
  itu.
- Bagian "Tentang" masih menulis bahwa hari terakhir bisa berisi harga saat bursa buka. Sejak sesi yang belum tutup
  dibuang, itu tidak benar lagi.

## 3.2.0 — 22 Des 2026

### Ditambah
- **Tab Dividen** di rincian tiap saham, sepuluh pasar: frekuensi (tiap bulan, 4×, 2×, 1× setahun, berubah, atau berhenti),
  nominal per saham 12 bulan terakhir, pembagian terakhir, perkiraan berikutnya menurut pola, hasil untuk 100 lembar,
  pertumbuhan 5 tahun, berapa kali naik dan turun, dan dividen dibagi laba. Lalu batang per tahun (satu ruas = satu
  pembagian), tabel per tahun, dan daftar semua pembagian sejak 2007 atau sejak tercatat.
- Kolom "Dividen 12 bln" kini memuat persen, nominal per saham, dan jumlah pembagiannya. Kolom ini juga muncul di tabel
  ringkas dan di HP saat daftar diurutkan menurut dividen (sebelumnya urutannya berubah tanpa angkanya terlihat).

### Diperbaiki
- **Dividen khusus tidak lagi tampak seperti imbal rutin.** Contoh: Costco membagi US$30 sekali bayar pada November 2026;
  imbalnya tertulis 3,5%, padahal tanpa itu 0,55%. Pembagian yang jauh di atas biasanya ditandai "janggal", dan tidak
  ikut dalam urutan, pertumbuhan, dan perbandingan dividen terhadap laba.
- Ex-date yang bergeser beberapa hari tidak lagi membuat dividen setahun terhitung dua kali atau hilang.

### Batasnya
- Sumbernya hanya memuat ex-date dan nominal. Tanggal pembayaran, jenis dividen, dan dividen yang sudah diumumkan tetapi
  belum ex-date tidak ada. "Janggal" adalah dugaan dari besarnya, dan "berikutnya" adalah perkiraan dari pola.
- Sumbernya kadang melewatkan pembagian (contoh: Accenture, Oktober 2025 dan Januari 2026). Jeda yang tidak lazim pada
  pembagi triwulanan dan bulanan ditulis di halaman, tetapi tidak semua yang luput bisa dikenali.

## 3.1.1 — 22 Des 2026

Pemeriksaan tampilan menyeluruh: 288 keadaan (3 halaman, 10 pasar, 4 tema, layar 1366 dan 390 piksel, semua tab).

### Diperbaiki
- Tanda putih di lencana ikon (✓, !, i, 1–3) sulit dibaca, terutama di tema Malam: latarnya kini lebih pekat.
- Tema Malam: tab dan tombol yang sedang aktif lebih gelap daripada wadahnya, sehingga pilihan tidak terlihat.
- Halaman kripto langsung: grafik mini keluar dari kartu bila harga rupiahnya panjang; kolom "vs BTC" terpotong di daftar
  pantau (nilai pasar kini ditulis di bawah harga); nama koin di Peta tertimpa lingkaran koin lain.
- Tabel laporan keuangan terpotong di layar 1280–1440 piksel: mata uang kini ditulis sekali di kepala tabel.
- Nama perusahaan di kartu sorotan terpotong; di HP, tabel uji tekanan dan tabel laporan keuangan terpotong.

### Diubah
- Daftar koin menempel di layar selama rincian di sebelahnya digulir, jadi tidak ada lagi kolom kosong yang panjang.
- Angka besar di panel grafik, meja risiko, dan korelasi memakai huruf judul yang sama dengan bagian lain.

## 3.1.0 — 22 Des 2026

### Diubah
- **Tampilan baru di ketiga halaman**: latar terang bergradasi lembut, judul berhuruf Fredoka, kartu membulat. Empat tema
  (Anggur, Langit, Mawar, Malam) menggantikan "gelap" dan "terang"; pilihan tema lama kembali ke Anggur. Kontras teks
  dan warna deret grafik diperiksa untuk keempat tema, termasuk untuk buta warna.
- **Halaman saham dan riset kripto ditata ulang**: ringkasan dengan busur ukur, kartu sorotan, daftar ringkas di kiri
  dan rincian bertab di kanan (Harga, Laporan keuangan, Teknikal dan arus, Ke depan, Catatan agen). Semua kolom lama
  masih ada di "Tabel lengkap".

### Ditambah
- **Tombol IDR** di riset kripto (bawaan: rupiah) dan di semua pasar saham selain IDX. Kurs diambil bersama data harian
  dan ditanam di berkas; satu kurs dipakai untuk semua tanggal.
- Halaman kripto langsung memakai kurs yang ditanam saat build bila sumber kurs langsung tidak terjangkau, jadi pilihan
  IDR tidak lagi diam-diam kembali ke dolar.
- `docs/i2-cara-pakai.pptx` diperbarui dengan tangkapan layar dan langkah untuk tampilan baru.

### Diperbaiki
- **Rekam jejak terhadap indeks kosong** bila data saham sudah masuk minggu baru sementara indeksnya belum. Pada data
  22 Des 2026 ini mengenai IDX, Australia, Hong Kong, Jepang, dan Singapura: kolom "vs indeks", label "Murah, tetapi
  kalah dari indeks", saringan "Murah + rekam jejak kuat", dan tengok ke belakang laporan keuangan ikut kosong.
- Jarak dari harga tertinggi 60 hari di tab teknikal salah hitung sejak 3.0.0 (misalnya tertulis −81,7%, seharusnya
  −45,0%).

## 3.0.0 — 22 Des 2026

### Diubah (memutus tautan lama)
- **Semua halaman saham menjadi satu berkas: `dist/saham.html`.** Sepuluh pasar ada di dalamnya dengan pemilih pasar;
  data tiap pasar baru diurai saat dibuka. Pasar, saham, dan tema terakhir diingat; `?pasar=usa` membuka pasar tertentu.
  Berkas `dist/saham-<pasar>.html` tidak dibuat lagi, jadi tautan atau penanda lama ke berkas itu tidak berlaku.

### Ditambah
- **Halaman riset kripto: `dist/kripto.html`.** 28 koin besar terhadap Bitcoin dengan mesin yang sama dengan halaman
  saham. Tanpa dividen dan laporan keuangan; Bitcoin tidak dibandingkan dengan dirinya sendiri. Halaman kripto langsung
  (`dist/index.html`) tetap ada dan ketiganya saling bertaut.
- **Teknikal** di rincian tiap saham dan koin: tren terhadap rata-rata 50 dan 200 hari, RSI, MACD, letak dalam rentang
  60 hari, hasil 1/3/6 bulan, grafik harian. Kolom "Tren dan arus" di tabel.
- **Jejak arus** (pengganti jujur untuk "bandarmologi"): Chaikin Money Flow 20/60 hari, volume bersih, hari volume
  melonjak, divergensi, grafik volume bersih kumulatif. Ditulis jelas: bukan data broker.
- **"Ke depan"**: sebaran hasil 1 dan 3 tahun berikutnya dari sejarah seri itu sendiri saat berada di zona harga yang
  sama, tanpa mengintip ke depan. Tampil hanya bila ada sedikitnya 8 pengamatan.
- **Agen riset terjadwal** (`.github/workflows/agent.yml`, `tools/agent/`, `agent/config.json`). Berjalan di GitHub
  Actions tiap hari kerja, jadi tetap jalan walau halaman ditutup. Kode memilih target; Claude API dengan pencarian web
  menulis catatan lewat alat berskema ketat; kode membuang butir tanpa sumber `https`, menyaring hal pribadi, dan
  menyimpan hasilnya di `data/agent/`. Catatan ditanam ke halaman saat build. Butuh secret `ANTHROPIC_API_KEY` yang
  ditambahkan pemilik repo; tanpa itu alurnya selesai tanpa biaya.
- **Rekam jejak ramalan agen**: peluang yang ditulis agen dicatat, lalu dinilai kode setelah 13 dan 52 minggu (skor
  Brier lawan 0,25) dan ditampilkan di bagian "Agen".
- `docs/i2-cara-pakai.pptx`: panduan pemakaian 16 salindia dengan tangkapan layar halaman (langkah membaca halaman
  saham, arti tiap label, catatan agen, model AI yang dipakai, cara menyalakan agen).
- Model agen disetel ke `claude-haiku-5-5` (pilihan pemilik repo; taksiran sekitar US$5 per bulan). `claude-sonnet-5-5`
  dan `claude-opus-5-5` tetap bisa dipakai lewat `agent/config.json`; parameter model cadangan hanya dikirim ke model
  yang mendukungnya.
- Uji: 21 uji unit baru (teknikal, log ramalan, agen dengan klien tiruan), uji asap halaman untuk dua pasar dalam satu
  berkas, data harian, catatan agen (termasuk teks dan alamat berbahaya), dan mode kripto.

### Diperbaiki
- Di layar lebar, panel rincian saham menempel saat digulir dan menutupi bagian di bawahnya. Aturan itu hanya untuk
  halaman kripto langsung dan sekarang dibatasi ke sana.
- Harga di bawah 1 ditulis dengan desimal yang cukup (misalnya US$0,1234, bukan US$0,12).

### Batasan yang diketahui
- **Agen belum pernah dijalankan terhadap API sungguhan** (hanya klien tiruan). Biaya yang ditulis di README adalah
  taksiran.
- Model hemat lebih mungkin salah merangkum sumber; itu baru terlihat di rapor ramalan setelah 13 minggu.
- Ambang teknikal dan jejak arus adalah kebiasaan umum dan belum diuji mundur. Jejak arus tidak bisa menunjukkan siapa
  yang membeli atau menjual.
- Uji mundur halaman kripto berisi sedikit pengamatan (sejarah pendek, hanya koin yang masih hidup).
- `dist/saham.html` berukuran sekitar 7 MB karena memuat data sepuluh pasar.

## 2.10.0 — 18 Des 2026

### Ditambah
- **Saringan gabungan di daftar saham** (semua halaman saham). Satu pilihan di atas tabel menyisakan hanya saham yang
  memenuhi beberapa syarat sekaligus: "Murah", "Murah + rekam jejak kuat", "Murah + laporan lolos semua", "Murah +
  laporan lemah", dan "Murah + lolos semua + rekam jejak kuat". Tiap pilihan menulis jumlah sahamnya. Pilihan yang butuh
  laporan keuangan tidak ditawarkan bila datanya tidak ada.
- **Tombol "Tampilkan di tabel"** di tiga petak ringkasan (murah + rekam jejak kuat, murah + laporan lolos semua, murah +
  laporan lemah) memasang saringan yang sama dan membawa ke tabel.
- **Keterangan yang ikut tampil selama saringan aktif**: apa arti saringan itu, kalimat "ini bukan daftar beli", hasil
  tengok ke belakang untuk gabungan yang sama di pasar itu, dan tombol "Tampilkan semua". Saringan tanpa hasil menulis
  bahwa itu keadaan wajar, bukan galat.
- **Tengok ke belakang untuk saringan gabungan** (bagian Uji mundur, "Digabung dengan harga"): dari periode yang sama
  dengan tengok ke belakang laporan keuangan, hanya saham yang **saat itu** berada di zona murah (dinilai dari data sampai
  minggu itu saja). Hasil per 18 Des 2026, hasil tengah terhadap indeks:

  | Pasar | Murah + lolos semua: saham | hasil tengah | Murah + lemah: saham | hasil tengah | Selisih |
  |---|---|---|---|---|---|
  | IDX | 15 | −13% | 6 | +42% | −55% |
  | USA | 11 | +9% | 4 | −9% | terlalu sedikit |
  | Kanada | 6 | −2% | 5 | −19% | +17% |
  | Australia | 6 | +12% | 5 | +19% | −7% |
  | Singapura | 0 | – | 3 | −3% | terlalu sedikit |
  | Inggris | 2 | +3% | 8 | +5% | terlalu sedikit |
  | Jerman | 3 | −11% | 8 | −10% | terlalu sedikit |
  | Jepang | 5 | −9% | 2 | −24% | terlalu sedikit |
  | Hong Kong | 8 | +1% | 3 | −32% | terlalu sedikit |
  | India | 9 | −19% | 1 | +24% | terlalu sedikit |
  | Sepuluh pasar digabung | 65 | −5% | 45 | +3% | −8% |

  Bacaan jujurnya: **menggabungkan "murah" dengan "lolos semua" tidak menghasilkan harga yang lebih baik pada periode
  ini.** Hanya tiga pasar yang punya cukup saham untuk dibandingkan, dan dua di antaranya berlawanan arah dengan harapan.
  Saringan ini memilih usaha yang tidak rapuh di harga yang rendah terhadap sejarahnya; ia tidak meramal hasil.

### Batas yang diketahui
- Saringan tidak diingat sesudah halaman dimuat ulang (sama seperti saringan sektor), supaya daftar tidak diam-diam
  terpotong saat halaman dibuka lagi.
- Jumlah saham pada tengok ke belakang gabungan kecil (0 sampai 15 per golongan per pasar), satu periode, dan memakai
  daftar saham hari ini. Itu catatan, bukan bukti ke arah mana pun.

## 2.9.0 — 18 Des 2026

### Ditambah
- **Laporan keuangan di semua halaman saham.** Untuk tiap emiten diambil empat tahun buku terakhir, angka 12 bulan
  terakhir, dan neraca kuartal terakhir: 698 dari 698 emiten di sepuluh pasar terambil. Tujuannya satu: membedakan
  "murah" dari "bermasalah".
- **Enam pemeriksaan dengan ambang yang dipilih sebelum melihat hasil**: laba di setiap tahun buku, daya tahan laba
  (≥ 70% rata-rata tahun sebelumnya), pendapatan tidak menyusut, arus kas bebas positif di lebih dari separuh tahun,
  utang bersih ≤ ekuitas, ROE ≥ 8%. Dua pemeriksaan (arus kas, utang) dilewati untuk bank dan lembaga keuangan.
  Golongan: lolos semua, campuran, lemah, data kurang.
- **Di halaman**: kolom "Laporan" (berapa pemeriksaan yang lolos) dan PER di tabel, urutan "Laporan", dua petak
  ringkasan ("murah, laporan lolos semua" dan "murah, laporan lemah"), dan bagian "Laporan keuangan" di rincian tiap
  saham: bacaan gabungan dengan harga, PER, PBV, ROE, dividen ÷ laba, hasil tiap pemeriksaan, dan angka per tahun buku.
- **PER dan PBV hanya ditulis bila bisa dipercaya.** Tidak ditulis bila hasilnya di bawah 1,5× atau di atas 300×, bila
  jumlah saham kuartalan dan tahunan berselisih lebih dari 2×, bila ada stock split dalam 90 hari terakhir, atau bila
  kurs mata uang laporannya tidak ada. Halaman menulis alasannya.
- **Mata uang laporan yang berbeda dari mata uang harga** (139 emiten: batu bara Indonesia berdolar AS, saham Tiongkok di
  Hong Kong, dan lain-lain) dikonversi dengan kurs penutupan terakhir. `unitsPerShare` di profil pasar menangani unit
  yang bukan satu saham: CDI ResMed di Australia (10 unit = 1 saham) dan Berkshire Hathaway kelas B (1.500 = 1 kelas A).
  Tanpa itu PER keduanya salah 10× dan 1.500×.
- **Satu kali tengok ke belakang, ditanam di tiap halaman** (bagian Uji mundur). Tiap emiten digolongkan hanya dari
  tahun-tahun buku sebelum yang terakhir, lalu dicatat hasil harganya terhadap indeks sampai sekarang (nilai tengah 59–85
  minggu). Hasil per 18 Des 2026:

  | Pasar | Lolos semua: saham | hasil tengah vs indeks | Lemah: saham | hasil tengah vs indeks | Selisih |
  |---|---|---|---|---|---|
  | IDX | 27 | −4% | 9 | +30% | −35% |
  | USA | 37 | −7% | 8 | −9% | +2% |
  | Kanada | 25 | +1% | 13 | −10% | +11% |
  | Australia | 27 | −4% | 18 | +3% | −8% |
  | Singapura | 11 | −13% | 6 | −13% | 0% |
  | Inggris | 20 | −6% | 21 | +6% | −12% |
  | Jerman | 22 | −5% | 19 | −20% | +15% |
  | Jepang | 36 | −8% | 4 | −10% | terlalu sedikit |
  | Hong Kong | 31 | +1% | 9 | +8% | −7% |
  | India | 42 | +7% | 6 | +6% | +1% |

  Bacaan jujurnya: **lolos semua pemeriksaan tidak berarti hasil harga yang lebih baik.** Golongan itu unggul di empat
  pasar, seri di satu, dan kalah di empat; di IDX saham yang laporannya lemah justru jauh lebih baik pada periode ini.
  Pemeriksaan laporan keuangan menggambarkan apa yang dibeli dan seberapa rapuh, bukan meramal hasil.

### Diubah
- Alur data punya langkah baru "Ambil laporan keuangan tiap pasar". Berkas yang umurnya belum 6 hari dilewati, jadi
  sumbernya diketuk kira-kira seminggu sekali. Langkah itu tidak pernah menggagalkan alur: bila sumber menolak, laporan
  terakhir tetap dipakai, dan tanpa berkas laporan halaman kembali menjadi halaman harga saja.
- Teks "halaman ini tidak membaca laporan keuangan" kini hanya tampil bila datanya memang tidak ada.

### Batas yang diketahui
- **Tidak diuji mundur.** Sumbernya hanya memuat empat tahun buku dan tidak mencatat kapan tiap angka terbit. Tengok ke
  belakang di atas hanya satu periode, memakai angka yang diketahui hari ini (termasuk penyajian kembali), dan daftar
  sahamnya daftar hari ini: emiten lemah yang sudah bangkrut tidak ikut, jadi golongan "lemah" tampak lebih baik
  daripada kenyataan.
- Sumbernya tidak memberi laba per saham, jadi PER = nilai pasar ÷ laba bersih 12 bulan terakhir, dan pemeriksaan silang
  dua jalan yang sudah ditulis belum bekerja. Perusahaan dengan kelas saham atau unit yang tidak lazim bisa lolos dari
  penjaga yang ada; dua yang diketahui sudah ditangani dengan `unitsPerShare`.
- Angkanya ringkasan pihak ketiga. Aksi korporasi membuat pemeriksaan gagal tanpa bisnisnya memburuk (contoh: Adaro
  sesudah melepas AADI, pendapatannya tampak turun 77%). Aturan utang keras terhadap usaha padat modal dan pabrikan
  berlengan pembiayaan; ekuitas negatif karena pembelian kembali saham menggagalkan pemeriksaan utang.
- Ukuran halaman naik 50–110 KB per pasar (IDX 533 KB, USA 1.043 KB).

## 2.8.0 — 18 Des 2026

### Ditambah
- **Tujuh pasar baru**, jadi sepuluh semuanya: Jepang (72 saham, Nikkei 225), Hong Kong (68, Hang Seng), Singapura
  (41, Straits Times), Australia (68, S&P/ASX 200), India (69, Nifty 50), Inggris (77, FTSE 100, harga dalam pence),
  dan Jerman (67, DAX Kursindex). Semua daftar dipilih tangan dan bukan daftar resmi indeks.
- **Ringkasan uji mundur sepuluh pasar** (2015–2025, data per 17–18 Des 2026):

  | Pasar | Klaim 1, 1 th | Klaim 2, 1 th | Klaim 2, 3 th | Saham murah yang mengalahkan indeks, 1 th |
  |---|---|---|---|---|
  | IDX | didukung | tidak jelas | tidak jelas | 44% |
  | USA | didukung | tidak jelas | tidak jelas | 45% |
  | Kanada | didukung | tidak jelas | didukung | 55% |
  | Australia | didukung | tidak jelas | tidak jelas | 54% |
  | Singapura | didukung | tidak jelas | terbantah | 37% |
  | Inggris | tidak jelas | tidak jelas | tidak jelas | 50% |
  | Jerman | tidak jelas | tidak jelas | tidak jelas | 43% |
  | Jepang | tidak jelas | terbantah | terbantah | 44% |
  | Hong Kong | tidak jelas | terbantah | tidak jelas | 45% |
  | India | tidak jelas | terbantah | terbantah | 47% |

  Klaim 1 = untuk saham yang sama, membeli saat murah lebih baik daripada waktu lain. Klaim 2 = pada tahun yang sama,
  saham murah mengalahkan saham lain. Bacaan jujurnya: ukuran "murah terhadap sejarahnya" **bukan hukum umum**. Ia
  membantu memilih waktu di separuh pasar, tidak membantu memilih saham di hampir semua pasar, dan di Jepang, Hong Kong,
  dan India saham "murah" justru lebih sering kalah.
- **Sesi yang belum tutup dibuang.** Pengambil data membaca jam bursa dari sumbernya dan tidak memakai batang harga hari
  yang masih berjalan. Satu kali jalan per malam memberi tiap pasar penutupan final terakhirnya, dan pengambilan yang
  dipicu di tengah hari tidak lagi menyimpan harga sementara.
- **Penjaga mata uang.** Saham yang harganya dalam mata uang lain dari pasarnya ditolak. Ini menangkap empat saham
  berdolar AS di bursa Singapura dan dua di London yang sebelumnya akan tertulis sebagai S$ atau pence.
- **Pembanding cadangan dan catatan pembanding.** Jerman memakai DAX Kursindex karena DAX biasa menghitung dividen dan
  membuat semua saham tampak kalah (selisih tengah 3 tahun −21% dengan DAX biasa, −13% dengan indeks harga).
- **Deret tombol antarhalaman** menggantikan tautan di bilah navigasi, supaya sepuluh pasar tetap muat di ponsel.
- Tanda tanya pada imbal dividen di atas 15%. Mata uang baru: yen, dolar Hong Kong, Singapura, Australia, rupee, euro,
  dan pence.

### Batas yang diketahui
- Daftar saham tujuh pasar baru disusun dari ingatan penyusunnya lalu disaring oleh hasil pengambilan: simbol yang tidak
  ada, berriwayat terlalu pendek, atau berdolar AS dikeluarkan (Hang Seng Bank, Phoenix, Schroders, Ashtead, ICICI
  Prudential, Jardine Matheson, Hongkong Land, DFI, HPH Trust, Compass, IHG). Daftarnya tidak diperiksa terhadap
  keanggotaan indeks resmi.
- Mutu data diperiksa otomatis (lompatan harga, riwayat pendek, data basi, satuan dividen) dan dengan membuka tiap
  halaman, bukan saham demi saham. Yang masih bertanda "data ?": CITIC (0267), NatWest (NWG), Bajaj Finserv, Nestlé
  India, Vedanta; sebagian kejadian asli (pemisahan usaha), sebagian tidak bisa dipastikan.
- DAX Kursindex di sumber baru ada sejak 2013, jadi rentang pembanding Jerman lebih pendek daripada pasar lain.
- Sepuluh pasar berarti sekitar 700 permintaan ke sumber tak resmi tiap malam; kemungkinan ditolak ikut naik. Pasar yang
  gagal memakai data terakhirnya dan alur ditandai gagal.
- Halaman tidak menghitung kurs. Hasil dalam rupiah untuk pasar luar negeri bergantung pada kurs, dan itu tidak ada di sini.

## 2.7.0 — 18 Des 2026

### Ditambah
- **Pasar ketiga: Kanada** (`dist/saham-can.html`). 72 saham besar Bursa Toronto lintas sektor, dipilih tangan (bukan
  S&P/TSX 60 resmi), pembanding S&P/TSX Composite, harga dalam dolar Kanada. Tidak ada kode yang berubah: hanya satu
  berkas baru, `markets/can.json`.
  Per penutupan 17 Des 2026: S&P/TSX di 34.530 dan berada di **zona mahal** (lebih murah daripada sekarang pada 92%
  minggu sejak 2010); 17 saham murah, 32 wajar, 22 mahal; tidak ada saham yang murah sekaligus menang dari indeks di
  ketiga rentang.
  Uji mundurnya yang paling mendukung di antara tiga pasar: membeli saat murah lebih baik daripada waktu lain (hasil
  tengah 1 tahun +14% lawan +7%; 45 dari 54 saham), dan untuk rentang 3 tahun saham murah juga mengalahkan saham lain
  pada tahun yang sama (7 dari 9 tahun). Catatan: kemenangan itu datang dari 2015–2021. Pada tahun-tahun terakhir
  saham murah justru kalah (rentang 3 tahun: 2022 dan 2023; rentang 1 tahun: 2023, 2024, 2025), dan untuk rentang
  1 tahun putusannya tetap "tidak jelas" (7 dari 11 tahun).

### Batas yang diketahui
- Dua saham dikeluarkan dari daftar Kanada karena sumbernya tidak punya riwayatnya: ARC Resources (ARX) dan Brookfield
  Infrastructure Partners (BIP.UN).
- Daftar Kanada berat di bank, energi, dan tambang, seperti pasarnya. Hasil uji mundurnya ikut mencerminkan siklus
  komoditas, bukan hanya ukuran "murah".

## 2.6.0 — 18 Des 2026

### Ditambah
- **Pasar kedua: Amerika Serikat** (`dist/saham-usa.html`). 103 saham besar lintas sektor, dipilih tangan (bukan daftar
  resmi indeks), pembanding S&P 500, harga dalam dolar AS. Pengambilan pertama dari GitHub Actions: 103 dari 103 saham.
  Per penutupan 17 Des 2026: S&P 500 di 7.197 dan berada di zona wajar; 31 saham murah, 57 wajar, 15 mahal.
  Uji mundurnya: membeli saat murah lebih baik daripada waktu lain untuk saham yang sama (didukung; hasil tengah 1 tahun
  +14% lawan +11%), tetapi saham yang dibeli saat murah **masih kalah dari S&P 500** (hasil tengah −3%, hanya 45% yang
  mengalahkannya), dan "saham murah mengalahkan saham lain pada tahun yang sama" tidak jelas (5 dari 11 tahun).
- **Peringatan baru di uji mundur** (semua pasar): bila klaim 1 didukung tetapi saham yang dibeli saat murah hasil
  tengahnya masih di bawah indeks, halaman menulisnya terang-terangan. Di IDX dan USA keduanya begitu.
- **Tautan antarhalaman.** Tiap halaman (kripto dan tiap pasar saham) memuat tautan ke halaman pasar lain.
- Saham boleh punya simbol sumber yang berbeda dari kode tampilnya (`symbol` di `markets/<pasar>.json`; `BRK.B` → `BRK-B`).
- Uji asap halaman saham kini juga membuka pasar kedua: mata uang lain, nama indeks yang memuat "&", kode saham bertitik.

### Diubah
- Alur data mengambil **semua** berkas di `markets/`; menambah pasar tidak lagi butuh sunting alur. Pasar yang gagal
  tidak menghentikan pasar lain, dan alur baru ditandai gagal sesudah hasil pasar lain tersimpan.
- Harga ditulis dengan pecahan sesuai mata uangnya (dolar: dua angka di belakang koma sampai US$1.000).

### Batas yang diketahui
- Sama dengan 2.5.0, ditambah: daftar AS berisi perusahaan yang **hari ini** besar, jadi isinya pemenang masa lalu.
  Rekam jejak dan uji mundurnya lebih condong ke atas daripada di IDX.
- Pemisahan anak usaha tampak sebagai harga jatuh dan ikut ditandai "data ?" (contoh: Altria, Maret 2008).
- Berkas halaman AS hampir 1 MB karena memuat 20 tahun harga 103 saham.

## 2.5.0 — 18 Des 2026

### Ditambah
- **Halaman saham per pasar, dimulai dari IDX** (`dist/saham-idx.html`). Satu pasar = satu berkas HTML mandiri yang
  tidak membuka koneksi ke mana pun: harga 20 tahun (penutupan mingguan) tertanam di dalam berkas. Isinya:
  - **Ringkasan pasar:** posisi IHSG terhadap sejarahnya sendiri, sebaran saham murah/wajar/mahal, dan daftar kapan IHSG
    pernah masuk zona murah beserta apa yang terjadi 1 dan 3 tahun sesudahnya (dihitung dari minggu masuk, bukan dari dasar).
  - **Tabel saham:** harga terhadap sejarahnya sendiri (persentil nisbah harga ÷ rata-rata 200 minggu), batas "zona
    murah" dalam rupiah, hasil terhadap IHSG 5 tahun, berapa dari tiga rentang (3/5/10 tahun) yang dimenangkan, jarak
    dari puncak, imbal dividen 12 bulan, dan satu kalimat keadaan yang menggabungkan harga dengan rekam jejak.
  - **Rincian saham:** grafik harga + rata-rata 200 minggu + batas zona murah, grafik saham ÷ IHSG, riwayat masa murah
    saham itu, dan tabel angka akhir tahun.
  - **Uji mundur:** dua klaim diuji terpisah tanpa mengintip ke depan. Per 18 Des 2026: "untuk saham yang sama, membeli
    saat murah lebih baik daripada waktu lain" **didukung** untuk 1 dan 3 tahun, tetapi hasil tengahnya hanya sekitar
    nol (separuh pembelian saat murah masih berakhir lebih rendah, sebelum dividen); "pada tahun yang sama, saham murah
    mengalahkan saham lain" **tidak jelas**. Angka persisnya ada di halaman dan berubah tiap data diperbarui.
- **Pengambil data saham** (`tools/market/`, alur `.github/workflows/market-data.yml`). Berjalan tiap malam hari bursa
  di `main`, menyimpan `data/idx.json` dan halaman yang berubah, lalu memanggil penerbitan Pages. Sumber: titik data
  tidak resmi Yahoo Finance (tidak ada sumber gratis yang mengizinkan permintaan dari browser). Pengambilan pertama
  dari GitHub Actions berhasil untuk 61 dari 61 saham.
- **Pembersih data.** Sumbernya ternyata memuat galat penyesuaian stock split (contoh: TOWR 670 → 119 → 580 dalam tiga
  minggu). Titik yang melompat lalu langsung kembali ditambal dan dihitung; lompatan yang menetap ditandai "data ?" di
  tabel, dijelaskan di rincian, dan sahamnya dikeluarkan dari uji mundur.
- Uji: 16 uji unit baru (hitungan saham dan pengolah data) dan uji asap halaman saham di Chromium (layar lebar + ponsel).

### Diubah
- `build.mjs` kini menghasilkan satu berkas per halaman; CI membandingkan seluruh `dist/`, bukan hanya `dist/index.html`.
- Penulis angka murni pindah ke `core/numfmt.js` dan penyiap kanvas ke `ui/canvas.js`, supaya halaman saham tidak ikut
  membawa kode halaman kripto. Tanda sumbu logaritma di grafik kecil kini lebih rapat bila rentangnya sempit.

### Batas yang diketahui
- Tidak ada laporan keuangan: "murah" hanya berarti rendah dibanding masa lalunya sendiri. Saat seluruh pasar jatuh
  (IHSG −40% setahun pada 18 Des 2026), hampir semua saham tampak murah dan ukuran ini tidak membedakan mereka.
- Daftar 61 saham dipilih tangan (bukan daftar resmi indeks) dan hanya berisi saham yang masih ada: uji mundur terlalu
  optimistis. Dividen tidak dihitung dalam hasil.
- Data tidak resmi dan untuk pemakaian pribadi; repositori serta alamat web ini publik.
- Baru satu pasar. Pasar lain (AS, Kanada, dan seterusnya) tinggal menambah berkas di `markets/`, tetapi belum dibuat.

## 2.4.2 — 18 Des 2026

### Ditambah
- **Alur penerbitan ke GitHub Pages** (`.github/workflows/pages.yml`). Tiap cabang `main` berubah, `dist/index.html`
  diperiksa dengan langkah yang sama seperti CI lalu diterbitkan ke `https://wibiar279-sketch.github.io/prediction-v1.0/`.
  Alur ini baru hidup setelah dua hal dilakukan pemilik repo: Settings → Pages → Source = "GitHub Actions", dan kode
  digabung ke `main`. Lihat README.
- Kaki halaman membedakan dua cara membuka: berkas unduhan ("tidak memperbarui dirinya") dan alamat web ("terbitan
  terakhir"). Simpanan browser terpisah per alamat, jadi catatan di berkas unduhan tidak ikut ke alamat web. Catatan
  bisa diunduh sebagai cadangan (JSON) di Pengaturan, tetapi **belum ada tombol impor** untuk memasukkannya kembali.
- `<meta name="robots" content="noindex, nofollow">`: halaman yang terbit tidak diminta masuk mesin pencari. Ini
  permintaan sopan, bukan kunci: siapa pun yang tahu alamatnya tetap bisa membukanya.

## 2.4.1 — 18 Des 2026

### Ditambah
- **Nomor versi di kaki halaman.** Sebelumnya versi hanya tertulis di berkas ekspor, jadi tidak ada cara mengetahui
  berkas mana yang sedang terbuka. Kaki halaman kini menulis versinya dan mengingatkan bahwa berkas ini tidak
  memperbarui dirinya sendiri.
- `docs/i2-cara-kerja.pptx`: penjelasan cara kerja dalam 9 salindia (alur proses, DFD level 0 dan 1, ETL, sumber data).

## 2.4.0 — 18 Des 2026

### Ditambah
- **Pembanding di grafik.** Di bawah tombol rentang ada baris "Bandingkan dengan": BTC, ETH, dan koin lain yang lolos
  kriteria mapan. Menekan satu tombol mengubah grafik candle menjadi garis **persen perubahan sejak candle paling kiri
  yang tampil**: koin terpilih (garis tebal warna tinta) melawan tiap pembanding, pada satu sumbu. Berlaku di ke-8
  rentang (1 detik sampai 1 minggu), ikut diperbarui langsung, bisa digeser, diperbesar, dan memakai skala log.
  "Kembali ke candle" mengembalikan grafik semula. Pilihan tersimpan di peramban.
- **Bacaan mode banding.** Untuk tiap pembanding: koin terpilih unggul atau kalah berapa persen bila diukur dalam
  pembanding itu, perubahan masing-masing, korelasi, beta, dan nisbah gejolak dari candle yang dimuat, plus tabel 24
  candle terakhir sebagai pengganti grafik bagi pembaca layar.
- **Kriteria "mapan" tertulis dan dihitung ulang tiap halaman dibuka** (`src/js/domain/benchmark.js`). "Mapan" berarti
  sudah terbukti bertahan, **bukan** harganya tenang. Empat kriteria: (1) sudah dua kali jatuh ≥ 70% dari puncak
  penutupan mingguan lalu mencetak puncak baru; (2) 10 besar nilai pasar dan volume sehari ≥ US$500 juta; (3) gejolak
  104 minggu terakhir ≤ 1,5× Bitcoin; (4) belum jatuh 90% dari puncak. Rapor tiap koin bisa dibuka di halaman.
  Hasil pada data 17 Des 2026: BTC 4 dari 4; XRP 4 dari 4; ETH 3 (gagal "tenang": 1,54× Bitcoin, ±69% setahun);
  BNB 3 (volume US$478 juta, di bawah batas); SOL 3 (1,62×); TRX dan HYPE 2; 24 koin lain paling banyak 1.

### Yang perlu diketahui
- Empat kriteria ditetapkan sebelum hasilnya dilihat, tetapi **batas lulus 3 dari 4 dipilih sesudahnya**. BTC dan ETH
  ditampilkan sebagai patokan karena diminta pemakai, bukan karena lolos: ETH sendiri gagal kriteria "tenang".
- Kriteria "tenang" punya tepi tajam. XRP dihitung 1,67× Bitcoin dengan riwayat sampai 30 Nov 2026 dan 1,47× dua minggu
  kemudian, semata karena lonjakan November 2024 (+58%, +31%, +47% dalam tiga minggu) keluar dari jendela 104 minggu.
  XRP lolos batas di kedua hitungan (3 lalu 4 dari 4), tetapi angkanya bukan tanda XRP menjadi lebih tenang.
- Angka persen di mode banding bergantung pada candle paling kiri yang tampil; menggeser grafik mengubahnya. Itu
  catatan masa lalu, bukan ramalan.
- Hanya satu pembanding tambahan sekaligus (di luar BTC dan ETH): dari palet yang diuji, hanya tiga warna yang tetap
  bisa dibedakan semua pasangannya oleh mata buta warna. Enam warna gagal uji itu.
- Diuji dengan candle asli dari arsip publik Binance dan potret pasar 17 Des 2026, layar lebar dan ponsel, gelap dan
  terang. **Belum** diuji terhadap API langsung Binance dari peramban; lihat `docs/UJI-SAMBUNGAN.md`.

### Diperbaiki sewaktu menguji fitur ini
- Tabel rapor kriteria meluber 241 px keluar layar ponsel; kini bergulir di dalam kotaknya.

## 2.3.3 — 17 Des 2026

QC menyeluruh dengan data nyata: 31 koin × 7 tab, semua bagian, 8 rentang grafik dengan candle asli dari arsip publik
Binance, di layar lebar (1440 px) dan ponsel (390 px). Uji otomatis tidak menemukan teks rusak, kanvas kosong, luberan,
atau galat konsol; enam cacat di bawah ini baru terlihat saat isinya dibaca.

### Diperbaiki
- **Kipas "3 tahun ke depan" di Meja risiko tidak sungguh tanpa arah.** Tertulis "arah sengaja dinolkan", tetapi pada
  data 17 Des 2026 nilai tengahnya naik dari Rp15,0 juta ke Rp19,1 juta dan peluang berakhir di bawah modal hanya 41%.
  Sebabnya: acak-ulang blok yang tidak melingkar jarang mengambil minggu-minggu di kedua ujung jendela, dan pada jendela
  pendek (62 minggu, dibatasi SKY) yang kedua ujungnya sedang turun itu menyisakan arah naik palsu. Blok kini melingkar,
  jadi tiap minggu terambil sama sering: nilai tengah Rp14,9 juta, di bawah modal 51%, kasus buruk 1 dari 20 turun dari
  Rp4,0 juta ke Rp2,9 juta. Contoh untuk VaR di Lab kuantum memakai cara yang sama dan ikut diperbaiki.
- **Grafik berhenti di "menyambung…" bila WebSocket menggantung.** Jaringan yang menelan paket (bukan menolaknya) tidak
  pernah mengirim "tutup", sehingga halaman tidak pernah pindah ke pembaruan berkala. Kini sambungan yang belum terbuka
  dalam 8 detik dianggap gagal; sesudah kedua alamat gagal, candle diperbarui lewat REST.
- **Sumbu waktu grafik intrahari.** Labelnya "tiap sekian candle" (02:00, 20:00, 14:00) tanpa tanggal, dan di ponsel
  sering kosong. Kini langkahnya bulat menurut jam perangkat (15 menit, 1 jam, 6 jam, 12 jam, 1 hari) dan candle pertama
  tiap hari ditulis tanggalnya.
- **Catatan The Fed usang.** Masih menulis hasil rapat 8–9 Des "BELUM keluar". Diperbarui: target 4,00–4,25% sejak
  9 Des 2026. Catatan kini menyimpan tanggal rapat berikutnya, dan sesudah tanggal itu lewat halaman menulis bahwa hasil
  rapat tersebut belum tercatat (hanya terlihat bila data NY Fed tidak terjangkau).
- **Keterangan sumber grafik TON** masih menulis TON/USDT; kini GRAM/USDT seperti judulnya.

### Ditambah
- **Riwayat sebelum ganti nama disambung** (isian `bnOld`): TON dari `TONUSDT` (sejak Agu 2024) dan Render dari
  `RNDRUSDT` (sejak Nov 2021). Hanya disambung bila pasangan lama berakhir paling lama 2 minggu sebelum pasangan baru
  mulai dan harganya bersambung (beda di bawah 1,5 kali); MKR → SKY sengaja tidak disambung. Pada data 17 Des 2026 TON
  kembali punya beta, korelasi, dan perbandingan 1 tahun dengan Bitcoin; Render kembali punya angka 3 dan 5 tahun.
  **Skor tidak berubah** (31 dari 31 koin sama). Simpanan riwayat di browser dibuang sekali supaya sambungan terambil.
- Empat uji diri baru (57 seluruhnya): kipas tanpa arah, sambungan riwayat, sumbu waktu, catatan The Fed.

### Yang perlu diingat
- Sambungan riwayat diuji dengan data arsip Binance, **bukan** dengan API Binance yang hidup: belum dipastikan API itu
  masih melayani candle pasangan lama. Bila tidak, halaman memakai riwayat pasangan baru saja, seperti sebelumnya.
- Sambungan langsung dari browser ke Binance, CoinGecko, CoinPaprika, kurs, NY Fed, dan Anthropic tidak bisa diuji dari
  lingkungan pengembangan ini (jaringannya dibatasi). Tombol "Uji diri" di halaman memeriksanya dari jaringan pemakai.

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
