# Pemeriksaan besar, 24 Des 2026

Sepuluh robot pemeriksa bekerja terpisah, masing-masing satu bidang. Tiap temuannya lalu diulang dari awal oleh robot kedua yang
tugasnya **membantah**, bukan mengiyakan. Sesudah diperbaiki, lima robot lain
yang tidak ikut menulis perbaikannya memeriksa ulang 72 temuan (semua kecuali satu yang menyangkut setelan akun): **57 beres, 15 baru
sebagian, dan 24 hal baru ditemukan** (8 penting, tidak ada yang kritis), beberapa di antaranya akibat perbaikan itu sendiri. Semua
itu lalu dikerjakan di babak kedua, dan status di bawah adalah keadaan sesudahnya.

Babak kedua diperiksa dengan uji otomatis dan pengukuran di semua saham, **tidak** diulang lagi oleh robot terpisah.

| | Jumlah |
|---|---|
| Hal yang diperiksa dan lulus | 114 |
| Temuan | 74 |
| Terbukti saat diulang | 73 (penting 26, kecil 47, kritis 0) |
| Dibetulkan | 67 |
| Sebagian | 3 |
| Ditandai di halaman, tidak bisa atau sengaja tidak dikoreksi | 2 |
| Menunggu pemilik | 1 |
| Terbantah | 1 |

Beberapa bidang menemukan hal yang sama (misalnya tabel akhir tahun ditemukan tiga robot), jadi jumlah masalah yang berbeda lebih
sedikit daripada jumlah temuan. Ini potret satu hari. Keadaan data yang terbaru selalu ada di [`qc/terakhir.md`](qc/terakhir.md), yang ditulis
robot tiap kali data diambil.

## Pertanyaan yang memulainya: kenapa tertulis 22 dan 23 Des?

Keduanya benar. Tanggal itu penutupan terakhir yang datanya lengkap, bukan tanggal hari ini. Bursa Jakarta libur 24 dan 25 Des, jadi 23 Des
tetap yang terakhir sampai penutupan Senin 28 Des. Satu hari kripto baru habis pukul 07.00 WIB besoknya dan sumbernya baru mengisi angkanya
siang, sedangkan kedua pengambilan data berjalan sebelum itu. Yang kurang adalah penjelasannya; sekarang tertulis di halaman.

## Yang tidak bisa diperiksa dari sini

79 hal ditulis para robot sebagai tidak diperiksa. Yang paling berarti:

- Sambungan sungguhan ke Binance dan CoinGecko, serta agen terhadap API Claude: semuanya diuji dengan tiruan.
- Harga 698 saham satu per satu terhadap sumber luar: hanya 26 titik yang dicocokkan dengan angka terbitan.
- Kelengkapan dividen: sekitar 25 saham yang dicocokkan ke pengumuman; pembagian lain bisa masih luput.
- Safari, Firefox, dan ponsel sungguhan: semua tampilan diuji di Chromium.
- Saringan anjuran agen sesudah polanya ditambah: belum ada uji buta baru.
- Jadwal 04.37 dan 15.37 WIB: belum pernah berjalan sendiri.

## Semua temuan

### Tanggal dan jadwal

11 hal lulus, 5 temuan, 9 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Riset kripto: "dua kali sehari" tidak berlaku untuk kripto, dan kepala halaman tidak menjelaskan kenapa tertulis 22 Des saat saham 23 Des | penting | ✅ dibetulkan: kalimat penjelas di kepala halaman, dan kripto diambil tiap hari 15.37 WIB |
| Peringatan "sudah N hari" menyala saat bursa hanya libur, dan menyuruh "Buka versi web" kepada orang yang sudah di versi web | penting | ✅ dibetulkan: sampai 11 hari ditulis "bisa libur bursa", bukan basi |
| Dua tanggal pengambilan yang bertentangan di halaman yang sama: "24 Des" di kepala, "Diambil 23 Des" di bagian Tentang | kecil | ✅ dibetulkan |
| Kripto tetap hijau walau tiga penutupan harian terlewat, karena memakai ambang 4 hari yang sama dengan saham | kecil | ✅ dibetulkan |
| Kripto langsung: tanggal kalender dari sumber mundur sehari bila zona waktu perangkat di barat UTC | kecil | ✅ dibetulkan |

### Harga dicocokkan dengan sumber lain

