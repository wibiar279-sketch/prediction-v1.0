// ====================================================================
// i2 — meja kerja investor kripto jangka panjang (5–10 tahun), patokannya Bitcoin.
//
//  Urutan berpikir halaman ini:
//   1. SARINGAN   : tanda bahaya yang menggugurkan koin, apa pun skornya.
//   2. DAYA TAHAN : bukti bahwa koin ini masih akan ada (umur, likuiditas, pemakaian berbayar, akses resmi).
//   3. RUANG NAIK : bila bertahan, seberapa besar ruang naiknya (nilai mengalir ke token, valuasi, pertumbuhan).
//   4. RISIKO     : portofolio dilihat sebagai satu kesatuan (meja risiko): sumbangan risiko, VaR, uji tekanan, kipas ke depan.
//   5. KE DEPAN   : tiap ramalan (kerucut harga, kipas portofolio, lab kuantum, peluang AI) diuji maju dan dinilai di layar.
//  Dua skor sengaja tidak dijumlah. Kriteria yang datanya tidak tersedia tidak diberi nilai (bukan dianggap nol).
//  Semua ambang dan bobot adalah pilihan rancangan dari riset, BUKAN hasil penyetelan. Yang bisa diuji dari harga diuji mundur terpisah (tools/backtest → content/backtest.js) dan hasilnya hanya dilaporkan, tidak dipakai menyetel.
//  Riwayat perubahan: lihat CHANGELOG.md.
// ====================================================================
export const APP_VER = 'i2 v3.5.0';
// Jadwal alur GitHub Actions seperti yang ditulis di halaman. tests/workflows.test.mjs menggagalkan uji bila cron-nya berubah tanpa kalimat ini.
//  late: dua malam pertama (22 dan 23 Des 2026) alurnya baru mulai 6,5–7 jam sesudah jadwalnya.
//  kripto: selain dua jadwal di atas, tiap hari sekali khusus kripto; sumbernya baru mengisi penutupan kemarin beberapa jam sesudah 07.00 WIB.
export const SCHED = { data: 'Senin–Sabtu 18.23 dan Selasa–Sabtu 04.37 WIB', kripto: 'tiap hari 15.37, ditambah Senin–Sabtu 18.23 dan Selasa–Sabtu 04.37 WIB', agent: 'Senin–Jumat 19.41 WIB', late: 'GitHub sering terlambat, bisa sampai sekitar 7 jam' };
export const THEMES = ['anggur', 'langit', 'mawar', 'malam']; // v3.1: tema lama ('gelap', 'terang') tidak dikenal lagi, jadi pilihan lama kembali ke bawaan (Anggur)
export const TAB_KEYS = ['nilai', 'btc', 'analisa', 'skor', 'dana', 'catatan', 'ai'];
export const DAY = 86400000, YEAR = 365.25 * DAY;
export const CFG = {
    BINANCE: ['https://data-api.binance.vision', 'https://api.binance.com'],     // cermin dulu: tetap jalan di jaringan yang memblokir binance.com
    WS_OPEN_MS: 8000,                                                           // WebSocket yang belum terbuka selama ini dianggap gagal (jaringan yang menelan paket tidak pernah mengirim "tutup")
    BINANCE_WS: ['wss://data-stream.binance.vision', 'wss://stream.binance.com:9443'],   // aliran candle langsung; bila keduanya gagal, halaman bertanya ulang lewat REST
    KL_LIMIT: 1000, KL_MAX: 1500,                                               // candle yang diambil per rentang, dan paling banyak yang disimpan di memori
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
    AI_SEARCH: ['web_search_20260318', 'web_search_20250305'],     // yang terbaru dulu (menyaring hasil sebelum dibaca model); yang lama hanya bila API menolak
    AI_FALLBACK_BETA: 'server-side-fallback-2026-07-01',           // model cadangan di sisi server bila permintaan ditolak pengaman (bukan untuk Haiku)
    AI_SEARCH_USES: 3,
    // AI klik di halaman saham dan riset kripto: isinya selengkap catatan agen, jadi jatah pencariannya sama dengan agen (agent/config.json).
    KLIK: { USES: 5, ASK: 2, MAX: 40, LOG: 600, STALE: 30, BASI: 11, BASI_K: 3 },                    // pencarian per riset dan per pertanyaan; catatan dan ramalan yang disimpan; umur catatan (hari) sebelum ditandai; umur data harga (hari; saham, kripto) yang terlalu tua untuk mencatat ramalan
    // Batas panjang jawaban. v2.3 memakai 4.000 dan riset selalu terpotong: model sekarang "berpikir" dulu, dan token berpikir ikut dihitung
    // ke batas ini (dokumentasi Claude Sonnet 5.5). Batas hanyalah plafon: yang ditagih tetap token yang benar-benar dipakai.
    AI_TOK: { riset: 16000, rapi: 6000, komentar: 8000, tanya: 8000, kandidat: 16000, makro: 12000, klik: 16000, rapiklik: 12000 },
    AI_EFFORT_FMT: 'low',                                                       // merapikan catatan menjadi isian: pekerjaan menyalin, tidak perlu berpikir panjang
    AI_EFFORT: 'medium',                                                        // untuk panggilan dengan pencarian web; bila API menolak isian ini, diulang tanpa isian (tidak ditagih)
    AI_TIMEOUT: 300000, AI_IDLE: 90000,                                          // batas total, dan batas diam (aliran tanpa data sama sekali)
    PRICE: { fable: [8, 40], opus: [4, 20], sonnet: [2, 10], haiku: [0.1, 0.5] },     // US$ per juta token masuk/keluar (halaman harga Anthropic, 3 Des 2026)
    // Model lama yang tarifnya lain dari generasi sekarang. Awalan terpanjang yang menang; null = tarif keluarganya di PRICE.
    PRICE_LAMA: { 'haiku-4': [1, 5], 'sonnet-4': [3, 15], 'opus-4': [15, 75], 'opus-4-5': [5, 25], 'opus-4-6': [5, 25], 'opus-4-7': [5, 25], 'opus-4-8': [5, 25], 'opus-5': [5, 25], 'opus-5-5': null, 'opus-5-6': null, 'fable-5': [10, 50], 'fable-5-2': null },
    PRICE_BIG: { haiku: [1e5, 0.5, 2.5] },                                      // [batas token masuk, tarif masuk, tarif keluar] bila satu permintaan melewati batas itu (sama dengan EXTRA di tools/agent/lib.mjs)
    SEARCH_USD: 0.01, BUDGET_USD: 3,
    // Taksiran biaya per tombol sebelum ada riwayat sendiri. Riset Teliti: dua panggilan nyata pengguna di v2.3 ±US$0,25 masing-masing (5 pencarian);
    // sekarang 3 pencarian, dan AI klik 5. Sisanya dihitung dari tarif di atas. Begitu ada panggilan nyata, rata-rata milik pengguna yang ditampilkan.
    AI_EST: { riset: { sonnet: 0.2, haiku: 0.04 }, klik: { sonnet: 0.3, haiku: 0.06 }, rapi: { sonnet: 0.03, haiku: 0.01 }, komentar: { sonnet: 0.04, haiku: 0.01 }, tanya: { sonnet: 0.12, haiku: 0.03 }, kandidat: { sonnet: 0.25, haiku: 0.05 }, makro: { sonnet: 0.25, haiku: 0.05 } },
    MAKRO_MAX_DAYS: 45,                                                          // fakta dari AI yang tanggalnya lebih tua dari ini ditolak
    CACHE_MS: 30 * 60000,              // data pasar dan fee dipakai ulang 30 menit: ini alat jangka panjang, tidak perlu segar tiap detik
    STALE_MS: 7 * 86400000,            // v1.1: simpanan sampai 7 hari ditampilkan dulu (dengan keterangan umurnya) sambil diperbarui di belakang
    HIST_TAIL: 12,                     // v1.1: candle mingguan terakhir yang diambil untuk menyambung riwayat tersimpan
    // --- Saringan (tanda bahaya) ---
    MIN_AGE_Y: 2, YOUNG_Y: 4, BEAR_DD: -0.70, BEAR_BEFORE: Date.UTC(2022, 5, 1),
    MIN_FLOAT: 0.30, MIN_VOL: 1e6, MAX_UNLOCK: 15, DEEP_DD: -0.90, DD_NEAR: 0.02, FULL_FLOAT: 0.95,
    // --- Rencana beli ---
    PLAN: { kripto: 3, inti: 65, btc: 70, bulan: 18, satMaks: 2 },
    FC_DUE: 365 * DAY
};
