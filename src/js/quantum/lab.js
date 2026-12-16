import { setText } from '../core/dom.js';
import { S } from '../core/state.js';
import { clamp, fin, str } from '../core/util.js';
import { histKs, lastWk, pairsOf, pxWk, retMap } from '../domain/relative.js';
import { CORR_MIN, WEEK, pearson, wkOf } from '../domain/stats.js';
import { qaeRun } from './qae.js';
import { qaoaRun } from './qaoa.js';
import { hashStr, rngOf } from './rng.js';
import { renderLab } from '../ui/lab.js';
import { rowsNow } from '../ui/sections.js';

// ====================================================================
// LAB KUANTUM (i2 v1.1) — SIMULASI algoritma kuantum di prosesor biasa. Bukan komputer kuantum, dan tidak lebih cepat dari hitungan biasa.
//
//  Browser tidak punya qubit. Yang dijalankan di sini adalah tiruan matematisnya (vektor keadaan): tiap gerbang kuantum dihitung
//  sebagai perkalian angka biasa. Untuk n qubit dibutuhkan 2^n angka, jadi tiruan ini makin lambat, bukan makin cepat.
//
//  Isi lab (semua ditetapkan SEBELUM melihat hasil; tidak ada angka yang disetel supaya tampak bagus):
//   1. MODEL     : peluang sebuah koin mengalahkan Bitcoin dalam 52 minggu. Dibuat dari selisih imbal hasil log mingguan
//                  koin − Bitcoin pada 156 minggu terakhir (minimal 104), diacak ulang per blok 4 minggu, 4.096 kali.
//   2. KUANTUM   : sebaran itu dimuat ke 6 qubit (64 kotak) + 1 qubit penanda; peluangnya ditaksir dengan estimasi amplitudo
//                  (Suzuki dkk. 2020, tanpa estimasi fase). Jawaban eksaknya sudah diketahui: tinggal menjumlah kotak.
//   3. PEMBANDING: "angka dasar" = seberapa sering koin mana pun mengalahkan Bitcoin pada ramalan yang sudah jatuh tempo.
//   4. UJI MAJU  : tiap 13 minggu, ramalan dibuat hanya dari data sebelum tanggal itu, lalu dinilai 52 minggu kemudian (skor Brier).
//   5. PUTUSAN   : lab "menang" hanya bila skor Brier-nya lebih baik ≥ 0,01 dari angka dasar DAN lebih baik di kedua paruh masa uji.
//   6. KERANJANG : QAOA memilih 4 dari paling banyak 10 koin (skor i2 tinggi, tidak saling mengikuti), diadu dengan hitung-semua.
//                  Ini soal memilih, bukan meramal: jawabannya bisa diperiksa saat itu juga.
//  Tidak ada angka lab yang masuk ke saringan, dua skor, putusan aturan, atau lembar yang dikirim ke AI.
// ====================================================================
export const LAB = { H: 52, LOOK: 156, MIN: 104, BLOCK: 4, NS: 4096, QB: 6, STEP: 13, SHOTS: 24, MS: [0, 1, 2, 4, 8, 16], MARGIN: 0.01, MIN_FC: 60, BASE_MIN: 20, K: 4, NQ: 10, P: 3, LAMBDA: 1, QSHOTS: 256, CW: 104 };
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
function labForecast(sym, rc, rb, end) {
    const d = labDiffs(rc, rb, end, LAB.LOOK);
    if (d.length < LAB.MIN) return null;
    const seed = hashStr(sym + ':' + end), bins = labBins(labSims(d, LAB.H, LAB.BLOCK, LAB.NS, rngOf(seed)), LAB.QB), q = qaeRun(bins.p, bins.kneg, rngOf(seed ^ 0x9E3779B9), LAB.SHOTS, LAB.MS);
    // pembanding biaya: undian biasa dengan jumlah panggilan yang sama dengan yang dipakai estimasi amplitudo
    const r2 = rngOf(seed ^ 0x51ED270B); let h = 0; for (let i = 0; i < q.queries; i++) if (r2() < bins.exact) h++;
    return { n: d.length, exact: bins.exact, qae: q.a, se: q.se, queries: q.queries, depth: q.depth, mc: h / q.queries };
}
// Minggu terakhir yang sudah TUTUP (candle minggu berjalan tidak dipakai lab, supaya hasilnya tidak berubah-ubah dalam seminggu)
const labEnd = (kb, now) => { const w = lastWk(kb); return w == null ? null : kb[kb.length - 1][0] + WEEK > now ? w - 1 : w; };
// Hasil sebenarnya: 1 bila memegang koin dari minggu t sampai t+H lebih baik daripada memegang Bitcoin; null bila harganya tidak ada
function labOutcome(ks, kb, t, H) { const c0 = pxWk(ks, t), c1 = pxWk(ks, t + H), b0 = pxWk(kb, t), b1 = pxWk(kb, t + H); return c0 && c1 && b0 && b1 ? ((c1 / c0) / (b1 / b0) > 1 ? 1 : 0) : null; }
// UJI MAJU. hist = { SIMBOL: [[t, c], …] }. Mengembalikan daftar ramalan yang sudah jatuh tempo beserta hasilnya.
//  `tick` (opsional) dipanggil tiap satu tanggal selesai supaya halaman bisa menampilkan kemajuan dan tetap bisa dipakai.
async function labWalk(hist, kb, end, tick) {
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
function labRho(ksA, ksB, end) { const p = pairsOf(retMap(ksA), retMap(ksB), end, LAB.CW, 0), c = p.x.length >= CORR_MIN ? pearson(p.x, p.y) : null; return c ? c.r : null; }
// ====================================================================
// LAB KUANTUM — pengendali dan tampilan. Jalan hanya saat tombolnya ditekan; hasilnya tidak disimpan dan tidak masuk skor.
// ====================================================================
export const labKey = () => { const kb = histKs('BTC'); return kb ? S.coins.map((c) => { const ks = histKs(c.sym); return ks ? c.sym + ks.length : ''; }).join('') + ':' + labEnd(kb, Date.now()) : ''; };
// Kandidat keranjang: koin yang lolos saringan (tanpa Bitcoin, karena Bitcoin patokannya), riwayat ≥ 104 minggu, urut menurut skor i2
function labBasket(now, end) {
    const cands = rowsNow(now).filter((x) => x.A.status === 'lolos' && x.c.sym !== 'BTC' && histKs(x.c.sym) && histKs(x.c.sym).length >= LAB.MIN), keep = [], rho = [];
    for (let i = 0; i < cands.length && keep.length < LAB.NQ; i++) {
        const ks = histKs(cands[i].c.sym), row = keep.map((k) => labRho(histKs(k.c.sym), ks, end));
        if (row.some((v) => v == null)) continue;                         // korelasi yang tidak bisa dihitung tidak ditebak: koinnya dilewati
        rho.forEach((r, j) => r.push(row[j])); rho.push(row.concat([0])); keep.push(cands[i]);
    }
    if (keep.length < LAB.K + 2) return { none: true, n: keep.length };
    const q = qaoaRun(keep.map((x) => (x.A.surv.got + x.A.up.got) / 100), rho, LAB.K), nm = (a) => a.map((i) => keep[i].c.sym);
    const avg = (a) => { let s = 0, n = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { s += rho[a[i]][a[j]]; n++; } return n ? s / n : null; };
    return { q, cand: keep.map((x) => x.c.sym), exact: nm(q.exact), got: nm(q.got), rhoExact: avg(q.exact), rhoAll: avg(keep.map((_, i) => i)) };
}
export async function labRun() {
    if (S.lab.st === 'run') return;
    const kb = histKs('BTC');
    if (!kb) { S.lab = { st: 'err', msg: 'Riwayat harga Bitcoin belum tersedia, jadi lab belum bisa dijalankan.' }; renderLab(); return; }
    const now = Date.now(), t0 = performance.now(), end = labEnd(kb, now), hist = {}, pause = () => new Promise((r) => setTimeout(r, 0));
    S.coins.forEach((c) => { const ks = histKs(c.sym); if (ks) hist[c.sym] = ks; });
    S.lab = { st: 'run', prog: 'menyiapkan data' }; renderLab(); setText('live', 'Lab kuantum sedang berjalan.');
    try {
        await new Promise((r) => setTimeout(r, 40));                       // beri waktu layar menggambar tanda "sedang berjalan"
        const rows = await labWalk(hist, kb, end, (i, n) => { S.lab.prog = 'uji maju: tanggal ' + i + ' dari ' + n; renderLab(); return pause(); });
        const tWalk = performance.now() - t0, rb = retMap(kb);
        S.lab.prog = 'ramalan hari ini dan keranjang'; renderLab(); await pause();
        const today = S.coins.filter((c) => c.sym !== 'BTC' && hist[c.sym]).map((c) => ({ sym: c.sym, name: c.name, f: labForecast(c.sym, retMap(hist[c.sym]), rb, end) })).filter((x) => x.f).sort((a, b) => b.f.exact - a.f.exact);
        const bk = labBasket(now, end);
        S.lab = { st: 'done', key: labKey(), end, n: Object.keys(hist).length, score: labScore(rows), base: rows.length >= LAB.BASE_MIN ? rows.reduce((s, r) => s + r.y, 0) / rows.length : null, today, bk, ms: performance.now() - t0, msWalk: tWalk };
        setText('live', 'Lab kuantum selesai.');
    } catch (e) { S.lab = { st: 'err', msg: 'Lab berhenti karena galat hitung: ' + str(e && e.message, 120) }; }
    renderLab();
}
