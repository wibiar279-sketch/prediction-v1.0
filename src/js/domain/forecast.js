// ====================================================================
// KERUCUT RAMALAN — untuk rentang waktu apa pun (detik sampai minggu).
//
//  Apa yang diramal: SEBARAN harga ke depan, bukan arahnya. Dasarnya dua hal yang memang teruji di pasar mana pun:
//   • arah jangka pendek nyaris tidak bisa diramal (pusat kerucut = harga sekarang, tanpa arah);
//   • besar gerakan BISA diramal sebagian: gejolak hari ini cenderung berlanjut (volatility clustering).
//  Cara hitung (filtered historical simulation):
//   1. imbal hasil log per candle; ragamnya ditaksir dengan rata-rata bergerak eksponensial (EWMA, λ = 0,94);
//   2. tiap imbal hasil dibagi simpangan bakunya saat itu → "kejutan" yang sudah dibakukan (ekor tebalnya ikut terbawa);
//   3. jalur masa depan disusun dengan mengundi kejutan itu, sambil ragamnya diperbarui langkah demi langkah;
//   4. kuantil 5/25/50/75/95% tiap langkah = kerucut.
//  Kejujuran: kerucut diuji maju pada masa lalu koin itu sendiri (coneBacktest). Bila pitanya meleset, halaman mengatakannya.
// ====================================================================
import { rngOf } from '../core/rng.js';

const FC = { LAMBDA: 0.94, SEED_N: 20, PATHS: 600, VAL_PATHS: 200, MIN: 120, VAL_MAX: 120, Q: [0.05, 0.25, 0.5, 0.75, 0.95], Z90: 1.6448536269514722 };

