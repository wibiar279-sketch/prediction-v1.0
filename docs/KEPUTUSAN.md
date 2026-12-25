# Catatan keputusan

Apa yang sudah diputuskan, kenapa, dan apa yang dikorbankan. Dibuat supaya percakapan baru tidak mengulang perdebatan yang
sudah selesai. Diperbarui terakhir: 25 Des 2026 (v3.5.0).

"Pemilik" = keputusan pemilik repo. "Rancangan" = pilihan saat membangun, boleh ditinjau ulang bila alasannya berubah.

## Bentuk produk

| Keputusan | Oleh | Alasan | Yang dikorbankan |
|---|---|---|---|
| Tiap halaman satu berkas HTML mandiri, kodenya terstruktur di `src/` lalu dibangun (v2.0) | Pemilik | Bisa dibuka tanpa server, tetapi tetap bisa diuji dan dirawat | Berkas saham besar (±7,6 MB; ±2,7 MB terkompresi) |
| Semua pasar saham dalam **satu** `saham.html` (v3.0) | Pemilik | Sempat satu berkas per pasar atas permintaan awal; berpindah-pindah berkas merepotkan | Membuka IDX ikut mengunduh sembilan pasar lain |
| Riset kripto berkas terpisah dari Kripto langsung (v3.0) | Pemilik | Mesin yang sama dengan saham: harga terhadap sejarah, teknikal, arus, catatan agen | Dua halaman kripto dengan umur data yang berbeda |
| Halaman saham tidak menghubungi siapa pun saat dibuka (v2.5); sejak v3.5 boleh menghubungi `api.anthropic.com`, hanya sesudah tombol AI klik ditekan | Rancangan, lalu Pemilik (minta AI yang dipanggil lewat klik) | Tidak ada sumber harga saham gratis yang mengizinkan panggilan langsung dari halaman web tanpa kunci | Tidak real time. `connect-src 'none'`, jaminan paling keras yang dimiliki halaman itu, hilang |
| Riset kripto memakai harga langsung di atas data harian; zona dan skor tidak ikut bergerak (v3.3) | Pemilik (harga langsung), Rancangan (zona tetap harian) | Harga yang bergerak tiap detik membuat golongan berkedip di batasnya, dan uji mundurnya memakai penutupan | Halaman itu kini menghubungi Binance dan CoinGecko: keduanya melihat alamat IP pembuka. Dua angka harga di satu layar |
| Tampilan terang berwarna, empat tema, bawaan Anggur; IDR kembali ada (v3.1) | Pemilik | Versi gelap dan padat (v3.0) melelahkan mata dan terasa mundur | – |
| Terbit lewat GitHub Pages (v2.4.2) | Pemilik | Gratis, alamat tetap, terbit sendiri | Repo dan situsnya publik |
| Tanggal di kepala halaman = penutupan terakhir, dengan satu kalimat yang menjelaskannya (v3.4) | Pemilik (bertanya kenapa tertulis 22 dan 23 Des), Rancangan (bentuknya) | Dua tanggal yang berbeda di dua halaman terbaca sebagai kerusakan, padahal keduanya benar | Kepala halaman bertambah satu baris |
| Lab kuantum dipertahankan, ditulis sebagai simulasi (v2.0) | Pemilik | Diminta tetap ada; hasilnya diadu dengan hitungan biasa | Tidak ada angkanya yang masuk skor atau putusan |

