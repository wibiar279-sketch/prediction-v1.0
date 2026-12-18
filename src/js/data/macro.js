import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { tgl } from '../core/format.js';
import { errTxt, getJson } from '../core/net.js';
import { S, bnOf, coinOf, srcSet } from '../core/state.js';
import { fin, low, str } from '../core/util.js';
import { HRAW, histMerge } from './history.js';
import { pos } from './markets.js';
import { WEEK, wkOf } from '../domain/stats.js';

// ====================================================================
// DATA MAKRO DAN DANA (i2) — semuanya ditarik otomatis, tanpa kunci, langsung dari browser.
//   • Emas    : harga mingguan dari PAXG/USDT di Binance (token yang dijamin emas fisik; riwayat sejak Agustus 2020),
//               dicek silang dengan harga emas dan perak saat ini dari gold-api.com.
//   • The Fed : suku bunga efektif harian dan batas target dari Federal Reserve Bank of New York (markets.newyorkfed.org).
//   • TVL     : nilai yang terkunci per jaringan dari DefiLlama.
//   • Kedalaman buku order ±2% per koin dari Binance (dimuat saat tab "Dukungan dana" dibuka).
//  Yang TIDAK bisa ditarik browser secara gratis: data FRED (neraca The Fed, M2, imbal hasil riil, indeks dolar), indeks saham AS,
//  arus ETF harian, riwayat perak. Halaman ini tidak berpura-pura punya; sebagian bisa diminta lewat AI atas klik (dengan sumber).
// ====================================================================
// Deret harian [{ t, v }] → deret mingguan [[t, v]] (nilai terakhir tiap minggu; minggu kosong diisi nilai sebelumnya paling lama 3 minggu)
export function weeklyOf(daily) {
    const m = {}; let a = null, b = null;
    (daily || []).forEach((x) => { if (!fin(x.t) || !fin(x.v)) return; const w = wkOf(x.t); m[w] = x.v; if (a == null || w < a) a = w; if (b == null || w > b) b = w; });
    const out = []; let last = null, gap = 0;
    for (let w = a; a != null && w <= b; w++) { if (fin(m[w])) { last = m[w]; gap = 0; } else gap++; if (last != null && gap <= 3) out.push([w * WEEK, last]); }
    return out;
}
export async function loadGold(full) {
    srcSet('emas', 'muat');
    let ok = false, why = ''; const old = full ? null : HRAW.PAXG, pairs = (d) => (Array.isArray(d) ? d : []).map((k) => [+k[0], +k[4]]).filter((k) => k[0] > 0 && k[1] > 0);
    for (let i = 0; i < CFG.BINANCE.length && !ok; i++) {
        try {
            const url = (lim) => `${CFG.BINANCE[i]}/api/v3/klines?symbol=PAXGUSDT&interval=1w&limit=${lim}`;
            let ks = old ? histMerge(old, pairs(await getJson(url(CFG.HIST_TAIL), 15000))) : null;       // simpanan ada: 12 candle terakhir disambung (aturan sama dengan riwayat koin)
            if (!ks) ks = pairs(await getJson(url(1000), 15000));
            if (ks.length < 10) throw new Error('kosong');
            HRAW.PAXG = ks; S.ref.gold = { ks, px: ks[ks.length - 1][1], first: ks[0][0], last: ks[ks.length - 1][0], ts: Date.now() }; ok = true;
        } catch (e) { why = errTxt(e); }
    }
    srcSet('emas', ok ? 'ok' : 'gagal', ok ? 'Binance PAXG/USDT • ' + S.ref.gold.ks.length + ' minggu' : 'Binance ' + why + (S.ref.gold ? ' • yang tampil dari simpanan' : ''));
}
// Harga emas dan perak saat ini (spot), untuk memeriksa apakah PAXG memang mengikuti emas. Gagal di sini tidak menggagalkan yang lain.
export async function loadSpot() {
    srcSet('spot', 'muat');
    const spot = {};
    for (const sym of ['XAU', 'XAG']) {
        try { const d = await getJson(CFG.GOLDAPI + '/price/' + sym, 12000), p = pos(d && d.price); if (p && p > (sym === 'XAU' ? 200 : 2) && p < (sym === 'XAU' ? 50000 : 2000)) spot[sym] = { px: p, at: str(d.updatedAt, 30) }; } catch (e) { /* tidak tersedia */ }
    }
    S.ref.spot = Object.assign({ ts: Date.now() }, spot);
    srcSet('spot', spot.XAU || spot.XAG ? 'ok' : 'gagal', spot.XAU || spot.XAG ? 'gold-api.com • ' + ['XAU', 'XAG'].filter((k) => spot[k]).map((k) => (k === 'XAU' ? 'emas' : 'perak')).join(' dan ') : 'gold-api.com tidak terjangkau (harga emas tetap ada dari PAXG)');
}
// The Fed: jawaban NY Fed berbentuk { refRates: [{ effectiveDate, type: 'EFFR', percentRate, targetRateFrom, targetRateTo }] }
export function fedParse(d) {
    const rows = (d && Array.isArray(d.refRates) ? d.refRates : []).map((x) => ({ t: Date.parse(String(x && x.effectiveDate) + 'T00:00:00Z'), v: Number(x && x.percentRate), lo: Number(x && x.targetRateFrom), hi: Number(x && x.targetRateTo) }))
        .filter((x) => fin(x.t) && fin(x.v) && x.v >= 0 && x.v < 25).sort((a, b) => a.t - b.t);
    if (!rows.length) return null;
    const last = rows[rows.length - 1], chg = [];
    for (let i = 1; i < rows.length; i++) if (fin(rows[i].hi) && fin(rows[i - 1].hi) && rows[i].hi !== rows[i - 1].hi) chg.push({ t: rows[i].t, from: rows[i - 1].hi, to: rows[i].hi });
    return { eff: last.v, lo: fin(last.lo) ? last.lo : null, hi: fin(last.hi) ? last.hi : null, date: last.t, days: rows.length, chg: chg.slice(-40),
        ks: weeklyOf(rows.map((x) => ({ t: x.t, v: fin(x.hi) ? x.hi : x.v }))), ts: Date.now() };     // deret mingguan = batas atas target (bila tidak ada: suku bunga efektif)
}
export async function loadFed() {
    srcSet('fed', 'muat');
    const end = new Date().toISOString().slice(0, 10), tries = ['/api/rates/unsecured/effr/search.json?startDate=2017-01-01&endDate=' + end, '/api/rates/unsecured/effr/last/500.json', '/api/rates/unsecured/effr/last/1.json'];
    let why = '';
    for (let i = 0; i < tries.length; i++) {
        try { const f = fedParse(await getJson(CFG.NYFED + tries[i], 20000)); if (!f) throw new Error('kosong'); S.ref.fed = f; srcSet('fed', 'ok', 'NY Fed • ' + f.days + ' hari, sampai ' + tgl(f.date)); return; }
        catch (e) { why = errTxt(e); if (!e.status) break; }      // tidak terjangkau sama sekali (jaringan/CORS): tidak perlu mencoba alamat lain di tempat yang sama
    }
    srcSet('fed', 'gagal', 'NY Fed ' + why + ' → memakai catatan bertanggal');
}
export async function loadTvl() {
    srcSet('tvl', 'muat');
    try {
        const d = await getJson(CFG.LLAMA + '/v2/chains', 20000), by = {}; let tot = 0;
        (Array.isArray(d) ? d : []).forEach((x) => { const v = pos(x && x.tvl); if (x && x.name && v) { by[low(x.name)] = v; tot += v; } });
        if (!tot) throw new Error('kosong');
        S.tvl = { tot, ts: Date.now() };
        S.coins.forEach((c) => { if (c.chain && by[low(c.chain)]) S.tvl[c.sym] = by[low(c.chain)]; });
        srcSet('tvl', 'ok', 'DefiLlama • ' + Object.keys(by).length + ' jaringan');
    } catch (e) { srcSet('tvl', 'gagal', 'DefiLlama ' + errTxt(e)); }
}
// Kedalaman buku order: berapa dolar yang antre membeli sampai 2% di bawah harga tengah, dan menjual sampai 2% di atasnya.
export function depthOf(d) {
    const side = (a) => (Array.isArray(a) ? a : []).map((x) => [Number(x[0]), Number(x[1])]).filter((x) => x[0] > 0 && x[1] > 0);
    const bids = side(d && d.bids), asks = side(d && d.asks);
    if (!bids.length || !asks.length) return null;
    const mid = (bids[0][0] + asks[0][0]) / 2, sum = (a, f) => a.filter(f).reduce((s, x) => s + x[0] * x[1], 0);
    const rb = 1 - bids[bids.length - 1][0] / mid, ra = asks[asks.length - 1][0] / mid - 1;
    return { mid, spread: (asks[0][0] - bids[0][0]) / mid, bid: sum(bids, (x) => x[0] >= mid * 0.98), ask: sum(asks, (x) => x[0] <= mid * 1.02), reach: Math.min(rb, ra, 0.02), part: rb < 0.02 || ra < 0.02 };
}
export async function loadDepth(sym) {
    const c = coinOf(sym), cur = S.depth[sym];
    if (!c || S.busy.depth || (cur && Date.now() - cur.ts < 600000) || (S.hist[sym] && S.hist[sym].none)) return;
    S.busy.depth = sym; let why = 'kosong';
    for (let i = 0; i < CFG.BINANCE.length; i++) {
        try { const v = depthOf(await getJson(`${CFG.BINANCE[i]}/api/v3/depth?symbol=${encodeURIComponent(bnOf(sym))}USDT&limit=1000`, 15000)); if (v) { S.depth[sym] = Object.assign(v, { ts: Date.now() }); why = ''; break; } }
        catch (e) { why = errTxt(e); if (e.status === 400) break; }
    }
    if (why) S.depth[sym] = { err: why, ts: Date.now() };
    S.busy.depth = ''; emit('render:detail', true);
}
