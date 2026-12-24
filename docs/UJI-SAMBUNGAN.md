# Daftar periksa 5 menit: sambungan langsung dari browser Anda

Semua hitungan dan tampilan sudah diuji dengan data nyata di lingkungan pengembangan. Yang **tidak** bisa diuji di sana
adalah sambungan langsung dari browser ke Binance, CoinGecko, CoinPaprika, kurs, NY Fed, harga emas, GitHub, dan
Anthropic, karena jaringannya dibatasi. Daftar ini menutup celah itu dari jaringan Anda sendiri.

Langkah 1–9 tidak memakan biaya; hanya langkah tambahan AI klik yang berbayar (±US$0,07). Langkah 9 butuh kunci Claude API dan boleh dilewati.

## Sebelum mulai

- Buka `dist/index.html` versi terbaru di Chrome, Edge, Firefox, atau Safari (klik dua kali berkasnya).
- Bila halaman ini pernah Anda buka sebelumnya, tekan tombol **Muat ulang semua data** (panah melingkar, kanan atas) sekali.

## Langkah

| # | Lakukan | Lulus bila | Bila tidak |
|---|---|---|---|
| 1 | Tunggu sampai 30 detik, baca cip status di kanan atas | Tertulis "Data baru saja • 31 dari 31 koin" tanpa "sumber gagal" | Catat teks sesudah "sumber gagal:" |
| 2 | Menu **Tentang** → **Uji diri** → **Jalankan uji** | "61 dari 61 uji hitungan lulus" dan 11 baris jangkauan sumber bertanda ✓ | Angka lain (57 atau 53) berarti berkasnya versi lama. Untuk tiap ✕, lihat tabel tafsir di bawah |
| 3 | Di Daftar pantau klik **TON**, lalu menu **Grafik** | Judul "Gram (dulu Toncoin) • GRAM/USDT" dan candle tergambar | Tulisan "tidak diperdagangkan di Binance" berarti nama pasangan di API berbeda dari arsip: kabari saya |
| 4 | Di grafik yang sama, baca status di samping judul selama 20 detik | "langsung" (titik hijau), atau "diperbarui berkala" | Masih "menyambung…" sesudah 20 detik adalah cacat |
| 5 | Klik **SOL**, pilih rentang **1 dtk** | Candle paling kanan bergerak tiap detik | Bila status "diperbarui berkala", gerak tiap 2 detik masih wajar |
| 6 | Menu **Korelasi**, tabel "Tiap koin terhadap Bitcoin dan emas", baris **TON** dan **RENDER** | TON: kolom "vs BTC 1 th" berisi angka. RENDER: kolom "3 th" dan "5 th" berisi angka | Berisi "–" berarti Binance tidak lagi melayani pasangan lama. Bukan cacat, tetapi kabari saya |
| 7 | Tekan **IDR** di kanan atas | Semua harga berubah ke rupiah | Judul tombol IDR dan Pengaturan menulis "cadangan di berkas ini" atau "dari simpanan" beserta tanggalnya: kurs langsungnya tidak terjangkau |
| 8 | Menu **Makro & dana** | Kartu The Fed bercip "otomatis • NY Fed"; kartu emas berisi harga; "Bitcoin di kas perusahaan" berisi angka | Cip "catatan 17 Des 2026" berarti NY Fed tidak terjangkau dan halaman memakai catatan cadangan |
| 9 | (Opsional) Tombol **Pasang kunci AI** di kanan atas → tempel kunci → **Tes sambungan (gratis)** | Kotak hijau bertanda ✓ | Baca tiga bagian pesannya: apa yang terjadi, biaya, yang bisa dilakukan |