## Skor kripto

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Momentum (5) dan stablecoin (10) dicabut, diganti "belum jatuh 90% dari puncak" (15) (v2.3) | Pemilik | Dua kriteria itu terbantah uji mundur; penggantinya didukung di 9 dari 9 tanggal | Diganti **sesudah** hasil dilihat, jadi uji mundur itu bukan bukti bebas untuk penggantinya |
| Poin arah fee tidak boleh melebihi poin besarannya (v2.3.2) | Pemilik | Fee US$6 ribu setahun sempat mendapat 8 dari 15 hanya karena naik | Perbaikan nalar, bukan hasil uji |
| Kriteria fee tetap berlaku untuk koin alat bayar | Pemilik ("biarkan dulu") | Mengecualikannya mengecilkan pembagi skor Daya tahan mereka | XRP, DOGE, LTC, BCH dinilai; KAS tidak, karena datanya tidak ada |
| Putusan koin ditunda ("Belum bisa diputuskan") selama data fee belum masuk (v3.4) | Rancangan | Data yang kosong sempat menghasilkan "Lemah di keduanya" untuk koin yang nilainya hampir penuh | Garis 25 tidak berubah |
| Aturan jual 3×/5×/10× dan ajakan membeli bertahap dihapus dari Kripto langsung (v3.4) | Rancangan, menurut aturan tanpa anjuran | Bertentangan dengan aturan repo ini sendiri. Penggantinya "Syarat gugur" yang ditulis pemakai, dan catatan sejarah penurunan Bitcoin | Isi yang dulu ada kini hilang. Kalkulator rencana beli tetap utuh |
| Pembanding "mapan" lolos dengan 3 dari 4 kriteria; BTC dan ETH selalu tampil (v2.4) | Pemilik | 4 dari 4 hanya menyisakan XRP sebagai tambahan | Batas 3 dari 4 dipilih sesudah hasil dilihat. "Mapan" berarti terbukti bertahan, bukan tenang |

## Saham

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Harga, rekam jejak, dan laporan keuangan dinilai **terpisah** | Rancangan | Satu angka gabungan menyembunyikan kenapa sebuah saham murah | Pemakai harus membaca tiga hal |
| "Murah" = 20% terendah dari harga ÷ rata-rata 200 minggu | Rancangan | Satu aturan untuk semua pasar, bisa diuji mundur | Hasil uji beragam per pasar dan ditulis di halaman |
| Daftar saham dipilih tangan, bukan daftar resmi indeks | Rancangan | Daftar resmi berlisensi | Hanya saham yang masih ada: uji mundur terlalu optimistis |
| "Bandarmologi" diganti jejak arus dari harga dan volume (v3.0) | Rancangan | Ringkasan broker tidak tersedia gratis dan legal untuk diambil otomatis | Tidak menunjukkan **siapa** yang membeli |
| Dividen "janggal" tidak ikut urutan, pertumbuhan, dan rasio (v3.2) | Rancangan | Dividen khusus sekali bayar membuat imbal rutin tampak besar | Dugaan dari besarnya; tanggal bayar tidak ada di sumber |

