import { CFG, DAY } from '../config.js';
import { emit } from '../core/bus.js';
import { umur } from '../core/format.js';
import { errTxt, getJson } from '../core/net.js';
import { S, srcSet } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, pool } from '../core/util.js';
import { histOf } from '../domain/scoring.js';

// ---------- RIWAYAT HARGA (i2 v1.1): disimpan di browser, ditampilkan dulu, lalu disegarkan dengan permintaan kecil ----------
//  v1.0 mengambil 1.000 candle mingguan untuk tiap koin setiap kali halaman dibuka (±1,6 MB). Sekarang:
//   • candle mentah [t, tertinggi, penutupan] disimpan di browser; saat dibuka ulang, halaman langsung tampil dari simpanan;
//   • untuk menyegarkan cukup diambil 12 candle terakhir per koin, lalu disambung ke simpanan (histMerge);
//   • sambungan hanya dipakai bila candle yang sudah tutup SAMA PERSIS di simpanan dan di jawaban baru. Bila ada beda sekecil apa pun,
//     simpanan dibuang dan riwayat penuh diambil ulang. Jadi angkanya sama dengan mengambil penuh, bukan perkiraan.
export const HRAW = {};                                             // simbol → [[t, tertinggi, penutupan], …]; 'PAXG' → [[t, penutupan], …]
const candlesOf = (d) => (Array.isArray(d) ? d : []).map((k) => [+k[0], +k[2], +k[4]]).filter((k) => k[0] > 0 && k[1] > 0 && k[2] > 0);
export const histFrom = (raw) => histOf(raw.map((k) => ({ t: k[0], h: k[1], c: k[2] })));
// Pasangan yang berganti nama di Binance (TON → GRAM, RNDR → RENDER): riwayat sebelum pergantian tersimpan di pasangan lama.
//  Disambung hanya bila (a) pasangan lama berakhir paling lama 2 minggu sebelum pasangan baru mulai dan (b) harganya bersambung
//  (penutupan terakhir lama dan penutupan pertama baru berbeda kurang dari 1,5 kali). Bila tidak, riwayat lama dibuang: riwayat pendek
//  lebih baik daripada riwayat yang salah. Yang sengaja TIDAK disambung: MKR → SKY (satu MKR ditukar 24.000 SKY).
export function histStitch(oldRaw, raw) {
    if (!Array.isArray(oldRaw) || !oldRaw.length || !Array.isArray(raw) || !raw.length) return raw;
    const t0 = raw[0][0], head = oldRaw.filter((k) => k[0] < t0), lastOld = oldRaw[oldRaw.length - 1], r = lastOld[2] / raw[0][2];
    if (!head.length || lastOld[0] < t0 - 14 * DAY || !(r > 1 / 1.5 && r < 1.5)) return raw;
    const same = oldRaw.find((k) => k[0] === t0);
    return head.concat([same ? [t0, Math.max(same[1], raw[0][1]), raw[0][2]] : raw[0]], raw.slice(1));
}
export function histMerge(old, tail) {
    if (!Array.isArray(old) || old.length < 3 || !Array.isArray(tail) || tail.length < 3) return null;
    for (let j = 1; j < tail.length; j++) if (!(tail[j][0] > tail[j - 1][0])) return null;
    let i = old.length - 1; while (i >= 0 && old[i][0] !== tail[0][0]) i--;
    if (i < 0) return null;
    const closed = old.length - 1 - i;                       // candle simpanan yang sudah tutup dan ikut terambil ulang (yang terakhir masih berjalan saat disimpan)
    if (closed < 2 || tail.length < closed + 1 || tail[closed][0] !== old[old.length - 1][0]) return null;
    for (let j = 0; j < closed; j++) { const a = old[i + j], b = tail[j]; if (a.length !== b.length || !a.every((v, q) => v === b[q])) return null; }
    return old.slice(0, i).concat(tail);
}
// Bentuk simpanan: waktu ditulis sebagai hari sejak candle pertama (candle mingguan selalu mulai tepat tengah malam UTC), supaya ringkas
export function histPack(raw) {
    if (!Array.isArray(raw) || raw.length < 2) return null;
    const t0 = raw[0][0], k = [];
    for (let i = 0; i < raw.length; i++) { const d = (raw[i][0] - t0) / DAY; if (!Number.isInteger(d)) return null; k.push(d); for (let q = 1; q < raw[i].length; q++) k.push(raw[i][q]); }
    return { t0, w: raw[0].length, k };
}
export function histUnpack(o) {
    if (!isObj(o) || !fin(o.t0) || !(o.w === 2 || o.w === 3) || !Array.isArray(o.k) || o.k.length < 2 * o.w || o.k.length % o.w) return null;
    const raw = [];
    for (let i = 0; i < o.k.length; i += o.w) { const row = [o.t0 + o.k[i] * DAY]; for (let q = 1; q < o.w; q++) row.push(o.k[i + q]); if (!row.every((v) => fin(v) && v > 0) || (raw.length && !(row[0] > raw[raw.length - 1][0]))) return null; raw.push(row); }
    return raw;
}
export function histCacheWrite() {
    const h = {};
    S.coins.forEach((c) => { const p = HRAW[c.sym] ? histPack(HRAW[c.sym]) : null; if (p) h[c.sym] = p; else if (S.hist[c.sym] && S.hist[c.sym].none) h[c.sym] = { none: 1 }; });
    if (Object.keys(h).length) lsSet(LS.hist, { v: 2, ts: Date.now(), h, g: HRAW.PAXG ? histPack(HRAW.PAXG) : null });
}
// '' = tidak ada simpanan yang layak; 'fresh' = lebih muda dari 30 menit (jaringan tidak perlu); 'stale' = sampai 7 hari (tampil dulu, lalu disegarkan)
export function histCacheRead() {
    const c = lsGet(LS.hist, null), age = isObj(c) ? Date.now() - c.ts : NaN;
    if (!isObj(c) || c.v !== 2 || !(age < CFG.STALE_MS) || age < -60000 || !isObj(c.h)) return '';
    let n = 0;
    S.coins.forEach((x) => {
        const o = Object.prototype.hasOwnProperty.call(c.h, x.sym) ? c.h[x.sym] : null, raw = o && !o.none ? histUnpack(o) : null;
        if (raw && raw[0].length === 3) { HRAW[x.sym] = raw; S.hist[x.sym] = histFrom(raw); n++; } else if (o && o.none === 1) S.hist[x.sym] = { none: true };
    });
    if (!n) return '';
    const g = histUnpack(c.g);
    if (g && g[0].length === 2 && g.length >= 10) { HRAW.PAXG = g; S.ref.gold = { ks: g, px: g[g.length - 1][1], first: g[0][0], last: g[g.length - 1][0], ts: c.ts }; srcSet('emas', 'ok', 'dari simpanan ' + umur(age)); }
    srcSet('riwayat', 'ok', 'dari simpanan ' + umur(age) + ' • ' + n + ' koin'); S.histTs = c.ts;
    return age < CFG.CACHE_MS && g ? 'fresh' : 'stale';
}
// full = true (tombol "Muat ulang"): simpanan diabaikan dan riwayat penuh diambil lagi
async function loadHistOne(c, full) {
    let last = null; const old = full ? null : HRAW[c.sym];
    for (let i = 0; i < CFG.BINANCE.length; i++) {
        try {
            const url = (lim) => `${CFG.BINANCE[i]}/api/v3/klines?symbol=${encodeURIComponent(c.bn || c.sym)}USDT&interval=1w&limit=${lim}`;
            let raw = old ? histMerge(old, candlesOf(await getJson(url(CFG.HIST_TAIL), 15000))) : null;
            if (!raw) {
                raw = candlesOf(await getJson(url(1000), 15000));
                // pasangan lama: bila Binance tidak lagi melayaninya (400) atau jaringan gagal, riwayat pasangan baru saja yang dipakai
                if (raw.length && c.bnOld) try { raw = histStitch(candlesOf(await getJson(`${CFG.BINANCE[i]}/api/v3/klines?symbol=${encodeURIComponent(c.bnOld)}USDT&interval=1w&limit=1000`, 15000)), raw); } catch (e) { /* tanpa riwayat lama */ }
            }
            if (raw.length) { HRAW[c.sym] = raw; S.hist[c.sym] = histFrom(raw); return true; }
            last = new Error('kosong');
        } catch (e) {
            if (e.status === 400) { delete HRAW[c.sym]; S.hist[c.sym] = { none: true }; return true; }      // simbol tidak dikenal Binance: koin ini tidak diperdagangkan di sana
            last = e;
        }
    }
    if (!(HRAW[c.sym] && S.hist[c.sym] && S.hist[c.sym].ks)) S.hist[c.sym] = { err: errTxt(last) };        // gagal menyegarkan: riwayat dari simpanan tetap dipakai
    return false;
}
export async function loadHistAll(full) {
    srcSet('riwayat', 'muat');
    let ok = 0, bad = 0;
    await pool(S.coins, 8, async (c) => { if (await loadHistOne(c, full)) ok++; else bad++; emit('render:soon'); });      // 8 bersamaan: tiap panggilan berbobot 2 dari batas 6.000 per menit di Binance
    const kept = S.coins.filter((c) => HRAW[c.sym]).length;
    srcSet('riwayat', ok ? 'ok' : 'gagal', ok ? 'Binance • ' + ok + ' koin' + (bad ? ', ' + bad + ' gagal' : '') : 'Binance tidak terjangkau' + (kept ? ' • yang tampil dari simpanan' : ''));
}
