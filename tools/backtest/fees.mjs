// Bagian uji mundur yang memakai fee, pendapatan, dan stablecoin (riwayat harian DefiLlama, diunduh oleh fetch.mjs --llama).
// Fungsi-fungsi di sini murni; hanya feeTests() yang membaca berkas.
//
// Yang BISA diuji dari data ini: mata rantai "pakai" (besar fee), "tumbuh" (arah fee; stablecoin di jaringannya), dan separuh dari
// "sampai" (pendapatan protokol nol atau tidak). Yang TIDAK bisa: "harga dibanding pendapatan" dan "encer", karena keduanya butuh
// jumlah koin beredar pada tanggal itu, dan catatan itu tidak ada. Jadi uji "mata rantai terlemah" di bawah hanya memakai tiga dari
// lima mata rantai, dan ditulis begitu di hasilnya.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { rngOf } from '../../src/js/core/rng.js';
import { HORIZONS, bucketsOf, icByCohort, summarize, verdictOf } from './lib.mjs';

const DAY = 864e5, fin = Number.isFinite, r3 = (v) => (fin(v) ? Math.round(v * 1000) / 1000 : null);
export const FEE_KUAT = 1e8, FEE_SEDANG = 5e6, TREN_KUAT = 1, TREN_SEDANG = 0.7, STAB_KUAT = 0.2;       // ambang yang sama dengan domain/valuecase.js
const MIN_HIST = 335 * DAY;                                         // fee setahun baru dihitung bila riwayatnya memang hampir setahun penuh

// ---------- KLAIM (ditulis sebelum datanya dianalisis) ----------
// Jangka 104 minggu, bukan 156: riwayat fee kebanyakan protokol baru mulai 2020–2021, jadi jangka 3 tahun hanya menyisakan terlalu sedikit tanggal.
// minN = jumlah koin terkecil per tanggal supaya tanggal itu dihitung (lebih kecil dari uji harga karena koin ber-fee memang lebih sedikit).
export const FEE_CLAIMS = [
    { k: 'fee', bagian: 'Daya tahan', label: 'Ada yang membayar untuk memakainya (fee)', poin: 15, feat: 'logFee', target: 'mati', sign: -1, h: 104, minN: 15, klaim: 'Koin yang feenya besar lebih jarang mati.' },
    { k: 'pakai', bagian: 'Rantai nilai', label: 'Mata rantai "ada yang membayar"', poin: null, feat: 'logFee', target: 'x', sign: 1, h: 104, minN: 15, klaim: 'Koin yang feenya besar memberi hasil lebih baik dibanding Bitcoin.' },
    { k: 'tumbuh', bagian: 'Rantai nilai', label: 'Mata rantai "pemakaian bertambah"', poin: null, feat: 'tren', target: 'x', sign: 1, h: 52, minN: 15, klaim: 'Koin yang feenya sedang naik memberi hasil lebih baik setahun ke depan.' },
    { k: 'revNol', bagian: 'Rantai nilai', label: 'Mata rantai "bayaran sampai": pendapatan nol', poin: null, feat: 'revNol', target: 'x', sign: -1, h: 104, minN: 15, klaim: 'Protokol yang feenya ada tetapi pendapatannya nol memberi hasil lebih buruk.' },
    { k: 'stab', bagian: 'Dulu Ruang naik 10 poin; dicabut di v2.3', label: 'Stablecoin di jaringannya bertambah', poin: null, feat: 'stabYoy', target: 'x', sign: 1, h: 52, minN: 8, klaim: 'Jaringan yang stablecoinnya bertambah memberi hasil lebih baik setahun ke depan.' },
    { k: 'rantai', bagian: 'Rantai nilai', label: 'Putusan mengikuti mata rantai terlemah', poin: null, feat: 'rantaiMin', target: 'x', sign: 1, h: 104, minN: 15, klaim: 'Makin kuat mata rantai terlemahnya, makin baik hasilnya dibanding Bitcoin.' }
];
const FEE_GROUPS = {
    lvPakai: [['fee di bawah US$5 juta setahun (lemah)', (v) => v === 0], ['US$5–100 juta (sedang)', (v) => v === 1], ['US$100 juta atau lebih (kuat)', (v) => v === 2]],
    lvTumbuh: [['fee menyusut (di bawah 0,7× laju setahun)', (v) => v === 0], ['bertahan (0,7–1×)', (v) => v === 1], ['bertambah (1× atau lebih)', (v) => v === 2]],
    revNol: [['pendapatan protokol ada', (v) => v === 0], ['pendapatan nol', (v) => v === 1]],
    rantaiMin: [['mata rantai terlemah: lemah', (v) => v === 0], ['sedang', (v) => v === 1], ['kuat', (v) => v === 2]]
};

