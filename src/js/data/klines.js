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
