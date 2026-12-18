// Uji mundur skor: fungsi murni (tanpa jaringan, tanpa berkas), supaya bisa diuji dengan data buatan.
//
// Tiga hal yang dijaga di sini:
//   1. TIDAK MENGINTIP: ciri pada tanggal T hanya memakai candle yang sudah tutup sebelum T.
//   2. TIDAK HANYA YANG SELAMAT: semesta = semua pasangan USDT yang pernah ada di Binance. Koin yang dihapus setelah
//      harganya runtuh dihitung mati; yang dihapus tanpa runtuh (ganti simbol, digabung) dianggap "hilang dari data",
//      tidak dihitung mati dan tidak dihitung hidup.
//   3. ATURAN PUTUSAN DITULIS DI MUKA (verdictOf), sebelum hasilnya dilihat.
import { CFG, DAY } from '../../src/js/config.js';
import { rngOf } from '../../src/js/core/rng.js';
import { wilson } from '../../src/js/domain/forecast.js';
import { median, pearson, ranksOf } from '../../src/js/domain/stats.js';

export const WEEK = 7 * DAY, YEAR = 365.25 * DAY, HORIZONS = [52, 104, 156];
const fin = Number.isFinite;

// ---------- semesta ----------
const NOT_COIN = new Set(['USDC', 'BUSD', 'TUSD', 'DAI', 'FDUSD', 'USDP', 'PAX', 'USDS', 'USDSB', 'SUSD', 'UST', 'USTC', 'EUR', 'GBP', 'AUD', 'EURI', 'AEUR', 'USD1', 'XUSD', 'BFUSD', 'USDE', 'PYUSD', 'RLUSD', 'EURC', 'VAI', 'PAXG', 'XAUT', 'RWUSD', 'WBTC', 'WBETH', 'BETH', 'BNSOL', 'BKRW', 'BVND', 'IDRT', 'BIDR', 'NGN', 'RUB', 'TRY', 'UAH', 'BRL', 'ZAR', 'JPY', 'ARS', 'MXN', 'COP', 'CZK', 'PLN', 'RON']);
// 1 koin lama = k koin baru. Disambung hanya bila harganya memang bersambung (lihat chainOk); kalau tidak, dibiarkan terpisah.
export const RENAMES = [['BCC', 'BCHABC', 1], ['BCHABC', 'BCH', 1], ['MATIC', 'POL', 1], ['FTM', 'S', 1], ['RNDR', 'RENDER', 1], ['EOS', 'A', 1], ['ERD', 'EGLD', 0.001], ['LEND', 'AAVE', 0.01], ['VEN', 'VET', 100],
    ['STRAT', 'STRAX', 10], ['XZC', 'FIRO', 1], ['TOMO', 'VIC', 1], ['KLAY', 'KAIA', 1], ['NPXS', 'PUNDIX', 0.001], ['BTT', 'BTTC', 1000], ['MKR', 'SKY', 24000], ['COCOS', 'COMBO', 1],
    // Ditemukan lewat pemeriksaan "satu kode berhenti, kode lain mulai di minggu yang sama dengan harga bersambung", lalu dicocokkan dengan pengumuman ganti nama:
    ['NANO', 'XNO', 1], ['ANY', 'MULTI', 1], ['STORM', 'STMX', 1], ['POLY', 'POLYX', 1], ['TVK', 'VANRY', 1], ['PLA', 'PDA', 1], ['FRONT', 'SLF', 1], ['ORN', 'LUMIA', 1], ['DAR', 'D', 1], ['LIT', 'HEI', 1],
    ['BNX', 'FORM', 1], ['STPT', 'AWE', 1], ['TON', 'GRAM', 1], ['MFT', 'HIFI', 0.01], ['EPS', 'EPX', 88], ['GAL', 'G', 60], ['MC', 'BEAMX', 100], ['OMNI', 'NOM', 75],
    // Penukaran yang diumumkan resmi tetapi harga pekan pertama koin barunya liar: batas kesinambungan dilonggarkan (tanda `true`).
    ['BZRX', 'OOKI', 10, true], ['GXS', 'REI', 10, true], ['RAMP', 'LEVER', 35, true]];
