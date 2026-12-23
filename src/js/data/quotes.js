// ====================================================================
// HARGA LANGSUNG untuk halaman riset kripto. Hanya harga dan perubahan 24 jam; semua hitungan halaman tetap dari penutupan harian yang tertanam.
//   1. Binance : satu WebSocket untuk semua koin (aliran miniTicker, pembaruan tiap detik). Cermin data-stream.binance.vision dicoba dulu.
//   2. CoinGecko: satu permintaan tiap menit, untuk koin yang tidak muncul di Binance, atau untuk semua koin bila Binance tidak terjangkau.
//  Harga yang lebih dari 3× atau kurang dari sepertiga penutupan terakhir dibuang: lebih mungkin simbolnya milik koin lain daripada harganya benar.
//  Gagal semua: tidak ada yang ditebak, halaman tetap menampilkan penutupan harian.
// ====================================================================
import { CFG } from '../config.js';
import { getJson } from '../core/net.js';

export const QT = { GAP_MS: 8000, POLL_MS: 60000, SILENT_MS: 30000, RETRY_MS: 300000, MAX_X: 3 };
export const CG_ID = {
    BTC: 'bitcoin', ETH: 'ethereum', BNB: 'binancecoin', SOL: 'solana', XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin', TRX: 'tron', LINK: 'chainlink', AVAX: 'avalanche-2',
    LTC: 'litecoin', BCH: 'bitcoin-cash', DOT: 'polkadot', XLM: 'stellar', ATOM: 'cosmos', ETC: 'ethereum-classic', XMR: 'monero', NEAR: 'near', AAVE: 'aave', HBAR: 'hedera-hashgraph',
    ALGO: 'algorand', FIL: 'filecoin', ICP: 'internet-computer', UNI: 'uniswap', SUI: 'sui', HYPE: 'hyperliquid', APT: 'aptos', ARB: 'arbitrum',
};
const num = (x) => { const n = typeof x === 'number' ? x : typeof x === 'string' && x ? Number(x) : NaN; return Number.isFinite(n) ? n : null; };
export const plausible = (px, ref) => px > 0 && ref > 0 && px / ref < QT.MAX_X && ref / px < QT.MAX_X;

// Satu pesan aliran gabungan Binance: { stream, data: { e: '24hrMiniTicker', E: waktu, s: 'BTCUSDT', c: harga terakhir, o: harga 24 jam lalu } }
export function parseMini(raw) {
    let d; try { d = JSON.parse(raw).data; } catch { return null; }
    if (!d || d.e !== '24hrMiniTicker' || typeof d.s !== 'string' || !/^[A-Z0-9]+USDT$/.test(d.s)) return null;
    const px = num(d.c), o = num(d.o);
    return px > 0 ? { code: d.s.slice(0, -4), px, ch: o > 0 ? px / o - 1 : null, t: num(d.E) || Date.now(), src: 'Binance' } : null;
}
// Jawaban /simple/price CoinGecko: { bitcoin: { usd, usd_24h_change, last_updated_at } }
export function parseSimple(j, codes) {
    return codes.map((code) => {
        const id = CG_ID[code], x = j && id && Object.prototype.hasOwnProperty.call(j, id) ? j[id] : null, px = x ? num(x.usd) : null, ch = x ? num(x.usd_24h_change) : null, t = x ? num(x.last_updated_at) : null;
        return px > 0 ? { code, px, ch: ch == null ? null : ch / 100, t: t ? t * 1000 : Date.now(), src: 'CoinGecko' } : null;
    }).filter(Boolean);
}

// refs = { KODE: penutupan harian terakhir dalam dolar }. onQuotes([{ code, px, ch, t, src }]) tiap ada harga baru;
//  onState('sambung' | 'langsung' | 'berkala' | 'putus'). Mengembalikan { close() }.
export function quoteStream(refs, onQuotes, onState) {
    const codes = Object.keys(refs), path = '/stream?streams=' + codes.map((c) => c.toLowerCase() + 'usdt@miniTicker').join('/');
    let sock = null, live = false, closed = false, host = 0, retry = 0, last = 0, asking = false, asked = 0, guard = 0, again = 0, gap = 0, seen = new Set();
    const pass = (list) => { const ok = list.filter((q) => plausible(q.px, refs[q.code])); if (ok.length) onQuotes(ok); return ok; };
    const ask = async () => {
        const want = codes.filter((c) => CG_ID[c] && !(live && seen.has(c)));
        if (closed || asking || Date.now() - asked < 15000) return;
        if (!want.length) { if (!live) onState('putus'); return; }
        asking = true; asked = Date.now();
        try {
            const j = await getJson(`${CFG.CG}/simple/price?ids=${want.map((c) => CG_ID[c]).join(',')}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true&precision=full`, 15000);
            if (closed) return;
            const ok = pass(parseSimple(j, want.filter((c) => !(live && seen.has(c)))));
            if (!live) onState(ok.length ? 'berkala' : 'putus');
        } catch { if (!closed && !live) onState('putus'); } finally { asking = false; }
    };
    // Sambungan ini selesai (ditolak, menggantung, diam, atau putus): alamat berikutnya, atau alamat yang sama sesudah jeda bila tadinya hidup.
    const drop = (s, wasLive) => {
        if (closed || s !== sock) return;
        sock = null; live = false; clearTimeout(guard); clearTimeout(gap);
        if (s) { s.onopen = s.onmessage = s.onerror = s.onclose = null; try { s.close(); } catch { /* sudah tertutup */ } }
        if (wasLive && retry < 3) retry++; else { host++; retry = 0; }
        const out = host >= CFG.BINANCE_WS.length; if (out) host = 0;
        if (wasLive) onState('sambung');
        ask();
        again = setTimeout(open, out ? QT.RETRY_MS : wasLive ? 1000 * 2 ** retry : 60);
    };
    function open() {
        if (closed) return;
        let s; try { s = new WebSocket(CFG.BINANCE_WS[host] + path); } catch { sock = null; drop(null, false); return; }
        sock = s; seen = new Set();
        guard = setTimeout(() => drop(s, false), CFG.WS_OPEN_MS);       // jaringan yang menelan paket tidak pernah mengirim "tutup"
        s.onopen = () => { clearTimeout(guard); last = Date.now(); gap = setTimeout(() => { if (live) ask(); else drop(s, false); }, QT.GAP_MS); };
        s.onmessage = (m) => {
            const q = parseMini(m.data); if (!q || !(q.code in refs)) return;
            last = Date.now();
            if (pass([q]).length) seen.add(q.code);
            if (!live) { live = true; retry = 0; onState('langsung'); }
        };
        s.onerror = s.onclose = () => drop(s, live);
    }
    const poll = setInterval(ask, QT.POLL_MS), watch = setInterval(() => { if (live && Date.now() - last > QT.SILENT_MS) drop(sock, true); }, 10000);
    onState('sambung'); open();
    return { close() { closed = true; [guard, again, gap].forEach(clearTimeout); clearInterval(poll); clearInterval(watch); if (sock) { const s = sock; sock = null; s.onopen = s.onmessage = s.onerror = s.onclose = null; try { s.close(); } catch { /* sudah tertutup */ } } } };
}