10 hal lulus, 2 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kurs euro ke rupiah salah sekitar 2,9%: semua angka IDR di pasar Jerman terlalu rendah | penting | ✅ dibetulkan: kurs diadu dengan kurs silang lewat dolar |
| Hari bursa 22 Des 2026 hilang dari data AS dan Kanada; "Hasil 1 bulan" jadi salah, 24 saham berbalik tanda | penting | ✅ dibetulkan: sumbernya kemudian mengisi 22 Des; bila terulang, hari itu ditambal dari bacaan sebelumnya atau ditulis di halaman |

### Keutuhan data

12 hal lulus, 4 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Penutupan 22 Des 2026 hilang dari tengah data harian seluruh saham AS dan 67 dari 72 saham Kanada; halaman dan log tidak mengatakannya | penting | ✅ dibetulkan: sama dengan temuan hari kosong di atas; robot QC juga melihat hari yang hilang dari seluruh satu pasar |
| Harga palsu yang datar bertahun-tahun ikut dihitung: golongan Nestle India berubah, batas 'zona murah' ANTM meleset 39% | penting | ✅ dibetulkan: ruas beku setahun lebih dibuang, sisanya ditandai |
| Tabel 'penutupan tiap akhir tahun' memakai harga awal Januari pada banyak tahun | penting | ✅ dibetulkan |
| Dividen Melrose (MRO) sebelum 2016 sekitar 6,9× terlalu besar, sementara halaman menulis semua nominal sudah disesuaikan untuk stock split | kecil | 🔵 ditandai: nominal lama ditandai belum disesuaikan; angka yang benar tidak ada di sumber |

### Rumus

8 hal lulus, 6 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kolom "Masih turun sampai" hanya menghitung selama harga masih di zona murah, jadi penurunan sesudah masuk zona tampak lebih kecil daripada yang terjadi | penting | ✅ dibetulkan |
| Tabel "penutupan tiap akhir tahun" sering memuat harga awal Januari tahun berikutnya | penting | ✅ dibetulkan |
| "Puncak" lebih rendah daripada harga tertinggi 52 minggu yang tertulis di layar yang sama | kecil | ✅ dibetulkan |
| "Lama di zona" ikut menghitung minggu di luar zona murah | kecil | ✅ dibetulkan |
| Peringatan lompatan harga di Riset kripto menyebut ambang 2,5x, padahal yang dipakai 6x | kecil | ✅ dibetulkan |
| Halaman menulis "50-an saham" untuk IDX, padahal isinya 61 | kecil | ✅ dibetulkan |

### Laporan keuangan dan dividen

11 hal lulus, 8 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| PER Bombardier (BBD.B) 48,0×, seharusnya sekitar 25,6×: jumlah saham di data hampir dua kali lipat | penting | ✅ dibetulkan: PER dan PBV yang bertentangan dengan laporannya sendiri tidak ditulis |
| Nidec (6594): PBV 126,1×, ROE -2.975%, utang bersih 46,48× ekuitas; ekuitas di data salah | penting | ✅ dibetulkan: ekuitas yang janggal ditolak dan ditulis alasannya |
| Dividen interim akhir 2026 hilang dari data: ITMG, TOWR, dan MEDC | penting | 🟡 sebagian: tiga dividen itu ditambahkan dengan tautan; pembagian lain yang luput di sumber ditandai, tidak diisi |
| Pengembalian modal sekali bayar dihitung sebagai dividen rutin: Reckitt nomor 1 di London, Qiagen 5,68% | penting | 🟡 sebagian: yang sudah dicocokkan dengan pengumuman dipisahkan; yang belum hanya tertangkap bila polanya terlihat |
| Thomson Reuters (TRI): pengembalian modal menggeser satu dividen rutin dari hitungan 12 bulan | penting | ✅ dibetulkan |
| "Angka utang tidak ada di sumber" padahal utang tahunannya ada; LEG lolos dari golongan lemah | kecil | ✅ dibetulkan |
| Kalimat "Dalam 12 bulan terakhir" tidak cocok dengan ubin Frekuensi di sebelahnya pada 7 saham | kecil | ✅ dibetulkan |
| Alasan PER kosong keliru pada ANZ dan Renesas | kecil | ✅ dibetulkan |

### Harga langsung

