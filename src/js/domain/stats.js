import { DAY } from '../config.js';
import { clamp, fin } from '../core/util.js';

// ====================================================================
// KORELASI (i2) — semua angka kaitan dihitung halaman ini sendiri dari data yang ditarik otomatis; tidak ada angka korelasi yang ditulis tangan.
//
//  Aturan supaya tidak menipu diri sendiri (praktik statistik umum):
//   • Dihitung dari IMBAL HASIL LOG MINGGUAN, bukan dari tingkat harga. Dua deret yang sama-sama naik bertahun-tahun selalu tampak
//     "berkorelasi 0,9" walau tidak berhubungan (korelasi semu). Contoh terkenal: Bitcoin dan uang beredar M2.
//   • Mingguan, bukan harian: kripto buka 24 jam, emas dan suku bunga tidak; data mingguan meredam beda jam tutup.
//   • Jendela 52 minggu (utama) dan 156 minggu (pembanding). Di bawah 52 pasang, TIDAK ada angka yang ditampilkan.
//   • Tiap korelasi disertai selang 95% (transformasi Fisher z). Bila selangnya memotong nol → "tidak bisa dibedakan dari nol".
//   • Banyak koin diuji sekaligus → label "nyata" baru diberikan setelah koreksi Benjamini–Hochberg (tingkat temuan palsu 10%).
//   • Jeda (lead–lag) ditetapkan SEBELUM melihat data: 0, 1, 4, 13 minggu. Baru disebut "ada" bila arahnya sama di paruh pertama
//     dan paruh kedua data dan lolos koreksi. Jeda yang dipilih setelah melihat grafik tidak dipakai.
//   • Korelasi bukan sebab-akibat, dan nilainya berubah menurut masa. Karena itu ditampilkan juga garis bergulirnya.
// ====================================================================
export const WEEK = 7 * DAY, CORR_MIN = 52, LAGS = [0, 1, 4, 13];
export const wkOf = (t) => Math.round(t / WEEK);
export const median = (a) => { const v = a.filter(fin).sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null; };
export function ranksOf(a) {                                                   // peringkat dengan rata-rata untuk nilai kembar
    const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), out = new Array(a.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const r = (i + j) / 2 + 1; for (let k = i; k <= j; k++) out[idx[k][1]] = r; i = j + 1; }
    return out;
}
export function pearson(x, y) {
    const n = Math.min(x.length, y.length);
    if (n < 3) return null;
    let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    return sxx > 0 && syy > 0 ? { r: clamp(sxy / Math.sqrt(sxx * syy), -1, 1), beta: sxy / sxx, n } : null;      // beta = kemiringan y terhadap x
}
// Sebaran normal baku dengan presisi penuh (v1.1). v1.0 memakai pendekatan Abramowitz–Stegun 7.1.26 (galat sampai 1,5e-7), sehingga
//  nilai-p yang sangat kecil terbaca nol. erfc di bawah memakai deret bersuku positif untuk |x| < 2 (tidak ada angka yang saling
//  menghapus) dan pecahan berlanjut untuk ekornya; selisihnya dari nilai acuan di bawah 1e-12 (relatif) di seluruh rentang.
export function erfc(x) {
    const a = Math.abs(x); let r;
    if (a < 2) { let term = a, sum = a; for (let n = 1; n < 200 && term > sum * 1e-17; n++) { term *= 2 * a * a / (2 * n + 1); sum += term; } r = 1 - 2 / Math.sqrt(Math.PI) * Math.exp(-a * a) * sum; }
    else { let f = 0; for (let k = 120; k >= 1; k--) f = k / 2 / (a + f); r = Math.exp(-a * a) / Math.sqrt(Math.PI) / (a + f); }
    return x >= 0 ? r : 2 - r;
}
export function normCdf(z) { return 0.5 * erfc(-z / Math.SQRT2); }
export const Z95 = 1.959963984540054;                                            // kuantil 97,5% sebaran normal (v1.0 membulatkannya menjadi 1,96)
export function fisher(r, n) {
    if (!fin(r) || n < 4) return null;
    const z = Math.atanh(clamp(r, -0.999999, 0.999999)), se = 1 / Math.sqrt(n - 3);
    return { lo: Math.tanh(z - Z95 * se), hi: Math.tanh(z + Z95 * se), p: erfc(Math.abs(z) / se / Math.SQRT2) };      // nilai-p dua sisi, langsung dari ekor (tidak lewat 1 − …)
}
// Benjamini–Hochberg: dari daftar nilai-p, mana yang boleh disebut "nyata" pada tingkat temuan palsu q
export function bhPass(ps, q) {
    const idx = ps.map((p, i) => [p, i]).filter((x) => fin(x[0])).sort((a, b) => a[0] - b[0]), m = idx.length, out = ps.map(() => false);
    let k = -1; for (let i = 0; i < m; i++) if (idx[i][0] <= (i + 1) / m * q) k = i;
    for (let i = 0; i <= k; i++) out[idx[i][1]] = true;
    return out;
}