// Peleburan ke koin yang SUDAH ada (AGIX dan OCEAN ke FET, NU dan KEEP ke T, RGT ke TRIBE, WTC ke WAN) tidak disambung: pemegangnya
// dihitung "hilang dari bursa" (tidak mati, tidak hidup). Ini sengaja hati-hati; lihat uji kepekaan.
// Pemecahan atau penggabungan token dengan simbol yang tetap: harga sebelum tanggalnya dikali faktor supaya satuannya sama dengan sesudahnya.
// Tiap baris diperiksa terhadap data (lihat universeOf): bila sesudah disesuaikan harganya tetap melompat, penyesuaian dibatalkan dan dicatat.
export const SPLITS = [['BNX', Date.UTC(2023, 1, 20), 0.01], ['QUICK', Date.UTC(2023, 6, 17), 0.001], ['SUN', Date.UTC(2021, 5, 14), 0.001], ['STRAX', Date.UTC(2024, 2, 25), 0.1], ['DREP', Date.UTC(2021, 2, 29), 100], ['COCOS', Date.UTC(2021, 0, 18), 1000]];
const DROP = ['VIDT'];                                                // lompatan satu minggu ×0,04 (Nov 2022) yang tidak bisa dipastikan sebabnya: dikeluarkan, bukan ditebak
const LUNA_SPLIT = Date.UTC(2022, 4, 20);                             // LUNAUSDT dipakai dua koin: Terra lama (runtuh Mei 2022) lalu Terra 2.0
const chainOk = (oldS, newS, k, longgar) => {
    if (!oldS || !newS || !oldS.length || !newS.length) return false;
    const last = oldS[oldS.length - 1], next = newS.find((r) => r[0] >= last[0] - 8 * WEEK);
    if (!next || next[0] - last[0] > 26 * WEEK) return false;
    const ratio = next[2] * k / last[2];
    return longgar ? ratio > 1 / 3 && ratio < 3 : ratio > 0.5 && ratio < 2;
};
// Saham dan ETF bertoken yang didaftarkan Binance sejak Juni 2026 (NVDAB, TSLAB, SPYB, …): berakhiran B dan bukan koin.
const STOCK_FROM = Date.UTC(2026, 5, 1), isStockToken = (b, s) => s[0][0] >= STOCK_FROM && /^[A-Z0-9]{2,}B$/.test(b);
// K: { 'BTCUSDT': [[t, tertinggi, penutupan, volumeUSDT], …] } → { 'BTC': deret } tanpa stablecoin, uang kartal, token berbungkus, dan token berpengungkit.
export function universeOf(K) {
    const U = {}, log = { buang: [], sahamToken: [], sambung: [], tidakSambung: [], potong: [], pecah: [] };
    Object.keys(K).forEach((s) => { if (/USDT$/.test(s) && K[s] && K[s].length) U[s.slice(0, -4)] = K[s].slice().sort((a, b) => a[0] - b[0]); });
    const bases = new Set(Object.keys(U));
    Object.keys(U).forEach((b) => {
        const lev = b.match(/^(.*?)(UP|DOWN|BULL|BEAR)$/);
        if (NOT_COIN.has(b) || (lev && (lev[1] === '' || bases.has(lev[1])))) { delete U[b]; log.buang.push(b); }
    });
    DROP.forEach((b) => { if (U[b]) { delete U[b]; log.buang.push(b); } });
    Object.keys(U).forEach((b) => { if (isStockToken(b, U[b])) { delete U[b]; log.sahamToken.push(b); } });
    // Simbol yang berhenti lama lalu muncul lagi dengan harga yang sama sekali lain (VEN sesudah ganti nama): hanya hidup pertamanya yang dipakai.
    Object.keys(U).forEach((b) => { const s = U[b]; for (let i = 1; i < s.length; i++) { const r = s[i][2] / s[i - 1][2]; if (s[i][0] - s[i - 1][0] > 8 * WEEK && (r < 0.1 || r > 10)) { U[b] = s.slice(0, i); log.potong.push(b); break; } } });
    SPLITS.forEach(([b, t, f]) => {
        const s = U[b]; if (!s) return;
        const i = s.findIndex((r) => r[0] >= t); if (i < 1) return;
        const ratio = s[i][2] / (s[i - 1][2] * f);
        if (!(ratio > 0.5 && ratio < 2)) { log.tidakSambung.push('pecah ' + b); return; }
        U[b] = s.map((r, k) => (k < i ? [r[0], r[1] * f, r[2] * f, r[3]] : r)); log.pecah.push(b);
    });
    if (U.LUNA) { const a = U.LUNA.filter((r) => r[0] < LUNA_SPLIT), z = U.LUNA.filter((r) => r[0] >= LUNA_SPLIT); if (a.length && z.length) { U['LUNA(lama)'] = a; U.LUNA = z; } }
    RENAMES.forEach(([from, to, k, longgar]) => {
        if (!U[from] || !U[to]) return;
        if (!chainOk(U[from], U[to], k, longgar)) { log.tidakSambung.push(from + '→' + to); return; }
        const cut = U[to][0][0];
        U[to] = U[from].filter((r) => r[0] < cut).map((r) => [r[0], r[1] / k, r[2] / k, r[3]]).concat(U[to]);
        delete U[from]; log.sambung.push(from + '→' + to);
    });
    // Lompatan satu minggu yang masih tersisa (lebih dari 8 kali lipat ke atas atau ke bawah) dicatat supaya bisa diperiksa orang.
    log.lompat = []; Object.keys(U).forEach((b) => { const s = U[b]; for (let i = 1; i < s.length; i++) { const r = s[i][2] / s[i - 1][2]; if (r < 0.125 || r > 8) log.lompat.push([b, new Date(s[i][0]).toISOString().slice(0, 10), +r.toPrecision(3)]); } });
    return { U, log };
}

