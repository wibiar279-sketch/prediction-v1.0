import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { fin } from '../core/util.js';
import { CORR_MIN, LAGS, WEEK, bhPass, fisher, pearson, ranksOf, wkOf } from './stats.js';

// Imbal hasil log mingguan dari deret [[t, nilai]]; hanya untuk dua minggu yang berurutan (minggu bolong tidak disambung)
export function retMap(ks) {
    const out = {}; if (!Array.isArray(ks)) return out;
    for (let i = 1; i < ks.length; i++) { const a = ks[i - 1], b = ks[i]; if (a[1] > 0 && b[1] > 0 && wkOf(b[0]) - wkOf(a[0]) === 1) out[wkOf(b[0])] = Math.log(b[1] / a[1]); }
    return out;
}
export const lastWk = (ks) => (Array.isArray(ks) && ks.length ? wkOf(ks[ks.length - 1][0]) : null);
// Pasangan imbal hasil x (mundur `lag` minggu) dan y pada `win` minggu yang berakhir di minggu `end`
export function pairsOf(rx, ry, end, win, lag) {
    const x = [], y = [];
    for (let w = end - win + 1; w <= end; w++) { const a = rx[w - (lag || 0)], b = ry[w]; if (fin(a) && fin(b)) { x.push(a); y.push(b); } }
    return { x, y };
}
// Korelasi dua deret pada jendela `win` minggu terakhir. null bila pasangannya kurang dari 52 (atau kurang dari 80% jendela).
export function corrOf(ksX, ksY, win, lag) {
    const end = Math.min(lastWk(ksX) == null ? -1 : lastWk(ksX), lastWk(ksY) == null ? -1 : lastWk(ksY));
    if (end < 0) return null;
    const p = pairsOf(retMap(ksX), retMap(ksY), end, win, lag), c = pearson(p.x, p.y);
    if (!c || c.n < CORR_MIN || c.n < win * 0.8) return null;
    const f = fisher(c.r, c.n), rx = ranksOf(p.x), ry = ranksOf(p.y), s = pearson(rx, ry);
    return { r: c.r, n: c.n, lo: f.lo, hi: f.hi, p: f.p, rs: s ? s.r : null, zero: f.lo <= 0 && f.hi >= 0, beta: c.beta, r2: c.r * c.r };
}
// Garis korelasi bergulir: [[t, r]] untuk tiap minggu yang jendelanya penuh (≥ 80% pasangan ada)
export function rollCorr(ksX, ksY, win) {
    const rx = retMap(ksX), ry = retMap(ksY), a = lastWk(ksX), b = lastWk(ksY), out = [];
    if (a == null || b == null) return out;
    const end = Math.min(a, b), start = Math.max(wkOf(ksX[0][0]), wkOf(ksY[0][0])) + win;
    for (let w = start; w <= end; w++) { const p = pairsOf(rx, ry, w, win, 0), c = p.x.length >= win * 0.8 ? pearson(p.x, p.y) : null; if (c) out.push([w * WEEK, c.r]); }
    return out;
}
// Harga pada minggu ke-w dari deret [[t, c]] (pencarian biner pada indeks minggu); null bila tidak ada tepat di minggu itu atau minggu sebelumnya
export function pxWk(ks, w) {
    let lo = 0, hi = ks.length - 1, ans = null;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (wkOf(ks[m][0]) <= w) { ans = m; lo = m + 1; } else hi = m - 1; }
    return ans != null && w - wkOf(ks[ans][0]) <= 1 ? ks[ans][1] : null;
}
// Kekayaan relatif: memegang koin ini selama `weeks` minggu dibanding memegang pembandingnya. 1 = sama; 0,5 = tinggal separuhnya.
export function relPerf(ks, ksB, weeks) {
    const a = lastWk(ks), b = lastWk(ksB); if (a == null || b == null) return null;
    const end = Math.min(a, b), c1 = pxWk(ks, end), c0 = pxWk(ks, end - weeks), b1 = pxWk(ksB, end), b0 = pxWk(ksB, end - weeks);
    return c1 && c0 && b1 && b0 ? (c1 / c0) / (b1 / b0) : null;
}
// Saat pembanding jatuh lebih dari 10% dalam seminggu: rata-rata gerak koin ini pada minggu-minggu itu (jendela 156 minggu). Minimal 4 kejadian.
export function downWeeks(ks, ksB, win, thr) {
    const rx = retMap(ksB), ry = retMap(ks), a = lastWk(ks), b = lastWk(ksB); if (a == null || b == null) return null;
    const end = Math.min(a, b), cut = Math.log(1 + (thr || -0.10)); let n = 0, sx = 0, sy = 0;
    for (let w = end - (win || 156) + 1; w <= end; w++) if (fin(rx[w]) && fin(ry[w]) && rx[w] <= cut) { n++; sx += Math.exp(rx[w]) - 1; sy += Math.exp(ry[w]) - 1; }
    return n >= 4 ? { n, btc: sx / n, coin: sy / n } : null;
}
// Rasio dua deret per minggu: [[t, a ÷ b]] (dipakai untuk "koin dalam Bitcoin" dan "Bitcoin dalam ons emas")
export function ratioKs(ks, ksB) {
    const m = {}; (ksB || []).forEach((k) => { m[wkOf(k[0])] = k[1]; });
    return (ks || []).map((k) => [k[0], m[wkOf(k[0])] > 0 ? k[1] / m[wkOf(k[0])] : null]).filter((k) => k[1] > 0);
}
// ---------- ukuran satu koin terhadap Bitcoin dan emas ----------
//  beta 104 minggu, korelasi 52 dan 156 minggu, kekayaan relatif 1/3/5 tahun, gerak saat Bitcoin jatuh, korelasi dengan emas
export const refKs = (k) => (S.ref[k] && Array.isArray(S.ref[k].ks) && S.ref[k].ks.length > 1 ? S.ref[k].ks : null);
export const histKs = (sym) => (S.hist[sym] && Array.isArray(S.hist[sym].ks) && S.hist[sym].ks.length > 1 ? S.hist[sym].ks : null);
const relCache = {};
export function relOf(sym) {
    const ks = histKs(sym), kb = histKs('BTC'), kg = refKs('gold');
    if (!ks) return null;
    const tail = (k) => (k ? k.length + '/' + k[k.length - 1][0] + '/' + k[k.length - 1][1] : 0), key = sym + ':' + tail(ks) + ':' + tail(kb) + ':' + tail(kg);      // v1.1: harga penutupan terakhir ikut jadi kunci
    if (relCache[sym] && relCache[sym].key === key) return relCache[sym].v;
    const isBtc = sym === 'BTC', v = { isBtc, weeks: ks.length };
    if (!isBtc && kb) {
        v.c52 = corrOf(kb, ks, 52, 0); v.c156 = corrOf(kb, ks, 156, 0); v.b104 = corrOf(kb, ks, 104, 0);        // b104.beta = beta terhadap Bitcoin, b104.r2 = porsi gerak yang searah Bitcoin
        v.rel = [52, 156, 260].map((w) => relPerf(ks, kb, w)); v.down = downWeeks(ks, kb, 156, -0.10);
    }
    v.gold52 = kg ? corrOf(kg, ks, 52, 0) : null; v.gold156 = kg ? corrOf(kg, ks, 156, 0) : null;
    relCache[sym] = { key, v };
    return v;
}
// Putusan "ada alasan memegang koin ini LEBIH dari Bitcoin?" — hanya dari data harga, bukan ramalan.
//  Dasarnya: dalam jendela 5 tahun, sebagian besar koin kalah dari Bitcoin (lihat bagian Korelasi). Jadi patokannya Bitcoin, dan koin lain yang harus membuktikan diri.
export function vsBtc(rel) {
    if (!rel) return { k: 'data', tone: 'mute', chip: 'data kurang', t: 'Riwayat harganya belum tersedia, jadi belum bisa dibandingkan dengan Bitcoin.' };
    if (rel.isBtc) return { k: 'patokan', tone: 'acc', chip: 'patokan', t: 'Bitcoin adalah patokannya: tiap koin lain di halaman ini diukur terhadap Bitcoin.' };
    const r = rel.rel || [], have = r.filter(fin), x = (v) => nf(v, 2) + '×';
    if (!fin(r[1])) return { k: 'pendek', tone: 'warn', chip: 'riwayat < 3 th', t: 'Riwayatnya di Binance belum 3 tahun' + (fin(r[0]) ? ' (setahun terakhir ' + x(r[0]) + ' dibanding memegang Bitcoin)' : '') + '. Terlalu pendek untuk menilai pegangan 5–10 tahun; koin muda paling sering gugur.' };
    const win = have.filter((v) => v > 1).length, lbl = ['1 tahun', '3 tahun', '5 tahun'], list = r.map((v, i) => (fin(v) ? lbl[i] + ' ' + x(v) : null)).filter(Boolean).join(', ');
    if (r[1] > 1 && win === have.length) return { k: 'unggul', tone: 'up', chip: 'unggul dari BTC', t: 'Mengalahkan Bitcoin di semua jendela yang datanya ada (' + list + '). Itu jarang. Tetap bukan jaminan: yang unggul kemarin sering berbalik.' };
    if (win === 0) return { k: 'kalah', tone: 'dn', chip: 'kalah dari BTC', t: 'Kalah dari Bitcoin di semua jendela yang datanya ada (' + list + '). Dari harga saja, belum ada alasan memegangnya lebih dari Bitcoin; alasannya harus datang dari hal lain (pendapatan, pemakaian) dan harus bisa Anda tulis.' };
    return { k: 'campur', tone: 'warn', chip: 'campur vs BTC', t: 'Campur: ' + list + ' dibanding memegang Bitcoin. Unggul di satu masa, kalah di masa lain; hasilnya sangat bergantung kapan membeli.' };
}
// Kalimat untuk orang awam dari satu korelasi
export function corrWord(c) {
    if (!c) return 'belum cukup data';
    if (c.zero) return 'tidak bisa dibedakan dari nol';
    const a = Math.abs(c.r), s = a >= 0.7 ? 'kuat' : a >= 0.4 ? 'sedang' : 'lemah';
    return (c.r > 0 ? 'searah, ' : 'berlawanan, ') + s;
}
// ---------- THE FED: masa suku bunga naik / datar / turun, dan gerak Bitcoin pada masa itu (deskriptif) ----------
//  Masa ditentukan dari perubahan batas atas target suku bunga selama 26 minggu sebelumnya (> +0,2 poin = naik, < −0,2 = turun).
//  Hanya beberapa siklus sejak 2017: ini cerita tentang masa lalu, bukan alat penentu waktu.
export function fedRegimes(fedKs, btcKs) {
    if (!fedKs || !btcKs || fedKs.length < 60) return null;
    const fw = {}, rb = retMap(btcKs), out = { naik: { n: 0, s: 0, ep: 0 }, datar: { n: 0, s: 0, ep: 0 }, turun: { n: 0, s: 0, ep: 0 } };
    fedKs.forEach((k) => { fw[wkOf(k[0])] = k[1]; });
    let prev = '', first = null, last = null;
    Object.keys(rb).map(Number).sort((a, b) => a - b).forEach((w) => {
        const now = fw[w], old = fw[w - 26]; if (!fin(now) || !fin(old)) return;
        const g = now - old > 0.2 ? 'naik' : now - old < -0.2 ? 'turun' : 'datar';
        out[g].n++; out[g].s += rb[w]; if (g !== prev) { out[g].ep++; prev = g; }
        if (first == null) first = w; last = w;
    });
    if (first == null) return null;
    ['naik', 'datar', 'turun'].forEach((g) => { const o = out[g]; o.yr = o.n >= 13 ? Math.exp(o.s / o.n * 52) - 1 : null; });
    return { by: out, from: first * WEEK, to: last * WEEK, weeks: out.naik.n + out.datar.n + out.turun.n };
}
// ---------- STABLECOIN: apakah perubahan suplai mendahului Bitcoin? Jeda ditetapkan di muka (0, 1, 4, 13 minggu), diuji di dua paruh data ----------
export function lagTest(ksX, ksY, win) {
    const rx = retMap(ksX), ry = retMap(ksY), a = lastWk(ksX), b = lastWk(ksY); if (a == null || b == null) return null;
    const end = Math.min(a, b), half = Math.floor(win / 2);
    const rows = LAGS.map((lag) => {
        const all = pairsOf(rx, ry, end, win, lag), c = pearson(all.x, all.y);
        if (!c || c.n < CORR_MIN * 2) return { lag, none: true };
        const h1 = pairsOf(rx, ry, end - half, win - half, lag), h2 = pairsOf(rx, ry, end, half, lag), c1 = pearson(h1.x, h1.y), c2 = pearson(h2.x, h2.y), f = fisher(c.r, c.n);
        return { lag, r: c.r, n: c.n, lo: f.lo, hi: f.hi, p: f.p, r1: c1 ? c1.r : null, r2: c2 ? c2.r : null, same: !!(c1 && c2 && c1.r * c2.r > 0 && c1.r * c.r > 0) };
    });
    const pass = bhPass(rows.map((r) => (r.none ? null : r.p)), 0.10);
    rows.forEach((r, i) => { r.real = !r.none && pass[i] && r.same; });
    return rows;
}
