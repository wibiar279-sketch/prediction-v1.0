// ====================================================================
// CATATAN RAMALAN AGEN — murni, dipakai dua pihak: alur agen di Node (menilai ramalan yang sudah jatuh tempo) dan halaman (meringkas hasilnya).
//  Satu ramalan = "peluang `code` mengalahkan pembandingnya dalam `h` minggu sejak minggu `w` adalah `p`".
//  Untuk seri yang menjadi pembandingnya sendiri (abs: true) yang diramal adalah "harganya lebih tinggi daripada sekarang".
//  Ramalan dinilai oleh KODE dari data harga, bukan oleh model yang membuatnya: y = 1 bila terjadi, 0 bila tidak.
//  Skor Brier = rata-rata (p − y)²: 0 sempurna; 0,25 = selalu menjawab 50%; di atas 0,25 = lebih buruk daripada tidak meramal.
// ====================================================================
import { fin } from '../core/util.js';
import { at, excess, ret } from './equity.js';

export const AG = { P_MIN: 0.02, P_MAX: 0.98, BASE: 0.25, MIN_N: 20, HORIZONS: [13, 52] };
export const clampP = (p) => (fin(p) ? Math.min(AG.P_MAX, Math.max(AG.P_MIN, p)) : null);

// Menilai ramalan yang sudah jatuh tempo. series(market, code) → { st, bench } atau null. Mengembalikan catatan baru dan jumlah yang baru dinilai.
export function resolveLog(log, series) {
    let done = 0;
    const out = (Array.isArray(log) ? log : []).map((e) => {
        if (!e || e.y != null) return e;
        const q = series(e.market, e.code); if (!q || !q.st) return e;
        const end = e.w + e.h; if (at(q.st, end) == null || at(q.st, e.w) == null) return e;
        const x = e.abs ? ret(q.st, e.h, end) : excess(q.st, q.bench, e.h, end);
        if (!fin(x)) return e;
        done++; return { ...e, x: +x.toFixed(4), y: x > 0 ? 1 : 0 };
    });
    return { log: out, done };
}

// Satu kode dan rentang hanya boleh punya satu ramalan per minggu: ramalan ulang di minggu yang sama mengganti yang lama selama belum dinilai.
export function addForecasts(log, fresh) {
    const key = (e) => [e.market, e.code, e.w, e.h].join('|'), seen = new Set(fresh.map(key));
    return [...(Array.isArray(log) ? log : []).filter((e) => e && (e.y != null || !seen.has(key(e)))), ...fresh.filter((e) => fin(e.p))];
}

const brier = (xs) => (xs.length ? xs.reduce((a, e) => a + (e.p - e.y) * (e.p - e.y), 0) / xs.length : null);
function part(xs) {
    const sided = xs.filter((e) => e.p !== 0.5);
    return { n: xs.length, brier: brier(xs), hit: sided.length ? sided.filter((e) => (e.p > 0.5) === (e.y === 1)).length / sided.length : null, rate: xs.length ? xs.filter((e) => e.y === 1).length / xs.length : null, meanP: xs.length ? xs.reduce((a, e) => a + e.p, 0) / xs.length : null };
}
// Ringkasan: semua ramalan yang sudah dinilai, per rentang, dan kalibrasi (ketika agen berkata "peluangnya tinggi", seberapa sering itu terjadi).
//  verdict: 'kurang' (di bawah MIN_N ramalan dinilai), 'lebih-baik' (Brier di bawah 0,25), 'tidak-lebih-baik'.
export function scoreSummary(log) {
    const all = (Array.isArray(log) ? log : []).filter((e) => e && fin(e.p)), done = all.filter((e) => e.y === 0 || e.y === 1), total = part(done);
    const cal = [['di bawah 40%', (p) => p < 0.4], ['40% sampai 60%', (p) => p >= 0.4 && p <= 0.6], ['di atas 60%', (p) => p > 0.6]].map(([name, f]) => ({ name, ...part(done.filter((e) => f(e.p))) }));
    return {
        n: done.length, open: all.length - done.length, ...total, base: AG.BASE,
        byH: AG.HORIZONS.map((h) => ({ h, open: all.filter((e) => e.h === h && e.y == null).length, ...part(done.filter((e) => e.h === h)) })), cal,
        verdict: done.length < AG.MIN_N ? 'kurang' : total.brier < AG.BASE ? 'lebih-baik' : 'tidak-lebih-baik',
    };
}