## Data dan jadwal

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Hitungan memakai penutupan harian, bukan harga real time | Rancangan | Horizon pemakaiannya bertahun-tahun; data bursa real time berlisensi | Sejak v3.3 Riset kripto menampilkan harga langsung, tetapi tidak menghitung dengannya |
| Data disimpan di repo (`data/*.json`) dan ditanam ke halaman | Rancangan | Halaman tetap hidup walau sumbernya mati; tiap versi data punya jejak | Repo bertambah kira-kira 0,3 MB tiap pengambilan. Dengan 11 jadwal seminggu, itu paling banyak sekitar 170 MB setahun: tinjau lagi sebelum repo mendekati 1 GB |
| Diambil Senin–Sabtu (v3.2.1) | Rancangan | Sabtu menangkap penutupan Jumat di Eropa dan Amerika | – |
| Pengambilan kedua Selasa–Sabtu 04.37 WIB, sesudah New York tutup (v3.3) | Pemilik | Jadwal sore yang terlambat jatuh di tengah sesi Amerika; AS dan Kanada tertinggal sehari. Pada 24 Des pengambilan yang dipicu tangan memajukan keduanya dari 21 ke 23 Des, tetapi penutupan 22 Des-nya kosong; jadwalnya sendiri belum pernah berjalan | Bila GitHub melewatkan jadwal, tidak ada yang mengulangnya |
| Kripto diambil tiap hari 15.37 WIB, terpisah dari saham (v3.4) | Rancangan | Hari kripto habis pukul 07.00 WIB dan sumbernya baru mengisi angkanya siang; kedua jadwal lama selalu lebih awal dari itu | Satu pengambilan lagi tiap hari, hanya berkas kripto |
| Halaman menulis jam jadwal **dan** keterlambatannya (v3.3) | Pemilik | Jam jadwal saja menyesatkan: dua malam berturut-turut mulainya 6,5–7 jam sesudahnya | Angka 7 jam berasal dari dua malam saja |
| Tanggal data tidak mundur: berkas lama dipertahankan bila sumber kehilangan hari terakhir (v3.2.2; per saham sejak v3.3) | Rancangan | Pengambilan 23 Des 00.06 WIB sempat memundurkan Jepang sehari | Penjaga ini hanya melihat hari terakhir. Hari kosong di **tengah** lolos (22 Des di AS dan Kanada) dan baru ditangani di v3.4 |
| Hari kosong diisi hanya dari penutupan yang pernah kita baca sendiri; selain itu ditulis kosong (v3.4) | Rancangan | Menaksir harga berarti mengarang angka | Hasil 1 bulan bisa bergeser sehari, dan halaman mengatakannya |
| Kurs rupiah diperiksa silang lewat dolar; selisih di atas 1% diganti kurs silangnya (v3.4) | Rancangan | Kurs euro dari sumber basi dan meleset sekitar 3% | Dua kurs yang basi bersamaan tidak terlihat |
| Harga yang diam setahun lebih di awal riwayat dibuang (v3.4) | Rancangan | Bukan harga sungguhan; ikut menggeser batas zona murah ANTM 39% | Saham yang memang tidak diperdagangkan setahun ikut terpotong |
| Dividen yang luput dari sumber boleh ditambahkan di `markets/*.json`, wajib dengan tautan pengumuman (v3.4) | Rancangan | ITMG, TOWR, dan MEDC kehilangan dividen interim akhir 2026 | Harus dirawat tangan; robot QC menulis daftar calonnya |
| Dividen khusus yang sudah diumumkan dipisahkan lewat `khusus` di `markets/*.json`, wajib dengan tautan pengumuman (v3.4) | Rancangan | BlueScope sempat nomor satu di Australia dengan imbal 8,5%, padahal dividen rutinnya 3,7% | Baru empat emiten (BSL, SUN, TRI, NXT) yang dicocokkan; yang lain hanya tertangkap bila polanya terlihat |
| Perbaikan diperiksa robot yang tidak ikut menulisnya, sebelum dianggap selesai (v3.4, v3.5) | Pemilik (minta hasilnya dicek), Rancangan | Dari 72 perbaikan v3.4, 15 ternyata baru sebagian dan 24 hal baru muncul, sebagian akibat perbaikannya sendiri. Di v3.5 pemeriksaan ulangnya menemukan 53 hal baru | Lama dan mahal; dipakai untuk perubahan besar, bukan tiap commit |
| Robot QC berjalan di tiap pengambilan data; hasilnya di-commit ke `docs/qc/terakhir.md` (v3.4) | Pemilik (minta QC yang hasilnya masuk GitHub), Rancangan (jadi permanen) | Kesalahan kurs dan hari kosong bertahan berhari-hari tanpa ada yang tahu | Hanya kunci terselip dan halaman yang tidak cocok dengan datanya yang menahan penyimpanan. Selebihnya data tetap terbit dan alurnya ditandai gagal |
| Alur data memeriksa situs yang tayang, bukan hanya memicu penerbitan (v3.4) | Rancangan | Penerbitan yang gagal tidak membuat alur mana pun merah | Alur menunggu sampai 10 menit |
| Data yang disimpan disalin ulang ke ujung cabang lalu `dist/` dibangun ulang, tidak pernah di-rebase (v3.4) | Rancangan | PR yang digabung selagi pengambilan berjalan membuat rebase bentrok dan hasilnya hilang | – |
| Sumber harga saham tidak resmi | Rancangan | Satu-satunya yang gratis untuk sepuluh pasar | Bisa berubah atau menolak kapan saja |

## Harga langsung

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Kesegaran harga dihitung per koin (v3.4) | Rancangan | Satu koin yang macet tertutup oleh 27 yang bergerak | Sesudah Binance putus, sampai 60 detik semua koin tertulis "harga lama" |
| 1 USDT dianggap 1 dolar; bila lepas dari USDC lebih dari 1%, halaman memperingatkan tanpa mengoreksi (v3.4) | Rancangan | Yang lepas bisa juga USDC-nya, jadi koreksi otomatis bisa memperparah | – |

