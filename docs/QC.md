# Pemeriksaan robot

Dua putaran sejauh ini. Yang terbaru di atas; yang lama tidak diubah.

## Putaran kedua: v3.5.0 (AI klik), 25 Des 2026

Empat puluh satu robot, bertahap, dan tidak ada yang menilai pekerjaannya sendiri:

| Tahap | Robot | Tugas |
|---|---|---|
| 1 | 15 pemeriksa | Satu bidang masing-masing: kunci, biaya, saringan, sumber, ramalan, simpanan, tampilan, dan seterusnya |
| 2 | 15 pembantah | Mengulang tiap temuan dari awal dan mencoba membantahnya |
| 3 | 8 pemeriksa ulang | Mencoba lagi semua temuan pada kode yang sudah diperbaiki |
| 4 | 3 perusak | Menyerang perbaikan babak kedua: saringan dengan kalimat baru, uang dan kunci, sumber dan ramalan |

| | Jumlah |
|---|---|
| Hal yang diperiksa dan lulus | 185 |
| Temuan tahap 1 dan 2 | 158 (penting 42, kecil 116, kritis 0) |
| Beres saat diperiksa ulang pertama kali | 116 |
| Hal baru yang ditemukan di tahap 3 dan 4 | 53 (12 penting) |
| **Keadaan sekarang dari 158 temuan itu** | 155 dibetulkan, 2 sebagian, 1 dibiarkan |
| **Keadaan sekarang dari 53 hal baru itu** | 51 dibetulkan, 2 sebagian (dua-duanya tentang batas saringan isi) |
| Tidak bisa diperiksa dari sini | 97 |

Beberapa bidang menemukan hal yang sama, jadi masalah yang berbeda lebih sedikit daripada jumlah temuannya. Perbaikan sesudah tahap 4 diperiksa
dengan uji otomatis dan dengan menjalankan ulang sebagian skrip robotnya, **tidak** diserang lagi oleh robot baru. Tiap babak perbaikan sejauh ini
memunculkan galat baru, jadi wajar menganggap masih ada yang tersisa.

### Yang paling layak dibaca

- **Perbaikan bisa lebih berbahaya daripada galatnya.** Perbaikan pertama untuk fokus papan ketik memindahkan fokus ke tombol berbayar, jadi menekan
  Spasi untuk menggulir memulai riset ±US$0,31. Dua robot menemukannya terpisah. Sekarang fokus pindah ke judul, dan uji asap menekan Spasi lalu
  menghitung permintaannya.
- **Tombol Kembali memakai kunci lama.** Halaman yang dihidupkan dari ingatan browser masih memegang kunci sebelum diganti, jadi tagihannya masuk
  ke kunci yang salah. Sekarang kuncinya dibaca ulang, dan uji asap gagal bila perbaikan ini dicabut.
- **Uji yang selalu lulus.** Uji untuk daftar catatan ternyata memeriksa kotak galat, bukan daftarnya. Robot merusak kodenya dengan sengaja dan
  ujinya tetap hijau. Uji itu sudah diganti.
- **Kunci yang tertempel di kotak yang salah** ikut terkirim ke CoinGecko di dalam alamat permintaan. Ini sudah ada sebelum v3.5.

### Batas saringan isi

Saringan (`src/js/domain/pagar.js`) mencocokkan pola kalimat. Tiap uji buta memakai kalimat baru yang ditulis sebelum penulisnya melihat polanya:

| Uji buta | Kalimat terlarang yang lolos | Kalimat wajar yang ikut terbuang |
|---|---|---|
| v3.5 awal | 12 dari 40 | 1 dari 60 |
| Sesudah babak pertama | 22 dari 40 (versi sebelumnya, kalimat yang sama: 24) | 0 dari 40 |
| Sesudah babak kedua | **26 dari 40** | 5 dari 40, 3 di antaranya peringkat analis yang sengaja dibuang |
| Versi yang terbit | belum diuji buta | belum diuji buta |

Angkanya tidak membaik walau polanya terus ditambah, karena tiap penguji menyusun kalimat yang lebih halus. Kalimat yang lolos selalu
ditambahkan ke uji, tetapi itu hanya menutup kalimat yang sudah pernah terlihat. Kalimat uji sengaja dibuat sulit, jadi angka ini bukan perkiraan
untuk tulisan AI sehari-hari; angka untuk itu belum ada, karena API sungguhan belum pernah dipanggil. Perlakukan saringan ini sebagai
lapis kedua sesudah perintah kepada model.

### Yang belum bisa diperiksa

- **AI klik dan agen terhadap API Claude sungguhan:** mutu jawaban, biaya nyata, dan perilaku CORS. Semuanya diuji dengan API tiruan. Langkah
  pertama untuk pemilik ada di [`UJI-SAMBUNGAN.md`](UJI-SAMBUNGAN.md).
- Safari, Firefox, dan ponsel sungguhan.
- Apakah ramalannya berguna: rapor pertama baru mungkin sesudah 13 minggu lewat dan 20 ramalan jatuh tempo.

### Semua temuan

#### Kunci API

12 hal lulus, 13 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kunci yang tidak dicentang untuk disimpan ternyata kembali sesudah tab ditutup lalu dibuka lagi, jadi orang berikutnya di komputer bersama bisa memakai kunci dan saldo pemilik | penting | ✅ dibetulkan |
| Menekan "Hapus kunci" tidak menghapus kunci dari tab yang sedang ditidurkan browser atau sedang membuka situs lain, padahal halaman mengumumkan kunci sudah dihapus dari browser ini | penting | ✅ dibetulkan: selesai di babak kedua |
| Kunci layanan lain, kunci dompet kripto, dan kata sandi yang salah tempel tetap diterima dan dikirim ke Anthropic, padahal CHANGELOG menulis kunci layanan lain dan kunci admin ditolak | kecil | ✅ dibetulkan |
| Kunci Claude yang tertempel di kotak CoinGecko, di laci yang sama pada Kripto langsung, tersimpan permanen dan dikirim ke CoinGecko di dalam alamat URL | kecil | ✅ dibetulkan: selesai di babak kedua |
| Tombol "Tes sambungan" mengetes kunci lama walau kunci baru sudah ditempel, jadi pemakai bisa mengira kunci barunya diterima padahal belum terpasang | kecil | ✅ dibetulkan |
| Menghapus kunci saat riset berjalan tidak menghentikan risetnya dan menghilangkan tombol Hentikan, jadi panggilan yang sedang ditagih tidak bisa dibatalkan dari tab itu | kecil | ✅ dibetulkan |
| Bagi pemakai berkas unduhan di Chrome, kunci yang disimpan bisa dibaca berkas HTML lain mana pun yang dibuka dari komputer itu, dan laci tidak menyebutnya | kecil | ✅ dibetulkan |
| Kunci yang sudah diputuskan untuk tidak disimpan bisa tersimpan permanen lagi ketika pemakai mengubah batas belanja di tab lain | kecil | ✅ dibetulkan |
| Laci menulis kunci berlaku untuk ketiga halaman i2, padahal dengan pilihan bawaan halaman i2 di tab baru tetap meminta kunci lagi | kecil | ✅ dibetulkan |
| Kunci yang ditempel tetapi belum disimpan, atau yang ditolak, tetap tertinggal di isian sesudah laci ditutup, jadi orang berikutnya di tab itu tinggal menekan Simpan | kecil | ✅ dibetulkan |
| Judul halaman web dari hasil pencarian tampil sebagai tautan tanpa nama domain, sehingga situs jahat bisa memasang ajakan memperbarui kunci di dalam panel AI | kecil | ✅ dibetulkan |
| Tab yang masih memegang kunci lama menimpa kunci baru di semua tab ketika pemakai di tab itu hanya mengubah batas belanja lalu menekan Simpan | kecil | ✅ dibetulkan |
| Bila batas belanja tercapai atau kunci dihapus di antara langkah 1 dan langkah 2, kotak galat menulis "Ada biaya? Tidak ada biaya" padahal langkah 1 dari klik yang sama baru saja ditagih | kecil | ✅ dibetulkan |