// ---------- ciri pada tanggal T (hanya candle yang sudah tutup) ----------
const closedBefore = (s, T) => { let n = 0; while (n < s.length && s[n][0] + WEEK <= T) n++; return n; };
export function featuresAt(s, btc, T) {
    const n = closedBefore(s, T), nb = closedBefore(btc, T);
    if (n < 8 || nb < 8 || T - (s[n - 1][0] + WEEK) > 2 * WEEK) return null;      // belum cukup riwayat, atau sudah tidak diperdagangkan pada T
    let ath = 0, peak = 0, maxDD = 0;
    for (let i = 0; i < n; i++) { if (s[i][1] > ath) ath = s[i][1]; if (s[i][2] > peak) peak = s[i][2]; const d = s[i][2] / peak - 1; if (d < maxDD) maxDD = d; }
    const px = s[n - 1][2], ret = (a, m, w) => (m > w ? a[m - 1][2] / a[m - 1 - w][2] - 1 : null), age = (T - s[0][0]) / YEAR, bear = maxDD <= CFG.BEAR_DD;
    const r26 = ret(s, n, 26), r52 = ret(s, n, 52), b26 = ret(btc, nb, 26), b52 = ret(btc, nb, 52), dd = px / ath - 1;
    let vol = 0, nv = 0; for (let i = Math.max(0, n - 4); i < n; i++) { vol += s[i][3]; nv++; }
    vol = nv ? vol / nv / 7 : null;
    const wins = fin(r26) && fin(r52) && fin(b26) && fin(b52) ? (r26 > b26 ? 1 : 0) + (r52 > b52 ? 1 : 0) : null;
    return {
        px, age, bear, dd, vol, r26x: fin(r26) && fin(b26) ? r26 - b26 : null, r52x: fin(r52) && fin(b52) ? r52 - b52 : null,
        // Poin persis seperti tabel di domain/scoring.js. Bedanya satu: "sudah melewati masa pasar turun" di sini hanya dari penurunan yang
        // benar-benar sudah dialami sebelum T. Aturan halaman juga memakai tanggal tetap (Juni 2022), yang akan mengintip bila dipakai mundur.
        umurPts: (age >= 8 ? 6 : age >= 5 ? 5 : age >= 3 ? 3 : age >= 2 ? 2 : 0) + (bear ? 4 : 0),
        momPts: wins == null ? null : wins === 2 ? 5 : wins === 1 ? 3 : 1,
        muda: age < CFG.MIN_AGE_Y ? 1 : 0, jatuhDalam: dd <= CFG.DEEP_DD ? 1 : 0, sepi: vol != null && vol < CFG.MIN_VOL ? 1 : 0, logVol: vol > 0 ? Math.log10(vol) : null
    };
}
// ---------- hasil sesudah T ----------
// x = selisih imbal hasil log terhadap Bitcoin; mati = harga dolar turun 90% atau lebih; hilang = simbolnya berhenti tanpa runtuh (tidak dinilai).
export function outcomeAt(s, btc, T, weeks, endT) {
    const end = T + weeks * WEEK;
    if (end > endT) return null;                                       // jangka ini belum selesai
    const n0 = closedBefore(s, T), n1 = closedBefore(s, end), b0 = closedBefore(btc, T), b1 = closedBefore(btc, end);
    if (!n0 || !b0 || !b1) return null;
    const p0 = s[n0 - 1][2], p1 = s[n1 - 1][2], usd = p1 / p0 - 1, stopped = end - (s[n1 - 1][0] + WEEK) > 4 * WEEK, bx = Math.log(btc[b1 - 1][2] / btc[b0 - 1][2]);
    if (stopped && usd > -0.9) return { hilang: true, mati: null, usd: null, x: null };
    return { hilang: false, mati: usd <= -0.9 ? 1 : 0, usd, x: Math.log(p1 / p0) - bx, dihapus: stopped };
}
// Tanggal pembentukan: awal Januari dan awal Juli tiap tahun.
export function cohortDates(startT, endT) {
    const out = [];
    for (let y = new Date(startT).getUTCFullYear(); ; y++) for (const m of [0, 6]) { const t = Date.UTC(y, m, 1); if (t > endT) return out; if (t >= startT) out.push({ t, year: y, label: (m ? 'Jul ' : 'Jan ') + y }); }
}
export function buildPanel(U, btcKey, endT, minHist = 26 * WEEK) {
    const btc = U[btcKey], rows = [];
    cohortDates(btc[0][0] + minHist, endT).forEach((c) => Object.keys(U).forEach((sym) => {
        if (sym === btcKey) return;
        const f = featuresAt(U[sym], btc, c.t); if (!f) return;
        const out = {}; HORIZONS.forEach((h) => { out[h] = outcomeAt(U[sym], btc, c.t, h, endT); });
        rows.push({ sym, t: c.t, year: c.year, cohort: c.label, f, out });
    }));
    return rows;
}

