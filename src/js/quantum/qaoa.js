import { hashStr, rngOf } from '../core/rng.js';
import { LAB } from './params.js';

// ---------- QAOA: memilih K koin dari n kandidat ----------
//  Yang dikecilkan: f(z) = λ · rata-rata korelasi antar koin terpilih − rata-rata skor i2 koin terpilih, hanya untuk susunan berisi tepat K koin.
//  Hitung-semua (2^n susunan) memberi jawaban pasti dalam hitungan milidetik; QAOA di sini hanya ditiru untuk dibandingkan dengannya.
//  Bentuk sirkuit: mulai dari semua susunan K-koin sama rata (keadaan Dicke), lalu p lapis: fase menurut biaya, kemudian pencampur XY
//  melingkar yang menukar isi dua qubit bertetangga sehingga jumlah koin tetap K (Hadfield dkk. 2019).
function qaoaCost(score, rho, K, lambda) {
    const n = score.length, N = 1 << n, f = new Float64Array(N), pc = new Uint8Array(N);
    let fmin = Infinity, fmax = -Infinity, best = -1, nFeas = 0;
    for (let z = 0; z < N; z++) {
        let s = 0, c = 0, k = 0;
        for (let i = 0; i < n; i++) if (z >> i & 1) { k++; s += score[i]; for (let j = i + 1; j < n; j++) if (z >> j & 1) c += rho[i][j]; }
        pc[z] = k; if (k !== K) continue;
        f[z] = lambda * c * 2 / (K * (K - 1)) - s / K; nFeas++;
        if (f[z] < fmin) { fmin = f[z]; best = z; } if (f[z] > fmax) fmax = f[z];
    }
    const span = fmax - fmin > 0 ? fmax - fmin : 1, cost = new Float64Array(N);
    for (let z = 0; z < N; z++) cost[z] = pc[z] === K ? (f[z] - fmin) / span : 0;          // 0 = terbaik, 1 = terburuk di antara susunan K-koin
    return { n, N, K, cost, pc, best, nFeas, fmin, fmax };
}
function qaoaState(C, par, re, im) {
    const N = C.N, n = C.n, p = par.length / 2, a0 = 1 / Math.sqrt(C.nFeas), cost = C.cost;
    for (let z = 0; z < N; z++) { re[z] = C.pc[z] === C.K ? a0 : 0; im[z] = 0; }
    for (let l = 0; l < p; l++) {
        const g = par[l], b = par[p + l], cb = Math.cos(b), sb = Math.sin(b);
        for (let z = 0; z < N; z++) if (re[z] !== 0 || im[z] !== 0) { const c = Math.cos(g * cost[z]), s = -Math.sin(g * cost[z]), x = re[z], y = im[z]; re[z] = x * c - y * s; im[z] = x * s + y * c; }
        for (let q = 0; q < n; q++) {
            const ba = 1 << q, bb = 1 << ((q + 1) % n);
            for (let z = 0; z < N; z++) if ((z & ba) && !(z & bb)) { const u = z ^ ba ^ bb, ar = re[z], ai = im[z], br = re[u], bi = im[u]; re[z] = cb * ar + sb * bi; im[z] = cb * ai - sb * br; re[u] = sb * ai + cb * br; im[u] = -sb * ar + cb * bi; }
        }
    }
}
// Pencari parameter (Nelder–Mead, tanpa turunan), deterministik
function nelderMead(fn, x0, stp, maxEval) {
    const n = x0.length, pts = [x0.slice()]; for (let i = 0; i < n; i++) { const x = x0.slice(); x[i] += stp; pts.push(x); }
    const vals = pts.map(fn); let ev = n + 1;
    const comb = (a, b, t) => a.map((v, i) => v + t * (b[i] - v));
    while (ev < maxEval) {
        const ord = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]), P = ord.map((i) => pts[i]), V = ord.map((i) => vals[i]);
        const cen = P[0].map((_, j) => { let s = 0; for (let i = 0; i < n; i++) s += P[i][j]; return s / n; });
        const xr = comb(cen, P[n], -1), fr = fn(xr); ev++;
        if (fr < V[0]) { const xe = comb(cen, P[n], -2), fe = fn(xe); ev++; if (fe < fr) { P[n] = xe; V[n] = fe; } else { P[n] = xr; V[n] = fr; } }
        else if (fr < V[n - 1]) { P[n] = xr; V[n] = fr; }
        else { const xc = comb(cen, P[n], fr < V[n] ? -0.5 : 0.5), fc = fn(xc); ev++; if (fc < Math.min(fr, V[n])) { P[n] = xc; V[n] = fc; } else { for (let i = 1; i <= n; i++) { P[i] = comb(P[0], P[i], 0.5); V[i] = fn(P[i]); ev++; } } }
        for (let i = 0; i <= n; i++) { pts[i] = P[i]; vals[i] = V[i]; }
        if (Math.abs(V[n] - V[0]) < 1e-9) break;
    }
    let b = 0; for (let i = 1; i <= n; i++) if (vals[i] < vals[b]) b = i;
    return { x: pts[b], f: vals[b], ev };
}
// Menjalankan QAOA (ditiru) dan membandingkannya dengan jawaban hitung-semua
export function qaoaRun(score, rho, K, opt) {
    const o = Object.assign({ lambda: LAB.LAMBDA, p: LAB.P, shots: LAB.QSHOTS }, opt || {}), t0 = performance.now(), C = qaoaCost(score, rho, K, o.lambda), tExact = performance.now() - t0;
    const N = C.N, re = new Float64Array(N), im = new Float64Array(N), t1 = performance.now();
    const expect = (par) => { qaoaState(C, par, re, im); let e = 0; for (let z = 0; z < N; z++) e += (re[z] * re[z] + im[z] * im[z]) * C.cost[z]; return e; };
    let best = null, evals = 0;
    [[1.5, 0.5], [3, 0.35], [5, 0.25]].forEach((s) => {              // tiga titik awal berbentuk tanjakan (fase naik, pencampur turun)
        const x0 = []; for (let l = 0; l < o.p; l++) x0.push(s[0] * (l + 1) / o.p); for (let l = 0; l < o.p; l++) x0.push(s[1] * (1 - l / (o.p + 1)));
        const r = nelderMead(expect, x0, 0.3, 300); evals += r.ev; if (!best || r.f < best.f) best = r;
    });
    qaoaState(C, best.x, re, im);
    let pOpt = 0, pFeas = 0, top = 0, topP = -1;
    for (let z = 0; z < N; z++) { const q = re[z] * re[z] + im[z] * im[z]; if (z === C.best) pOpt = q; if (C.pc[z] === K) pFeas += q; if (q > topP) { topP = q; top = z; } }
    // "Pengukuran": undian berbenih dari sebaran akhir; yang dilaporkan sirkuit adalah susunan terbaik di antara yang terundi
    const rng = rngOf(hashStr(score.join() + ':' + K)); let got = -1;
    for (let s = 0; s < o.shots; s++) { let u = rng(), z = 0; for (; z < N - 1; z++) { u -= re[z] * re[z] + im[z] * im[z]; if (u < 0) break; } if (C.pc[z] === K && (got < 0 || C.cost[z] < C.cost[got])) got = z; }
    let rank = 1; if (got >= 0) for (let z = 0; z < N; z++) if (C.pc[z] === K && C.cost[z] < C.cost[got]) rank++;
    // QAOA mengecilkan biaya RATA-RATA, bukan mengejar satu jawaban: dilaporkan juga peluang jatuh di sepersepuluh susunan terbaik
    const fc = []; for (let z = 0; z < N; z++) if (C.pc[z] === K) fc.push(C.cost[z]); fc.sort((a, b) => a - b);
    const nTop = Math.max(1, Math.round(fc.length / 10)), thr = fc[nTop - 1], meanU = fc.reduce((a, b) => a + b, 0) / fc.length;
    let pTop = 0, cTop = 0; for (let z = 0; z < N; z++) if (C.pc[z] === K && C.cost[z] <= thr) { pTop += re[z] * re[z] + im[z] * im[z]; cTop++; }
    const pick = (z) => { const a = []; for (let i = 0; i < C.n; i++) if (z >> i & 1) a.push(i); return a; };
    return { n: C.n, K, p: o.p, exact: pick(C.best), top: pick(top), got: got >= 0 ? pick(got) : [], rank: got >= 0 ? rank : null, same: got === C.best, pOpt, pFeas, pUniform: 1 / C.nFeas, found: 1 - Math.pow(1 - pOpt, o.shots), shots: o.shots, energy: best.f, meanU, pTop, uTop: cTop / fc.length, gap: got >= 0 ? C.cost[got] : null, evals, states: N, nFeas: C.nFeas, msExact: tExact, msQ: performance.now() - t1 };
}