#### Percakapan dengan API Claude

14 hal lulus, 9 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Bila sambungan putus di tengah jawaban, pemakai diberi tahu permintaannya "kemungkinan besar tidak sampai, jadi tidak ditagih", padahal AI sudah bekerja, dan biayanya tidak masuk hitungan maupun batas belanja | penting | ✅ dibetulkan |
| Biaya riset yang dihentikan pemakai, atau oleh batas waktu, tidak dicatat sama sekali, sehingga batas belanja bulanan tidak ikut bergerak walaupun Anthropic bisa menagihnya | kecil | ✅ dibetulkan |
| Bila batas belanja terlewati oleh langkah 1, pemakai membaca "Tidak ada biaya: permintaan tidak dikirim" padahal klik itu baru saja menghabiskan uang | penting | ✅ dibetulkan |
| Bila pencarian web gagal di sisi Anthropic, halaman tidak memberi tahu: riset menyalahkan butir "tanpa sumber" dan menyuruh meriset ulang berbayar, sedangkan Tanya menampilkan "Fakta" tanpa sumber dan tanpa peringatan | penting | ✅ dibetulkan |
| Riset yang masih berstatus "pause_turn" sesudah empat giliran diterima sebagai riset selesai, jadi catatan yang belum rampung tampil tanpa peringatan | kecil | ✅ dibetulkan: selesai di babak kedua |
| Bila batas belanja bulanan akun Anthropic tercapai, halaman menyuruh menunggu 1–2 menit, padahal permintaan akan terus gagal sampai aksesnya dibuka lagi | kecil | ✅ dibetulkan |
| Permintaan yang dihentikan karena 90 detik tanpa data dilaporkan "belum selesai menjawab setelah 5 menit", jadi penyebab dan lamanya salah | kecil | ✅ dibetulkan |
| Bila model cadangan mengambil alih di tengah jawaban, biaya percobaan pertama tidak dihitung, jadi belanja yang tampil lebih kecil daripada tagihannya | kecil | ✅ dibetulkan: selesai di babak kedua |
| Penanda [S1] yang ditulis model sendiri diperlakukan sama dengan kutipan dari API, jadi klaim yang tidak pernah dikutip bisa tampil bersumber | kecil | ✅ dibetulkan: selesai di babak kedua |

#### Biaya dan batas belanja

12 hal lulus, 9 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Sambungan yang putus di tengah riset ditulis kemungkinan besar tidak sampai, jadi tidak ditagih, dan biayanya tidak masuk hitungan, padahal pencarian dan jawabannya sudah berjalan dan bisa ditagih | penting | ✅ dibetulkan |
| Mengetik batas belanja dengan koma di browser berbahasa Inggris menaikkan batasnya 10–100 kali tanpa peringatan: 2,5 menjadi US$25 dan 3,50 menjadi US$350 | kecil | ✅ dibetulkan |
| Bila batas tercapai di antara langkah 1 dan 2, halaman menulis tidak ada biaya padahal langkah 1 baru saja ditagih, dan hasil yang sudah dibayar tidak bisa dirapikan sampai batas dinaikkan atau bulan berganti | penting | ✅ dibetulkan |
| Model lain yang diketik di laci dihitung dengan tarif keluarga terbarunya, jadi pemakai bisa membayar jauh lebih banyak daripada yang ditulis halaman dan batas bulanannya terlambat menahan | kecil | ✅ dibetulkan: selesai di babak kedua |
| Riset yang dihentikan, kehabisan waktu, atau ditinggal karena tab dimuat ulang tidak masuk hitungan sama sekali, jadi janji halaman berhenti di US$3 sebulan bisa terlewati | kecil | ✅ dibetulkan |
| Tab yang dibiarkan terbuka melewati tanggal 1 masih menampilkan belanja bulan lalu sebagai Terpakai bulan ini, sehingga pemakai mengira batasnya hampir habis | kecil | ✅ dibetulkan: selesai di babak kedua |
| Batas yang tidak diterima (kosong, minus, 1000, atau 1e9) diabaikan diam-diam: pemakai menekan Simpan, angkanya kembali ke yang lama tanpa penjelasan | kecil | ✅ dibetulkan |
| Biaya percobaan yang ditolak di tengah jawaban lalu diambil alih model cadangan tidak dihitung, sehingga angka di halaman terlalu kecil pada kasus itu | kecil | ✅ dibetulkan |
| Bila sambungan diam 90 detik di tengah riset, halaman menghentikannya tetapi menulis AI belum selesai setelah 5 menit, sehingga pemakai salah mengira AI-nya lambat padahal jaringannya mati | kecil | ✅ dibetulkan |

#### Saringan isi

11 hal lulus, 12 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Pada uji buta 12 dari 40 kalimat terlarang (30%) tetap tampil, sementara keterangan tombol AI klik menulis bahwa kode membuang anjuran, target harga, dan hal pribadi tanpa menyebut saringannya bisa meleset | kecil | 🟡 sebagian: polanya ditambah tiga kali; kalimat baru yang disusun halus tetap sering lolos, lihat Batas saringan di atas |
| Ramalan dan target harga dalam mata uang delapan dari sepuluh bursa, atau yang ditulis "200.000 dolar", tidak tersaring, jadi pembaca saham Hong Kong, London, Jerman, Jepang, India, Singapura, Australia, dan Kanada bisa melihat target harga | penting | ✅ dibetulkan: selesai di babak kedua |
| Titik pada singkatan "PT.", "Tbk.", "Dr.", dan "St." dibaca sebagai akhir kalimat, sehingga anjuran bisa lolos atau yang tersisa di layar hanya potongan berisi angka target harga tanpa keterangannya | kecil | ✅ dibetulkan |
| Tuduhan memanipulasi atau menggoreng saham yang ditulis sebagai kata kerja lolos dan bisa tampil dengan cap "fakta bersumber" di samping nama orang, padahal sumbernya media biasa; pada agen hasil seperti itu akan terbit untuk umum | penting | ✅ dibetulkan: selesai di babak kedua |
| Bila semua kalimat ringkasan dibuang saringan, seluruh riset yang sudah dibayar ditolak dengan pesan yang keliru, walaupun berita dan alasannya sah dan bersumber | kecil | ✅ dibetulkan |
| Catatan dan jawaban AI lama di Kripto langsung yang dibuat sebelum v3.5 tetap tampil tanpa disaring sesudah pembaruan, termasuk anjuran dan target harga | kecil | ✅ dibetulkan: selesai di babak kedua |
| Beberapa isian kecil dan judul halaman web tampil di blok AI tanpa lewat saringan, sehingga tulisan seperti "Strong Buy, target harga Rp12.000" bisa muncul di daftar sumber | kecil | ✅ dibetulkan: selesai di babak kedua |
| Fakta makro lewat AI tidak menulis berapa kalimat catatannya yang dibuang saringan, padahal CHANGELOG menjanjikan jumlahnya selalu ditulis | kecil | ✅ dibetulkan |
| Ramalan harga dalam rupiah dan dolar pun lolos saringan begitu kalimatnya menyebut laba, dividen, emas, minyak, atau gas, sehingga skenario 12 bulan AI menampilkan angka harga tujuan kepada pembaca | penting | ✅ dibetulkan |
| Berita peretasan kripto lewat manipulasi harga dibuang sebagai tuduhan pidana, sehingga pembaca riset kripto tidak melihat risiko keamanan yang justru diminta dicari | penting | ✅ dibetulkan |
| Jawaban jujur bahwa AI tidak memutuskan beli atau jual ikut dibuang sebagai anjuran, jadi penanya kehilangan jawaban langsungnya dan membaca bahwa AI menulis anjuran | kecil | ✅ dibetulkan |
| Di AI klik, alasan pembuangan tidak menyebut tuduhan tanpa sumber resmi, jadi pembaca tidak tahu ada kabar perkara insider trading atau manipulasi yang disembunyikan | kecil | ✅ dibetulkan: selesai di babak kedua |

