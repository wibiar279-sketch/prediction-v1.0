import { CFG } from '../config.js';
import { errTxt, getJson } from '../core/net.js';
import { S, srcSet } from '../core/state.js';

// ====================================================================
// DATA — semua dari sumber publik, dibaca langsung oleh browser. Yang gagal ditulis "tidak tersedia", tidak pernah diisi tebakan.
//   Data pasar   : CoinGecko (satu panggilan); cadangan CoinPaprika.
//   Riwayat harga: Binance, candle mingguan (sampai ±19 tahun dalam satu panggilan per koin).
//   Fee          : DefiLlama (fee dan pendapatan 30 hari dan 12 bulan).
//   Stablecoin   : DefiLlama (per jaringan dan seluruh pasar).
//   Lainnya      : open.er-api.com (kurs rupiah), GitHub (aktivitas pengembang, atas klik). Makro dan emas: lihat data/macro.js.
// ====================================================================
export const pos = (x) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : null; };
function mkFromCg(x) {
    return { price: pos(x.current_price), cap: pos(x.market_cap), rank: pos(x.market_cap_rank), fdv: pos(x.fully_diluted_valuation), vol: pos(x.total_volume),
        circ: pos(x.circulating_supply), total: pos(x.total_supply), max: pos(x.max_supply), ath: pos(x.ath), athT: Date.parse(x.ath_date) || null, src: 'CoinGecko', ts: Date.now() };
}
export function mkFromCp(x) {
    const q = (x.quotes && x.quotes.USD) || {}, price = pos(q.price), max = pos(x.max_supply), total = pos(x.total_supply), cap = pos(q.market_cap);
    // CoinPaprika tidak mengirim suplai beredar: dihitung dari nilai pasar ÷ harga. max_supply 0 berarti tidak punya batas.
    return { price, cap, rank: pos(x.rank), fdv: price && (max || total) ? price * (max || total) : null, vol: pos(q.volume_24h),
        circ: pos(x.circulating_supply) || (cap && price ? cap / price : null), total, max, ath: pos(q.ath_price), athT: Date.parse(q.ath_date) || null, src: 'CoinPaprika', ts: Date.now() };
}
async function loadPaprika(only) {
    const d = await getJson(CFG.CP + '/tickers', 30000);
    if (!Array.isArray(d) || !d.length) throw new Error('kosong');
    const best = {};
    d.forEach((x) => { const s = String(x.symbol || '').toUpperCase(), r = pos(x.rank); if (r && (!best[s] || r < best[s].rank)) best[s] = x; });
    let n = 0;
    S.coins.forEach((c) => { if (only && only.indexOf(c.sym) < 0) return; const x = best[c.sym] || (c.bn ? best[c.bn] : null); if (x) { const m = mkFromCp(x); if (m.price) { S.mk[c.sym] = m; n++; } } });
    return n;
}
export async function loadMarkets() {
    srcSet('pasar', 'muat');
    const ids = S.coins.map((c) => c.cg).filter(Boolean).join(',');
    let via = '', why = '';
    const fresh = {};                                    // v1.1: koin yang datanya BARU dari panggilan ini (bukan sisa simpanan atau muatan sebelumnya)
    try {
        const d = await getJson(`${CFG.CG}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(ids)}&per_page=250&sparkline=false${S.cgKey ? '&x_cg_demo_api_key=' + encodeURIComponent(S.cgKey) : ''}`, 20000);
        if (!Array.isArray(d) || !d.length) throw new Error('kosong');
        const by = {};
        d.forEach((x) => { if (x && x.id) by[x.id] = x; });
        S.coins.forEach((c) => { const x = by[c.cg]; if (x) { const m = mkFromCg(x); if (m.price) { S.mk[c.sym] = m; fresh[c.sym] = 1; } } });
        via = 'CoinGecko';
    } catch (e) { why = errTxt(e); }
    const miss = S.coins.filter((c) => !fresh[c.sym]).map((c) => c.sym);      // v1.0 memeriksa !S.mk, sehingga cadangan dilewati bila data lama masih ada
    if (miss.length) {
        try { const n = await loadPaprika(via ? miss : null); if (n) via = via ? via + ' + CoinPaprika' : 'CoinPaprika'; }
        catch (e) { if (!via) why = 'CoinGecko ' + why + '; CoinPaprika ' + errTxt(e); }
    }
    const left = S.coins.filter((c) => !S.mk[c.sym]).length;
    if (via) srcSet('pasar', 'ok', via + (left ? ' • ' + left + ' koin tidak ditemukan' : ''));
    else srcSet('pasar', 'gagal', why);
}
