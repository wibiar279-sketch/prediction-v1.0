// ====================================================================
// PEMBANDING MAPAN (v2.4) — koin mana yang layak dijadikan garis pembanding di grafik, dan hitungan perbandingannya.
//  "Mapan" di sini BUKAN "aman" atau "stabil harganya": Bitcoin sendiri bergejolak ±45% setahun. Artinya hanya: sudah terbukti bertahan.
//  Empat kriteria, ditetapkan sebelum hasilnya dilihat (17 Des 2026), dihitung ulang tiap halaman dibuka:
//   1. pulih   : sudah sedikitnya DUA kali jatuh ≥ 70% dari puncak penutupan mingguan lalu mencetak puncak baru;
//   2. besar   : peringkat nilai pasar ≤ 10 dan volume sehari ≥ US$500 juta;
//   3. tenang  : gejolak 2 tahun terakhir tidak lebih dari 1,5 kali gejolak Bitcoin;
//   4. utuh    : harganya belum jatuh 90% dari puncak (batas yang sama dengan skor "Ruang naik").
//  Batas lulus (3 dari 4) dipilih SESUDAH hasil dilihat. Pada 17 Des 2026: BTC dan XRP lolos 4; ETH, BNB, SOL lolos 3; TRX dan HYPE lolos 2;
//  24 koin lain lolos paling banyak 1.
//  BTC dan ETH selalu ditampilkan sebagai patokan (pilihan pemakai), berapa pun kriteria yang lolos, dan rapornya tetap ditulis.
// ====================================================================
import { CFG } from '../config.js';
import { fin } from '../core/util.js';

export const BENCH = { FIXED: ['BTC', 'ETH'], PASS: 3, DEEP: 0.70, RECOV: 2, RANK: 10, VOL: 5e8, CALM: 1.5, W2Y: 104, MIN_W: 60, MAX_ON: 3 };

// Berapa kali deret penutupan jatuh ≥ deep dari puncaknya lalu mencetak puncak baru. ks: [[t, penutupan], …]
export function recoveries(ks, deep = BENCH.DEEP) {
    let peak = 0, low = Infinity, wasDeep = false, n = 0;
    if (!ks) return 0;
    for (let i = 0; i < ks.length; i++) {
        const c = ks[i][1];
        if (c > peak) { if (wasDeep) n++; peak = c; low = c; wasDeep = false; } else { if (c < low) low = c; if (low / peak - 1 <= -deep) wasDeep = true; }
    }
    return n;
}
// Gejolak setahun dari imbal hasil log mingguan `weeks` minggu terakhir; null bila riwayat kurang dari MIN_W minggu
export function volAnn(ks, weeks = BENCH.W2Y) {
    if (!ks || ks.length < BENCH.MIN_W + 1) return null;
    const t = ks.slice(-(weeks + 1)), r = [];
    for (let i = 1; i < t.length; i++) if (t[i][1] > 0 && t[i - 1][1] > 0) r.push(Math.log(t[i][1] / t[i - 1][1]));
    if (r.length < BENCH.MIN_W) return null;
    const m = r.reduce((a, b) => a + b, 0) / r.length, v = r.reduce((a, b) => a + (b - m) * (b - m), 0) / (r.length - 1);
    return Math.sqrt(v * 52);
}
// Rapor empat kriteria. ok = true / false / null (datanya tidak ada, jadi tidak dihitung lolos). mk: data pasar, hist: riwayat mingguan koin, btc: riwayat Bitcoin.
export function benchCheck(mk, hist, btc) {
    const ks = hist && hist.ks, rec = ks ? recoveries(ks) : null, v = ks ? volAnn(ks) : null, vb = btc && btc.ks ? volAnn(btc.ks) : null;
    const x = fin(v) && fin(vb) && vb > 0 ? v / vb : null, dd = mk && mk.ath > 0 && mk.price > 0 ? mk.price / mk.ath - 1 : null;
    const rows = [
        { k: 'pulih', ok: rec == null ? null : rec >= BENCH.RECOV, rec },
        { k: 'besar', ok: mk && fin(mk.rank) && fin(mk.vol) ? mk.rank <= BENCH.RANK && mk.vol >= BENCH.VOL : null, rank: mk ? mk.rank : null, vol: mk ? mk.vol : null },
        { k: 'tenang', ok: x == null ? null : x <= BENCH.CALM, x, v },
        { k: 'utuh', ok: dd == null ? null : dd > CFG.DEEP_DD, dd }
    ];
    return { rows, n: rows.filter((r) => r.ok === true).length, known: rows.filter((r) => r.ok !== null).length };
}
// Daftar pembanding: patokan tetap dulu, lalu koin lain yang lolos ≥ PASS kriteria, diurutkan menurut peringkat nilai pasar.
//  coins: [{ sym }], get(sym) → { mk, hist }. Koin tanpa riwayat harga (tidak ada di Binance) tidak bisa digambar, jadi tidak ikut.
export function benchList(coins, get) {
    const btc = (get('BTC') || {}).hist, out = [];
    coins.forEach((c) => {
        const d = get(c.sym) || {}, fixed = BENCH.FIXED.indexOf(c.sym) >= 0;
        if (d.hist && d.hist.none) return;
        const chk = benchCheck(d.mk, d.hist, btc);
        if (fixed || chk.n >= BENCH.PASS) out.push({ sym: c.sym, fixed, chk, rank: d.mk && fin(d.mk.rank) ? d.mk.rank : 1e9 });
    });
    return out.sort((a, b) => (b.fixed - a.fixed) || (a.fixed ? BENCH.FIXED.indexOf(a.sym) - BENCH.FIXED.indexOf(b.sym) : a.rank - b.rank));
}

// ---------- Hitungan perbandingan di grafik ----------
// Penutupan pembanding diselaraskan ke waktu buka candle koin utama; null bila pembanding tidak punya candle pada waktu itu.
export function alignCloses(rows, other) {
    const m = new Map(); other.forEach((r) => m.set(r.t, r.c));
    return rows.map((r) => (m.has(r.t) ? m.get(r.t) : null));
}
// a, b: penutupan yang sudah selaras (b boleh berisi null). Dari imbal hasil log candle-ke-candle yang berpasangan:
//  korelasi, beta (tiap b bergerak 1%, a bergerak beta%), dan perbandingan gejolak. null bila pasangannya kurang dari 30.
export function cmpStats(a, b) {
    const x = [], y = [];
    for (let i = 1; i < a.length; i++) if (a[i] > 0 && a[i - 1] > 0 && b[i] > 0 && b[i - 1] > 0) { y.push(Math.log(a[i] / a[i - 1])); x.push(Math.log(b[i] / b[i - 1])); }
    const n = x.length; if (n < 30) return null;
    const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); sxy += (x[i] - mx) * (y[i] - my); }
    if (!(sxx > 0) || !(syy > 0)) return null;
    return { n, corr: sxy / Math.sqrt(sxx * syy), beta: sxy / sxx, volRatio: Math.sqrt(syy / sxx) };
}
// Perubahan sejak candle `base` sampai candle `at`: koin, pembanding, dan koin DIUKUR DALAM pembanding ((1 + a) / (1 + b) − 1).
export function cmpChange(a, b, base, at) {
    if (!(a[base] > 0) || !(a[at] > 0) || !(b[base] > 0) || !(b[at] > 0)) return null;
    const ra = a[at] / a[base] - 1, rb = b[at] / b[base] - 1;
    return { a: ra, b: rb, rel: (1 + ra) / (1 + rb) - 1 };
}