#### Sumber dan kutipan

11 hal lulus, 12 temuan, 5 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Butir yang di catatan AI tidak punya sumber tetap tampil dengan tautan, bahkan berlabel hijau "dilaporkan resmi", karena kode tidak memeriksa apakah nomornya memang dikutip | penting | ✅ dibetulkan: selesai di babak kedua |
| Peluang yang tidak masuk akal diubah diam-diam menjadi angka lain: 150% dan angka 1 sama-sama tampil 98%, dan skenario 60/60/60 tampil 33/33/33 | kecil | ✅ dibetulkan |
| Obrolan forum tampil sebagai "fakta bersumber" dan sebagai berita atau alasan harga naik, padahal aturannya forum hanya boleh untuk rumor | penting | ✅ dibetulkan |
| Jawaban "Tanya" yang tidak mengutip apa pun tetap ditutup dengan daftar "Sumber: 1 … 8", sehingga tulisan dari ingatan model tampak bersumber | penting | ✅ dibetulkan |
| Satu ringkasan yang tersaring habis membuat seluruh riset berbayar ditolak dengan sebab yang salah, dan tombol "Rapikan lagi" menagih tanpa bisa berhasil | kecil | ✅ dibetulkan |
| Penanda "[S1]" yang diketik sendiri oleh model, atau disuruh halaman web, diperlakukan sebagai kutipan asli dan meloloskan tuduhan pidana dari saringan | kecil | ✅ dibetulkan |
| Rumor yang sudah dibenarkan perusahaannya sendiri tetap tertulis "tidak ada pernyataan resmi yang membenarkannya" | kecil | ✅ dibetulkan |
| Teks panjang dipotong di tengah kata tanpa tanda, sehingga maknanya bisa terbalik | kecil | ✅ dibetulkan: selesai di babak kedua |
| Keterangan tentang butir yang dibuang tidak sesuai dengan yang dilakukan kode | kecil | ✅ dibetulkan |
| Daftar "Sumber" hanya menampilkan judul buatan situsnya tanpa nama domain, jadi situs mana pun bisa tampak sebagai sumber resmi | kecil | ✅ dibetulkan |
| Penanda [S1] yang tertinggal di isian langkah 2 tampil mentah di laporan, dan bisa membuat seluruh ringkasan ikut terbuang | kecil | ✅ dibetulkan |
| Menekan "Riset ulang" menghapus laporan lama yang sudah dibayar bila langkah 2 gagal, sehingga yang tersisa hanya catatan mentah | kecil | ✅ dibetulkan: selesai di babak kedua |

#### Kesetaraan dengan agen

12 hal lulus, 7 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kabar kesehatan keluarga direksi ("istrinya dilarikan ke rumah sakit") yang dulu dibuang kini lolos dan bisa tampil di catatan agen di situs publik maupun di AI klik | penting | ✅ dibetulkan |
| Satu kalimat skenario yang kena saringan menghapus ketiga skenario AI klik beserta peluangnya tanpa penjelasan, padahal agen tetap menampilkannya | kecil | ✅ dibetulkan: selesai di babak kedua |
| Menekan "Riset ulang" menghapus permanen laporan lama yang sudah dibayar bila riset barunya terpotong, tidak menemukan apa-apa, atau gagal di langkah 2 | penting | ✅ dibetulkan |
| AI klik memberi tahu model bahwa laporan keuangan sebuah emiten "kurang" padahal maksudnya datanya tidak cukup, sehingga model bisa mengira perusahaannya buruk | kecil | ✅ dibetulkan |
| Tabel perbandingan di Saham dunia menulis "semua (61 di berkas ini)" padahal berkas itu memuat 698 saham yang semuanya bisa diriset | kecil | ✅ dibetulkan |
| CHANGELOG menulis "Agen terjadwal tidak berubah" padahal cara membaca peluang agen berubah: 55 kini dibaca 55%, dulu 98% | kecil | ✅ dibetulkan: selesai di babak kedua |
| Di catatan AI klik, sisa kalimat tentang satu orang bisa tampak sebagai kalimat tentang orang lain, karena saringan membuang kalimat pertama beserta nama, tanggal, dan perannya | penting | ✅ dibetulkan: selesai di babak kedua |

#### Ramalan dan rapor

11 hal lulus, 9 temuan, 5 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Rapor tidak menilai '13 minggu sejak diklik': harga awalnya bergeser ke penutupan akhir minggu itu dan harga akhirnya dikunci pada hari pertama minggu ke-13, sehingga putusan menang atau kalah terbalik pada 1 dari 5 ramalan koin | penting | ✅ dibetulkan: selesai di babak kedua |
| Pada data yang sudah basi, AI klik tetap jalan tanpa peringatan di tabnya, dan ramalannya diberi tanggal minggu data lama sehingga AI 'meramal' masa yang sebagian besar sudah lewat | penting | ✅ dibetulkan |
| Tombol 'Hapus semua catatan dan ramalan' di halaman kripto ikut menghapus semua catatan dan ramalan saham yang sudah dibayar, padahal daftar di atas tombol hanya menampilkan catatan halaman itu | penting | ✅ dibetulkan |
| Ramalan untuk kode yang keluar dari daftar tidak pernah dinilai dan selamanya tertulis 'Menunggu, belum jatuh tempo', sehingga kegagalan karena delisting tidak pernah masuk rapor | kecil | ✅ dibetulkan |
| Patokan 0,25 terlalu mudah dilewati, terutama untuk koin: AI yang selalu menjawab '30% mengalahkan Bitcoin' tanpa riset apa pun hampir selalu terlihat lebih baik daripada patokannya | kecil | ✅ dibetulkan |
| Rapor menulis 'cukup untuk dibaca' pada 20 ramalan walaupun semuanya dari satu saham dengan rentang yang tumpang tindih, dan peringatan yang ada di rapor agen tidak ikut ke AI klik | kecil | ✅ dibetulkan |
| Menghapus satu catatan meninggalkan ramalannya tanpa diberitahukan, dan bila semua catatan sudah dihapus satu per satu, ramalan yang tersisa tidak bisa dihapus atau diunduh | kecil | ✅ dibetulkan |
| Bila penyimpanan browser hampir penuh, catatan tersimpan tetapi ramalannya hilang diam-diam, sementara halaman tetap menulis 'Angka ini dicatat di browser ini' | kecil | ✅ dibetulkan: selesai di babak kedua |
| Ramalan untuk saham yang harganya melompat dan tidak bisa dipastikan sebabnya tetap dinilai kalah telak dan dikunci, padahal halaman yang sama menulis lompatan itu mungkin galat data dan mengeluarkan sahamnya dari uji mundur | kecil | ✅ dibetulkan |