// ---------- statistik ----------
export function spearman(x, y) { const r = pearson(ranksOf(x), ranksOf(y)); return r ? r.r : null; }
// Korelasi peringkat antara ciri dan hasil, dihitung terpisah per tanggal pembentukan (supaya naik-turunnya seluruh pasar tidak ikut terhitung).
// target 'gagal' = mati ATAU hilang dari bursa (dipakai untuk uji kepekaan).
export function icByCohort(rows, feat, target, h, minN = 20) {
    const by = new Map();
    rows.forEach((r) => { const o = r.out[h], a = r.f[feat], b = !o ? null : target === 'gagal' ? (o.hilang ? 1 : o.mati) : o.hilang ? null : o[target]; if (!fin(a) || !fin(b)) return; if (!by.has(r.cohort)) by.set(r.cohort, { cohort: r.cohort, year: r.year, x: [], y: [] }); const g = by.get(r.cohort); g.x.push(a); g.y.push(b); });
    return [...by.values()].filter((g) => g.x.length >= minN).map((g) => ({ cohort: g.cohort, year: g.year, n: g.x.length, ic: spearman(g.x, g.y) })).filter((g) => fin(g.ic));
}
// Rata-rata IC dan selang 90%-nya. Jendela yang tumpang-tindih tidak saling bebas, jadi yang diacak ulang adalah TAHUN pembentukan, bukan koin.
export function summarize(ics, seed = 7, reps = 4000) {
    if (!ics.length) return null;
    const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length, years = [...new Set(ics.map((g) => g.year))], rnd = rngOf(seed), boot = [];
    for (let i = 0; i < reps; i++) { const pick = []; for (let k = 0; k < years.length; k++) { const y = years[Math.floor(rnd() * years.length)]; ics.forEach((g) => { if (g.year === y) pick.push(g.ic); }); } boot.push(mean(pick)); }
    boot.sort((a, b) => a - b);
    return { mean: mean(ics.map((g) => g.ic)), lo: boot[Math.floor(0.05 * reps)], hi: boot[Math.ceil(0.95 * reps) - 1], cohorts: ics.length, years: years.length, pos: ics.filter((g) => g.ic > 0).length, n: ics.reduce((a, g) => a + g.n, 0) };
}
// ATURAN PUTUSAN (ditulis sebelum hasil dilihat). sign = arah yang diklaim halaman (+1 atau −1).
//   didukung       : rata-rata IC searah klaim, selang 90% tidak memuat nol, DAN arahnya benar di sedikitnya 3 dari 4 tanggal pembentukan.
//   terbantah      : rata-rata IC berlawanan dengan klaim dan selang 90% tidak memuat nol.
//   belum terbukti : selain itu. Kurang dari 3 tahun pembentukan = data kurang.
export function verdictOf(sum, sign) {
    if (!sum || sum.years < 3) return 'data kurang';
    const m = sum.mean * sign, lo = sign > 0 ? sum.lo : -sum.hi, hi = sign > 0 ? sum.hi : -sum.lo, right = (sign > 0 ? sum.pos : sum.cohorts - sum.pos) / sum.cohorts;
    if (m > 0 && lo > 0 && right >= 0.75) return 'didukung';
    if (m < 0 && hi < 0) return 'terbantah';
    return 'belum terbukti';
}
// Tabel per kelompok nilai ciri. Angkanya SELISIH terhadap koin lain pada tanggal pembentukan yang sama, lalu dirata-rata antar tanggal.
// Menggabung semua tanggal begitu saja menyesatkan (paradoks Simpson): koin muda menumpuk di tahun-tahun ketika semua koin sedang naik.
export function bucketsOf(rows, feat, groups, h, minN = 20, minG = 5) {
    const by = new Map(); rows.forEach((r) => { const o = r.out[h]; if (!o || o.hilang || !fin(r.f[feat])) return; if (!by.has(r.cohort)) by.set(r.cohort, []); by.get(r.cohort).push(r); });
    const cohorts = [...by.values()].filter((g) => g.length >= minN), rate = (g, fn) => g.filter(fn).length / g.length, mean = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : null);
    return groups.map(([label, test]) => {
        const dM = [], dW = [], dX = []; let n = 0;
        cohorts.forEach((g) => { const b = g.filter((r) => test(r.f[feat])); if (b.length < minG) return; n += b.length; dM.push(rate(b, (r) => r.out[h].mati) - rate(g, (r) => r.out[h].mati)); dW.push(rate(b, (r) => r.out[h].x > 0) - rate(g, (r) => r.out[h].x > 0)); dX.push(median(b.map((r) => r.out[h].x)) - median(g.map((r) => r.out[h].x))); });
        const mx = mean(dX);
        return { label, n, tanggal: dM.length, dMati: mean(dM), dMenang: mean(dW), kali: mx == null ? null : Math.exp(mx), lebihBaik: dX.filter((v) => v > 0).length };
    });
}
// Angka dasar: dari semua koin pada tiap tanggal pembentukan, berapa yang mati, berapa yang mengalahkan Bitcoin.
export function baseRate(rows, h) {
    const g = rows.filter((r) => r.out[h]), ok = g.filter((r) => !r.out[h].hilang), nMati = ok.filter((r) => r.out[h].mati).length, nMenang = ok.filter((r) => r.out[h].x > 0).length, w = wilson(nMati, ok.length), wb = wilson(nMenang, ok.length), mx = median(ok.map((r) => r.out[h].x));
    return { n: ok.length, hilang: g.length - ok.length, tanggal: new Set(g.map((r) => r.cohort)).size, mati: ok.length ? nMati / ok.length : null, matiLo: w ? w.lo : null, matiHi: w ? w.hi : null, menang: ok.length ? nMenang / ok.length : null, menangLo: wb ? wb.lo : null, menangHi: wb ? wb.hi : null, medianKali: mx == null ? null : Math.exp(mx) };
}
