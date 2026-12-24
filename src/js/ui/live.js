// ====================================================================
// LAPISAN HARGA LANGSUNG di halaman riset kripto. Menimpa ANGKA HARGA yang sudah digambar (elemen ber-data-live) paling sering sekali sedetik.
//  Zona, skor, grafik, dan semua hitungan lain tetap dari penutupan harian; halaman menulis tanggalnya di samping harga langsung.
//  "Langsung" hanya ditulis untuk koin yang harganya masih segar menurut asalnya (fresh di data/quotes.js); sisanya disebut harga lama.
//  Tanpa kedip dan tanpa bunyi, dengan sengaja: ini alat untuk memegang bertahun-tahun, bukan layar perdagangan.
// ====================================================================
import { $, esc } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { QT, quoteStream } from '../data/quotes.js';
import { cls, dayStr, p1 } from './eqfmt.js';

// Jam WIB; bila harinya bukan hari ini, tanggalnya ikut ditulis.
const wib = (t) => Math.floor((t + 7 * 36e5) / 864e5), clock = (t, s) => { const w = new Date(t + 7 * 36e5), z = (x) => String(x).padStart(2, '0'); return `${wib(t) === wib(Date.now()) ? '' : dayStr(wib(t)) + ', '}${z(w.getUTCHours())}.${z(w.getUTCMinutes())}${s ? '.' + z(w.getUTCSeconds()) : ''} WIB`; };
const zoneAt = (px, ch) => (px <= ch.cheapBelow ? 'murah' : px >= ch.dearAbove ? 'mahal' : 'wajar');