#### Penyimpanan di browser

11 hal lulus, 12 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| "Hapus semua catatan dan ramalan" di halaman saham juga menghapus riset koin yang sudah dibayar, padahal koin itu tidak tampil di daftar dan tidak disebut (berlaku juga sebaliknya) | penting | ✅ dibetulkan |
| Riset ulang yang gagal di langkah 2 membuang laporan lama yang sudah dibayar tanpa pemberitahuan; bila catatan barunya habis disaring, tidak ada yang tersisa sama sekali | penting | ✅ dibetulkan |
| Dua tab untuk kode yang sama: tab yang selesai belakangan menimpa riset atau jawaban berbayar dari tab lain tanpa pemberitahuan | kecil | ✅ dibetulkan |
| Pertanyaan kedua untuk kode yang sama selalu menghapus jawaban pertama yang sudah dibayar, dan tidak ada tulisan yang memberi tahu | kecil | ✅ dibetulkan |
| Memuat ulang atau berpindah ke halaman i2 lain saat langkah 1 berjalan membuang riset berbayar tanpa peringatan browser, tanpa jejak sesudahnya, dan tanpa masuk hitungan belanja | penting | ✅ dibetulkan |
| Saat penyimpanan hampir penuh, separuh catatan lama dibuang sekaligus walau melepas satu saja sudah cukup, dan keterangannya mudah terlewat | kecil | ✅ dibetulkan: selesai di babak kedua |
| Bila browser menolak menyimpan, halaman tetap menulis ramalannya 'dicatat di browser ini', dan laporan yang hanya ada di memori lenyap diam-diam pada penyimpanan berikutnya yang berhasil | kecil | ✅ dibetulkan: selesai di babak kedua |
| Klik ganda pada tombol hapus langsung menghapus, jadi pengaman dua langkah tidak melindungi pemakai yang terbiasa mengklik dua kali | kecil | ✅ dibetulkan |
| Sesudah catatan terakhir dihapus, rapor ramalannya tetap tampil tetapi tombol hapus dan unduh ikut hilang, jadi ramalan itu tidak bisa dihapus dari halaman | kecil | ✅ dibetulkan |
| Daftar catatan tidak menyebut pasarnya, dan catatan untuk kode yang sudah keluar dari daftar saham tidak bisa dibuka: tombolnya malah menampilkan saham lain | kecil | ✅ dibetulkan |
| Satu nilai rusak di catatan AI klik mematikan seluruh halaman dengan pesan keliru 'Data pasar di berkas ini tidak terbaca … Unduh ulang berkasnya', yang tidak akan memperbaikinya | kecil | ✅ dibetulkan |
| Kotak galat AI (apa yang terjadi, ada biaya atau tidak) lenyap begitu tab i2 lain menyimpan catatan apa pun, jadi pemakai yang kembali ke tab itu tidak melihat hasil maupun alasan gagalnya | kecil | ✅ dibetulkan |

#### Alur pakai di Saham dunia

15 hal lulus, 17 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Pertanyaan yang sedang diketik menjadi teracak saat jawaban atau riset sebelumnya selesai, lalu terkirim dan dibayar dalam keadaan teracak | penting | ✅ dibetulkan: selesai di babak kedua |
| Halaman berkata 'Tidak ada biaya: permintaan tidak dikirim' padahal klik itu baru menghabiskan US$0,18 | penting | ✅ dibetulkan |
| 'Hapus semua catatan dan ramalan' di halaman saham ikut menghapus catatan kripto yang tidak ditampilkan di sana | penting | ✅ dibetulkan |
| Klik dua kali pada 'Hapus catatan ini' langsung menghapus riset berbayar; kepastiannya terlewati sebelum sempat dibaca | penting | ✅ dibetulkan |
| Selagi AI bekerja untuk saham lain, tombol di saham yang dibuka mati tanpa alasan, tidak ada Hentikan, dan bila gagal pemakai tidak diberi tahu | penting | ✅ dibetulkan: selesai di babak kedua |
| Mengetik batas belanja '2,5' menjadi US$25 di Chrome berbahasa Inggris, sepuluh kali lipat dari maksud pemakai, tanpa peringatan | kecil | ✅ dibetulkan |
| Tes sambungan sesudah menempel kunci baru ternyata mengetes kunci LAMA, jadi pemakai menerima putusan yang salah tentang kunci barunya | penting | ✅ dibetulkan |
| Status AI saling bertentangan: baris atas menulis 'AI klik siap' saat kuncinya ditolak, dan 'belum pernah dicoba' sesudah berkali-kali dipakai | kecil | ✅ dibetulkan: selesai di babak kedua |
| Pengguna baru yang membuka panduan membuat kunci lalu salah menempel tidak melihat pesan apa pun sesudah menekan Simpan | kecil | ✅ dibetulkan |
| Memuat ulang halaman di tengah riset membuang permintaan yang sudah terkirim tanpa peringatan dan tanpa jejak | penting | ✅ dibetulkan |
| Pertanyaan lebih dari 500 huruf dipotong diam-diam, lalu dikirim dan dibayar tanpa bagian akhirnya | kecil | ✅ dibetulkan: selesai di babak kedua |
| Daftar catatan tidak menyebut pasarnya, jadi dua perusahaan berbeda dengan kode sama tampak sebagai baris ganda | kecil | ✅ dibetulkan |
| Memasang kunci atau mengganti mode lewat laci membuat pemakai papan ketik terlempar ke awal halaman saat laci ditutup | kecil | ✅ dibetulkan: selesai di babak kedua |
| Menyeret untuk memilih teks di isian laci sampai melewati tepi kirinya menutup laci dan membuang isian yang belum disimpan | kecil | ✅ dibetulkan |
| Saham yang hanya punya tanya jawab tidak bisa dihapus sendiri; pilihannya hanya menghapus semua catatan | kecil | ✅ dibetulkan |
| Riset ulang yang terpotong menghapus laporan lama yang utuh dan sudah dibayar, jadi pemakai membayar lagi dan berakhir dengan lebih sedikit | kecil | ✅ dibetulkan |
| Sesudah catatan terakhir dihapus satu per satu, ramalannya tertinggal di rapor dan tidak bisa lagi dihapus atau diunduh | kecil | ✅ dibetulkan |

#### Ponsel, tema, dan aksesibilitas