Langkah tambahan untuk AI klik (v3.5; berbayar, ±US$0,07): di **Saham dunia** tekan **Pasang kunci AI**, tempel kunci khusus yang sudah
diberi batas belanja, pilih mode **Hemat**, **Simpan**, lalu **Tes sambungan (gratis)**. Buka satu saham, tekan **✦ Riset AI**, lalu
**Riset … sekarang**. Lulus bila dalam 1–4 menit muncul "Ringkasan AI" dengan butir yang tautannya bisa dibuka, dan "Terpakai bulan ini"
di laci mendekati angka di Claude Console. Catat pesan galatnya bila gagal: isinya tiga bagian (apa yang terjadi, biaya, apa yang bisa dilakukan).

Langkah tambahan bila sempat (mode banding, v2.4): di **Grafik** dengan SOL terpilih, tekan **BTC** lalu **ETH** di baris
"Bandingkan dengan". Lulus bila grafik berubah menjadi tiga garis persen dan panel kanan menulis "SOL diukur dalam BTC".
Kotak bertulis "gagal dimuat" berarti candle pembanding tidak terambil dari Binance: kabari saya.

Langkah tambahan kedua: buka rincian satu koin (misalnya SOL) → tab **Skor** → **Cek aktivitas pengembang di GitHub**.
Lulus bila baris "Pengembang masih aktif" berubah dari "belum dicek" menjadi angka.

Langkah tambahan ketiga (harga langsung, v3.3): buka halaman **Riset kripto**, tunggu 15 detik, baca baris status di bawah judul.

| Yang tertulis | Artinya |
|---|---|
| "Harga langsung dari Binance untuk … koin" | Lulus. Sebagian koin boleh tertulis "tiap menit dari CoinGecko" |
| "Harga tiap menit dari CoinGecko … Binance tidak terjangkau" | Jaringan Anda memblokir Binance; halaman tetap bekerja, hanya lebih lambat |
| "Harga langsung terputus, sedang disambung lagi" | Sambungan hilang; yang tampil harga terakhir yang diterima. Tersambung lagi sendiri |
| "Harga langsung tidak terjangkau" | Kedua sumber terblokir; yang tampil penutupan harian. Coba dari jaringan lain |

## Tafsir baris ✕ di Uji diri

| Baris yang gagal | Akibat di halaman | Seberapa penting |
|---|---|---|
| CoinGecko **dan** CoinPaprika | Tidak ada harga, nilai pasar, atau peringkat: skor tidak bisa dihitung | Kritis |
| CoinGecko saja | Halaman pindah ke CoinPaprika; "kas perusahaan" kosong | Ringan |
| Binance (cermin) **dan** Binance | Tidak ada riwayat harga, grafik, korelasi, atau Meja risiko | Kritis |
| Salah satu Binance saja | Tidak ada: alamat yang lain dipakai | Tidak ada |
| DefiLlama (fee atau stablecoin) | Kriteria fee dan pendapatan tidak dinilai (bukan dianggap nol) | Sedang |
| Kurs | Rupiah memakai kurs simpanan atau kurs yang ditanam saat build; asal dan tanggalnya ditulis | Ringan |
| GitHub | Kriteria "pengembang masih aktif" tidak bisa dicek | Ringan |
| NY Fed | Suku bunga memakai catatan bertanggal | Ringan |
| gold-api.com | Harga emas memakai PAXG di Binance; perak kosong | Ringan |
| PAXG di Binance | Korelasi dengan emas tidak dihitung | Ringan |

Jaringan kantor dan sebagian penyedia internet memblokir `binance.com`. Halaman mencoba cerminnya
(`data-api.binance.vision`) lebih dulu justru untuk itu. Bila keduanya gagal, coba dari jaringan lain (misalnya
tambatan ponsel) sebelum menyimpulkan halamannya rusak.

## Yang perlu dikirim balik bila ada yang gagal

1. Teks cip status (langkah 1).
2. Seluruh teks hasil Uji diri (langkah 2), disalin apa adanya.
3. Nomor langkah yang gagal dan apa yang tertulis di layar.
4. Browser dan jenis jaringan (rumah, kantor, ponsel).

Jangan sertakan kunci API.
