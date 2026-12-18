// ====================================================================
// MEJA RISIKO — hitungan portofolio (murni: tanpa jaringan, tanpa DOM).
//
//  Gagasannya meniru cara kerja sistem risiko institusi (satu pandangan atas seluruh portofolio, bukan koin satu per satu):
//   1. EKSPOSUR      : berapa bobot tiap koin, dan berapa bagian RISIKO yang disumbangnya (dua hal ini jarang sama).
//   2. FAKTOR        : berapa bagian gerak portofolio yang sebenarnya hanya "Bitcoin dengan nama lain" (beta terhadap BTC).
//   3. RUGI WAJAR    : VaR dan CVaR mingguan dari sejarah (tanpa anggapan sebaran) dan dari rumus normal (sebagai pembanding).
//   4. UJI TEKANAN   : portofolio hari ini dijalankan ulang melewati krisis yang sungguh terjadi, dan guncangan Bitcoin andaian.
//   5. KE DEPAN      : kipas nilai portofolio dari acak-ulang blok mingguan (korelasi antar koin ikut terbawa).
//  Semua dari imbal hasil mingguan yang sudah dimuat halaman. Bobot dianggap dijaga tetap (diseimbangkan tiap minggu).
//  Batasan terbesar: sejarah kripto pendek dan hanya berisi koin yang selamat; angka di sini cenderung TERLALU optimistis.
// ====================================================================
import { rngOf } from '../core/rng.js';

export const RISK = { MIN_W: 52, LOOK: 208, BLOCK: 4, PATHS: 1500, HORIZON: 156, STEP: 13, Z95: 1.6448536269514722, Z99: 2.3263478740408408 };
// Krisis yang sungguh terjadi (jendela tanggal; angkanya dihitung dari data, bukan ditulis tangan)
const STRESS = [
    { k: 'covid', nama: 'Kepanikan COVID', a: Date.UTC(2020, 1, 17), b: Date.UTC(2020, 2, 16), ket: 'Maret 2020: semua aset dijual bersamaan' },
    { k: 'mei21', nama: 'Larangan tambang Tiongkok', a: Date.UTC(2021, 4, 10), b: Date.UTC(2021, 6, 19), ket: 'Mei–Juli 2021' },
    { k: 'luna', nama: 'Runtuhnya LUNA dan 3AC', a: Date.UTC(2022, 4, 2), b: Date.UTC(2022, 5, 20), ket: 'Mei–Juni 2022: stablecoin algoritmik gagal, pemberi pinjaman tumbang' },
    { k: 'ftx', nama: 'Runtuhnya FTX', a: Date.UTC(2022, 10, 7), b: Date.UTC(2022, 10, 21), ket: 'November 2022: dua minggu' },
    { k: 'bear22', nama: 'Musim dingin 2022 penuh', a: Date.UTC(2021, 10, 8), b: Date.UTC(2022, 10, 21), ket: 'puncak November 2021 sampai dasar November 2022' },
    { k: 'yen24', nama: 'Guncangan yen', a: Date.UTC(2024, 6, 29), b: Date.UTC(2024, 7, 5), ket: 'Agustus 2024: satu minggu' },
];
const SHOCKS = [-0.3, -0.5, -0.75];