// ---------- PEMETAAN: protokol/rantai DefiLlama → kode koin ----------
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Rantai yang tidak ada di daftar /v2/chains (tidak punya TVL) tetapi punya data fee.
const CHAIN_ALIAS = { opbnb: 'BNB', polkadot: 'DOT', kusama: 'KSM', celestia: 'TIA', arweave: 'AR', skale: 'SKL', monero: 'XMR', akash: 'AKT' };
// Kode rantai di DefiLlama yang di Binance sudah berganti (deret Binance-nya memakai kode baru).
const CHAIN_NOW = { FTM: 'S', MATIC: 'POL', EOS: 'A', KLAY: 'KAIA' };
// Kode yang SAMA tetapi proyeknya LAIN (diperiksa satu per satu terhadap daftar Binance): dibuang, bukan ditebak.
//   XAI = SideShift (di Binance: Xai), ALPHA = AlphaFi (Stella), SLP = Sudo (Smooth Love Potion), STORM = Storm Trade (StormX), MASK = Nullmask (Mask Network),
//   ADX = Adrena (AdEx), LIT = Lighter (Litentry), OMNI/ALT/LUNA/FUN/RE/GENIUS/AVNT = tidak bisa dipastikan sama. BONK: fee bonk.fun bukan fee token BONK.
export const SYMBOL_DROP = new Set(['XAI', 'ALPHA', 'SLP', 'STORM', 'MASK', 'ADX', 'LIT', 'OMNI', 'ALT', 'LUNA', 'FUN', 'RE', 'GENIUS', 'AVNT', 'BONK']);
// Kode dipakai dua keluarga dan yang feenya terbesar BUKAN yang terdaftar di Binance.
// Rantai samping yang memakai koin rantai lain: stablecoin di sana bukan stablecoin "di jaringan" koin itu.
const STAB_BUKAN_INDUK = new Set(['smartBCH', 'XRPL EVM', 'OntologyEVM', 'IOTA EVM', 'Oasis Sapphire', 'Hydra Chain', 'Somnia Tokyo']);
export const SYMBOL_PICK = { TREE: 'treehouse-protocol' };
const addInto = (map, series) => { (series || []).forEach(([t, v]) => { if (fin(v) && v > 0) map.set(t, (map.get(t) || 0) + v); }); };
const toSeries = (map) => [...map.entries()].sort((a, b) => a[0] - b[0]);
/**
 * Menyatukan fee harian per kode koin.
 *  - Rantai (Ethereum, Solana, …): hanya fee jaringannya sendiri; protokol lain yang kebetulan memakai kode yang sama diabaikan.
 *  - Protokol: semua versi dalam satu keluarga (induk yang sama) dijumlah. Bila satu kode dipakai beberapa keluarga yang tidak
 *    berkaitan, hanya keluarga dengan fee terbesar yang dipakai dan sisanya dicatat di `tabrakan` (tidak ditebak).
 */
