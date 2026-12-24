# Hasil robot QC data

Ditulis otomatis tiap kali data berubah (`tools/qc/data.mjs`); jangan disunting. Data terbaru di sini diambil 2026-12-23 23:21 UTC.

**8 lulus, 2 catatan, 4 awas, 0 gagal.** “Catatan” = wajar, tetapi hanya manusia yang bisa memastikan. “Awas” = tidak wajar, halaman tetap terbit. “Gagal” = alur ditandai gagal.

| Pemeriksaan | Hasil | Keterangan |
|---|---|---|
| Umur data | 🟢 lulus | penutupan paling tua 1 hari (Kripto) |
| Indeks dan sahamnya sampai hari yang sama | 🟢 lulus | semua seri mengikuti indeksnya |
| Hari bursa kosong, 14 hari terakhir | 🟡 awas | 9 hari bolong |
| Kelengkapan daftar | 🟢 lulus | 726 saham dan koin di 11 pasar |
| Bentuk tiap seri | 🟢 lulus | 737 seri cocok dengan ringkasannya |
| Harga yang diam tanpa tanda (26 minggu di riwayat, 6 minggu sekarang) | 🟡 awas | 4 masa diam |
| Lompatan harga yang belum bertanda | 🟢 lulus | semua lompatan sudah bertanda |
| Gerak sehari yang besar, 10 hari bursa terakhir | 🟢 lulus | tidak ada |
| Kurs rupiah | 🟡 awas | 1 kurs perlu dilihat |
| Dividen yang tahun ini belum tercatat | 🔵 catatan | 12 dari 669 pembagi dividen; pastikan di pengumuman emiten. 8 pembagian dalam setahun terakhir bertanda khusus |
| Laporan keuangan | 🟡 awas | 0 pasar tua, 1 ekuitas janggal, 2 jumlah saham melompat (PER dan PBV-nya dikosongkan bila tahun terakhir) |
| Catatan agen riset | 🔵 catatan | agen belum menyala (secret ANTHROPIC_API_KEY belum dipasang) |
| Isi halaman sama dengan datanya | 🟢 lulus | 11 pasar terbaca balik dari dist/ |
| Kunci atau rahasia yang terselip | 🟢 lulus | 24 berkas bersih |

## Tiap pasar

| Pasar | Penutupan terakhir | Seri | Gagal diambil | Bertanda mutu | Diambil (UTC) |
|---|---|---|---|---|---|
| IDX | 2026-12-23 | 61 | – | 8 | 2026-12-23 18:03 |
| Australia | 2026-12-23 | 68 | – | – | 2026-12-23 23:16 |
| Hong Kong | 2026-12-23 | 68 | – | 1 | 2026-12-23 23:19 |
| India | 2026-12-23 | 69 | – | 4 | 2026-12-23 23:08 |
| Inggris | 2026-12-23 | 77 | – | 1 | 2026-12-23 23:18 |
| Jepang | 2026-12-23 | 72 | – | – | 2026-12-23 23:09 |
| Jerman | 2026-12-23 | 67 | – | – | 2026-12-23 23:05 |
| Kanada | 2026-12-23 | 72 | – | – | 2026-12-23 23:17 |
| Kripto | 2026-12-22 | 28 | – | 2 | 2026-12-23 18:04 |
| Singapura | 2026-12-23 | 41 | – | – | 2026-12-23 23:21 |
| USA | 2026-12-23 | 103 | – | 2 | 2026-12-23 23:11 |

## Hari bursa kosong, 14 hari terakhir

- IDX, 2026-12-22: kosong di 1 dari 62 seri
- Australia, 2026-12-22: kosong di 1 dari 69 seri
- Hong Kong, 2026-12-22: kosong di 1 dari 69 seri
- India, 2026-12-22: kosong di 1 dari 70 seri
- Inggris, 2026-12-22: kosong di 1 dari 78 seri
- Jepang, 2026-12-22: kosong di 1 dari 73 seri
- Jerman, 2026-12-22: kosong di 1 dari 68 seri
- Kanada, 2026-12-22: kosong di 68 dari 73 seri
- Singapura, 2026-12-22: kosong di 1 dari 42 seri

## Harga yang diam tanpa tanda (26 minggu di riwayat, 6 minggu sekarang)

- ANTM (IDX): 125 minggu di 2666.93, mulai minggu 2010-05-03
- TPIA (IDX): 74 minggu di 1200, mulai minggu 2006-12-25
- PLS (Australia): 117 minggu di 0.186312, mulai minggu 2008-03-17
- NESTLEIND (India): 158 minggu di 527.05, mulai minggu 2006-12-25

## Kurs rupiah

- Jerman: 19083 rupiah, kurs silangnya 19688 (selisih -3.1%)

## Dividen yang tahun ini belum tercatat

- ITMG (IDX): 2025-11-13, 738
- MEDC (IDX): 2025-11-11, 28.4459
- TPIA (IDX): 2025-11-11, 3.8427
- EMTK (IDX): 2025-11-20, 5
- 1024 (Hong Kong): 2025-09-09, 0.46
- 1288 (Hong Kong): 2025-07-09, 0.137534
- 0762 (Hong Kong): 2025-09-02, 0.31241
- RELIANCE (India): 2025-08-14, 5.5
- BPCL (India): 2025-11-07, 7.5
- ITRK (Inggris): 2025-09-11, 57.3
- DCC (Inggris): 2025-11-20, 69.5
- K71U (Singapura): 2025-10-15, 0.016269
- MRO (Inggris): nominal sebelum 2016-01-28 tampaknya belum disesuaikan

## Laporan keuangan

- 6594 (Jepang): ekuitas 2025 tinggal 12% padahal untung
- BAM (Kanada): jumlah saham 3.8× pada 2025 tanpa stock split
- BBD.B (Kanada): jumlah saham 1.9× pada 2025 tanpa stock split
