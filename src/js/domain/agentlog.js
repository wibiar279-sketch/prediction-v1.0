// ====================================================================
// CATATAN RAMALAN AGEN — murni, dipakai dua pihak: alur agen di Node (menilai ramalan yang sudah jatuh tempo) dan halaman (meringkas hasilnya).
//  Satu ramalan = "peluang `code` mengalahkan pembandingnya dalam `h` minggu sejak minggu `w` adalah `p`".
//  Untuk seri yang menjadi pembandingnya sendiri (abs: true) yang diramal adalah "harganya lebih tinggi daripada sekarang".
//  Ramalan dinilai oleh KODE dari data harga, bukan oleh model yang membuatnya: y = 1 bila terjadi, 0 bila tidak.
//  Skor Brier = rata-rata (p − y)²: 0 sempurna; 0,25 = selalu menjawab 50%; di atas 0,25 = lebih buruk daripada tidak meramal.
// ====================================================================
import { fin } from '../core/util.js';
import { JUMP, at, excess, lastW, ret } from './equity.js';

export const AG = { P_MIN: 0.02, P_MAX: 0.98, BASE: 0.25, MIN_N: 20, HORIZONS: [13, 52] };
export const clampP = (p) => (fin(p) ? Math.min(AG.P_MAX, Math.max(AG.P_MIN, p)) : null);

