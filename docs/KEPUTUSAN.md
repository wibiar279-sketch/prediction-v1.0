# Catatan keputusan

Apa yang sudah diputuskan, kenapa, dan apa yang dikorbankan. Dibuat supaya percakapan baru tidak mengulang perdebatan yang
sudah selesai. Diperbarui terakhir: 24 Des 2026 (v3.2.2).

"Pemilik" = keputusan pemilik repo. "Rancangan" = pilihan saat membangun, boleh ditinjau ulang bila alasannya berubah.

## Bentuk produk

| Keputusan | Oleh | Alasan | Yang dikorbankan |
|---|---|---|---|
| Tiap halaman satu berkas HTML mandiri, kodenya terstruktur di `src/` lalu dibangun (v2.0) | Pemilik | Bisa dibuka tanpa server, tetapi tetap bisa diuji dan dirawat | Berkas saham besar (±7,6 MB; ±2,7 MB terkompresi) |
| Semua pasar saham dalam **satu** `saham.html` (v3.0) | Pemilik | Sempat satu berkas per pasar atas permintaan awal; berpindah-pindah berkas merepotkan | Membuka IDX ikut mengunduh sembilan pasar lain |
| Riset kripto berkas terpisah dari Kripto langsung (v3.0) | Pemilik | Mesin yang sama dengan saham: harga terhadap sejarah, teknikal, arus, catatan agen | Dua halaman kripto dengan umur data yang berbeda |
| Halaman saham dan riset kripto tidak membuka koneksi apa pun (v2.5) | Rancangan | Tidak ada sumber harga saham gratis yang mengizinkan panggilan langsung dari halaman web tanpa kunci | Tidak real time |
| Tampilan terang berwarna, empat tema, bawaan Anggur; IDR kembali ada (v3.1) | Pemilik | Versi gelap dan padat (v3.0) melelahkan mata dan terasa mundur | – |
| Terbit lewat GitHub Pages (v2.4.2) | Pemilik | Gratis, alamat tetap, terbit sendiri | Repo dan situsnya publik |
| Lab kuantum dipertahankan, ditulis sebagai simulasi (v2.0) | Pemilik | Diminta tetap ada; hasilnya diadu dengan hitungan biasa | Tidak ada angkanya yang masuk skor atau putusan |

## Skor kripto

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Momentum (5) dan stablecoin (10) dicabut, diganti "belum jatuh 90% dari puncak" (15) (v2.3) | Pemilik | Dua kriteria itu terbantah uji mundur; penggantinya didukung di 9 dari 9 tanggal | Diganti **sesudah** hasil dilihat, jadi uji mundur itu bukan bukti bebas untuk penggantinya |
| Poin arah fee tidak boleh melebihi poin besarannya (v2.3.2) | Pemilik | Fee US$6 ribu setahun sempat mendapat 8 dari 15 hanya karena naik | Perbaikan nalar, bukan hasil uji |
| Kriteria fee tetap berlaku untuk koin alat bayar | Pemilik ("biarkan dulu") | Mengecualikannya mengecilkan pembagi skor Daya tahan mereka | XRP, DOGE, LTC, BCH dinilai; KAS tidak, karena datanya tidak ada |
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
| Harga penutupan harian, bukan real time | Rancangan | Horizon pemakaiannya bertahun-tahun; data bursa real time berlisensi | Lihat "Masih terbuka" |
| Data disimpan di repo (`data/*.json`) dan ditanam ke halaman | Rancangan | Halaman tetap hidup walau sumbernya mati; tiap versi data punya jejak | Repo bertambah kira-kira 0,3 MB tiap pengambilan |
| Diambil Senin–Sabtu (v3.2.1) | Rancangan | Sabtu menangkap penutupan Jumat di Eropa dan Amerika | – |
| Data tidak pernah mundur: berkas lama dipertahankan bila sumber kehilangan hari (v3.2.2) | Rancangan | Pengambilan 23 Des 00.06 WIB sempat memundurkan Jepang sehari | – |
| Sumber harga saham tidak resmi | Rancangan | Satu-satunya yang gratis untuk sepuluh pasar | Bisa berubah atau menolak kapan saja |

## Agen riset

| Keputusan | Oleh | Alasan | Yang perlu diingat |
|---|---|---|---|
| Berjalan di GitHub Actions dengan Claude API, bukan Hermes Agent | Rancangan, atas pertanyaan pemilik | Harus jalan saat halaman dan komputer mati; Hermes Agent harus hidup di mesin yang selalu menyala | Butuh kunci API berbayar |
| Model `claude-haiku-5-5`, 4 target per jalan (IDX dan kripto) | Pemilik | Taksiran ±US$5 per bulan | Model hemat lebih mungkin salah merangkum; ramalannya dinilai kode setelah 13 dan 52 minggu |
| Gosip dan orang penting hanya yang menyangkut usaha dan bersumber | Rancangan | Risiko fitnah dan privasi; halamannya publik | Batasnya dijaga di perintah **dan** di kode |

## Masih terbuka

| Hal | Keadaan per 24 Des 2026 | Pilihan |
|---|---|---|
| Kunci API agen | Belum dipasang; agen belum pernah berjalan terhadap API sungguhan | Pemilik memasang secret `ANTHROPIC_API_KEY` setelah menetapkan batas belanja |
| Teks jadwal di halaman | Menulis "sekitar pukul 18.23 WIB"; nyatanya mulai sekitar 01.00 WIB dua malam berturut-turut | Tulis jam terbit yang sebenarnya |
| AS dan Kanada tertinggal sehari | Pengambilan 24 Des pukul 01.00 WIB jatuh saat bursa AS buka dan penutupan 22 Des masih kosong di sumber, jadi datanya berhenti di 21 Des | Pengambilan kedua tiap hari sesudah bursa AS tutup |
| Harga real time di Riset kripto | Belum ada. Kode pengambil harga langsung sudah ada di Kripto langsung (di sana pun hanya grafik yang mengalir; tabelnya diambil saat halaman dibuka) | Lapisan harga langsung di atas data harian; mengubah aturan "tanpa koneksi" untuk halaman itu |
| Harga real time di Saham dunia | Belum ada | Butuh langganan data berlisensi dan server perantara |
| Uji sambungan langsung | Belum diuji dari lingkungan pengembangan | Pemilik mengikuti `docs/UJI-SAMBUNGAN.md` |
| Angka dividen | Belum dicocokkan dengan pengumuman resmi emiten | Cocokkan 2–3 saham |
