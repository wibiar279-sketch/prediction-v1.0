# Hasil robot QC data

Ditulis otomatis tiap kali data berubah (`tools/qc/data.mjs`); jangan disunting. Data terbaru di sini diambil 2026-12-29 16:46 UTC.

**10 lulus, 4 catatan, 0 awas, 0 gagal.** “Catatan” = wajar, tetapi hanya manusia yang bisa memastikan. “Awas” = tidak wajar, halaman tetap terbit. “Gagal” = alur ditandai gagal.

| Pemeriksaan | Hasil | Keterangan |
|---|---|---|
| Umur data | 🟢 lulus | penutupan paling tua 5 hari (Australia) |
| Indeks dan sahamnya sampai hari yang sama | 🟢 lulus | semua seri mengikuti indeksnya |
| Hari bursa kosong, 14 hari terakhir | 🔵 catatan | 2 hari tanpa penutupan di satu pasar; cocokkan dengan kalender libur bursanya |
| Kelengkapan daftar | 🟢 lulus | 726 saham dan koin di 11 pasar |
| Bentuk tiap seri | 🟢 lulus | 737 seri cocok dengan ringkasannya |
| Harga yang diam tanpa tanda (26 minggu di riwayat, 6 minggu sekarang) | 🟢 lulus | tidak ada |
| Lompatan harga yang belum bertanda | 🟢 lulus | semua lompatan sudah bertanda |
| Gerak sehari yang besar, 10 hari bursa terakhir | 🟢 lulus | tidak ada |
| Kurs rupiah | 🟢 lulus | 7 kurs cocok dengan kurs silangnya |
| Dividen yang belum tercatat atau melompat | 🔵 catatan | 9 dari 669 pembagi dividen belum mengulang pembagian tahun lalu, 12 melompat lebih dari dua kali; pastikan di pengumuman emiten. 10 pembagian dalam setahun terakhir bertanda khusus |
| Laporan keuangan | 🔵 catatan | 0 pasar tua, 0 pasar tidak lengkap atau salah satuan, 0 ekuitas janggal, 1 jumlah saham melompat (PER dan PBV-nya dikosongkan) |
| Catatan agen riset | 🔵 catatan | agen belum menyala (secret ANTHROPIC_API_KEY belum dipasang) |
| Isi halaman sama dengan datanya | 🟢 lulus | 11 pasar terbaca balik dari dist/ |
| Kunci atau rahasia yang terselip | 🟢 lulus | 24 berkas bersih |

## Tiap pasar

| Pasar | Penutupan terakhir | Seri | Gagal diambil | Bertanda mutu | Diambil (UTC) |
|---|---|---|---|---|---|
| IDX | 2026-12-28 | 61 | – | 8 | 2026-12-29 04:02 |
| Australia | 2026-12-24 | 68 | – | 1 | 2026-12-29 03:59 |
| Hong Kong | 2026-12-28 | 68 | – | 1 | 2026-12-29 04:01 |
| India | 2026-12-28 | 69 | – | 4 | 2026-12-29 04:02 |
| Inggris | 2026-12-24 | 77 | – | 1 | 2026-12-29 04:01 |
| Jepang | 2026-12-28 | 72 | – | – | 2026-12-29 04:03 |
| Jerman | 2026-12-28 | 67 | – | – | 2026-12-29 04:00 |
| Kanada | 2026-12-24 | 72 | – | – | 2026-12-29 03:59 |
| Kripto | 2026-12-28 | 28 | – | 2 | 2026-12-29 16:46 |
| Singapura | 2026-12-28 | 41 | – | – | 2026-12-29 04:04 |
| USA | 2026-12-28 | 103 | – | 2 | 2026-12-29 04:05 |

## Hari bursa kosong, 14 hari terakhir

- IDX, 2026-12-24: tidak ada di seri mana pun, padahal 8 dari 9 pasar lain buka; libur bursa, atau hilang di sumbernya
- Jerman, 2026-12-24: tidak ada di seri mana pun, padahal 8 dari 9 pasar lain buka; libur bursa, atau hilang di sumbernya

## Dividen yang belum tercatat atau melompat

- TPIA (IDX): 2025-11-11, 3.8427
- EMTK (IDX): 2025-11-20, 5
- 1024 (Hong Kong): 2025-09-09, 0.46
- 1288 (Hong Kong): 2025-07-09, 0.137534
- 0762 (Hong Kong): 2025-09-02, 0.31241
- BPCL (India): 2025-11-07, 7.5
- ITRK (Inggris): 2025-09-11, 57.3
- DCC (Inggris): 2025-11-20, 69.5
- K71U (Singapura): 2025-10-15, 0.016269
- AADI (IDX): jumlah rutin 12 bulan 3.1× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- NCKL (IDX): jumlah rutin 12 bulan 2.4× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- JPFA (IDX): jumlah rutin 12 bulan 3.3× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 5108 (Jepang): jumlah rutin 12 bulan 2.0× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 4578 (Jepang): jumlah rutin 12 bulan 2.4× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 6326 (Jepang): jumlah rutin 12 bulan 2.0× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 2914 (Jepang): jumlah rutin 12 bulan 2.6× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 4452 (Jepang): jumlah rutin 12 bulan 2.0× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 4911 (Jepang): jumlah rutin 12 bulan 2.5× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- 1605 (Jepang): jumlah rutin 12 bulan 2.1× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- AJBU (Singapura): jumlah rutin 12 bulan 2.2× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- GE (USA): jumlah rutin 12 bulan 2.1× tahun sebelumnya; ada dividen khusus yang tidak bertanda?
- MRO (Inggris): nominal sebelum 2016-01-28 tampaknya belum disesuaikan

## Laporan keuangan

- BBD.B (Kanada): jumlah saham 1.9× pada 2025 tanpa stock split
