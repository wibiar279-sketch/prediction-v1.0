import { hashStr, rngOf } from '../core/rng.js';
import { clamp, fin } from '../core/util.js';
import { lastWk, pairsOf, pxWk, retMap } from '../domain/relative.js';
import { CORR_MIN, WEEK, pearson, wkOf } from '../domain/stats.js';
import { LAB } from './params.js';
import { qaeRun } from './qae.js';

// Selisih imbal hasil log mingguan (koin − Bitcoin) pada `look` minggu yang berakhir di minggu `end`
function labDiffs(rc, rb, end, look) {
    const d = [];
    for (let w = end - look + 1; w <= end; w++) { const a = rc[w], b = rb[w]; if (fin(a) && fin(b)) d.push(a - b); }
    return d;
}
// Acak ulang per blok: `ns` kemungkinan jumlah selisih selama `H` minggu, tiap kemungkinan disusun dari potongan `block` minggu berurutan
export function labSims(d, H, block, ns, rng) {
    const n = d.length, out = new Float64Array(ns), span = n - block + 1;
    for (let s = 0; s < ns; s++) {
        let sum = 0, left = H;
        while (left > 0) { const st = Math.floor(rng() * span), len = Math.min(block, left); for (let j = 0; j < len; j++) sum += d[st + j]; left -= len; }
        out[s] = sum;
    }
    return out;
}
// Sebaran dimasukkan ke 2^qb kotak dengan satu tepi kotak tepat di nol, supaya "di atas nol" tidak berubah karena pengotakan
export function labBins(sims, qb) {
    const M = 1 << qb, p = new Float64Array(M), n = sims.length;
    let lo = 0, hi = 0, up = 0;
    for (let i = 0; i < n; i++) { const x = sims[i]; if (x < lo) lo = x; if (x > hi) hi = x; if (x > 0) up++; }
    const kneg = hi - lo > 0 ? clamp(Math.round(M * -lo / (hi - lo)), 1, M - 1) : M >> 1, w = Math.max(-lo / kneg, hi / (M - kneg)) || 1;
    for (let i = 0; i < n; i++) { const x = sims[i]; p[x > 0 ? kneg + Math.min(M - kneg - 1, Math.floor(x / w)) : kneg - 1 - Math.min(kneg - 1, Math.floor(-x / w))] += 1 / n; }
    return { p, kneg, w, exact: up / n };
}
// Ramalan satu koin pada minggu `end`: hanya memakai data sampai minggu itu. null bila riwayat bersama Bitcoin kurang dari 104 minggu.
export function labForecast(sym, rc, rb, end) {
    const d = labDiffs(rc, rb, end, LAB.LOOK);
    if (d.length < LAB.MIN) return null;
    const seed = hashStr(sym + ':' + end), bins = labBins(labSims(d, LAB.H, LAB.BLOCK, LAB.NS, rngOf(seed)), LAB.QB), q = qaeRun(bins.p, bins.kneg, rngOf(seed ^ 0x9E3779B9), LAB.SHOTS, LAB.MS);
    // pembanding biaya: undian biasa dengan jumlah panggilan yang sama dengan yang dipakai estimasi amplitudo
    const r2 = rngOf(seed ^ 0x51ED270B); let h = 0; for (let i = 0; i < q.queries; i++) if (r2() < bins.exact) h++;
    return { n: d.length, exact: bins.exact, qae: q.a, se: q.se, queries: q.queries, depth: q.depth, mc: h / q.queries };
}
// Minggu terakhir yang sudah TUTUP (candle minggu berjalan tidak dipakai lab, supaya hasilnya tidak berubah-ubah dalam seminggu)
export const labEnd = (kb, now) => { const w = lastWk(kb); return w == null ? null : kb[kb.length - 1][0] + WEEK > now ? w - 1 : w; };
// Hasil sebenarnya: 1 bila memegang koin dari minggu t sampai t+H lebih baik daripada memegang Bitcoin; null bila harganya tidak ada
function labOutcome(ks, kb, t, H) { const c0 = pxWk(ks, t), c1 = pxWk(ks, t + H), b0 = pxWk(kb, t), b1 = pxWk(kb, t + H); return c0 && c1 && b0 && b1 ? ((c1 / c0) / (b1 / b0) > 1 ? 1 : 0) : null; }
// UJI MAJU. hist = { SIMBOL: [[t, c], …] }. Mengembalikan daftar ramalan yang sudah jatuh tempo beserta hasilnya.
//  `tick` (opsional) dipanggil tiap satu tanggal selesai supaya halaman bisa menampilkan kemajuan dan tetap bisa dipakai.
export async function labWalk(hist, kb, end, tick) {
    const rb = retMap(kb), syms = Object.keys(hist).filter((s) => s !== 'BTC'), rc = {}, rows = [], origins = [];
    syms.forEach((s) => { rc[s] = retMap(hist[s]); });
    for (let t = end - LAB.H; t >= wkOf(kb[0][0]) + LAB.MIN; t -= LAB.STEP) origins.unshift(t);
    for (let i = 0; i < origins.length; i++) {
        const t = origins[i], past = rows.filter((r) => r.t + LAB.H <= t), p0 = past.length >= LAB.BASE_MIN ? past.reduce((s, r) => s + r.y, 0) / past.length : 0.5;
        syms.forEach((s) => {
            const y = labOutcome(hist[s], kb, t, LAB.H); if (y == null) return;
            const f = labForecast(s, rc[s], rb, t); if (!f) return;
            rows.push({ sym: s, t, y, p0, p1: f.exact, p2: f.qae, mc: f.mc });
        });
        if (tick) await tick(i + 1, origins.length);
    }
    return rows;
}
const brier = (rows, k) => (rows.length ? rows.reduce((s, r) => s + (r[k] - r.y) * (r[k] - r.y), 0) / rows.length : null);
// Ringkasan uji maju dan putusannya. Aturan putusan ditulis di kepala bagian ini dan tidak bergantung pada hasil.
export function labScore(rows) {
    const ts = rows.map((r) => r.t).sort((a, b) => a - b), mid = ts.length ? ts[Math.floor(ts.length / 2)] : 0, h1 = rows.filter((r) => r.t < mid), h2 = rows.filter((r) => r.t >= mid);
    const part = (a) => ({ n: a.length, b0: brier(a, 'p0'), b1: brier(a, 'p1'), b2: brier(a, 'p2'), win: a.length ? a.reduce((s, r) => s + r.y, 0) / a.length : null });
    const all = part(rows), A = part(h1), B = part(h2), dates = ts.filter((t, i) => i === 0 || t !== ts[i - 1]).length;
    // kalibrasi: bila model berkata "di bawah sepertiga / sepertiga–dua pertiga / di atas dua pertiga", seberapa sering koinnya benar-benar menang
    const cal = [[0, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 1.0001]].map((g) => { const a = rows.filter((r) => r.p1 >= g[0] && r.p1 < g[1]); return { n: a.length, said: a.length ? a.reduce((s, r) => s + r.p1, 0) / a.length : null, got: a.length ? a.reduce((s, r) => s + r.y, 0) / a.length : null }; });
    const qd = rows.length ? rows.reduce((s, r) => s + Math.abs(r.p2 - r.p1), 0) / rows.length : null, md = rows.length ? rows.reduce((s, r) => s + Math.abs(r.mc - r.p1), 0) / rows.length : null;
    let k = 'kurang';
    if (all.n >= LAB.MIN_FC && A.n && B.n) k = all.b2 <= all.b0 - LAB.MARGIN && A.b2 < A.b0 && B.b2 < B.b0 ? 'menang' : all.b2 >= all.b0 ? 'kalah' : 'seri';
    return { k, all, h1: A, h2: B, dates, cal, qd, md, from: ts.length ? ts[0] * WEEK : null, to: ts.length ? ts[ts.length - 1] * WEEK : null };
}
// Korelasi antar koin (imbal hasil log mingguan, 104 minggu tutup terakhir). null bila pasangannya kurang dari 52.
export function labRho(ksA, ksB, end) { const p = pairsOf(retMap(ksA), retMap(ksB), end, LAB.CW, 0), c = p.x.length >= CORR_MIN ? pearson(p.x, p.y) : null; return c ? c.r : null; }
