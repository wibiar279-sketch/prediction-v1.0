import { CFG } from '../config.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj } from '../core/util.js';

// ====================================================================
// AI (opsional) — Claude API dipanggil langsung dari browser dengan kunci milik pengguna, HANYA saat tombolnya ditekan.
//
//  v2.4 — kenapa riset v2.3 selalu "terpotong", dan apa yang diubah:
//   • Penyebab: batas jawaban 4.000 token, padahal model sekarang berpikir dulu dan token berpikir ikut dihitung ke batas itu
//     (dokumentasi Claude Sonnet 5.5). Ditambah pencarian web dan satu JSON besar, jawabannya berhenti sebelum JSON-nya selesai.
//   • Riset sekarang DUA LANGKAH. Langkah 1: AI mencari di web dan menulis catatan TEKS BIASA (batas 16.000 token). Catatan itu
//     langsung disimpan, jadi yang sudah dibayar tidak hilang walau langkah 2 gagal. Langkah 2: model termurah menyalin catatan
//     itu menjadi isian berskema (tanpa web). Bila langkah 2 gagal, catatannya tetap tampil dan bisa dirapikan lagi dengan murah.
//   • Tidak ada pengulangan berbayar otomatis. Yang diulang sendiri hanya permintaan yang DITOLAK API (status 400/404, tidak ditagih).
//   • Tiap kegagalan dijelaskan tiga hal: apa yang terjadi, apakah ada biaya, dan apa yang bisa dilakukan.
//
//  Penjaga (tetap):
//   • AI tidak mengubah skor, saringan, atau keranjang. Ia hanya MENGUSULKAN isian (ETF, unlock, nilai ke token);
//     usulan baru berlaku setelah pengguna menekan "Pakai usulan ini".
//   • Fakta harus menunjuk nomor sumber dari hasil pencarian AI sendiri; alamat sumber diambil kode dari daftar itu, bukan dari tulisan AI,
//     jadi AI tidak bisa mengarang alamat. Fakta tanpa nomor sumber dipindah ke "tidak terverifikasi".
//   • Harga dan nilai pasar yang disebut AI dibandingkan dengan data API; selisih di atas 10% ditandai.
//   • Tiga peluang disimpan, lalu dinilai sendiri oleh halaman ini setelah jatuh tempo (skor Brier).
//   • Isi halaman web diperlakukan sebagai data: AI diperintah mengabaikan instruksi di dalamnya, dan semua keluarannya
//     di-escape sebelum ditampilkan.
//   • Yang dikirim ke AI: angka pasar koin, catatan tesis, dan isian pengguna untuk koin itu. Jumlah dana pengguna tidak dikirim.
//   • "Komentar AI" (tanpa web): hanya boleh setuju atau lebih hati-hati, dan tiap poin harus merujuk kunci data yang dikirim.
// ====================================================================
export const aiBud = { month: '', usd: 0, calls: 0, avg: {} };
const monthKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
export const famOf = (model) => { const m = /^claude-([a-z]+)/.exec(String(model || '')); return m ? m[1] : ''; };
export const usdS = (x) => (fin(x) ? 'US$' + nf(x, x > 0 && x < 0.095 ? 3 : 2) : '–');
export function aiBudLoad() {
    const b = lsGet(LS.bud, null), now = monthKey(Date.now());
    aiBud.month = now; aiBud.usd = 0; aiBud.calls = 0; aiBud.avg = {};
    if (!isObj(b)) return;
    if (b.month === now) { aiBud.usd = Math.max(0, Number(b.usd) || 0); aiBud.calls = Math.max(0, Number(b.calls) || 0); }
    if (isObj(b.avg)) Object.keys(b.avg).slice(0, 40).forEach((k) => { const a = b.avg[k]; if (/^[a-z]+:[a-z]+(?:-\d+)*$/.test(k) && isObj(a) && fin(a.n) && a.n > 0 && fin(a.usd) && a.usd > 0 && a.usd < 50) aiBud.avg[k] = { n: Math.min(50, Math.round(a.n)), usd: a.usd }; });
}
const lamaOf = (model) => { const id = String(model || '').replace(/^claude-/, ''); return Object.keys(CFG.PRICE_LAMA).filter((k) => id === k || id.startsWith(k + '-')).sort((a, b) => b.length - a.length)[0]; };
// Golongan tarif: nama keluarganya, atau nama generasi lamanya bila tarifnya lain. Rata-rata biaya dicatat per golongan, supaya biaya Haiku 4.5 (sepuluh
//  kali Haiku 5.5) tidak menjadi taksiran untuk Haiku 5.5.
export const golOf = (model) => { const k = lamaOf(model); return k && CFG.PRICE_LAMA[k] ? k : famOf(model); };
// Tarif sebuah model: { p: [masuk, keluar], big } atau null bila keluarganya tidak dikenal. Nama bertanggal ("claude-haiku-4-5-20251001") ikut dikenali.
export function tarifOf(model) {
    const fam = famOf(model), lama = lamaOf(model);
    if (lama && CFG.PRICE_LAMA[lama]) return { p: CFG.PRICE_LAMA[lama], big: null };
    return CFG.PRICE[fam] ? { p: CFG.PRICE[fam], big: CFG.PRICE_BIG[fam] } : null;
}
export function aiCostOf(model, usage) {
    const t = tarifOf(model), dasar = t && t.p, big = t && t.big;
    if (!dasar || !isObj(usage)) return null;
    const n = (x) => Number(x) || 0, st = usage.server_tool_use, masuk = n(usage.input_tokens) + n(usage.cache_creation_input_tokens) + n(usage.cache_read_input_tokens);
    const p = big && masuk > big[0] ? [big[1], big[2]] : dasar;                    // jenjang dihitung dari SELURUH token masuk, termasuk simpanan
    // Token simpanan (cache): menulis 1,25× tarif masuk, membaca 0,1×. Halaman ini tidak memakai cache, tetapi hitungannya tetap benar bila API melaporkannya.
    const c = (n(usage.input_tokens) + 1.25 * n(usage.cache_creation_input_tokens) + 0.1 * n(usage.cache_read_input_tokens)) * p[0] / 1e6 + n(usage.output_tokens) * p[1] / 1e6 + n(st && st.web_search_requests) * CFG.SEARCH_USD;
    // Model cadangan mengambil alih: angka teratas hanya milik model yang akhirnya menjawab. Percobaan sebelumnya yang sempat menghasilkan keluaran
    //  ditambahkan menurut tarif modelnya sendiri; pencarian sudah terhitung di atas.
    const it = Array.isArray(usage.iterations) ? usage.iterations.filter(isObj) : [];
    if (!it.some((x) => x.type === 'fallback_message')) return c;
    return c + it.filter((x) => x.type !== 'fallback_message' && n(x.output_tokens) > 0).reduce((a, x) => a + (aiCostOf(x.model || model, { input_tokens: x.input_tokens, output_tokens: x.output_tokens, cache_creation_input_tokens: x.cache_creation_input_tokens, cache_read_input_tokens: x.cache_read_input_tokens }) || 0), 0);
}
// Ketiga halaman, dan beberapa tab sekaligus, memakai satu hitungan belanja. Sebelum memeriksa batas dan sebelum menambah, angka tab lain ikut dibaca;
//  yang lebih besar menang, jadi penyimpanan yang kosong atau diblokir tidak pernah mengembalikan hitungannya ke nol. Pergantian bulan juga ditangani di
//  sini, supaya tab yang dibiarkan terbuka melewati tanggal 1 tidak menampilkan belanja bulan lalu.
export function aiBudSync() {
    if (aiBud.month !== monthKey(Date.now())) { aiBud.month = monthKey(Date.now()); aiBud.usd = 0; aiBud.calls = 0; }
    const b = lsGet(LS.bud, null);
    if (!isObj(b) || b.month !== aiBud.month) return;
    aiBud.usd = Math.max(aiBud.usd, Number(b.usd) || 0); aiBud.calls = Math.max(aiBud.calls, Number(b.calls) || 0);
}
export function aiBudAdd(model, usage) {
    aiBudSync();
    const c = aiCostOf(model, usage);
    aiBud.calls++; if (c != null) aiBud.usd += c;
    lsSet(LS.bud, aiBud);
    return c;
}
// Rata-rata biaya NYATA per jenis tombol dan golongan tarif, dari panggilan pengguna sendiri. Dipakai untuk taksiran di tombol.
export function aiAvgAdd(kind, model, cost) {
    if (!kind || !fin(cost) || !(cost > 0)) return;
    const k = kind + ':' + golOf(model), a = aiBud.avg[k] || { n: 0, usd: 0 };
    a.n = Math.min(50, a.n + 1); a.usd += (cost - a.usd) / a.n; aiBud.avg[k] = a; lsSet(LS.bud, aiBud);
}
const CARI = { riset: CFG.AI_SEARCH_USES, kandidat: CFG.AI_SEARCH_USES, klik: CFG.KLIK.USES, tanya: 2, makro: 4 };      // pencarian terbanyak per tombol
function aiEst(kind, model) {
    const md = model || S.cfg.model || CFG.AI_MODEL, f = famOf(md), g = golOf(md), a = aiBud.avg[kind + ':' + g], e = CFG.AI_EST[kind];
    if (a && a.n) return { usd: a.usd, n: a.n };
    if (!e || !fin(e[f])) return { usd: null, n: 0 };
    // Generasi lama: bagian pencariannya sama, bagian tokennya sebanding dengan tarif keluarannya.
    const cari = Math.min(e[f] * 0.9, (CARI[kind] || 0) * CFG.SEARCH_USD);
    return { usd: g === f ? e[f] : cari + (e[f] - cari) * CFG.PRICE_LAMA[g][1] / CFG.PRICE[f][1], n: 0 };
}
// Teks taksiran untuk tombol. Riset = langkah 1 (model pilihan) + langkah 2 (model perapi).
export function aiEstOf(kind) {
    const fmt = S.noFmt ? null : CFG.AI_FMT_MODEL, a = aiEst(kind, kind === 'rapi' ? fmt : null), b = ['riset', 'klik', 'kandidat', 'makro'].includes(kind) ? aiEst('rapi', fmt) : { usd: 0, n: 1 };
    return { usd: a.usd == null || b.usd == null ? null : a.usd + b.usd, n: a.n };
}
export const aiEstShort = (kind) => { const e = aiEstOf(kind); return e.usd == null ? 'biaya belum bisa ditaksir' : '±' + usdS(e.usd); };              // untuk tombol
export const aiEstNote = (kind) => { const e = aiEstOf(kind); return e.usd == null ? (tarifOf(S.cfg.model || CFG.AI_MODEL) ? 'belum ada taksiran untuk model ini; biayanya tetap dihitung sesudah dipakai' : 'tarif model ini tidak dikenal halaman, jadi biayanya tidak dihitung') : e.n ? 'rata-rata ' + e.n + ' panggilan Anda' : 'taksiran'; };
export const aiEstTxt = (kind) => { const e = aiEstOf(kind); return e.usd == null ? 'biaya belum bisa ditaksir untuk model ini' : aiEstShort(kind) + ' (' + aiEstNote(kind) + ')'; };
export const aiCap = () => (S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD);
export function aiBudOk() { aiBudSync(); return aiBud.usd < aiCap(); }
export const aiLeft = () => { aiBudSync(); return Math.max(0, aiCap() - aiBud.usd); };