// kit: { money(v) sesuai tombol mata uang, asli(v) selalu mata uang asli, info(kode), day(kode) hari penutupan terakhir, sel() kode yang rinciannya terbuka }
export function makeLive(kit) {
    const Q = {}; let st = 'sambung', refs = null, stream = null, timer = 0, ever = false;
    // Segar hanya bila asal yang segar itu juga asal harga yang tampil.
    const fresh = (code) => { const f = stream ? stream.fresh(code) : ''; return f && Q[code] && Q[code].src !== f ? '' : f; }, info = () => (stream ? stream.info() : { cgDown: false, usdt: null }), newest = (l) => Math.max(0, ...l.map((c) => Q[c].t));
    // Harga Binance adalah harga dalam USDT. Bila USDT dan USDC berpisah lebih dari 1%, katakan; jangan mengoreksi, karena yang lepas bisa juga USDC.
    const peg = () => { const u = info().usdt; return fin(u) && Math.abs(1 / u - 1) > QT.PEG ? ` <b>Perhatian:</b> di Binance 1 USDT kini ${nf(u, 3)} USDC, jadi salah satunya lepas dari 1 dolar. Harga dari Binance ditulis dengan anggapan 1 USDT = 1 dolar dan bisa meleset.` : ''; };
    function status() {
        const all = Object.keys(refs || {}), got = all.filter((c) => Q[c]), b = got.filter((c) => fresh(c) === 'Binance'), g = got.filter((c) => fresh(c) === 'CoinGecko'), old = got.length - b.length - g.length, none = all.length - got.length;
        if (b.length || g.length) {
            const rest = [old ? `${nf(old)} koin memakai harga lama` : '', none ? `${nf(none)} koin memakai penutupan harian` : ''].filter(Boolean).join(' dan ');
            const tail = `${rest ? `; ${info().cgDown ? 'CoinGecko tidak menjawab, jadi ' : ''}${rest}` : ''}`, at = ` • ${clock(newest([...b, ...g]))}`;
            if (b.length) return [1, `<b>Harga langsung</b> dari Binance untuk ${nf(b.length)} koin${g.length ? `, dan tiap menit dari CoinGecko untuk ${nf(g.length)} koin` : ''}${tail}${at}${peg()}`];
            return [1, `<b>Harga tiap menit</b> dari CoinGecko untuk ${nf(g.length)} koin${tail}. ${ever ? 'Binance terputus, sedang disambung lagi' : 'Binance tidak terjangkau dari jaringan ini'}${at}`];
        }
        if (got.length) return [0, `<b>Harga langsung terputus</b>, sedang disambung lagi. Yang tampil harga terakhir, ${clock(newest(got))}`];
        return st === 'putus' ? [0, '<b>Harga langsung tidak terjangkau</b> dari jaringan ini. Yang tampil penutupan harian'] : [0, '<b>Harga langsung</b> sedang disambung…'];
    }
    function line() {
        const code = kit.sel(), q = Q[code], a = kit.info(code); if (!a) return '';
        const now = !!fresh(code), base = `Zona dan semua hitungan lain memakai penutupan ${dayStr(kit.day(code))} (${kit.money(a.last)}).`;
        const odd = !now && stream && stream.odd(code) ? ` <b>Harga di Binance sekarang berbeda lebih dari ${nf(QT.MAX_X)}× dari penutupan itu,</b> jadi tidak ditampilkan; periksa di sumber lain.` : '';
        if (!q) return `Penutupan harian. ${base}${odd}`;
        const from = `dari ${q.src}${q.src === 'Binance' ? ' (1 USDT dianggap 1 dolar)' : ''}`;
        if (!now) return `<b>Harga terakhir yang diterima</b>, ${clock(q.t, true)}, ${from}. ${base}${odd}`;
        const z = a.ch ? zoneAt(q.px, a.ch) : null;
        return `<b>Harga langsung</b> ${clock(q.t, true)} ${from}${fin(q.ch) ? ` • 24 jam <b class="num ${cls(q.ch)}">${p1(q.ch)}</b>` : ''}. ${base}${z && z !== a.zone ? ` <b>Harga langsungnya kira-kira sudah di zona ${z};</b> golongannya baru berubah bila penutupan hariannya juga di sana.` : ''}`;
    }
    const html = (el, h) => { if (el && el.__l !== h) { el.innerHTML = h; el.__l = h; } };
    function paint() {
        document.querySelectorAll('[data-live]').forEach((el) => { const q = Q[el.getAttribute('data-live')]; if (!q) return; const t = el.hasAttribute('data-asli') ? kit.asli(q.px) : kit.money(q.px); if (el.textContent !== t) el.textContent = t; });
        document.querySelectorAll('[data-live-ch]').forEach((el) => { const q = Q[el.getAttribute('data-live-ch')]; if (q) html(el, !fresh(q.code) ? 'harga lama' : fin(q.ch) ? `<span class="num ${cls(q.ch)}">${p1(q.ch)}</span> 24 jam` : '&nbsp;'); });
        const [on, txt] = status(); html($('live-st'), `<i class="${on ? 'on' : ''}" aria-hidden="true"></i><span>${txt}</span>`);
        html($('live-line'), line());
    }
    const soon = () => { if (!timer) timer = setTimeout(() => { timer = 0; paint(); }, 1000); };
    // Jawaban CoinGecko bisa lebih tua daripada harga Binance yang sudah ada (tepat sesudah sambungan putus): yang lebih tua tidak menimpa. Kecuali bila
    //  harga Binance koin itu baru saja menjadi janggal: harga Binance yang tersimpan justru tidak bisa dipegang lagi.
    const take = (q) => { const o = Q[q.code]; if (!o || q.src === 'Binance' || q.t >= o.t || (stream && stream.odd(q.code))) Q[q.code] = q; };
    const go = () => { if (!stream && refs && !document.hidden) stream = quoteStream(refs, (list) => { const first = !Object.keys(Q).length; list.forEach(take); if (first) paint(); else soon(); }, (s) => { st = s; if (s === 'langsung') ever = true; soon(); }, ever); };
    const stop = () => { if (stream) { stream.close(); stream = null; } };
    // Tab yang tidak dilihat tidak perlu memakai kuota dan baterai. Harganya langsung ditandai lama, supaya sudah benar saat tab dilihat lagi.
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); st = 'sambung'; paint(); } else go(); });
    return {
        paint,
        start(r) { stop(); refs = r; Object.keys(Q).forEach((k) => { delete Q[k]; }); st = 'sambung'; go(); },
        // aria-live="off": rincian adalah wilayah yang dibacakan; tanpa ini pembaca layar mengucapkan harga tiap detik.
        px: (code, v, asli) => `<span data-live="${esc(code)}"${asli ? ' data-asli' : ''} aria-live="off">${asli ? kit.asli(v) : kit.money(v)}</span>`,
        ch: (code) => `<div class="small mute" data-live-ch="${esc(code)}" aria-live="off">&nbsp;</div>`,
        line: '<p id="live-line" class="live-line mt8" aria-live="off"></p>', status: '<span id="live-st" aria-live="off"></span>',
    };
}