// Minggu-minggu (indeks minggu) yang SEMUA koinnya punya imbal hasil, paling banyak `look` minggu terakhir sampai `end`.
//  rets: { simbol: { minggu: imbal hasil log } }. Hasil: { weeks, R } dengan R[t][i] = imbal hasil log koin i pada minggu t.
export function alignReturns(syms, rets, end, look = RISK.LOOK) {
    const weeks = [], R = [];
    for (let w = end - look + 1; w <= end; w++) { const row = syms.map((s) => (rets[s] ? rets[s][w] : undefined)); if (row.every((x) => typeof x === 'number' && Number.isFinite(x))) { weeks.push(w); R.push(row); } }
    return { weeks, R };
}
const simple = (lr) => Math.exp(lr) - 1;
export function covOf(R) {
    const n = R.length, k = n ? R[0].length : 0, mu = new Array(k).fill(0), C = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let t = 0; t < n; t++) for (let i = 0; i < k; i++) mu[i] += R[t][i] / n;
    for (let t = 0; t < n; t++) for (let i = 0; i < k; i++) for (let j = i; j < k; j++) C[i][j] += (R[t][i] - mu[i]) * (R[t][j] - mu[j]) / Math.max(1, n - 1);
    for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) C[i][j] = C[j][i];
    return { mu, C };
}
// Kuantil empiris (interpolasi linear) dari larik yang belum diurutkan
function quantOf(arr, p) { const a = Array.from(arr).sort((x, y) => x - y); if (!a.length) return null; const x = (a.length - 1) * p, i = Math.floor(x), f = x - i; return i + 1 < a.length ? a[i] * (1 - f) + a[i + 1] * f : a[a.length - 1]; }
// VaR dan CVaR historis pada tingkat keyakinan `conf` (mis. 0,95). Rugi ditulis positif.
export function varHist(series, conf) {
    const q = quantOf(series, 1 - conf); if (q == null) return null;
    let s = 0, n = 0; for (let i = 0; i < series.length; i++) if (series[i] <= q) { s += series[i]; n++; }
    return { var: -q, cvar: n ? -s / n : -q, nTail: n };
}
const normPdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
// VaR dan CVaR bila imbal hasil dianggap menyebar normal (pembanding; ekor kripto lebih tebal dari ini)
export const varNormal = (mu, sd, z, conf) => ({ var: -(mu - z * sd), cvar: -(mu - sd * normPdf(z) / (1 - conf)) });
export function maxDrawdown(series) { let v = 1, peak = 1, dd = 0; for (let i = 0; i < series.length; i++) { v *= 1 + series[i]; if (v > peak) peak = v; if (v / peak - 1 < dd) dd = v / peak - 1; } return dd; }
export function betaOf(x, y) {                                               // kemiringan y terhadap x
    const n = Math.min(x.length, y.length); if (n < 8) return null;
    let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += x[i] / n; my += y[i] / n; }
    let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); }
    return sxx > 0 ? sxy / sxx : null;
}
// Ringkasan risiko portofolio. pos: [{ sym, w }] (bobot berjumlah 1). rets: imbal hasil log mingguan per simbol; rets.BTC wajib ada untuk faktor.
export function portfolioRisk(pos, rets, end) {
    const syms = pos.map((p) => p.sym), w = pos.map((p) => p.w), A = alignReturns(syms, rets, end), n = A.R.length;
    if (n < RISK.MIN_W) return { ok: false, n, short: syms.map((s) => ({ s, n: Object.keys(rets[s] || {}).length })).sort((a, b) => a.n - b.n)[0] };
    const SR = A.R.map((row) => row.map(simple)), port = SR.map((row) => row.reduce((a, x, i) => a + x * w[i], 0)), { mu, C } = covOf(SR);
    let varP = 0; const Cw = C.map((row) => row.reduce((a, x, j) => a + x * w[j], 0));
    for (let i = 0; i < w.length; i++) varP += w[i] * Cw[i];
    const sd = Math.sqrt(Math.max(varP, 0)), muP = mu.reduce((a, x, i) => a + x * w[i], 0);
    // Sumbangan risiko (Euler): bobot × kovarians dengan portofolio ÷ ragam portofolio. Jumlahnya tepat 100%.
    const contrib = pos.map((p, i) => ({ sym: p.sym, w: w[i], rc: varP > 0 ? w[i] * Cw[i] / varP : 0, vol: Math.sqrt(Math.max(C[i][i], 0)) * Math.sqrt(52) }));
    // Faktor Bitcoin: beta tiap koin terhadap BTC pada minggu yang sama
    const btc = A.weeks.map((wk) => (rets.BTC && Number.isFinite(rets.BTC[wk]) ? simple(rets.BTC[wk]) : null)), okB = btc.every((x) => x != null);
    let beta = null, sysShare = null; const betas = {};
    if (okB) {
        syms.forEach((s, i) => { betas[s] = s === 'BTC' ? 1 : betaOf(btc, SR.map((row) => row[i])); });
        beta = betaOf(btc, port);
        let mb = 0; btc.forEach((x) => { mb += x / n; }); let vb = 0; btc.forEach((x) => { vb += (x - mb) * (x - mb) / Math.max(1, n - 1); });
        sysShare = beta != null && varP > 0 ? Math.min(1, beta * beta * vb / varP) : null;
    }
    // Diversifikasi: simpangan baku portofolio ÷ rata-rata tertimbang simpangan baku tiap koin (1 = tidak ada manfaat sebar)
    const wAvgSd = contrib.reduce((a, c) => a + c.w * c.vol / Math.sqrt(52), 0);
    return { ok: true, n, from: A.weeks[0], to: A.weeks[n - 1], port, sd, mu: muP, volY: sd * Math.sqrt(52), contrib, beta, betas, sysShare, divRatio: wAvgSd > 0 ? sd / wAvgSd : null,
        h95: varHist(port, 0.95), h99: varHist(port, 0.99), n95: varNormal(muP, sd, RISK.Z95, 0.95), n99: varNormal(muP, sd, RISK.Z99, 0.99),
        mdd: maxDrawdown(port), worst: Math.min(...port), hhi: w.reduce((a, x) => a + x * x, 0), R: A.R, weeks: A.weeks };
}
// Uji tekanan historis. px(sym, t) → harga pada atau sebelum waktu t (null bila koin belum ada). Koin yang belum ada ditaksir dari beta × BTC (ditandai).
export function stressTest(pos, px, betas) {
    return STRESS.map((sc) => {
        const b0 = px('BTC', sc.a), b1 = px('BTC', sc.b), btc = b0 > 0 && b1 > 0 ? b1 / b0 - 1 : null;
        if (btc == null) return Object.assign({}, sc, { btc: null, loss: null, est: [] });
        let loss = 0; const est = [], rows = [];
        for (const p of pos) {
            const a = px(p.sym, sc.a), b = px(p.sym, sc.b); let r;
            if (a > 0 && b > 0) r = b / a - 1;
            else { const be = betas && Number.isFinite(betas[p.sym]) ? betas[p.sym] : 1.3; r = Math.max(-1, Math.exp(be * Math.log(1 + btc)) - 1); est.push(p.sym); }
            loss += p.w * r; rows.push({ sym: p.sym, r });
        }
        return Object.assign({}, sc, { btc, loss, est, rows });
    });
}
// Guncangan andaian: Bitcoin turun sekian persen seketika; tiap koin bergerak menurut betanya (dalam log, supaya tidak bisa turun lebih dari 100%).
export function shockTest(pos, betas) {
    return SHOCKS.map((s) => ({ btc: s, loss: pos.reduce((a, p) => a + p.w * Math.max(-1, Math.exp((p.sym === 'BTC' ? 1 : Number.isFinite(betas[p.sym]) ? betas[p.sym] : 1.3) * Math.log(1 + s)) - 1), 0) }));
}
// Imbal hasil log mingguan PORTOFOLIO (bobot dijaga tetap). zeroDrift = dikurangi rata-ratanya, sehingga nilai tengah jalur tetap di nilai awal:
//  "andai tidak ada imbal hasil lebih, hanya gejolak". Itulah bawaan yang jujur, karena rata-rata masa lalu kripto hampir pasti tidak terulang.
//  (Yang dinolkan arah portofolionya, bukan tiap koin: menolkan tiap koin masih menyisakan "bonus menyeimbangkan ulang" yang menyesatkan.)
function portLogRets(R, w, zeroDrift) {
    const n = R.length, out = new Float64Array(n); let mu = 0;
    for (let t = 0; t < n; t++) { let r = 0; for (let i = 0; i < w.length; i++) r += w[i] * (Math.exp(R[t][i]) - 1); out[t] = Math.log(Math.max(1e-9, 1 + r)); mu += out[t] / n; }
    if (zeroDrift) for (let t = 0; t < n; t++) out[t] -= mu;
    return out;
}
// Kipas nilai portofolio: acak-ulang blok minggu (seluruh koin pada minggu yang sama diambil bersama, jadi korelasinya terbawa).
//  Bloknya MELINGKAR (Politis & Romano): blok yang mulai di ujung jendela bersambung ke awalnya, sehingga tiap minggu terambil sama sering.
//  Blok yang tidak melingkar jarang mengambil minggu-minggu di kedua ujung; pada jendela pendek (±60 minggu) yang ujungnya sedang turun,
//  itu menyisakan arah naik palsu walaupun rata-ratanya sudah dinolkan (data 17 Des 2026: nilai tengah 3 tahun +27%, seharusnya ±0%).
export function fanOf(R, w, seed, zeroDrift, horizon = RISK.HORIZON, paths = RISK.PATHS) {
    const n = R.length;
    if (n < RISK.MIN_W) return null;
    const lr = portLogRets(R, w, zeroDrift), rng = rngOf(seed), marks = [], at = [];
    for (let h = RISK.STEP; h <= horizon; h += RISK.STEP) { marks.push(h); at.push(new Float64Array(paths)); }
    let below50 = 0, loss = 0;
    for (let p = 0; p < paths; p++) {
        let lv = 0, lo = 0, m = 0;
        for (let h = 1; h <= horizon;) {
            const st = Math.floor(rng() * n);
            for (let j = 0; j < RISK.BLOCK && h <= horizon; j++, h++) { lv += lr[(st + j) % n]; if (lv < lo) lo = lv; if (h === marks[m]) { at[m][p] = Math.exp(lv); m++; } }
        }
        if (lo <= Math.log(0.5)) below50++; if (lv < 0) loss++;
    }
    const Q = [0.05, 0.25, 0.5, 0.75, 0.95];
    return { marks, q: at.map((a) => Q.map((x) => quantOf(a, x))), pHalf: below50 / paths, pLoss: loss / paths, end: at[at.length - 1], paths, horizon };
}
// Contoh imbal hasil portofolio selama `h` minggu (acak-ulang blok, tanpa arah) — bahan untuk VaR kuantum
export function horizonSamples(R, w, h, ns, seed) {
    const lr = portLogRets(R, w, true), out = new Float64Array(ns), rng = rngOf(seed), n = R.length;
    for (let s = 0; s < ns; s++) { let lv = 0; for (let d = 0; d < h;) { const st = Math.floor(rng() * n); for (let j = 0; j < RISK.BLOCK && d < h; j++, d++) lv += lr[(st + j) % n]; } out[s] = Math.exp(lv) - 1; }
    return out;
}