export function tokenSeries({ protocols, overview, chains, load }) {
    const symOfSlug = new Map(protocols.map((p) => [p.slug, p])), chainSym = new Map(chains.filter((c) => c.symbol).map((c) => [norm(c.name), c.symbol.toUpperCase()]));
    const out = new Map(), fam = new Map(), tabrakan = [];
    overview.forEach((o) => {
        if (o.protocolType === 'chain') {                              // beberapa rantai bisa membayar fee dengan koin yang sama (BSC dan opBNB; Fantom dan Sonic): dijumlah
            const raw = chainSym.get(norm(o.name)) || CHAIN_ALIAS[norm(o.name)], sym = raw ? CHAIN_NOW[raw] || raw : null; if (!sym || sym === '-') return;
            if (!out.has(sym)) out.set(sym, { jenis: 'rantai', sumber: [], slugs: [] }); out.get(sym).sumber.push(o.slug); out.get(sym).slugs.push(o.slug); return;
        }
        const p = symOfSlug.get(o.slug), sym = p && p.symbol && p.symbol !== '-' ? p.symbol.toUpperCase() : null; if (!sym || SYMBOL_DROP.has(sym)) return;
        const key = o.parent || (p && p.parent) || o.slug; if (!fam.has(sym)) fam.set(sym, new Map());
        const f = fam.get(sym); if (!f.has(key)) f.set(key, { key, slugs: [], total: 0 }); const g = f.get(key); g.slugs.push(o.slug); g.total += o.totalAllTime || 0;
    });
    fam.forEach((f, sym) => {
        if (out.has(sym)) return;                                       // kode itu milik sebuah rantai
        const list = [...f.values()].sort((a, b) => (b.key === SYMBOL_PICK[sym]) - (a.key === SYMBOL_PICK[sym]) || b.total - a.total); if (list.length > 1) tabrakan.push([sym, list.map((g) => g.key)]);
        out.set(sym, { jenis: 'protokol', sumber: [list[0].key], slugs: list[0].slugs });
    });
    out.forEach((v) => { const F = new Map(), R = new Map(); let adaRev = false; v.slugs.forEach((s) => { const j = load(s); if (!j) return; addInto(F, j.fees); if (j.rev) { adaRev = true; addInto(R, j.rev); } }); v.fees = toSeries(F); v.rev = adaRev ? toSeries(R) : null; delete v.slugs; });
    [...out.keys()].forEach((k) => { if (!out.get(k).fees.length) out.delete(k); });
    return { tokens: out, tabrakan };
}

// ---------- CIRI PADA TANGGAL T (hanya hari yang sudah selesai sebelum T) ----------
const sumBetween = (s, a, b) => { let x = 0; for (let i = 0; i < s.length; i++) { const t = s[i][0]; if (t >= a && t + DAY <= b) x += s[i][1]; } return x; };
const levelAt = (s, T) => { let v = null; for (let i = 0; i < s.length && s[i][0] + DAY <= T; i++) v = s[i][1]; return v; };
export function feeFeaturesAt(tok, T, stab) {
    const f = {};
    if (tok && tok.fees.length && tok.fees[0][0] <= T - MIN_HIST) {
        const f365 = sumBetween(tok.fees, T - 365 * DAY, T), f30 = sumBetween(tok.fees, T - 30 * DAY, T);
        if (f365 > 0) {
            f.fee365 = f365; f.logFee = Math.log10(f365); f.tren = f30 * 12 / f365;
            f.lvPakai = f365 >= FEE_KUAT ? 2 : f365 >= FEE_SEDANG ? 1 : 0; f.lvTumbuh = f.tren >= TREN_KUAT ? 2 : f.tren >= TREN_SEDANG ? 1 : 0;
            if (tok.rev) { const r365 = sumBetween(tok.rev, T - 365 * DAY, T); f.revNol = r365 > 0 ? 0 : 1; f.revShare = r365 / f365; }
            // Tiga mata rantai yang bisa dihitung. "Sampai" hanya punya dua tingkat dari data (ada pendapatan = sedang, nol = putus).
            const lv = [f.lvPakai, f.lvTumbuh]; if (f.revNol != null) lv.push(f.revNol ? 0 : 1);
            f.rantaiMin = Math.min(...lv); f.rantaiRata = lv.reduce((a, b) => a + b, 0) / lv.length;
        }
    }
    if (stab && stab.length) { const now = levelAt(stab, T), then = levelAt(stab, T - 365 * DAY); if (fin(now) && fin(then) && then >= 1e7) { f.stabYoy = now / then - 1; f.lvStab = f.stabYoy >= STAB_KUAT ? 2 : f.stabYoy >= 0 ? 1 : 0; } }
    return f;
}

