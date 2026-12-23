// ====================================================================
// LAPISAN HARGA LANGSUNG di halaman riset kripto. Menimpa ANGKA HARGA yang sudah digambar (elemen ber-data-live) paling sering sekali sedetik.
//  Zona, skor, grafik, dan semua hitungan lain tetap dari penutupan harian; halaman menulis tanggalnya di samping harga langsung.
//  Tanpa kedip dan tanpa bunyi, dengan sengaja: ini alat untuk memegang bertahun-tahun, bukan layar perdagangan.
// ====================================================================
import { $, esc } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { quoteStream } from '../data/quotes.js';
import { cls, dayStr, p1 } from './eqfmt.js';

const clock = (t, s) => { const w = new Date(t + 7 * 36e5), z = (x) => String(x).padStart(2, '0'); return `${z(w.getUTCHours())}.${z(w.getUTCMinutes())}${s ? '.' + z(w.getUTCSeconds()) : ''} WIB`; };
const zoneAt = (px, ch) => (px <= ch.cheapBelow ? 'murah' : px >= ch.dearAbove ? 'mahal' : 'wajar');

// kit: { money(v) sesuai tombol mata uang, asli(v) selalu mata uang asli, info(kode), day(kode) hari penutupan terakhir, sel() kode yang rinciannya terbuka }
export function makeLive(kit) {
    const Q = {}; let st = 'sambung', refs = null, stream = null, timer = 0;
    const count = (src) => Object.values(Q).filter((q) => q.src === src).length, newest = () => Math.max(0, ...Object.values(Q).map((q) => q.t));
    function status() {
        const b = count('Binance'), g = count('CoinGecko'), t = newest();
        if (st === 'langsung') return [1, `<b>Harga langsung</b> dari Binance untuk ${nf(b)} koin${g ? `, dan tiap menit dari CoinGecko untuk ${nf(g)} koin` : ''} • ${clock(t)}`];
        if (st === 'berkala') return [1, `<b>Harga tiap menit</b> dari CoinGecko untuk ${nf(b + g)} koin; Binance tidak terjangkau dari jaringan ini • ${clock(t)}`];
        if (t) return [0, `<b>Harga langsung terputus</b>, sedang disambung lagi. Yang tampil harga terakhir, ${clock(t)}`];
        return st === 'putus' ? [0, '<b>Harga langsung tidak terjangkau</b> dari jaringan ini. Yang tampil penutupan harian'] : [0, '<b>Harga langsung</b> sedang disambung…'];
    }
    function line() {
        const code = kit.sel(), q = Q[code], a = kit.info(code); if (!a) return '';
        const base = `Zona dan semua hitungan lain memakai penutupan ${dayStr(kit.day(code))} (${kit.money(a.last)}).`;
        if (!q) return `Penutupan harian. ${base}`;
        const z = a.ch ? zoneAt(q.px, a.ch) : null;
        return `<b>Harga langsung</b> ${clock(q.t, true)} dari ${q.src}${fin(q.ch) ? ` • 24 jam <b class="num ${cls(q.ch)}">${p1(q.ch)}</b>` : ''}. ${base}${z && z !== a.zone ? ` <b>Harga langsungnya kira-kira sudah di zona ${z};</b> golongannya baru berubah bila penutupan hariannya juga di sana.` : ''}`;
    }
    const html = (el, h) => { if (el && el.__l !== h) { el.innerHTML = h; el.__l = h; } };
    function paint() {
        document.querySelectorAll('[data-live]').forEach((el) => { const q = Q[el.getAttribute('data-live')]; if (!q) return; const t = el.hasAttribute('data-asli') ? kit.asli(q.px) : kit.money(q.px); if (el.textContent !== t) el.textContent = t; });
        document.querySelectorAll('[data-live-ch]').forEach((el) => { const q = Q[el.getAttribute('data-live-ch')]; if (q && fin(q.ch)) html(el, `<span class="num ${cls(q.ch)}">${p1(q.ch)}</span> 24 jam`); });
        const [on, txt] = status(); html($('live-st'), `<i class="${on ? 'on' : ''}" aria-hidden="true"></i><span>${txt}</span>`);
        html($('live-line'), line());
    }
    const soon = () => { if (!timer) timer = setTimeout(() => { timer = 0; paint(); }, 1000); };
    const go = () => { if (!stream && refs && !document.hidden) stream = quoteStream(refs, (list) => { const first = !Object.keys(Q).length; list.forEach((q) => { Q[q.code] = q; }); if (first) paint(); else soon(); }, (s) => { st = s; soon(); }); };
    const stop = () => { if (stream) { stream.close(); stream = null; } };
    // Tab yang tidak dilihat tidak perlu memakai kuota dan baterai.
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { st = 'sambung'; go(); soon(); } });
    return {
        paint,
        start(r) { stop(); refs = r; Object.keys(Q).forEach((k) => { delete Q[k]; }); st = 'sambung'; go(); },
        // aria-live="off": rincian adalah wilayah yang dibacakan; tanpa ini pembaca layar mengucapkan harga tiap detik.
        px: (code, v, asli) => `<span data-live="${esc(code)}"${asli ? ' data-asli' : ''} aria-live="off">${asli ? kit.asli(v) : kit.money(v)}</span>`,
        ch: (code) => `<div class="small mute" data-live-ch="${esc(code)}" aria-live="off">&nbsp;</div>`,
        line: '<p id="live-line" class="live-line mt8" aria-live="off"></p>', status: '<span id="live-st" aria-live="off"></span>',
    };
}
