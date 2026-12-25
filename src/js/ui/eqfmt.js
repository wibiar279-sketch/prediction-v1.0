// Pembantu tampilan yang dipakai bersama oleh halaman saham (ui/equity.js) dan blok riset (ui/research.js).
import { esc } from '../core/dom.js';
import { BLN, nf, pct } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { weekMonday } from '../domain/equity.js';

export const TONE = { up: 'ok', warn: 'wrn', dn: 'no', acc: 'acc', mute: 'wait' };
export const VTONE = { up: 'v-up', warn: 'v-warn', dn: 'v-dn', acc: 'v-acc', mute: '' };
export const dayStr = (day) => { const d = new Date(day * 864e5); return d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
export const monStr = (day) => { const d = new Date(day * 864e5); return BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
// Bulan sebuah minggu = bulan HARI PENUTUPANNYA (Jumat di bursa saham, Minggu di kripto), bukan hari Seninnya, dan tidak pernah lewat dari hari data
//  terakhir. Panjang minggu dan hari terakhir ikut pasar yang sedang tampil: diisi setWeek() tiap kali pasar dimuat.
let weekLen = 4, lastDay = Infinity;
export const setWeek = (kripto, last) => { weekLen = kripto ? 6 : 4; lastDay = fin(last) ? last : Infinity; };
export const wkEnd = (w) => Math.min(weekMonday(w) + weekLen, lastDay);
export const wkStr = (w) => monStr(wkEnd(w));
export const mingguIni = () => Math.floor(((Date.now() + 7 * 36e5) / 864e5 + 3) / 7);      // nomor minggu hari ini menurut WIB
// Saat kejadian (kapan data diambil, kapan agen menulis) selalu ditulis menurut WIB. Memotongnya menurut hari UTC membuat satu pengambilan pukul
//  01.03 WIB tertulis dengan dua tanggal di halaman yang sama.
const wib = (iso) => Date.parse(iso) + 7 * 36e5;
export const wibDay = (iso) => (fin(wib(iso)) ? Math.floor(wib(iso) / 864e5) : null);
export const wibTime = (iso) => { const d = new Date(wib(iso)); return fin(d.getTime()) ? `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')} WIB` : ''; };
// Label sumbu uang. `step` = jarak ke tanda terdekat: jumlah desimalnya mengikuti jarak itu, supaya 10.500 tidak tertulis "11 rb" di sebelah 11.000.
const UNIT = [[1e9, ' M', 1e9], [1e6, ' jt', 1e6], [1e4, ' rb', 1e3], [-Infinity, '', 1]];
export function axisMoney(v, step) {
    const [, name, unit] = UNIT.find(([from]) => v >= from), x = v / unit;
    const plain = name === ' M' ? 1 : name === ' jt' ? (x >= 100 ? 0 : 1) : name === ' rb' ? (x < 100 && Math.abs(Math.round(x) / x - 1) > 0.004 ? 1 : 0) : v >= 100 ? 0 : v >= 1 ? 2 : 4;
    return nf(x, step > 0 ? Math.min(6, Math.max(0, Math.ceil(-Math.log10(step / unit) - 1e-6))) : plain) + name;
}
// Seberapa segar data satu pasar. today, lastDay = hari sejak 1970 (UTC); fetched = waktu pengambilan terbaru dari SEMUA pasar di berkas ini;
//  newest = penutupan terbaru di antara semua pasar itu; opened = hari halaman ini dibuka.
//  'segar' = penutupan terakhirnya masih baru. 'libur' = pasar ini diam tetapi pengambilannya jalan: bursanya libur, atau pasar ini saja yang gagal.
//   Buktinya harus ada: pasar lain sudah lebih maju, atau pengambilannya baru beberapa hari lalu.
//  'tab' = datanya masih baik saat halaman dibuka; yang lama adalah tab-nya, jadi cukup dimuat ulang.
//  'basi' = tidak ada pasar yang baru, atau pasar ini diam lebih lama daripada libur bursa terpanjang. Kripto tidak pernah libur.
export const FRESH = { AGE: 4, KRIPTO: 2, HOLIDAY: 11, FETCH: 3 };
export function freshness({ today, lastDay: last, fetched, kripto, newest = null, opened = null }) {
    const age = today - last, f = wibDay(fetched);
    if (age <= (kripto ? FRESH.KRIPTO : FRESH.AGE)) return { key: 'segar', age };
    if (!kripto && age <= FRESH.HOLIDAY && f != null && today - f <= FRESH.AGE && (newest > last || today - f <= FRESH.FETCH)) return { key: 'libur', age };
    return { key: opened != null && opened < today && freshness({ today: opened, lastDay: last, fetched, kripto, newest }).key !== 'basi' ? 'tab' : 'basi', age };
}
export const p0 = (x) => pct(x, 0), p1 = (x) => pct(x, 1);
export const share = (p) => (fin(p) ? nf(p * 100, p > 0 && p < 0.095 ? 1 : 0) + '%' : '–');
export const cls = (x) => (!fin(x) || Math.abs(x) < 0.005 ? '' : x > 0 ? 'up' : 'dn');
export const chip = (c, t, title) => `<span class="chip ${c}"${title ? ` title="${esc(title)}"` : ''}>${esc(t)}</span>`;
export const tile = (k, v, s) => `<div class="tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="s">${s}</div></div>`;
export const verdict = (tone, title, text, raw = false) => `<div class="verdict ${VTONE[tone] || ''} mt8"><div class="vi" aria-hidden="true">${tone === 'up' ? '✓' : tone === 'dn' || tone === 'warn' ? '!' : 'i'}</div><div><div class="vt">${esc(title)}</div><div class="ink2 mt4"${raw ? ' data-raw' : ''}>${esc(text)}</div></div></div>`;
