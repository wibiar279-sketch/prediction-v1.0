// ====================================================================
// HARGA LANGSUNG untuk halaman riset kripto. Hanya harga dan perubahan 24 jam; semua hitungan halaman tetap dari penutupan harian yang tertanam.
//   1. Binance : satu WebSocket untuk semua koin (aliran miniTicker, pembaruan tiap detik). Cermin data-stream.binance.vision dicoba dulu.
//   2. CoinGecko: satu permintaan tiap menit, untuk koin yang tidak muncul di Binance, atau untuk semua koin bila Binance tidak terjangkau.
//  Harga Binance yang lebih dari 3× atau kurang dari sepertiga penutupan terakhir tidak dipakai: simbolnya bisa milik koin lain. Koinnya lalu ditanyakan
//   ke CoinGecko, yang memakai id unik, jadi jawabannya tidak disaring: koin yang benar-benar jatuh tetap terbaca.
//  Kesegaran dihitung per koin dari asalnya, bukan dari umur harganya (koin sepi bisa lama tidak bertransaksi): lihat fresh().
//  Binance memperdagangkan koin terhadap USDT, dan halaman menulisnya sebagai dolar. USDC/USDT ikut didengar untuk memperingatkan bila keduanya
//   berpisah; harganya tidak dikoreksi, karena yang lepas dari dolar bisa juga USDC.
//  Gagal semua: tidak ada yang ditebak, halaman tetap menampilkan penutupan harian.
// ====================================================================
import { CFG } from '../config.js';
import { getJson } from '../core/net.js';

// RETRY_MS = jeda sesudah kedua alamat gagal bila Binance belum pernah tersambung (jaringannya mungkin memblokir); AGAIN_MS bila tadinya tersambung.
export const QT = { GAP_MS: 8000, POLL_MS: 60000, SILENT_MS: 30000, RETRY_MS: 300000, AGAIN_MS: 15000, CG_FRESH_MS: 180000, MAX_X: 3, PEG: 0.01 };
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
//  onState('sambung' | 'langsung' | 'berkala' | 'putus') tiap keadaan berubah atau perlu ditulis ulang. ever = Binance pernah tersambung di halaman ini.
//  Mengembalikan { close(), fresh(kode) → 'Binance' | 'CoinGecko' | '' (harga lama), odd(kode) → harga Binance-nya janggal, info() → { cgDown, usdt } }.
export function quoteStream(refs, onQuotes, onState, ever = false) {
    const codes = Object.keys(refs), path = '/stream?streams=' + [...new Set([...codes, 'USDC'])].map((c) => c.toLowerCase() + 'usdt@miniTicker').join('/'), cgAt = new Map();
    let sock = null, live = false, closed = false, state = '', host = 0, retry = 0, last = 0, asking = false, asked = 0, cgDown = false, usdc = null, guard = 0, again = 0, gap = 0, seen = new Set(), odd = new Set();
    const say = (x) => { state = x; onState(x); }, cgFresh = (c) => cgAt.has(c) && Date.now() - cgAt.get(c) <= QT.CG_FRESH_MS;
    const hush = (s) => { [guard, again, gap].forEach(clearTimeout); if (s) { s.onopen = s.onmessage = s.onerror = s.onclose = null; try { s.close(); } catch { /* sudah tertutup */ } } };
    const ask = async (min = 15000) => {
        const want = codes.filter((c) => CG_ID[c] && !(live && seen.has(c)));
        if (closed || asking || Date.now() - asked < min) return;
        if (!want.length) { if (!live) say('putus'); return; }
        asking = true; asked = Date.now(); let ok = [];
        try {
            const j = await getJson(`${CFG.CG}/simple/price?ids=${want.map((c) => CG_ID[c]).join(',')}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true&precision=full`, 15000);
            ok = parseSimple(j, want.filter((c) => !(live && seen.has(c)))); cgDown = false;
        } catch { cgDown = true; } finally { asking = false; }
        if (closed) return;
        ok.forEach((q) => cgAt.set(q.code, Date.now()));
        say(live ? 'langsung' : ok.length || (state === 'berkala' && codes.some(cgFresh)) ? 'berkala' : 'putus');
        if (ok.length) onQuotes(ok);
    };
    // Sambungan ini selesai (ditolak, menggantung, diam, atau putus): alamat berikutnya, atau alamat yang sama sesudah jeda bila tadinya hidup.
    const drop = (s, wasLive) => {
        if (closed || s !== sock) return;
        sock = null; live = false; hush(s);
        if (wasLive && retry < 3) retry++; else { host++; retry = 0; }
        const out = host >= CFG.BINANCE_WS.length; if (out) host = 0;
        if (wasLive) say('sambung');
        ask(wasLive ? 15000 : QT.POLL_MS);                              // percobaan yang gagal berulang tidak boleh ikut mengetuk CoinGecko tiap 15 detik
        again = setTimeout(open, out ? (ever ? QT.AGAIN_MS : QT.RETRY_MS) : wasLive ? 1000 * 2 ** retry : 60);
    };
    function open() {
        if (closed) return;
        let s; try { s = new WebSocket(CFG.BINANCE_WS[host] + path); } catch { sock = null; drop(null, false); return; }
        sock = s; seen = new Set(); odd = new Set();
        guard = setTimeout(() => drop(s, false), CFG.WS_OPEN_MS);       // jaringan yang menelan paket tidak pernah mengirim "tutup"
        s.onopen = () => { clearTimeout(guard); last = Date.now(); gap = setTimeout(() => { if (live) ask(); else drop(s, false); }, QT.GAP_MS); };
        s.onmessage = (m) => {
            const q = parseMini(m.data); if (!q) return;
            if (q.code === 'USDC') usdc = q.px;
            if (!(q.code in refs)) return;
            last = Date.now();
            if (!live) { live = ever = true; retry = 0; say('langsung'); }
            if (plausible(q.px, refs[q.code])) { seen.add(q.code); odd.delete(q.code); onQuotes([q]); } else { odd.add(q.code); if (seen.delete(q.code)) ask(); }
        };
        s.onerror = s.onclose = () => drop(s, live);
    }
    // Jaringan kembali: jangan menunggu sisa jeda, dan jangan menunggu soket yang dibuka saat jaringannya masih mati.
    const online = () => {
        if (closed || (live && Date.now() - last < 5000)) return;
        const s = sock; sock = null; hush(s); if (live) { live = false; say('sambung'); }
        host = retry = asked = 0; open(); ask();
    };
    const poll = setInterval(ask, QT.POLL_MS), watch = setInterval(() => { if (live && Date.now() - last > QT.SILENT_MS) drop(sock, true); }, 10000);
    const net = typeof globalThis.addEventListener === 'function' ? globalThis : null; if (net) net.addEventListener('online', online);
    say('sambung'); open();
    return {
        close() { closed = true; hush(sock); sock = null; clearInterval(poll); clearInterval(watch); if (net) net.removeEventListener('online', online); },
        fresh: (c) => (live && seen.has(c) ? 'Binance' : (live || state === 'berkala') && cgFresh(c) ? 'CoinGecko' : ''),
        odd: (c) => live && odd.has(c), info: () => ({ cgDown, usdt: usdc > 0 ? 1 / usdc : null }),
    };
}