11 hal lulus, 12 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Alamat web panjang di pertanyaan atau jawaban AI klik melebarkan halaman ponsel: teksnya terpotong, laci kunci terbuka di luar layar awal, dan sesudahnya layar bisa tampak kosong, juga setelah dimuat ulang | penting | ✅ dibetulkan |
| Pertanyaan yang sedang diketik saat hasil riset datang menjadi teracak, lalu bisa terkirim sebagai pertanyaan berbayar yang salah | penting | ✅ dibetulkan |
| Di ponsel, menekan '✦ Riset AI' di kepala rincian hampir tidak mengubah apa pun di layar: isian kunci dan tombol riset ada di bawah tepi layar | kecil | ✅ dibetulkan |
| Di laci kunci pada ponsel, 'Simpan' tidak memberi tanda apa pun di dekatnya: kunci yang ditolak bisa dikira sudah tersimpan | kecil | ✅ dibetulkan |
| Di layar 1100–1279 px dan ponsel 360 px, tab '✦ AI klik' halaman saham tidak terlihat dan tidak ada tanda bahwa deret tab bisa digeser | kecil | ✅ dibetulkan: selesai di babak kedua |
| Taksiran biaya di tombol 'Tanya' yang nonaktif dan contoh isian di tema Malam sulit dibaca karena kontrasnya di bawah 4,5:1 | kecil | ✅ dibetulkan |
| Pemakai papan ketik dan pembaca layar kehilangan tempat sesudah menekan tombol AI klik, dan kunci yang salah ditolak tanpa diumumkan | kecil | ✅ dibetulkan: selesai di babak kedua |
| Pengaturan 'kurangi gerakan' di perangkat tidak dihormati saat '✦ Riset AI' atau catatan tersimpan dibuka: halaman tetap meluncur | kecil | ✅ dibetulkan |
| Klik ganda pada 'Hapus semua catatan dan ramalan' langsung menghapus semuanya; pengaman dua tahapnya terlewati | kecil | ✅ dibetulkan |
| Kepala halaman di ponsel lebih tinggi daripada v3.4.0: angka pasar pertama turun 65–85 px karena ajakan memasang kunci muncul dua kali | kecil | 🔵 dibiarkan, dengan alasan: sisa 37 px di ponsel karena tombol kunci; dianggap sepadan |
| Pemakai pembaca layar tidak diberi tahu saat jawaban AI kedua dan seterusnya untuk kode yang sama selesai, dan awal pekerjaannya tidak pernah diumumkan | kecil | ✅ dibetulkan |
| Alamat web panjang di 'Tanya bebas' juga melebarkan halaman Kripto langsung di ponsel; cacat ini sudah ada sejak v3.4.0 dan tidak tertutup oleh perbaikan nomor 0 | penting | ✅ dibetulkan |

#### Alur pakai di Riset kripto

11 hal lulus, 9 temuan, 5 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| AI klik diberi harga penutupan kemarin sebagai 'Harga terakhir' tanpa tanggal dan tanpa harga langsung, jadi jawabannya bisa bertentangan dengan harga di layar | penting | ✅ dibetulkan |
| 'Hapus semua catatan dan ramalan' di halaman kripto ikut menghapus catatan dan ramalan saham yang sudah dibayar, tanpa pemberitahuan | penting | ✅ dibetulkan |
| Pertanyaan yang sedang diketik menjadi teracak saat riset selesai, karena kursor melompat ke awal kotak | kecil | ✅ dibetulkan |
| Kunci yang sudah ditempel di tab AI klik tetapi belum dipasang hilang saat tombol USD/IDR ditekan atau saat tab i2 lain menyimpan catatan | kecil | ✅ dibetulkan |
| Sesudah kunci dipasang, keterangan 'Harga langsung' di kepala halaman kosong sampai hampir satu menit bila Binance tidak terjangkau | kecil | ✅ dibetulkan |
| Perintah riset koin memakai panduan pencarian khas saham, sehingga sebagian dari 5 pencarian berbayar diarahkan ke hal yang tidak dimiliki koin | kecil | ✅ dibetulkan |
| Rincian 'Catatan asli' yang sedang dibuka tertutup sendiri tiap kali pertanyaan diajukan | kecil | ✅ dibetulkan |
| Sesudah catatan terakhir dihapus satu per satu, ramalannya tetap tampil di rapor dan pemakai tidak punya tombol untuk menghapus atau mengunduhnya | kecil | ✅ dibetulkan |
| Saat riset satu koin berjalan, tombol AI di koin lain mati tanpa penjelasan dan tombol Hentikan tidak ada di halaman, jadi pemakai harus ingat koin mana yang sedang diriset | kecil | ✅ dibetulkan |

#### AI di Kripto langsung

13 hal lulus, 10 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Saat The Fed menahan suku bunga, "Fakta makro" bisa membuang keputusan itu lalu menulis "Tidak ditemukan AI: Keputusan rapat The Fed terakhir", padahal AI menemukannya dari federalreserve.gov dan pemakai sudah membayar | kecil | ✅ dibetulkan: selesai di babak kedua |
| Penyangkalan seperti "bukan anjuran beli" dibaca sebagai anjuran, jadi poin Komentar AI yang justru hati-hati hilang, dan bila tersisa kurang dari 2 poin seluruh komentar berbayar ditolak dengan alasan yang salah | penting | ✅ dibetulkan: selesai di babak kedua |
| Peringatan risiko umum seperti "rawan manipulasi harga" dibuang sebagai "tuduhan", sehingga usulan koin bisa tampil dengan "Risiko:" kosong atau hilang lalu ditulis "AI tidak menemukan kandidat" | penting | ✅ dibetulkan: selesai di babak kedua |
| Jumlah yang dibuang saringan tidak ditulis di Fakta makro dan di catatan kandidat yang gagal dirapikan, padahal CHANGELOG menyatakan jumlahnya ditulis | kecil | ✅ dibetulkan |
| Catatan riset yang sudah dipotong saringan masih disebut "tulisan AI apa adanya" dan "Catatan riset asli", jadi pembaca mengira tidak ada yang hilang | kecil | ✅ dibetulkan |
| Pertanyaan yang sedang diketik di "Tanya bebas" terhapus bila mode AI diganti di tab i2 lain | kecil | ✅ dibetulkan: selesai di babak kedua |
| Bila Tes sambungan tidak terjangkau, halaman kini menyarankan cara mengetes yang taksirannya tiga kali lebih mahal daripada saran lama | kecil | ✅ dibetulkan |
| Sudah ada sejak v3.4.0: bila Kripto langsung terbuka di dua tab, riset berbayar dan ramalan dari satu tab terhapus dari simpanan saat tab lain meriset | kecil | ✅ dibetulkan: selesai di babak kedua |
| Frasa biasa "informasi dalam …" ("Tidak ada informasi dalam data ini tentang jadwal unlock") dibaca sebagai tuduhan perdagangan orang dalam, sehingga pemakai kehilangan keterangan tentang apa yang tidak diketahui AI, atau satu poin komentar penuh | penting | ✅ dibetulkan |
| Saran kehati-hatian di daftar "cek dulu" Komentar AI, seperti "Sebaiknya cek likuiditas sebelum membeli", dibuang sebagai anjuran beli, padahal perintahnya sendiri meminta hal yang harus diperiksa sebelum membeli | kecil | 🟡 sebagian: peringatan seperti "Jangan membeli sebelum membaca jadwal unlock" masih ikut terbuang: "jangan membeli" juga bentuk anjuran |

#### Teks di halaman dan dokumen