// Selisih IC dua ciri pada tanggal yang sama (a − b), dengan acak-ulang per tahun yang sama seperti summarize().
export function icDiff(rows, a, b, target, h, minN, seed = 7, reps = 4000) {
    const A = new Map(icByCohort(rows, a, target, h, minN).map((g) => [g.cohort, g])), d = [];
    icByCohort(rows, b, target, h, minN).forEach((g) => { const q = A.get(g.cohort); if (q) d.push({ year: g.year, v: q.ic - g.ic }); });
    if (!d.length) return null;
    const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length, years = [...new Set(d.map((g) => g.year))], rnd = rngOf(seed), boot = [];
    for (let i = 0; i < reps; i++) { const pick = []; for (let k = 0; k < years.length; k++) { const y = years[Math.floor(rnd() * years.length)]; d.forEach((g) => { if (g.year === y) pick.push(g.v); }); } boot.push(mean(pick)); }
    boot.sort((x, y) => x - y);
    return { mean: mean(d.map((g) => g.v)), lo: boot[Math.floor(0.05 * reps)], hi: boot[Math.ceil(0.95 * reps) - 1], cohorts: d.length, years: years.length, pos: d.filter((g) => g.v > 0).length };
}

const sizeOf = (ic) => { const a = Math.abs(ic); return a < 0.05 ? 'sangat kecil' : a < 0.1 ? 'kecil' : a < 0.2 ? 'sedang' : 'besar'; };
/** rows = panel harga (lib.buildPanel). Mengembalikan baris yang sama dengan ciri fee ditambahkan, lalu hasil ujinya. */
export function analyseFees(rows, tokens, stabOf) {
    const rows2 = rows.map((r) => Object.assign({}, r, { f: Object.assign({}, r.f, feeFeaturesAt(tokens.get(r.sym), r.t, stabOf(r.sym))) }));
    const uji = FEE_CLAIMS.map((c) => { const ics = icByCohort(rows2, c.feat, c.target, c.h, c.minN), s = summarize(ics); return Object.assign({}, c, s ? { mean: r3(s.mean), lo: r3(s.lo), hi: r3(s.hi), tanggal: s.cohorts, tahun: s.years, searah: c.sign > 0 ? s.pos : s.cohorts - s.pos, n: s.n } : {}, { putusan: verdictOf(s, c.sign), kekuatan: s ? sizeOf(s.mean) : null, peka: null }); });
    // Mata rantai terlemah vs rata-rata: klaim halaman adalah "terlemah lebih tajam". Didukung hanya bila selisih IC-nya positif dan selangnya tidak memuat nol.
    const d = icDiff(rows2, 'rantaiMin', 'rantaiRata', 'x', 104, 15), sMin = summarize(icByCohort(rows2, 'rantaiMin', 'x', 104, 15)), sRata = summarize(icByCohort(rows2, 'rantaiRata', 'x', 104, 15));
    const banding = d && sMin && sRata ? { terlemah: r3(sMin.mean), rata: r3(sRata.mean), selisih: r3(d.mean), lo: r3(d.lo), hi: r3(d.hi), tanggal: d.cohorts, tahun: d.years, lebihTajam: d.pos, putusan: d.years < 3 ? 'data kurang' : d.lo > 0 ? 'didukung' : d.hi < 0 ? 'terbantah' : 'belum terbukti' } : null;
    const rr = (o) => { const q = {}; Object.keys(o).forEach((k) => { q[k] = typeof o[k] === 'number' && !Number.isInteger(o[k]) ? r3(o[k]) : o[k]; }); return q; };
    const kelompok = {}; Object.keys(FEE_GROUPS).forEach((f) => { kelompok[f] = bucketsOf(rows2, f, FEE_GROUPS[f], f === 'lvTumbuh' ? 52 : 104, 15, 4).map(rr); });
    const semua = []; ['logFee', 'tren', 'revNol', 'revShare', 'stabYoy', 'rantaiMin', 'rantaiRata'].forEach((f) => ['mati', 'x'].forEach((t) => HORIZONS.forEach((h) => { const s = summarize(icByCohort(rows2, f, t, h, f === 'stabYoy' ? 8 : 15)); if (s) semua.push([f, t, h, r3(s.mean), r3(s.lo), r3(s.hi), s.cohorts]); })));
    const cov = new Map(); rows2.forEach((r) => { if (fin(r.f.logFee)) cov.set(r.cohort, (cov.get(r.cohort) || 0) + 1); });
    return { uji, banding, kelompok, semua, cakupan: [...cov.entries()], koin: new Set(rows2.filter((r) => fin(r.f.logFee)).map((r) => r.sym)).size, koinStab: new Set(rows2.filter((r) => fin(r.f.stabYoy)).map((r) => r.sym)).size };
}

