import { DAY } from '../config.js';
import { S, fxBuilt, fxRate } from './state.js';
import { fin } from './util.js';
import { BLN, nf, pct } from './numfmt.js';

// ---------- angka dan tanggal: satu cara tulis untuk seluruh halaman (titik ribuan, koma desimal) ----------
export { nf, pct, BLN };
export function usd(v) {
    if (!fin(v)) return '–';
    const a = Math.abs(v);
    return 'US$' + nf(v, a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6);
}
export function big(v, pre) {                                      // "US$42,9 miliar", "Rp1,2 juta"
    if (!fin(v)) return '–';
    const a = Math.abs(v), p = pre == null ? 'US$' : pre;
    if (a >= 1e12) return p + nf(v / 1e12, a >= 1e14 ? 0 : a >= 1e13 ? 1 : 2) + ' triliun';
    if (a >= 1e9) return p + nf(v / 1e9, a >= 1e11 ? 0 : 1) + ' miliar';
    if (a >= 1e6) return p + nf(v / 1e6, a >= 1e8 ? 0 : 1) + ' juta';
    if (a >= 1e3) return p + nf(v / 1e3, 0) + ' ribu';
    return p + nf(v, 0);
}
export const rp = (v) => fin(v) ? 'Rp' + nf(Math.round(v), 0) : '–';
// Uang menurut pilihan tampilan (USD atau IDR). Data dari sumbernya selalu dolar; rupiah = dolar × kurs hari ini.
export const curIdr = () => S.cfg.cur === 'idr' && fxRate() > 0;
export function mny(v) { if (!fin(v)) return '–'; if (!curIdr()) return usd(v); const x = v * fxRate(), a = Math.abs(x); return 'Rp' + nf(x, a >= 100 ? 0 : a >= 1 ? 2 : 4); }
export const mnyBig = (v) => (!fin(v) ? '–' : curIdr() ? big(v * fxRate(), 'Rp') : big(v));
export function mnyShort(v) {                                      // untuk tabel dan kartu sempit: T = triliun, M = miliar, jt = juta
    if (!fin(v)) return '–';
    const x = curIdr() ? v * fxRate() : v, a = Math.abs(x), d = (q) => (q >= 100 ? 0 : q >= 10 ? 1 : 2), p = curIdr() ? 'Rp' : 'US$';
    return a >= 1e12 ? p + nf(x / 1e12, d(a / 1e12)) + ' T' : a >= 1e9 ? p + nf(x / 1e9, d(a / 1e9)) + ' M' : a >= 1e6 ? p + nf(x / 1e6, d(a / 1e6)) + ' jt' : p + nf(x, 0);
}
export function mnyAxis(v) {                                       // label sumbu: pendek, supaya muat di tepi grafik
    if (!fin(v)) return '';
    if (!curIdr()) return v >= 1000 ? '$' + nf(v, 0) : v >= 1 ? '$' + nf(v, 2) : '$' + nf(v, v >= 0.01 ? 4 : 6);
    const x = v * fxRate();
    return x >= 1e9 ? nf(x / 1e9, 2) + ' M' : x >= 1e6 ? nf(x / 1e6, 2) + ' jt' : x >= 1e4 ? nf(x / 1e3, 0) + ' rb' : nf(x, x >= 100 ? 0 : 2);
}
export const kali = (x) => fin(x) ? nf(x, x >= 10 ? 0 : 1) + '×' : '–';
export const tgl = (t) => { const d = new Date(t); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); };          // saat kejadian, menurut jam perangkat
export const tglUtc = (t) => { const d = new Date(t); return d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };   // tanggal kalender dari sumber (YYYY-MM-DD = tengah malam UTC): sama di zona waktu mana pun
// Asal dan tanggal kurs yang sedang dipakai, menurut urutan yang sama dengan fxRate()
export const fxNote = () => (S.cfg.fx > 0 ? 'isian Anda' : S.fx ? (S.fx.sim ? 'dari simpanan ' : 'open.er-api.com, diambil ') + tgl(S.fx.ts) : fxBuilt ? 'cadangan di berkas ini, ' + tglUtc(Date.parse(fxBuilt.day)) : '');
export const blnTh = (t) => { const d = new Date(t); return BLN[d.getMonth()] + ' ' + d.getFullYear(); };
export const umur = (ms) => ms < 90000 ? 'baru saja' : ms < 5400000 ? Math.round(ms / 60000) + ' menit lalu' : ms < 36 * 3600000 ? Math.round(ms / 3600000) + ' jam lalu' : Math.round(ms / DAY) + ' hari lalu';
export const nfS = (v, d) => (fin(v) ? (v < 0 ? '−' : '') + nf(Math.abs(v), d) : '–');       // angka bertanda dengan tanda minus tipografi (korelasi, beta)