16 hal lulus, 16 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| README menjanjikan catatan pemakai tidak pernah dikirim ke AI, padahal di Kripto langsung catatan tesis yang ia tulis sendiri ikut terkirim ke Anthropic | penting | ✅ dibetulkan |
| 'Hapus semua catatan dan ramalan' di Saham dunia juga menghapus catatan kripto yang sudah dibayar, padahal daftar di atasnya tidak menampilkannya | penting | ✅ dibetulkan |
| Catatan yang belum dirapikan ditulis sudah dibersihkan dari butir 'tanpa sumber, tanpa tanggal', padahal butir tanpa sumber masih tampil tepat di bawahnya | kecil | ✅ dibetulkan |
| Halaman tidak memberi tahu pemakai bahwa AI klik belum pernah dicoba terhadap API sungguhan, dan malah menyandarkan taksiran biayanya pada 'dua pengalaman nyata' dari fitur lain | kecil | ✅ dibetulkan |
| Tabel menulis 'halaman berhenti di US$3,00 sebulan', padahal belanja bisa lewat dari angka itu karena batas hanya diperiksa sebelum tiap panggilan | kecil | ✅ dibetulkan |
| CHANGELOG menulis kunci layanan lain ditolak, padahal hanya beberapa bentuk yang dikenali: kunci bergaya CoinGecko diterima sebagai kunci Claude | kecil | ✅ dibetulkan |
| CHANGELOG menulis catatan bisa dihapus satu per satu, tetapi tanya jawab tanpa riset tidak punya tombol hapus | kecil | ✅ dibetulkan |
| Laci menulis kunci berlaku untuk ketiga halaman di browser ini, padahal pada pilihan bawaan tab lain tetap diminta memasang kunci lagi | kecil | ✅ dibetulkan |
| Bagian AI klik di Saham dunia menulis 'semua (61 di berkas ini)', padahal berkasnya memuat 698 saham di sepuluh bursa | kecil | ✅ dibetulkan |
| CHANGELOG menulis jumlah yang dibuang saringan ditulis untuk semua AI, tetapi pada Fakta makro kalimat yang dibuang hilang tanpa pemberitahuan | kecil | ✅ dibetulkan |
| Kripto langsung menyebut catatan yang sudah disaring sebagai 'tulisan AI apa adanya', sehingga pemakai mengira tidak ada yang dihapus | kecil | ✅ dibetulkan |
| Daftar periksa sambungan masih menjanjikan tanpa biaya, padahal kini memuat langkah AI klik yang berbayar | kecil | ✅ dibetulkan |
| Dua saran di pesan gagal AI tidak menolong dan bisa membuat pemakai membayar riset ulang yang lebih mahal | kecil | ✅ dibetulkan |
| Panduan pptx menjelaskan tab 'AI klik' dan tombol 'Pasang kunci AI' di samping gambar yang tidak memuatnya, jadi pembaca mencari tombol yang tidak terlihat | kecil | ✅ dibetulkan |
| Bila batas belanja habis di antara dua langkah riset, kotak galat menulis 'Tidak ada biaya', padahal langkah pertama baru saja ditagih (taksirannya sampai ±US$0,30) | kecil | ✅ dibetulkan |
| 'Hapus catatan ini' ikut menghapus tanya jawab yang dibayar terpisah tanpa memberi tahu, sedangkan ramalannya tertinggal dan tidak bisa dihapus lagi bila daftar catatannya sudah kosong | kecil | ✅ dibetulkan |

#### Angka dan data

13 hal lulus, 4 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| AI klik menerima harga penutupan tanpa tanggal di bawah kalimat 'Tanggal hari ini', jadi jawaban yang dibayar pemakai bisa menulis harga lama sebagai harga hari ini | kecil | ✅ dibetulkan |
| Bila datanya sudah lama, ramalan AI klik dihitung mundur dari minggu data, sehingga rapornya menilai minggu-minggu yang sudah lewat saat ramalan dibuat | kecil | ✅ dibetulkan |
| Di Riset kripto, status harga langsung hilang dari kepala halaman tepat sesudah kunci AI dipasang, sampai sekitar semenit bila Binance tidak terjangkau | kecil | ✅ dibetulkan |
| AI klik menerima angka yang di layar ditandai meragukan tanpa tandanya, jadi jawabannya bisa menulis '10 tahun +2584%' atau 'imbal 18%' sebagai fakta kepada pemakai | kecil | ✅ dibetulkan |

#### Uji dan build

12 hal lulus, 7 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Saham dunia dan Riset kripto kini mati total (tabel kosong, tidak ada data) di browser yang belum mengenal String.replaceAll: Chrome Android di bawah 85, iPhone di bawah iOS 13.4, Firefox di bawah 77; v3.4.0 masih hidup di sana | penting | ✅ dibetulkan |
| Janji "AI hanya dipanggil saat tombol ditekan" belum benar-benar dijaga uji: bila kelak ada perubahan yang memanggil AI berbayar sendiri untuk pemakai yang kuncinya sudah terpasang, rangkaian uji bisa tetap hijau | penting | ✅ dibetulkan: selesai di babak kedua |
| Delapan penjaga uang tidak punya uji satu pun; bila rusak kelak, pemakai bisa dibayarkan dua kali, melewati batas belanja, atau melihat hitungan yang terlalu kecil tanpa ada uji yang gagal | kecil | ✅ dibetulkan: selesai di babak kedua |
| Pagar keamanan kunci di luar connect-src tidak dijaga uji: melonggarkan CSP, meloloskan HTML dari AI, atau menyimpan kunci tanpa centang lewat isian di tab tidak akan ketahuan | kecil | ✅ dibetulkan: selesai di babak kedua |
| Kesalahan yang membuat pembaca membuka sumber yang salah, atau ramalan dicatat ke saham yang salah, tidak tertangkap uji | kecil | ✅ dibetulkan: selesai di babak kedua |
| Bagian protokol Claude yang menentukan apakah klik pertama pemilik berhasil tidak diperiksa uji, padahal README menyebut alurnya "diuji penuh" dengan API tiruan | kecil | ✅ dibetulkan |
| Di Safari sebelum 15.4, menekan "Pasang kunci AI" di Saham dunia melempar pembaca ke dasar halaman, dan sesudah laci ditutup ia tertinggal di sana | kecil | ✅ dibetulkan: selesai di babak kedua |

#### Yang ditemukan saat pemeriksaan ulang