9 hal lulus, 6 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Harga lama tetap dihitung dan ditulis "langsung", dan jamnya tanpa tanggal | penting | ✅ dibetulkan |
| Tab yang dibiarkan terbuka tetap "Data per 22 Des" hijau selamanya, padahal di sebelahnya tertulis "Data otomatis" | penting | ✅ dibetulkan |
| Jaringan putus sebentar membuat Binance ditinggalkan sampai 5 menit, dengan tulisan "Binance tidak terjangkau dari jaringan ini" | kecil | ✅ dibetulkan |
| Koin yang jatuh lebih dari dua pertiga sejak penutupan membeku di harga lama tanpa keterangan | kecil | ✅ dibetulkan |
| Saat sambung ulang, harga CoinGecko yang lebih tua menimpa harga Binance yang lebih baru | kecil | ✅ dibetulkan |
| Harga dalam USDT ditulis sebagai US$; bila USDT lepas dari 1 dolar, hampir semua koin ikut salah | kecil | 🔵 ditandai: diperingatkan bila USDT dan USDC berpisah lebih dari 1%; harganya sengaja tidak dikoreksi |

### Tampilan Saham dunia

13 hal lulus, 11 temuan, 9 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Angka sumbu tegak grafik harian kembar dan salah untuk harga di atas 10 ribu atau 1 juta | penting | ✅ dibetulkan |
| Di ponsel kolom "Laporan" terpotong di tepi kanan daftar saham | penting | ✅ dibetulkan |
| Libur bursa dibaca sebagai data basi: Senin 28 Des siang IDX akan bertulisan "sudah 5 hari" dan menyuruh membuka versi web, padahal sudah di web | penting | ✅ dibetulkan |
| Kotak keterangan grafik "Volume bersih kumulatif" melebarkan halaman di ponsel | kecil | ✅ dibetulkan |
| Di ponsel, ketukan pada grafik dan batang dividen hanya memunculkan angka sekejap | kecil | ✅ dibetulkan |
| Tulisan "Des 2026" di grafik harian tercetak di bawah data November | kecil | ✅ dibetulkan |
| Judul bagian tertutup bilah menu sesudah tautannya diklik | kecil | ✅ dibetulkan |
| Tombol Kembali bisa membuat alamat menyebut IDX sementara isinya USA | kecil | ✅ dibetulkan |
| Kolom "Arus kas operasi" kosong seluruhnya tanpa keterangan di 113 saham | kecil | ✅ dibetulkan |
| Sebagian grafik harga hanya punya satu angka di sumbu tegak | kecil | ✅ dibetulkan |
| Di ponsel, tab yang sedang aktif keluar dari layar sesudah memilih saham lain | kecil | ✅ dibetulkan |

### Tampilan kripto

13 hal lulus, 9 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kripto langsung: candle hilang dan candle lama membeku sesudah grafik dijeda 1–3 candle atau sambungan putus sebentar | penting | ✅ dibetulkan |
| Kripto langsung: putusan 'Lemah di keduanya' keluar karena data kosong, walau nilainya hampir penuh | penting | ✅ dibetulkan |
| Riset kripto: dua tanggal pengambilan berbeda di halaman yang sama (24 Des dan 23 Des) | kecil | ✅ dibetulkan |
| Riset kripto: kata bursa saham bocor, satu kalimat jadi tidak masuk akal, dan 'ribuan baris' padahal 10 | kecil | ✅ dibetulkan |
| Kripto langsung: 'Data baru saja' padahal tidak ada satu koin pun yang terambil | kecil | ✅ dibetulkan |
| Kripto langsung: Peta koin menggambar koin tanpa data sebagai 'lolos saringan' | kecil | ✅ dibetulkan |
| Kripto langsung: saat kurs gagal, rupiah memakai kurs tertanam 22 Des tanpa menyebut tanggalnya | kecil | ✅ dibetulkan |
| Kripto langsung: legenda 'candle naik (berongga)' tidak pernah cocok dengan tampilan bawaan | kecil | ✅ dibetulkan |
| Riset kripto: harga langsung yang sudah basi lebih dari sehari hanya ditulis jamnya | kecil | ✅ dibetulkan |

### Alur GitHub Actions

