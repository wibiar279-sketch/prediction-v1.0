// ====================================================================
// VaR DENGAN ESTIMASI AMPLITUDO KUANTUM (simulasi) — mengikuti gagasan Woerner & Egger, "Quantum risk analysis" (2019).
//
//  Soalnya: sebaran rugi portofolio dimuat ke 2^qb kotak (qb qubit). "Peluang rugi melebihi x" = jumlah peluang kotak di kanan x
//  = amplitudo yang ditaksir QAE. VaR dicari dengan membagi dua (bisection) atas indeks kotak: tiap langkah satu kali QAE.
//  Di komputer kuantum ideal, galat QAE turun sebanding 1/N panggilan; undian biasa (Monte Carlo) hanya 1/√N. Itu yang diukur di sini.
//  Kejujuran: ini SIMULASI tanpa derau. Jawaban pastinya sudah diketahui (tinggal menjumlah kotak), dan memuat sebaran ke qubit
//  sungguhan butuh sirkuit yang mahal. Jadi bagian ini memperlihatkan CARA KERJA dan SKALA galatnya, bukan keunggulan nyata hari ini.
// ====================================================================
// Sebaran rugi (rugi = −imbal hasil) ke 2^qb kotak sama lebar, urut dari untung terbesar ke rugi terbesar.
import { rngOf } from '../core/rng.js';
import { qaeRun } from './qae.js';

export function lossBins(samples, qb) {
    const M = 1 << qb, n = samples.length, p = new Float64Array(M);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const L = -samples[i]; if (L < lo) lo = L; if (L > hi) hi = L; }
    const w = (hi - lo) / M || 1;
    for (let i = 0; i < n; i++) p[Math.min(M - 1, Math.floor((-samples[i] - lo) / w))] += 1 / n;
    const tail = new Float64Array(M + 1);                              // tail[k] = P(rugi ≥ tepi kiri kotak k)
    for (let k = M - 1; k >= 0; k--) tail[k] = tail[k + 1] + p[k];
    return { p, lo, w, M, tail, edge: (k) => lo + k * w };
}
// VaR pasti pada kotak: tepi terkecil x sehingga P(rugi ≥ x) ≤ alpha
export function varExactBin(bins, alpha) { let k = 1; while (k < bins.M && bins.tail[k] > alpha) k++; return k; }
// VaR lewat QAE: bagi dua atas indeks kotak; tiap langkah menaksir P(rugi ≥ tepi k) dengan qaeRun.
export function qaeVar(bins, alpha, seed, shots, ms) {
    let lo = 1, hi = bins.M, queries = 0, steps = 0; const trace = [];
    while (lo < hi) {
        const mid = (lo + hi) >> 1, q = qaeRun(bins.p, mid, rngOf((seed + mid * 40503) >>> 0), shots, ms);
        queries += q.queries; steps++; trace.push({ k: mid, a: q.a, se: q.se, exact: bins.tail[mid] });
        if (q.a > alpha) lo = mid + 1; else hi = mid;
    }
    return { k: lo, var: bins.edge(lo), queries, steps, trace };
}
// Pembanding klasik dengan jumlah panggilan yang sama: undi N contoh dari sebaran berkotak, ambil kuantil empirisnya.
export function mcVar(bins, alpha, n, seed) {
    const rng = rngOf(seed), cdf = new Float64Array(bins.M); let s = 0;
    for (let i = 0; i < bins.M; i++) { s += bins.p[i]; cdf[i] = s; }
    const cnt = new Float64Array(bins.M);
    for (let i = 0; i < n; i++) { const u = rng() * s; let a = 0, b = bins.M - 1; while (a < b) { const m = (a + b) >> 1; if (cdf[m] < u) a = m + 1; else b = m; } cnt[a]++; }
    let t = 0, k = bins.M; while (k > 1 && (t + cnt[k - 1]) / n <= alpha) { t += cnt[k - 1]; k--; }
    return { k, var: bins.edge(k) };
}
// Skala galat: akar rata-rata kuadrat galat (RMSE) taksiran P(rugi ≥ tepi k) terhadap jumlah panggilan, untuk QAE dan undian biasa.
export function qaeScaling(bins, k, seed, shots, reps = 32) {
    const exact = bins.tail[k], rows = [], SCHED = [[0], [0, 1], [0, 1, 2], [0, 1, 2, 4], [0, 1, 2, 4, 8], [0, 1, 2, 4, 8, 16], [0, 1, 2, 4, 8, 16, 32]];
    for (const ms of SCHED) {
        let eq = 0, em = 0, queries = 0;
        for (let r = 0; r < reps; r++) {
            const q = qaeRun(bins.p, k, rngOf((seed + r * 7919 + ms.length * 104729) >>> 0), shots, ms); queries = q.queries; eq += (q.a - exact) * (q.a - exact);
            const rng = rngOf((seed ^ 0x51ED270B) + r * 15485863 + ms.length); let h = 0; for (let i = 0; i < queries; i++) if (rng() < exact) h++;
            em += (h / queries - exact) * (h / queries - exact);
        }
        rows.push({ queries, depth: ms[ms.length - 1], qae: Math.sqrt(eq / reps), mc: Math.sqrt(em / reps), mcTheory: Math.sqrt(exact * (1 - exact) / queries) });
    }
    // Kemiringan garis pada skala log-log (kuadrat terkecil): teori −1 untuk QAE, −0,5 untuk undian biasa
    const slope = (key) => { const pts = rows.filter((r) => r[key] > 0).map((r) => [Math.log(r.queries), Math.log(r[key])]); if (pts.length < 3) return null; const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length; let sxy = 0, sxx = 0; pts.forEach((p) => { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) * (p[0] - mx); }); return sxx > 0 ? sxy / sxx : null; };
    return { exact, rows, slopeQ: slope('qae'), slopeM: slope('mc') };
}