| Temuan | Berat | Status |
|---|---|---|
| Rapor agen menulis 'belum jatuh tempo' dan 'menunggu sampai 20 Jul 2026' untuk ramalan yang kini tidak akan pernah dinilai | kecil | ✅ dibetulkan |
| Kripto langsung: sesudah pencarian web gagal, tombol "Rapikan lagi" tetap ada dan mengubah catatan tanpa sumber menjadi laporan yang tampak normal, lengkap dengan ramalan yang dicatat | kecil | ✅ dibetulkan |
| Fakta makro: bila pembaruan gagal karena pencarian web, pesan barunya memperingatkan "catatan di bawah" padahal yang ada di bawahnya tabel fakta lama yang bersumber | kecil | ✅ dibetulkan |
| Pengecualian baru untuk serangan teknis dan 'risiko' meloloskan tuduhan manipulasi terhadap orang bernama, yang tampil sebagai 'fakta bersumber' dari media biasa | penting | ✅ dibetulkan |
| Pola baru membuang berita usaha yang wajar tentang alokasi laba, belanja modal, dan penjualan anak usaha sebagai anjuran | kecil | ✅ dibetulkan |
| Penghapus frasa penolakan ikut menelan ajakan yang menempel, sehingga anjuran yang dulu dibuang kini tampil | kecil | ✅ dibetulkan |
| Bila ringkasannya habis dibuang saringan di langkah 1, layar menulis 'AI tidak menulis ringkasan.', padahal AI menulisnya dan kode yang membuangnya | kecil | ✅ dibetulkan |
| Jawaban Tanya yang memang mengutip sumber bisa ditulis 'tidak mengutip satu sumber pun: anggap dari ingatan model' karena penandanya ikut terbuang | kecil | ✅ dibetulkan |
| Uji buta baru: 22 dari 40 kalimat terlarang tetap tampil, hanya 2 lebih sedikit daripada sebelum pola ditambah | kecil | 🟡 sebagian: kalimat yang lolos ditambahkan ke pola; uji buta berikutnya tetap menemukan 26 dari 40 yang lolos, lihat Batas saringan di atas |
| Sesudah riset selesai, menekan Spasi untuk menggulir halaman memulai riset berbayar baru; selama riset berjalan, Spasi atau Enter kedua membatalkannya | penting | ✅ dibetulkan |
| Batas belanja yang sudah diketik kembali ke angka lama saat pemakai pergi ke tab lain untuk menyalin kunci, lalu angka lama itu yang tersimpan | kecil | ✅ dibetulkan |
| Satu ramalan rusak (minggu = 1e300) pada kode bertanda lompat membuat saham.html macet total saat dibuka | kecil | ✅ dibetulkan |
| Tuduhan pidana kepada orang bernama kini lolos bila kalimatnya diawali kata "risiko", "berisiko", atau "rawan", dan tampil sebagai fakta bersumber; hal yang sama terjadi di pembersih laporan yang dipakai agen untuk situs publik | penting | ✅ dibetulkan |
| Anjuran yang ditulis sesudah penyangkalan, seperti "Bukan rekomendasi jual, melainkan beli.", kini tampil | kecil | ✅ dibetulkan |
| Risiko kandidat yang dibuang saringan ditulis "tidak ditulis AI", padahal AI menulisnya | kecil | ✅ dibetulkan |
| Komentar AI memperingatkan angka yang kalimatnya sudah dibuang, sehingga angka ramalan harganya tetap terlihat | kecil | ✅ dibetulkan |
| Komentar AI dan Fakta makro lama tetap tampil tanpa disaring, termasuk "Sebaiknya beli sekarang." dan target harga (sisa saringan-5) | kecil | ✅ dibetulkan |
| Tanggal fakta berbentuk rentang, seperti "9–10 Desember 2026", hilang tanpa tanda | kecil | ✅ dibetulkan |
| Perbaikan fokus memindahkan fokus ke tombol berbayar: menekan spasi untuk menggulir, atau Enter sekali lagi, memulai riset ±US$0,31 atau menghentikan riset yang sedang ditagih | penting | ✅ dibetulkan |
| Uji baru untuk daftar catatan dan rapor AI klik tidak menguji apa pun: yang diperiksanya kotak galat, sehingga selalu lulus | kecil | ✅ dibetulkan |
| Kunci per tab hilang diam-diam tiap halaman dimuat ulang atau berpindah, bila Hapus kunci pernah ditekan saat jam komputer lebih cepat | kecil | ✅ dibetulkan |
| Komentar AI dan Fakta makro lama di Kripto langsung belum ikut disaring | penting | ✅ dibetulkan |
| Kunci Claude yang ditempel dengan tanda kutip atau awalan tetap tersimpan dan terkirim ke CoinGecko | penting | ✅ dibetulkan |
| Skenario dan peluang yang dibuang tidak diberitahukan | kecil | ✅ dibetulkan |
| Rapor agen belum menulis jumlah kode dan patokan kedua di semua keadaan | kecil | ✅ dibetulkan |
| Gambar slide 13 di panduan masih memperlihatkan halaman lama | kecil | ✅ dibetulkan |
| Aturan "forum hanya untuk rumor" belum berlaku di Tanya dan Kripto langsung | kecil | ✅ dibetulkan |
| README menyamaratakan penjaga sumber untuk AI klik dan agen | kecil | ✅ dibetulkan |
| "Dipakai hanya saat tombol bertanda ✦ ditekan" tidak menyebut Tes sambungan | kecil | ✅ dibetulkan |
| "Tidak memulai panggilan baru" seharusnya "riset atau pertanyaan baru" | kecil | ✅ dibetulkan |
| Titik awal ramalan bisa kosong bila data saham berumur 10–11 hari | kecil | ✅ dibetulkan |
| Tiga angka di catatan keputusan tidak cocok dengan setelan | kecil | ✅ dibetulkan |
| Uji buta keempat: 26 dari 40 kalimat terlarang masih lolos saringan | penting | 🟡 sebagian: ke-26 kalimat itu kini tertahan; kalimat yang belum pernah terlihat tetap bisa lolos |
| Kalimat tentang aturan ("memperketat aturan perdagangan orang dalam", "mendeteksi manipulasi pasar") ikut terbuang sebagai tuduhan | kecil | ✅ dibetulkan |
| Kutipan API yang potongannya hanya angka atau huruf besar ("3,75%", "BBCA") kehilangan sumbernya, lalu ditulis "tidak mengutip satu sumber pun" | penting | ✅ dibetulkan |
| Tautan resmi bisa dipinjam pelaku lain karena nama dicocokkan sebagai potongan huruf ("Eka" di dalam "mereka") | penting | ✅ dibetulkan |
| Tautan resmi yang benar hilang bila nama ditulis sedikit berbeda ("José Muñoz" dan "Jose Munoz") | kecil | ✅ dibetulkan |
| Forum di urutan pertama mengalahkan media di urutan kedua, jadi beritanya dibuang | kecil | ✅ dibetulkan |
| Ramalan untuk saham yang disuspensi ditulis "menunggu" selamanya, dan ajakan membuka pasar lain tidak pernah hilang | kecil | ✅ dibetulkan |
| Simpanan rusak di "Hasil riset sebelumnya" mematikan seluruh halaman Kripto langsung | kecil | ✅ dibetulkan |
| Fakta dua kalimat dari sumber resmi dibuang di Kripto langsung | kecil | ✅ dibetulkan |
| Keterangan peluang yang ditolak tidak menyebut rentangnya, dan catatan agen bisa mengaku mencatat ramalan yang tidak tercatat | kecil | ✅ dibetulkan |
| Tombol Kembali browser menghidupkan lagi kunci lama: tagihannya masuk ke kunci yang sudah diganti | penting | ✅ dibetulkan |
| Model yang tarifnya tidak dikenal: pencarian berbayar diulang sendiri sesudah galat, lalu ditulis "tidak ditagih" | penting | ✅ dibetulkan |
| Simpanan AI yang rusak mematikan seluruh Kripto langsung (riset, komentar, dan Fakta makro) | penting | ✅ dibetulkan: 1.259 variasi simpanan rusak diulang sesudahnya: tidak ada halaman mati |
| Hitungan belanja minus di simpanan menaikkan sisa batas | kecil | ✅ dibetulkan |
| Biaya agen kurang hitung bila galat datang di putaran kedua, atau bila model cadangan mengambil alih di tengah jawaban | kecil | ✅ dibetulkan |
| Kunci yang sedang diketik di kotak Fakta makro terhapus selagi data dimuat | kecil | ✅ dibetulkan |
| Fokus papan ketik hilang sesudah menekan Tanya, Fakta makro, atau Cari kandidat | kecil | ✅ dibetulkan |
| Kunci Claude tertinggal di kotak CoinGecko sesudah laci ditutup | kecil | ✅ dibetulkan |
| Token sesi dan dua kunci yang tertempel menyambung diterima sebagai kunci API | kecil | ✅ dibetulkan |
| Kabar "AI untuk … gagal" masih tampil sesudah kuncinya diganti | kecil | ✅ dibetulkan |
| Bagian Kandidat kosong tanpa penjelasan sesudah kunci dihapus, dan tabel biaya tidak memuat Fakta makro | kecil | ✅ dibetulkan |