12 hal lulus, 8 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Saham yang gagal diambil dibuang dari halaman, bukan memakai data lamanya, dan alurnya tetap hijau | penting | ✅ dibetulkan |
| Bila sebuah pasar berhenti maju, tidak ada yang memberi tahu pemilik: alurnya tetap hijau berapa lama pun | kecil | ✅ dibetulkan: robot QC menandai alur gagal; jadwal yang sama sekali tidak dijalankan GitHub tetap tidak ketahuan |
| Kurs rupiah untuk India macet di 21 Des: gagal di 10 jalan terakhir berturut-turut, semuanya hijau | kecil | ✅ dibetulkan |
| Keterangan USA selalu terpotong dari halaman jalan GitHub karena batas 10 anotasi per langkah | kecil | ✅ dibetulkan |
| PR yang digabung saat pengambilan berjalan membuat rebase bentrok, dan hasil jalan itu hilang | kecil | ✅ dibetulkan |
| Penerbitan sesudah data baru dijalankan atas nama bot, jadi kegagalannya kemungkinan tidak sampai ke pemilik | kecil | ✅ dibetulkan: alur membandingkan situs dengan isi main; baru teruji di main sesudah digabung |
| Alur data tidak punya batas waktu maupun henti dini: bila sumber menggantung, pasar yang sudah berhasil pun ikut hilang | – | ⚪ terbantah: tidak ada batas waktu memang benar, tetapi keadaan yang digambarkan tidak masuk akal: bila sumber menggantung, indeksnya ikut menggantung dan pasar itu berhenti dalam 2 menit |
| Agen: saldo habis dilaporkan sebagai salah nama model, dan jalan yang semua sasarannya gagal tetap hijau | kecil | ✅ dibetulkan |

### Teks, aturan, dan keamanan

15 hal lulus, 15 temuan, 9 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kripto langsung memuat aturan jual dan ajakan membeli, padahal aturan repo melarangnya | penting | ✅ dibetulkan |
| Tabel "penutupan tiap akhir tahun" sering berisi harga awal Januari tahun berikutnya | penting | ✅ dibetulkan |
| Satu pengambilan data ditulis dengan dua tanggal di halaman yang sama | penting | ✅ dibetulkan |
| Rentang "52 minggu" lebih sempit daripada rentang 60 hari untuk saham yang sama | kecil | ✅ dibetulkan |
| Kunci demo CoinGecko tidak bisa dihapus, dan kunci yang salah membuat permintaan ke CoinGecko terus ditolak | kecil | ✅ dibetulkan |
| README dan halaman menjanjikan pagar agen yang tidak dijalankan kode | penting | 🟡 sebagian: polanya ditambah sesudah 20 dari 30 anjuran karangan lolos; tetap bisa meleset, dan README menulisnya |
| Uji mundur kripto menyatakan tidak ada koin yang jatuh lebih dari 90% di daftar, padahal ada 12 | kecil | ✅ dibetulkan |
| Tiga kalimat bawaan halaman saham menjadi salah di Riset kripto | kecil | ✅ dibetulkan |
| "Jatuh terdalam 10 tahun" ditulis juga untuk seri yang umurnya 2–9 tahun | kecil | ✅ dibetulkan |
| Bulan puncak dan bulan masuk zona memakai hari Senin, bukan hari penutupannya | kecil | ✅ dibetulkan |
| Rencana beli mengaku "bawaannya mengikuti anjuran lembaga besar", padahal kebanyakan pilihan rancangan | kecil | ✅ dibetulkan |
| Tab Teknikal merujuk "sejarah zona murah di atas" yang tidak ada di atasnya | kecil | ✅ dibetulkan |
| Hitungan belanja AI di Kripto langsung terlalu rendah untuk Haiku di atas 100 ribu token | kecil | ✅ dibetulkan |
| Dua PPT di docs/ tertinggal dari versi sekarang tanpa penanda | kecil | ✅ dibetulkan: teks dan gambar cara-pakai diperbarui; cara-kerja ditandai arsip |
| Satu temuan privasi pada riwayat commit | kecil | 👤 pemilik: menyangkut setelan akun; disampaikan langsung ke pemilik |

## Yang ditemukan saat pemeriksaan ulang

