
// ====================================================================
// i1 — penyaring koin untuk dipegang 5–10 tahun
//
//  Urutan berpikir halaman ini (dari riset 3 Des 2026):
//   1. SARINGAN  : tanda bahaya yang menggugurkan koin, apa pun skornya.
//   2. DAYA TAHAN: bukti bahwa koin ini masih akan ada (umur, likuiditas, pemakaian berbayar, akses resmi).
//   3. RUANG NAIK: bila bertahan, seberapa besar ruang naiknya (nilai mengalir ke token, valuasi, pertumbuhan).
//   4. AI (hanya saat diklik): mencari berita, memisahkan fakta / analisis / rumor, memberi peluang, menulis syarat gugur.
//  Dua skor sengaja tidak dijumlah. Kriteria yang datanya tidak tersedia tidak diberi nilai (bukan dianggap nol).
//  Semua ambang dan bobot adalah pilihan rancangan dari riset, BUKAN hasil uji balik.
//
//  v1.1 (15 Des 2026) — KECEPATAN, PRESISI, DAN LAB KUANTUM. Saringan, dua skor, putusan aturan, dan semua ambang TIDAK berubah.
//   • Kecepatan: riwayat harga dan data pasar disimpan di browser; halaman tampil dulu dari simpanan lalu disegarkan. Riwayat disegarkan
//     dengan 12 candle terakhir per koin (dulu 1.000), disambung hanya bila candle yang sudah tutup sama persis. Antrean riwayat 4 → 8,
//     stablecoin 2 → 4. Hitungan sendiri hanya ±50 milidetik: yang lama selalu jaringan dan AI, bukan hitungan.
//   • Presisi: nilai-p memakai erfc presisi penuh (dulu galat sampai 1,5e-7); kuantil 95% tidak lagi dibulatkan ke 1,96.
//   • Perbaikan: korelasi per koin dihitung ulang bila harga penutupan terakhir berubah (dulu tetap memakai hitungan lama selama
//     jumlah candle sama, sehingga "Muat ulang" dalam minggu yang sama tidak memperbarui korelasi).
//   • Perbaikan: bila CoinGecko gagal saat "Muat ulang", cadangan CoinPaprika sekarang tetap dicoba (dulu dilewati karena data lama
//     masih ada di memori), dan data yang gagal diperbarui tidak lagi diberi cap waktu "baru saja".
//   • Lab kuantum: SIMULASI estimasi amplitudo dan QAOA, diadu dengan tebakan angka dasar lewat uji maju. Tidak masuk skor.
// ====================================================================
export const APP_VER = 'i2 v1.1';
export const THEMES = ['anggur', 'langit', 'mawar'];
export const TAB_KEYS = ['btc', 'analisa', 'skor', 'dana', 'catatan', 'ai'];
export const DAY = 86400000, YEAR = 365.25 * DAY;
export const CFG = {
    BINANCE: ['https://data-api.binance.vision', 'https://api.binance.com'],     // cermin dulu: tetap jalan di jaringan yang memblokir binance.com
    CG: 'https://api.coingecko.com/api/v3',
    CP: 'https://api.coinpaprika.com/v1',
    LLAMA: 'https://api.llama.fi',
    STABLE: 'https://stablecoins.llama.fi',
    NYFED: 'https://markets.newyorkfed.org',                                    // suku bunga efektif The Fed dan batas targetnya (harian, tanpa kunci)
    GOLDAPI: 'https://api.gold-api.com',                                        // harga emas dan perak saat ini (tanpa kunci)
    FX: 'https://open.er-api.com/v6/latest/USD',
    GH: 'https://api.github.com',
    AI_URL: 'https://api.anthropic.com/v1/messages', AI_MODELS_URL: 'https://api.anthropic.com/v1/models', AI_VER: '2023-06-01', AI_MODEL: 'claude-sonnet-5-5',
    AI_MODES: [['claude-sonnet-5-5', 'Teliti', 'Sonnet 5.5: lebih cermat, lebih mahal'], ['claude-haiku-5-5', 'Hemat', 'Haiku 5.5: kira-kira seperlima biayanya, lebih dangkal']],
    AI_FMT_MODEL: 'claude-haiku-5-5',                                            // langkah 2 riset (merapikan catatan menjadi isian) cukup dengan model termurah
    AI_SEARCH: ['web_search_20250305', 'web_search_20260318'],     // dicoba berurutan bila jenis alat ditolak API
    AI_SEARCH_USES: 3,
    // Batas panjang jawaban. v2.3 memakai 4.000 dan riset selalu terpotong: model sekarang "berpikir" dulu, dan token berpikir ikut dihitung
    // ke batas ini (dokumentasi Claude Sonnet 5.5). Batas hanyalah plafon: yang ditagih tetap token yang benar-benar dipakai.
    AI_TOK: { riset: 16000, rapi: 6000, komentar: 8000, tanya: 8000, kandidat: 16000, makro: 12000 },
    AI_EFFORT: 'medium',                                                        // untuk panggilan dengan pencarian web; bila API menolak isian ini, diulang tanpa isian (tidak ditagih)
    AI_TIMEOUT: 240000,
    PRICE: { fable: [8, 40], opus: [4, 20], sonnet: [2, 10], haiku: [0.1, 0.5] },     // US$ per juta token masuk/keluar (halaman harga Anthropic, 3 Des 2026)
    SEARCH_USD: 0.01, BUDGET_USD: 3,
    // Taksiran biaya per tombol sebelum ada riwayat sendiri. Riset Teliti: dua panggilan nyata pengguna di v2.3 ±US$0,25 masing-masing (5 pencarian);
    // sekarang 3 pencarian. Sisanya dihitung dari tarif di atas. Begitu ada panggilan nyata, rata-rata milik pengguna yang ditampilkan.
    AI_EST: { riset: { sonnet: 0.2, haiku: 0.04 }, rapi: { sonnet: 0.03, haiku: 0.01 }, komentar: { sonnet: 0.04, haiku: 0.01 }, tanya: { sonnet: 0.12, haiku: 0.03 }, kandidat: { sonnet: 0.25, haiku: 0.05 }, makro: { sonnet: 0.25, haiku: 0.05 } },
    MAKRO_MAX_DAYS: 45,                                                          // fakta dari AI yang tanggalnya lebih tua dari ini ditolak
    CACHE_MS: 30 * 60000,              // data pasar dan fee dipakai ulang 30 menit: ini alat jangka panjang, tidak perlu segar tiap detik
    STALE_MS: 7 * 86400000,            // v1.1: simpanan sampai 7 hari ditampilkan dulu (dengan keterangan umurnya) sambil diperbarui di belakang
    HIST_TAIL: 12,                     // v1.1: candle mingguan terakhir yang diambil untuk menyambung riwayat tersimpan
    // --- Saringan (tanda bahaya) ---
    MIN_AGE_Y: 2, YOUNG_Y: 4, BEAR_DD: -0.70, BEAR_BEFORE: Date.UTC(2022, 5, 1),
    MIN_FLOAT: 0.30, MIN_VOL: 1e6, MAX_UNLOCK: 15, DEEP_DD: -0.90, FULL_FLOAT: 0.95,
    // --- Rencana beli ---
    PLAN: { kripto: 3, inti: 65, btc: 70, bulan: 18, satMaks: 2 },
    FC_DUE: 365 * DAY
};
