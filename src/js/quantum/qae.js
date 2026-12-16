import { clamp } from '../core/util.js';

// ESTIMASI AMPLITUDO lewat simulasi vektor keadaan. Keadaan awal A|0> = Σ √p_i |i>|penanda>, penanda = 1 untuk kotak di atas nol.
//  Satu putaran Grover: Q = (2|ψ><ψ| − I) · S, dengan S membalik tanda keadaan yang penandanya 1. Setelah m putaran, peluang mengukur
//  penanda = 1 adalah sin²((2m+1)θ) dengan a = sin²θ. Pengukuran ditiru dengan undian berbenih; θ ditaksir dengan kemungkinan maksimum.
//  Tabel log sin² dan log cos² pada kisi θ dihitung sekali per susunan putaran (dipakai ulang oleh ratusan ramalan uji maju).
const QAE_G = 4000, qaeTabs = {};
function qaeTab(ms) {
    const key = ms.join(); if (qaeTabs[key]) return qaeTabs[key];
    const a = [], b = [];
    ms.forEach((m) => { const x = new Float64Array(QAE_G + 1), y = new Float64Array(QAE_G + 1); for (let i = 0; i <= QAE_G; i++) { const q = clamp(Math.pow(Math.sin((2 * m + 1) * Math.PI / 2 * i / QAE_G), 2), 1e-12, 1 - 1e-12); x[i] = Math.log(q); y[i] = Math.log(1 - q); } a.push(x); b.push(y); });
    return (qaeTabs[key] = { a, b });
}
export function qaeRun(p, kneg, rng, shots, ms) {
    const M = p.length, N = 2 * M, psi = new Float64Array(N);
    for (let i = 0; i < M; i++) psi[2 * i + (i >= kneg ? 1 : 0)] = Math.sqrt(p[i]);
    const v = psi.slice(), hits = [], pg = [];
    let m = 0, queries = 0, info = 0;
    for (let k = 0; k < ms.length; k++) {
        while (m < ms[k]) {
            for (let j = 1; j < N; j += 2) v[j] = -v[j];
            let dot = 0; for (let j = 0; j < N; j++) dot += psi[j] * v[j];
            for (let j = 0; j < N; j++) v[j] = 2 * dot * psi[j] - v[j];
            m++;
        }
        let q = 0; for (let j = 1; j < N; j += 2) q += v[j] * v[j];
        let h = 0; for (let s = 0; s < shots; s++) if (rng() < q) h++;
        hits.push(h); pg.push(q); queries += shots * (2 * ms[k] + 1); info += shots * (2 * ms[k] + 1) * (2 * ms[k] + 1);
    }
    const ll = (th) => { let s = 0; for (let k = 0; k < ms.length; k++) { const q = clamp(Math.pow(Math.sin((2 * ms[k] + 1) * th), 2), 1e-12, 1 - 1e-12); s += hits[k] * Math.log(q) + (shots - hits[k]) * Math.log(1 - q); } return s; };
    const G = QAE_G, HP = Math.PI / 2, tab = qaeTab(ms); let best = 0, bl = -Infinity;
    for (let i = 0; i <= G; i++) { let l = 0; for (let k = 0; k < ms.length; k++) l += hits[k] * tab.a[k][i] + (shots - hits[k]) * tab.b[k][i]; if (l > bl) { bl = l; best = HP * i / G; } }
    let lo = Math.max(0, best - HP / G), hi = Math.min(HP, best + HP / G); const R = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 60; i++) { const c = hi - R * (hi - lo), d = lo + R * (hi - lo); if (ll(c) > ll(d)) hi = d; else lo = c; }
    const a = Math.pow(Math.sin((lo + hi) / 2), 2);
    // galat baku dari informasi Fisher: I(a) = Σ tembakan·(2m+1)² / (a(1−a)); dibatasi supaya tidak nol di tepi
    const aa = clamp(a, 0.5 / queries, 1 - 0.5 / queries);
    return { a, se: Math.sqrt(aa * (1 - aa) / info), queries, depth: m, hits, pg, qubits: Math.round(Math.log2(N)) };
}