| Bidang | Temuan | Berat | Status |
|---|---|---|---|
| Data | Hari bursa yang hilang dari seluruh pasar tetap tidak terlihat bila sumber tidak menyebut harinya; robot QC menulis 'tidak ada hari yang hilang' | penting | 🔵 ditandai: kini dicatat robot QC untuk dipastikan orang; bisa juga libur bursa |
| Data | Dua hari kosong berturut-turut: hari pertama diisi penutupan hari kedua, dan dicatat sebagai 'ditambal' | penting | ✅ dibetulkan |
| Data | Pemotongan harga beku ikut membuang harga yang sah, dan saham yang lama dihentikan lalu buka lagi hilang dari daftar | penting | ✅ dibetulkan |
| Data | Kurs euro yang salah kembali tampil tanpa catatan bila USDEUR=X gagal sekali saja, dan menimpa kurs lama yang benar | penting | ✅ dibetulkan |
| Data | Robot QC meluluskan pasar yang hilang dan ringkasan teknikal yang salah, tetapi akan memberi 'gagal' palsu saat Lebaran 2027 | kecil | ✅ dibetulkan |
| Data | Selama satu hari, berkas unduhan atau alur yang mati total disebut 'bursanya libur', bukan data lama | kecil | ✅ dibetulkan |
| Hitungan | Penjaga jumlah saham BBD.B habis masa berlakunya begitu laporan FY2026 masuk: PER 48x muncul lagi | penting | ✅ dibetulkan |
| Hitungan | Dividen khusus pada pembagi dua kali setahun tetap dihitung rutin: BlueScope nomor 1 di Australia dengan 8,5%, padahal dividen biasanya 3,67% | penting | 🟡 sebagian: BlueScope dan NEXT dicocokkan dengan pengumuman; yang lain hanya bila polanya terlihat |
| Hitungan | Kemunduran: 'dari puncak' kini bisa lebih dalam daripada 'jatuh terdalam' di petak yang sama | kecil | ✅ dibetulkan |
| Hitungan | Kemunduran: peringatan 'tahun ini belum ada yang sepadan' salah untuk Reliance | kecil | ✅ dibetulkan |
| Hitungan | Kalimat penjelas DCC salah: ex-date tidak bergeser, interimnya ditiadakan | kecil | ✅ dibetulkan |
| Hitungan | Kemunduran: dividen rutin lama kini berlabel 'tambahan?' atau 'pengembalian modal?' | kecil | ✅ dibetulkan |
| Kripto dan harga langsung | Kripto langsung: Bitcoin dan 12 koin lain menjadi 'Lemah di keduanya' saat data CoinGecko lambat atau gagal, walau nilainya penuh | penting | ✅ dibetulkan |
| Kripto dan harga langsung | Kripto langsung: sesudah putus 3 detik, grafik tidak pernah kembali ke WebSocket, dan pada rentang 1 detik candle terus membeku | kecil | ✅ dibetulkan |
| Kripto dan harga langsung | Riset kripto: sesudah saringan 3×, harga beku dari Binance tetap berlabel 'Harga langsung' tanpa peringatan selama 1,4 sampai 3,4 menit | kecil | ✅ dibetulkan |
| Kripto dan harga langsung | Tab yang dibiarkan semalam menuduh 'pembaruannya mungkin berhenti', padahal hanya tabnya yang lama | kecil | ✅ dibetulkan |
| Kripto dan harga langsung | Tanggal catatan agen sekarang berbeda di satu halaman (23 Des dan 24 Des); di v3.3.0 masih sama | kecil | ✅ dibetulkan |
| Saham dunia | Cip baru "pengembalian modal?" dan "tambahan?" mendorong kolom keluar layar di tab Dividen pada ponsel | penting | ✅ dibetulkan |
| Saham dunia | Tulisan "berjalan" melebarkan tabel akhir tahun, sehingga perubahan indeks hilang di lebih banyak saham pada ponsel | kecil | ✅ dibetulkan |
| Saham dunia | Pasar yang pengambilannya macet kini berlabel abu-abu tanpa jumlah hari, dulu kuning "sudah 10 hari" | kecil | ✅ dibetulkan |
| Saham dunia | Enam saham: daftar menulis "Dividen 12 bln", rinciannya menulis angka 12 bulan yang lain | kecil | ✅ dibetulkan |
| Alur dan teks | Laporan QC yang tersimpan bisa menggambarkan data yang bukan isi repo bila dua alur bertumpuk | kecil | ✅ dibetulkan |
| Alur dan teks | Keterangan kurs rupiah menyebut sebab yang salah: 'tidak cocok' juga ditulis saat kurs langsungnya kosong atau hanya tertinggal sehari | kecil | ✅ dibetulkan |
| Alur dan teks | Skenario agen yang kalimatnya disaring tampil sebagai kartu kosong berisi peluang saja | kecil | ✅ dibetulkan |