// Titik awal sebuah ramalan = harga yang dibaca saat risetnya dijalankan (hari `day`), bukan penutupan akhir minggu itu, yang baru terjadi belakangan.
//  Seri mingguan menimpa minggu berjalan, dan stock split mengubah angka lama, jadi yang disimpan nisbahnya terhadap penutupan minggu penuh sebelumnya:
//  rs untuk serinya, rb untuk pembandingnya (1 bila pembanding belum punya minggu itu). Data yang tertinggal lebih dari seminggu: tanpa nisbah.
export function awalRamalan(st, bench, day) {
    const w = Math.max(lastW(st), Math.floor((day + 3) / 7) - 1), n = (s) => { const b = at(s, w - 1), a = at(s, w); return b > 0 && a > 0 ? a / b : null; };
    const rs = lastW(st) === w ? n(st) : null, rb = st.self ? 1 : bench && lastW(bench) === w ? n(bench) : bench && lastW(bench) === w - 1 ? 1 : null;
    return { w, ...(fin(rs) && fin(rb) ? { rs: +rs.toPrecision(7), rb: +rb.toPrecision(7) } : {}) };
}
// Seri yang bertanda "lompat" dan melompat di dalam rentang ramalannya: selisihnya bisa galat data, jadi ramalannya tidak bisa dinilai.
const melompat = (st, dari, sampai, kripto) => { const [up, dn] = JUMP[kripto ? 'kripto' : 'saham']; if (!(st.flags || []).some((f) => /^lompat/.test(f))) return false; for (let w = dari + 1; w <= sampai; w++) { const a = at(st, w - 1), b = at(st, w); if (a > 0 && b > 0 && (b / a > up || b / a < dn)) return true; } return false; };
export const takBisaDinilai = (e, st) => melompat(st, e.w - (fin(e.rs) ? 1 : 0), e.w + e.h, e.market === 'kripto');
// Kenapa sebuah ramalan di pasar yang sedang terbuka (D) tidak akan bisa dinilai; '' bila masih bisa. berhenti = pembandingnya sudah lewat jatuh tempo lebih dari
//  seminggu, tetapi harga seri ini berhenti sebelum itu (misalnya disuspensi). Bila harganya jalan lagi dan minggunya terisi, ramalannya tetap dinilai.
const SEBAB = { hilang: 'kodenya keluar dari daftar', lompat: 'harganya melompat tanpa sebab yang pasti', berhenti: 'harganya berhenti diperbarui sebelum jatuh tempo', lain: 'di pasar lain, sudah diperiksa' };
export function sebabBuntu(e, D) {
    const st = D.stocks.find((s) => s.code === e.code), end = e.w + e.h; if (!st) return 'hilang';
    if (takBisaDinilai(e, st)) return 'lompat';
    return D.bench && lastW(D.bench) > end + 1 && (lastW(st) <= end || at(st, end) == null) ? 'berhenti' : '';
}
// Ramalan yang belum dinilai, menurut sebabnya. kini = nomor minggu hari ini. pasar = sudah jatuh tempo di pasar yang belum dibuka; ajakannya baru muncul sesudah
//  satu minggu penuh lagi, karena sebelum itu penutupan berikutnya bisa belum ada. tb = sudah diperiksa di pasarnya sendiri dan tidak bisa dinilai.
export function nasibRamalan(log, D, kini) {
    const out = { hilang: 0, lompat: 0, berhenti: 0, lain: 0, pasar: {} };
    log.filter((e) => e.y == null).forEach((e) => {
        const s = e.market === D.market ? sebabBuntu(e, D) : e.tb ? 'lain' : ''; if (s) out[s]++;
        else if (e.market !== D.market && e.w + e.h + 1 < kini) out.pasar[e.market] = (out.pasar[e.market] || 0) + 1;
    });
    const k = Object.keys(SEBAB).filter((x) => out[x]); out.buntu = k.reduce((a, x) => a + out[x], 0); out.sebab = k.map((x) => SEBAB[x]).join('; ');
    return out;
}
// Menilai ramalan yang sudah jatuh tempo. series(market, code) → { st, bench } atau null. Mengembalikan catatan baru dan jumlah yang baru dinilai.
export function resolveLog(log, series) {
    let done = 0;
    const out = (Array.isArray(log) ? log : []).map((e) => {
        if (!e || e.y != null) return e;
        const q = series(e.market, e.code); if (!q || !q.st) return e;
        // Dinilai dari penutupan AKHIR minggu ke-h: selama minggu itu belum lewat, harganya masih berubah tiap hari dan hasilnya bergantung hari dibukanya.
        const end = e.w + e.h; if (lastW(q.st) <= end || at(q.st, end) == null || at(q.st, e.w) == null) return e;
        if (takBisaDinilai(e, q.st)) return e;
        const dari = (s, r) => { const a = at(s, e.w - 1), b = at(s, end); return a > 0 && b > 0 ? b / (a * r) - 1 : null; };
        let x = null;
        if (e.rs > 0 && e.rb > 0) { const a = dari(q.st, e.rs), b = e.abs ? 0 : dari(q.bench, e.rb); x = a == null || b == null ? null : (1 + a) / (1 + b) - 1; }
        if (!fin(x)) x = e.abs ? ret(q.st, e.h, end) : excess(q.st, q.bench, e.h, end);  // ramalan lama yang belum menyimpan nisbahnya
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
//  Dua patokan: base = selalu menjawab 50%; naif = selalu menjawab angka dasarnya (rate × (1 − rate)), yang lebih sulit dikalahkan bila hasilnya berat sebelah.
//  verdict: 'kurang' (di bawah MIN_N ramalan dinilai), 'lebih-baik' (Brier di bawah KEDUA patokan), 'tidak-lebih-baik'. codes = banyaknya kode berbeda.
export function scoreSummary(log) {
    const all = (Array.isArray(log) ? log : []).filter((e) => e && fin(e.p)), done = all.filter((e) => e.y === 0 || e.y === 1), total = part(done), naif = done.length ? total.rate * (1 - total.rate) : null;
    const cal = [['di bawah 40%', (p) => p < 0.4], ['40% sampai 60%', (p) => p >= 0.4 && p <= 0.6], ['di atas 60%', (p) => p > 0.6]].map(([name, f]) => ({ name, ...part(done.filter((e) => f(e.p))) }));
    return {
        n: done.length, open: all.length - done.length, ...total, base: AG.BASE, naif, codes: new Set(done.map((e) => e.market + ':' + e.code)).size,
        byH: AG.HORIZONS.map((h) => ({ h, open: all.filter((e) => e.h === h && e.y == null).length, ...part(done.filter((e) => e.h === h)) })), cal,
        verdict: done.length < AG.MIN_N ? 'kurang' : total.brier < Math.min(AG.BASE, naif) ? 'lebih-baik' : 'tidak-lebih-baik',
    };
}