## Agen riset

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Berjalan di GitHub Actions dengan Claude API, bukan Hermes Agent | Rancangan, atas pertanyaan pemilik | Harus jalan saat halaman dan komputer mati; Hermes Agent harus hidup di mesin yang selalu menyala | Butuh kunci API berbayar |
| Model `claude-haiku-5-5`, 4 target per jalan (IDX dan kripto) | Pemilik | Taksiran ±US$5 per bulan | Model hemat lebih mungkin salah merangkum; ramalannya dinilai kode setelah 13 dan 52 minggu |
| Gosip dan orang penting hanya yang menyangkut usaha dan bersumber | Rancangan | Risiko fitnah dan privasi; halamannya publik | Dijaga di perintah **dan** di kode. Penjaga di kode adalah saringan pola dan bisa meleset: pada uji buta terakhir (25 Des 2026) 26 dari 40 kalimat terlarang lolos. Celahnya ditambal, versi sesudahnya belum diuji buta. Menambah pola terus-menerus hasilnya makin kecil; bila kelak perlu lebih kuat, jalannya pemeriksaan kedua oleh model, yang berarti biaya tambahan per riset |
| Peringkat dan target harga analis tidak ditampilkan, juga sebagai berita ("menaikkan peringkat menjadi beli") | Rancangan | Bagi pembaca, "analis bilang beli" berfungsi sama dengan anjuran | Berita yang sah tentang perubahan peringkat ikut hilang; jumlah yang dibuang ditulis di catatan |
| Transaksi yang hanya diberitakan media ditampilkan dengan label "menurut media", bukan dibuang (v3.4) | Rancangan | Situs resmi bursa sering tidak terbaca mesin pencari; membuangnya berarti hampir selalu kosong | Label itu harus dibaca |

