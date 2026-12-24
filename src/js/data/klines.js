// ====================================================================
// CANDLE MULTI-RENTANG — dari 1 detik sampai 1 minggu, dengan pembaruan langsung.
//   • Riwayat : Binance REST /api/v3/klines (cermin data-api.binance.vision dulu), 1.000 candle terakhir.
//   • Langsung: WebSocket @kline_<rentang>. Bila WebSocket tidak bisa dibuka (jaringan kantor, pemblokir), halaman
//               beralih sendiri ke "tanya ulang berkala" lewat REST; statusnya selalu ditulis di layar.
//  Tidak ada data yang dikarang: bila pasangan <koin>/USDT tidak ada di Binance, grafik menulis "tidak tersedia".
// ====================================================================
// k = nama rentang di Binance; H = panjang kerucut ramalan (dalam candle); hz = panjang itu dalam kata
import { CFG, DAY } from '../config.js';
import { getJson } from '../core/net.js';
import { bnOf } from '../core/state.js';
import { clamp } from '../core/util.js';

export const TF = [
    { k: '1s', nama: '1 dtk', ms: 1000, H: 60, hz: '1 menit' },
    { k: '1m', nama: '1 mnt', ms: 60000, H: 60, hz: '1 jam' },
    { k: '5m', nama: '5 mnt', ms: 300000, H: 48, hz: '4 jam' },
    { k: '15m', nama: '15 mnt', ms: 900000, H: 48, hz: '12 jam' },
    { k: '1h', nama: '1 jam', ms: 3600000, H: 48, hz: '2 hari' },
    { k: '4h', nama: '4 jam', ms: 14400000, H: 42, hz: '7 hari' },
    { k: '1d', nama: '1 hari', ms: DAY, H: 30, hz: '30 hari' },
    { k: '1w', nama: '1 mgg', ms: 7 * DAY, H: 26, hz: '6 bulan' },
];
export const tfOf = (k) => TF.find((f) => f.k === k) || TF[4];
// Satu candle dari baris Binance [waktu buka, buka, tertinggi, terendah, tutup, volume, …]; null bila ada angka yang tidak sah
export function parseKline(k) {
    if (!Array.isArray(k)) return null;
    const c = { t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] };
    return c.t > 0 && c.o > 0 && c.h > 0 && c.l > 0 && c.c > 0 && c.v >= 0 && c.h >= c.l ? c : null;
}
// Sambung satu candle ke deret: 'ubah' = candle berjalan diperbarui, 'baru' = candle baru dibuka, '' = diabaikan (lebih tua dari ujung deret)
export function mergeKline(arr, k, max) {
    const last = arr[arr.length - 1];
    if (last && k.t === last.t) { arr[arr.length - 1] = k; return 'ubah'; }
    if (!last || k.t > last.t) { arr.push(k); while (arr.length > max) arr.shift(); return 'baru'; }
    return '';
}
// Tambal deret dengan baris REST menurut waktu buka (deret diubah di tempat): candle yang hilang disisipkan, candle lama yang membeku ditimpa.
//  Untuk waktu buka yang sama dipakai yang volumenya lebih besar, karena volume satu candle hanya bisa bertambah. Bila jedanya lebih panjang
//  dari yang bisa diambil sekali minta, bagian sebelum lubang dibuang: grafik lebih pendek, tetapi tidak berlubang.
//  Kembalian: baru = candle sesudah ujung lama, ganti = bagian lama dibuang, ubah = ada yang berubah.
export function mergeRows(arr, rows, max, ms) {
    if (!rows.length) return { baru: 0, ganti: false, ubah: false };
    const a = rows[0].t, z = rows[rows.length - 1].t, end = arr.length ? arr[arr.length - 1].t : 0, had = new Map(arr.map((k) => [k.t, k])), old = arr.filter((k) => k.t < a);
    const ganti = old.length > 0 && a - old[old.length - 1].t > ms, same = (p, q) => !!p && ['o', 'h', 'l', 'c', 'v'].every((k) => p[k] === q[k]);
    const mid = rows.map((k) => { const h = had.get(k.t); return h && h.v > k.v ? h : k; }), out = (ganti ? [] : old).concat(mid, arr.filter((k) => k.t > z)).slice(-max);
    const ubah = out.length !== arr.length || out.some((k) => !same(had.get(k.t), k));
    arr.splice(0, arr.length, ...out);
    return { baru: mid.filter((k) => k.t > end).length, ganti, ubah };
}
export async function loadKlines(sym, tf, limit) {
    let last = null;
    for (let i = 0; i < CFG.BINANCE.length; i++) {
        try {
            const d = await getJson(`${CFG.BINANCE[i]}/api/v3/klines?symbol=${encodeURIComponent(bnOf(sym))}USDT&interval=${tf}&limit=${limit || CFG.KL_LIMIT}`, 15000);
            const rows = (Array.isArray(d) ? d : []).map(parseKline).filter(Boolean);
            if (rows.length) return rows;
            last = new Error('kosong');
        } catch (e) { if (e.status === 400) { e.none = true; throw e; } last = e; }
    }
    throw last || new Error('kosong');
}
// Aliran langsung. onKline(candle) tiap ada pembaruan; onState('sambung' | 'langsung' | 'berkala' | 'putus').
//  Mengembalikan { close() }. Urutan: tiap alamat WebSocket dicoba; yang pernah tersambung lalu putus dicoba lagi dengan jeda
//  yang makin panjang; bila tidak ada yang bisa dibuka, beralih ke REST berkala.
export function klineStream(sym, tf, onKline, onState) {
    let ws = null, closed = false, host = 0, retry = 0, timer = 0, poll = 0, guard = 0;
    const name = bnOf(sym).toLowerCase() + 'usdt@kline_' + tf, every = clamp(tfOf(tf).ms / 2, 2000, 30000);
    const startPoll = () => {
        const tick = () => loadKlines(sym, tf, 2).then((rows) => { if (!closed) { onState('berkala'); rows.forEach((k) => onKline(k)); } }, () => { if (!closed) onState('putus'); });
        tick(); poll = setInterval(tick, every);
    };
    const open = () => {
        if (closed) return;
        if (typeof WebSocket === 'undefined' || host >= CFG.BINANCE_WS.length) { startPoll(); return; }
        let ok = false;
        try { ws = new WebSocket(CFG.BINANCE_WS[host] + '/ws/' + name); } catch (e) { host++; open(); return; }
        onState('sambung');
        // Jaringan yang menelan paket (bukan menolak) membuat WebSocket menggantung tanpa pernah "tutup": tanpa batas ini grafik berhenti di "menyambung…"
        const sock = ws; clearTimeout(guard); guard = setTimeout(() => { if (!ok && !closed && ws === sock) { sock.onclose = sock.onerror = sock.onopen = null; try { sock.close(); } catch (e) { /* sudah tertutup */ } host++; retry = 0; onState('putus'); open(); } }, CFG.WS_OPEN_MS);
        ws.onopen = () => { ok = true; retry = 0; clearTimeout(guard); onState('langsung'); };
        ws.onmessage = (m) => { try { const d = JSON.parse(m.data), k = d && d.k, c = k ? parseKline([k.t, k.o, k.h, k.l, k.c, k.v]) : null; if (c) onKline(c); } catch (e) { /* pesan yang bukan candle diabaikan */ } };
        ws.onerror = () => { try { sock.close(); } catch (e) { /* sudah tertutup */ } };
        ws.onclose = () => {
            clearTimeout(guard);
            if (closed) return;
            if (!ok || retry >= 3) { host++; retry = 0; } else retry++;
            onState('putus'); timer = setTimeout(open, ok ? Math.min(15000, 1000 * Math.pow(2, retry)) : 60);
        };
    };
    open();
    return { close() { closed = true; clearTimeout(timer); clearTimeout(guard); clearInterval(poll); if (ws) { try { ws.close(); } catch (e) { /* sudah tertutup */ } } } };
}
// Aliran langsung yang tidak berlubang. Tiap kali sambungan mulai mengalir (pertama kali, sesudah jeda, atau sesudah putus), candle sejak ujung
//  deret diminta lagi lewat REST; candle langsung ditahan dulu sampai tambalan itu masuk. Bila REST gagal, candle langsung tetap ditampilkan dan
//  tambalannya diulang tiap 15 detik sampai berhasil. rows diubah di tempat; onChange({ baru, ganti, ubah }) hanya bila ada yang berubah.
export function klineFeed(sym, tf, rows, max, onChange, onState, dep) {
    const D = Object.assign({ load: loadKlines, stream: klineStream, now: Date.now, jeda: 15000 }, dep), ms = tfOf(tf).ms, tail = () => (rows.length ? rows[rows.length - 1].t : 0);
    let closed = false, wait = null, from = 0, seq = 0, timer = 0, was = '';        // wait = candle yang ditahan, from = candle terakhir sebelum lubang
    const later = () => { if (!timer) timer = setTimeout(patch, D.jeda); };
    const put = (k) => {
        const l = rows[rows.length - 1];
        if (l && k.t === l.t && k.v < l.v) return '';                               // pesan yang lebih tua dari tambalan
        if (l && k.t - l.t > ms) { if (!from) from = l.t; later(); }
        return mergeKline(rows, k, max);
    };
    function patch() {
        clearTimeout(timer); timer = 0; if (!wait) wait = []; if (!from) from = tail();
        const me = ++seq, n = clamp(Math.ceil((D.now() - from) / ms) + 2, 3, CFG.KL_LIMIT);
        const done = (got) => {
            if (closed || me !== seq) return;
            const r = got ? mergeRows(rows, got, max, ms) : { baru: 0, ganti: false, ubah: false }, q = wait; wait = null;
            if (got) from = 0; else later();
            q.forEach((k) => { const st = put(k); if (st) r.ubah = true; if (st === 'baru') r.baru++; });
            if (r.ubah) onChange(r);
        };
        // Jam perangkat yang terlambat membuat permintaan terlalu pendek: bila ujung deret tidak ikut terambil, minta sepanjang mungkin
        D.load(sym, tf, n).then((got) => (got[0].t > from && n < CFG.KL_LIMIT ? D.load(sym, tf, CFG.KL_LIMIT) : got)).then(done, () => done(null));
    }
    const st = D.stream(sym, tf, (k) => {
        if (closed) return;
        if (wait) { wait.push(k); return; }
        const r = put(k); if (r) onChange({ baru: r === 'baru' ? 1 : 0, ganti: false, ubah: true });
    }, (x) => { if (x === 'langsung' || (x === 'berkala' && was !== 'berkala')) patch(); was = x; onState(x); });
    return { close() { closed = true; clearTimeout(timer); st.close(); } };
}