## Putaran pertama: v3.4.0, 24 Des 2026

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

### Pertanyaan yang memulainya: kenapa tertulis 22 dan 23 Des?

Keduanya benar. Tanggal itu penutupan terakhir yang datanya lengkap, bukan tanggal hari ini. Bursa Jakarta libur 24 dan 25 Des, jadi 23 Des
tetap yang terakhir sampai penutupan Senin 28 Des. Satu hari kripto baru habis pukul 07.00 WIB besoknya dan sumbernya baru mengisi angkanya
siang, sedangkan kedua pengambilan data berjalan sebelum itu. Yang kurang adalah penjelasannya; sekarang tertulis di halaman.

### Yang tidak bisa diperiksa dari sini

79 hal ditulis para robot sebagai tidak diperiksa. Yang paling berarti:

- Sambungan sungguhan ke Binance dan CoinGecko, serta agen terhadap API Claude: semuanya diuji dengan tiruan.
- Harga 698 saham satu per satu terhadap sumber luar: hanya 26 titik yang dicocokkan dengan angka terbitan.
- Kelengkapan dividen: sekitar 25 saham yang dicocokkan ke pengumuman; pembagian lain bisa masih luput.
- Safari, Firefox, dan ponsel sungguhan: semua tampilan diuji di Chromium.
- Saringan anjuran agen sesudah polanya ditambah: belum ada uji buta baru.
- Jadwal 04.37 dan 15.37 WIB: belum pernah berjalan sendiri.

### Semua temuan

#### Tanggal dan jadwal

11 hal lulus, 5 temuan, 9 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Riset kripto: "dua kali sehari" tidak berlaku untuk kripto, dan kepala halaman tidak menjelaskan kenapa tertulis 22 Des saat saham 23 Des | penting | ✅ dibetulkan: kalimat penjelas di kepala halaman, dan kripto diambil tiap hari 15.37 WIB |
| Peringatan "sudah N hari" menyala saat bursa hanya libur, dan menyuruh "Buka versi web" kepada orang yang sudah di versi web | penting | ✅ dibetulkan: sampai 11 hari ditulis "bisa libur bursa", bukan basi |
| Dua tanggal pengambilan yang bertentangan di halaman yang sama: "24 Des" di kepala, "Diambil 23 Des" di bagian Tentang | kecil | ✅ dibetulkan |
| Kripto tetap hijau walau tiga penutupan harian terlewat, karena memakai ambang 4 hari yang sama dengan saham | kecil | ✅ dibetulkan |
| Kripto langsung: tanggal kalender dari sumber mundur sehari bila zona waktu perangkat di barat UTC | kecil | ✅ dibetulkan |

#### Harga dicocokkan dengan sumber lain

10 hal lulus, 2 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kurs euro ke rupiah salah sekitar 2,9%: semua angka IDR di pasar Jerman terlalu rendah | penting | ✅ dibetulkan: kurs diadu dengan kurs silang lewat dolar |
| Hari bursa 22 Des 2026 hilang dari data AS dan Kanada; "Hasil 1 bulan" jadi salah, 24 saham berbalik tanda | penting | ✅ dibetulkan: sumbernya kemudian mengisi 22 Des; bila terulang, hari itu ditambal dari bacaan sebelumnya atau ditulis di halaman |

#### Keutuhan data

12 hal lulus, 4 temuan, 8 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Penutupan 22 Des 2026 hilang dari tengah data harian seluruh saham AS dan 67 dari 72 saham Kanada; halaman dan log tidak mengatakannya | penting | ✅ dibetulkan: sama dengan temuan hari kosong di atas; robot QC juga melihat hari yang hilang dari seluruh satu pasar |
| Harga palsu yang datar bertahun-tahun ikut dihitung: golongan Nestle India berubah, batas 'zona murah' ANTM meleset 39% | penting | ✅ dibetulkan: ruas beku setahun lebih dibuang, sisanya ditandai |
| Tabel 'penutupan tiap akhir tahun' memakai harga awal Januari pada banyak tahun | penting | ✅ dibetulkan |
| Dividen Melrose (MRO) sebelum 2016 sekitar 6,9× terlalu besar, sementara halaman menulis semua nominal sudah disesuaikan untuk stock split | kecil | 🔵 ditandai: nominal lama ditandai belum disesuaikan; angka yang benar tidak ada di sumber |

#### Rumus

8 hal lulus, 6 temuan, 7 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Kolom "Masih turun sampai" hanya menghitung selama harga masih di zona murah, jadi penurunan sesudah masuk zona tampak lebih kecil daripada yang terjadi | penting | ✅ dibetulkan |
| Tabel "penutupan tiap akhir tahun" sering memuat harga awal Januari tahun berikutnya | penting | ✅ dibetulkan |
| "Puncak" lebih rendah daripada harga tertinggi 52 minggu yang tertulis di layar yang sama | kecil | ✅ dibetulkan |
| "Lama di zona" ikut menghitung minggu di luar zona murah | kecil | ✅ dibetulkan |
| Peringatan lompatan harga di Riset kripto menyebut ambang 2,5x, padahal yang dipakai 6x | kecil | ✅ dibetulkan |
| Halaman menulis "50-an saham" untuk IDX, padahal isinya 61 | kecil | ✅ dibetulkan |

#### Laporan keuangan dan dividen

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

#### Harga langsung

9 hal lulus, 6 temuan, 6 hal tidak bisa diperiksa.

| Temuan | Berat | Status |
|---|---|---|
| Harga lama tetap dihitung dan ditulis "langsung", dan jamnya tanpa tanggal | penting | ✅ dibetulkan |
| Tab yang dibiarkan terbuka tetap "Data per 22 Des" hijau selamanya, padahal di sebelahnya tertulis "Data otomatis" | penting | ✅ dibetulkan |
| Jaringan putus sebentar membuat Binance ditinggalkan sampai 5 menit, dengan tulisan "Binance tidak terjangkau dari jaringan ini" | kecil | ✅ dibetulkan |
| Koin yang jatuh lebih dari dua pertiga sejak penutupan membeku di harga lama tanpa keterangan | kecil | ✅ dibetulkan |
| Saat sambung ulang, harga CoinGecko yang lebih tua menimpa harga Binance yang lebih baru | kecil | ✅ dibetulkan |
| Harga dalam USDT ditulis sebagai US$; bila USDT lepas dari 1 dolar, hampir semua koin ikut salah | kecil | 🔵 ditandai: diperingatkan bila USDT dan USDC berpisah lebih dari 1%; harganya sengaja tidak dikoreksi |

#### Tampilan Saham dunia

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

#### Tampilan kripto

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

#### Alur GitHub Actions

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

#### Teks, aturan, dan keamanan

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

### Yang ditemukan saat pemeriksaan ulang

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