## AI klik

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Riset setara agen bisa dipanggil lewat klik di Saham dunia dan Riset kripto (v3.5) | Pemilik | Agen memilih sendiri sasarannya dan menunggu jadwal; pemilik ingin memilih sendiri. Kripto langsung sudah punya sejak awal | Hasilnya hanya ada di browser itu dan tidak muncul di situs. Belum pernah dijalankan terhadap API sungguhan |
| Kuncinya dipasang di halaman, terpisah dari kunci agen (v3.5) | Pemilik | Dua dompet, dua batas belanja; yang satu bisa dicabut tanpa mematikan yang lain | Kunci yang disimpan terbaca oleh ekstensi browser dan situs lain di `<akun>.github.io`. Bawaannya tidak disimpan, tetapi membuka kembali tab yang baru ditutup bisa mengembalikannya |
| Satu kunci, satu mode, dan satu hitungan belanja untuk ketiga halaman (v3.5) | Rancangan | Alamatnya sama; memasangnya tiga kali hanya merepotkan | Bila dibuka sebagai berkas unduhan, sebagian browser memisahkan tiap berkas |
| Perintah, bentuk hasil, dan saringan isi satu kode dengan agen (v3.5) | Rancangan | Dua salinan akan berbeda pelan-pelan, dan yang longgar yang akan lolos | Mengubah saringannya mengubah dua AI sekaligus |
| Alamat sumber diambil kode dari hasil pencarian; model hanya menunjuk nomor (v3.5) | Rancangan | Alamat karangan tidak bisa masuk | Salah membaca isi halamannya tetap mungkin |
| Bawaannya mode Teliti (Sonnet 5.5) dengan batas US$3 sebulan | Rancangan, sama dengan Kripto langsung | Dipanggil jarang dan dibaca langsung, jadi mutu lebih berharga daripada hemat | ±US$0,31 per riset, 4–5 kali mode Hemat; batasnya hitungan halaman, bukan rem dari Anthropic |
| Batas belanja diperiksa sebelum riset dimulai, bukan di antara dua langkahnya (v3.5) | Rancangan | Berhenti sesudah langkah 1 membuang yang sudah dibayar (±US$0,30) demi menghemat langkah termurahnya (±US$0,01) | Panggilan terakhir sebulan bisa melewati batas. Rem yang keras hanya batas belanja di Claude Console |
| Peluang yang tidak masuk akal dibuang, tidak diperbaiki (v3.5; berlaku juga untuk agen) | Rancangan | 150% dan angka 1 sama-sama pernah tampil 98%; skenario 60/60/60 tampil 33/33/33 | Skenario atau peluangnya kadang tidak tampil sama sekali; halaman menulis bahwa itu dibuang |
| Forum dan media sosial hanya untuk rumor, juga bila itu kanal resmi proyek kripto (x.com, medium.com) (v3.5) | Rancangan | Kode tidak bisa membedakan akun resmi dari tiruannya | Pengumuman proyek yang hanya ada di X tidak masuk Berita, alasan, pemilik, atau arus; ia hanya bisa muncul sebagai rumor, atau di kolom orang dengan tanda rumor |
| Ramalan tidak dicatat bila data harganya lebih tua dari 11 hari (kripto 3 hari) (v3.5) | Rancangan | Ramalannya akan mencakup masa yang sudah lewat, dan rapornya jadi bohong | Berkas unduhan yang lama tetap bisa meriset, hanya tidak menambah rapor |
| Titik awal ramalan = penutupan saat tombol ditekan; dua patokan pembanding (v3.5; berlaku juga untuk agen) | Rancangan | Harga awal yang bergeser ke akhir minggu membalik 1 dari 5 putusan koin. Patokan 0,25 saja dilewati AI yang selalu menjawab "30%" | Rapor lebih sulit terlihat bagus. Itu maksudnya |
| Ramalan dinilai sesudah minggu terakhirnya lewat, bukan begitu minggunya tiba (v3.5; berlaku juga untuk agen) | Rancangan | Selama minggu itu berjalan harganya masih berubah, jadi putusannya bergantung hari halamannya dibuka | Angka rapor pertama muncul sampai seminggu lebih lambat |
| Sesudah layar digambar ulang, fokus papan ketik pindah ke judul, tidak pernah ke tombol (v3.5) | Rancangan | Perbaikan pertama saya memindahkannya ke tombol terdekat, dan Spasi berikutnya memulai riset berbayar | Pemakai papan ketik perlu menekan Tab sekali untuk kembali ke tombol. Diikat uji asap |
| "Hapus semua" hanya untuk halaman yang sedang dibuka (v3.5) | Rancangan | Empat robot menemukan tombol di halaman saham ikut menghapus riset kripto yang sudah dibayar | Mengosongkan semuanya butuh dua halaman |

## Masih terbuka

| Hal | Keadaan per 25 Des 2026 | Pilihan |
|---|---|---|
| Kunci API agen | Belum dipasang; agen belum pernah berjalan terhadap API sungguhan | Pemilik memasang secret `ANTHROPIC_API_KEY` setelah menetapkan batas belanja |
| AI klik terhadap API sungguhan | Baru diuji dengan API tiruan di Chromium. Sesudah pemeriksaan v3.5 jalurnya lebih aman, tetapi tetap belum pernah bertemu API sungguhan | Pemilik memasang kunci khusus, menekan Tes sambungan, lalu satu riset mode Hemat (±US$0,07) |
| Harga real time di Saham dunia | Belum ada | Butuh langganan data berlisensi dan server perantara |
| Uji sambungan langsung | Harga langsung di Riset kripto dipastikan pemilik dari browsernya pada 24 Des 2026: tersambung ke Binance. Sembilan langkah untuk Kripto langsung dan keadaan "Binance diblokir" belum dilaporkan | Pemilik mengikuti `docs/UJI-SAMBUNGAN.md` |
| Jadwal 04.37 WIB | Belum pernah berjalan; pertama kali 25 Des 2026 | Cek sesudahnya apakah AS dan Kanada maju tanpa dorongan tangan |
| Jadwal kripto 15.37 WIB | Baru ada sejak v3.4; berjalan sesudah digabung ke `main` | Cek apakah kepala Riset kripto maju tiap hari |
| Angka dividen | Belum dicocokkan dengan pengumuman resmi emiten | Cocokkan 2–3 saham |