export async function feeTests(CACHE, rows, universe) {
    const dir = path.join(CACHE, 'llama'), J = async (f) => JSON.parse(await readFile(path.join(dir, f), 'utf8'));
    if (!existsSync(path.join(dir, 'fees-overview.json')) || !existsSync(path.join(dir, 'chains.json'))) return null;
    const protocols = await J('protocols.json'), overview = await J('fees-overview.json'), chains = await J('chains.json'), cache = new Map();
    for (const o of overview) { const f = path.join(dir, 'fees', o.slug + '.json'); if (existsSync(f)) cache.set(o.slug, JSON.parse(await readFile(f, 'utf8'))); }
    const { tokens, tabrakan } = tokenSeries({ protocols, overview, chains, load: (s) => cache.get(s) || null });
    [...tokens.keys()].forEach((k) => { if (!universe.has(k)) tokens.delete(k); });
    // Stablecoin per rantai → kode koin rantai itu.
    const stab = new Map(), chainSym = new Map(chains.filter((c) => c.symbol).map((c) => [norm(c.name), c.symbol.toUpperCase()]));
    const besar = existsSync(path.join(dir, 'stablechains.json')) ? new Map((await J('stablechains.json')).map((c) => [c.name, c.usd || 0])) : new Map();
    for (const c of [...chains].sort((a, b) => (besar.get(b.name) || 0) - (besar.get(a.name) || 0))) { const f = path.join(dir, 'stable', c.name.replace(/[^\w.-]+/g, '_') + '.json'), raw = chainSym.get(norm(c.name)) || CHAIN_ALIAS[norm(c.name)], sym = raw ? CHAIN_NOW[raw] || raw : null; if (sym && universe.has(sym) && !STAB_BUKAN_INDUK.has(c.name) && existsSync(f) && !stab.has(sym)) stab.set(sym, JSON.parse(await readFile(f, 'utf8')).filter((r) => fin(r[1]))); }
    const A = analyseFees(rows, tokens, (s) => stab.get(s) || null);
    A.pemetaan = { koin: [...tokens.entries()].map(([s, v]) => [s, v.jenis, v.sumber[0]]), tabrakan: tabrakan.filter((t) => universe.has(t[0])), stablecoin: [...stab.keys()] };
    return A;
}