export const logRets = (c) => { const r = new Float64Array(Math.max(0, c.length - 1)); for (let i = 1; i < c.length; i++) r[i - 1] = c[i] > 0 && c[i - 1] > 0 ? Math.log(c[i] / c[i - 1]) : 0; return r; };
// Ragam EWMA: s2[i] = taksiran ragam untuk imbal hasil ke-i, dibuat HANYA dari imbal hasil sebelum i. next = taksiran untuk langkah berikutnya.
export function ewmaVar(r, lambda = FC.LAMBDA) {
    const n = r.length, s2 = new Float64Array(n), k = Math.min(n, FC.SEED_N);
    let v = 0; for (let i = 0; i < k; i++) v += r[i] * r[i];
    v = k ? v / k : 0;
    for (let i = 0; i < n; i++) { s2[i] = v; v = lambda * v + (1 - lambda) * r[i] * r[i]; }
    return { s2, next: v };
}
const quantSorted = (a, p) => { const x = (a.length - 1) * p, i = Math.floor(x), f = x - i; return i + 1 < a.length ? a[i] * (1 - f) + a[i + 1] * f : a[a.length - 1]; };
// Kerucut di ujung deret `closes` untuk `H` langkah ke depan. Mengembalikan kuantil imbal hasil log kumulatif per langkah.
//  lastOnly = hanya langkah terakhir (untuk uji maju, supaya cepat). null bila data kurang atau harga tidak bergerak sama sekali.
export function coneOf(closes, H, seed, paths = FC.PATHS, lastOnly = false) {
    const r = logRets(closes), n = r.length;
    if (n < FC.MIN || !(H >= 1)) return null;
    let mean = 0; for (let i = 0; i < n; i++) mean += r[i];
    mean /= n;
    let v0 = 0; for (let i = 0; i < n; i++) v0 += (r[i] - mean) * (r[i] - mean);
    v0 /= n;
    if (!(v0 > 0)) return null;
    const floor = v0 * 0.01, { s2, next } = ewmaVar(r), z = new Float64Array(n - FC.SEED_N);
    let zm = 0; for (let i = FC.SEED_N; i < n; i++) { z[i - FC.SEED_N] = r[i] / Math.sqrt(Math.max(s2[i], floor)); zm += z[i - FC.SEED_N]; }
    zm /= z.length;                                                       // kejutan dipusatkan di nol: kerucut tidak membawa arah dari masa lalu
    const rng = rngOf(seed), start = Math.max(next, floor), cum = [];
    for (let h = 0; h < H; h++) cum.push(lastOnly && h < H - 1 ? null : new Float64Array(paths));
    for (let p = 0; p < paths; p++) {
        let v = start, s = 0;
        for (let h = 0; h < H; h++) { const x = Math.sqrt(v) * (z[Math.floor(rng() * z.length)] - zm); s += x; if (cum[h]) cum[h][p] = s; v = Math.max(floor, FC.LAMBDA * v + (1 - FC.LAMBDA) * x * x); }
    }
    const q = cum.map((a) => { if (!a) return null; const b = Array.from(a).sort((x, y) => x - y); return FC.Q.map((p) => quantSorted(b, p)); });
    return { q, last: q[H - 1], sigma: Math.sqrt(start), sigmaLong: Math.sqrt(v0), n };
}
// Selang Wilson 95% untuk proporsi k dari n
export function wilson(k, n) {
    if (!(n > 0)) return null;
    const z = 1.959963984540054, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return { p, lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
}
// Uji maju: di banyak titik masa lalu, kerucut dibuat hanya dari data sebelum titik itu, lalu dibandingkan dengan yang benar-benar terjadi H langkah kemudian.
//  in90/in50 = berapa kali hasil nyata jatuh di dalam pita; naive90 = pita "gejolak tetap" (simpangan baku seluruh riwayat) sebagai pembanding;
//  dirHit/dirN = berapa kali arah H langkah berikutnya sama dengan arah H langkah sebelumnya (uji apakah "ikut arus" berguna).
export function coneBacktest(closes, H, seed) {
    const n = closes.length, step = Math.max(1, Math.ceil(H / 3)), out = { n: 0, in90: 0, in50: 0, naive90: 0, dirN: 0, dirHit: 0, step, H };
    for (let t = n - 1 - H, k = 0; t >= FC.MIN + 1 && k < FC.VAL_MAX; t -= step, k++) {
        const c = coneOf(closes.slice(0, t + 1), H, (seed + k * 2654435761) >>> 0, FC.VAL_PATHS, true);
        if (!c || !(closes[t] > 0) || !(closes[t + H] > 0)) continue;
        const real = Math.log(closes[t + H] / closes[t]), q = c.last;
        out.n++; if (real >= q[0] && real <= q[4]) out.in90++; if (real >= q[1] && real <= q[3]) out.in50++;
        if (Math.abs(real) <= FC.Z90 * c.sigmaLong * Math.sqrt(H)) out.naive90++;
        if (t - H >= 0 && closes[t - H] > 0) { const prev = Math.log(closes[t] / closes[t - H]); if (prev !== 0 && real !== 0) { out.dirN++; if ((prev > 0) === (real > 0)) out.dirHit++; } }
    }
    // Titik uji saling tumpang-tindih (langkah = H/3), jadi bukti efektifnya kira-kira sepertiga dari jumlah titik.
    out.nEff = Math.max(1, Math.round(out.n * step / H));
    out.cov90 = out.n ? out.in90 / out.n : null; out.cov50 = out.n ? out.in50 / out.n : null; out.covNaive = out.n ? out.naive90 / out.n : null;
    out.dir = wilson(Math.round(out.dirHit * step / H), Math.max(1, Math.round(out.dirN * step / H)));
    if (out.dir && out.dirN) out.dir.p = out.dirHit / out.dirN;
    // Putusan pita 90%: selisih dari 90% dibandingkan dengan galat baku binomial pada jumlah bukti efektif.
    const se = Math.sqrt(0.9 * 0.1 / out.nEff);
    out.verdict = out.n < 12 ? 'kurang' : Math.abs(out.cov90 - 0.9) <= Math.max(0.06, 2 * se) ? 'pas' : out.cov90 < 0.9 ? 'sempit' : 'lebar';
    return out;
}
// Rata-rata bergerak eksponensial untuk garis tren di grafik
export function emaOf(v, span) { const out = new Float64Array(v.length), a = 2 / (span + 1); let e = v[0]; for (let i = 0; i < v.length; i++) { e = i ? a * v[i] + (1 - a) * e : v[0]; out[i] = e; } return out; }
