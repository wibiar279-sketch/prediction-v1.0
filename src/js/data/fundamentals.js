import { CFG, DAY } from '../config.js';
import { errTxt, getJson } from '../core/net.js';
import { S, coinOf, srcSet } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, low, pool, str } from '../core/util.js';
import { cacheWrite } from './load.js';
import { weeklyOf } from './macro.js';
import { pos } from './markets.js';
import { llamaSum, stabTrend } from '../domain/scoring.js';
import { renderDetail } from '../ui/detail.js';
import { renderAll } from '../ui/sections.js';

export async function loadFees() {
    srcSet('fee', 'muat');
    const q = '?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=';
    try {
        const res = await Promise.all([getJson(CFG.LLAMA + '/overview/fees' + q + 'dailyFees', 40000), getJson(CFG.LLAMA + '/overview/fees' + q + 'dailyRevenue', 40000).catch(() => null)]);
        const fl = (res[0] && Array.isArray(res[0].protocols)) ? res[0].protocols : [], rl = (res[1] && Array.isArray(res[1].protocols)) ? res[1].protocols : [];
        if (!fl.length) throw new Error('kosong');
        let n = 0;
        S.coins.forEach((c) => {
            const a = llamaSum(fl, c), b = llamaSum(rl, c);
            if (a || b) { S.fees[c.sym] = { f30: a ? a.d30 : null, f1y: a ? a.y1 : null, fEst: !!(a && a.est), r30: b ? b.d30 : null, r1y: b ? b.y1 : null, rEst: !!(b && b.est), names: (a || b).names, ts: Date.now() }; n++; }
            else S.fees[c.sym] = { none: true };
        });
        srcSet('fee', 'ok', 'DefiLlama • cocok untuk ' + n + ' dari ' + S.coins.length + ' koin' + (rl.length ? '' : ' • data pendapatan tidak tersedia'));
    } catch (e) { srcSet('fee', 'gagal', 'DefiLlama ' + errTxt(e)); }
}
const stabVal = (x) => { const o = x && x.totalCirculatingUSD; return o ? pos(o.peggedUSD) : null; };
const stabSeries = (d) => (Array.isArray(d) ? d : []).map((x) => ({ t: Number(x.date) * 1000, v: stabVal(x) })).filter((x) => x.t > 0 && x.v);
export async function loadStable() {
    srcSet('stablecoin', 'muat');
    let okAll = false, n = 0;
    try { const s = stabSeries(await getJson(CFG.STABLE + '/stablecoincharts/all', 30000)); if (s.length > 40) { S.stabAll = stabTrend(s); S.stabAll.m90 = (() => { const last = s[s.length - 1]; let v = null; for (let i = 0; i < s.length && s[i].t <= last.t - 90 * DAY; i++) v = s[i].v; return v ? last.v / v - 1 : null; })(); S.ref.stab = { ks: weeklyOf(s).slice(-420), ts: Date.now() }; okAll = true; } } catch (e) { /* dicatat di bawah */ }
    let now = {};
    try { const d = await getJson(CFG.STABLE + '/stablecoinchains', 20000); (Array.isArray(d) ? d : []).forEach((x) => { const v = stabVal(x); if (x && x.name && v) now[low(x.name)] = v; }); } catch (e) { now = {}; }
    const chains = S.coins.filter((c) => c.chain);
    await pool(chains, 4, async (c) => {
        const cur = now[low(c.chain)] || null;
        try {
            const s = stabSeries(await getJson(CFG.STABLE + '/stablecoincharts/' + encodeURIComponent(c.chain), 25000));
            if (s.length > 40) { const tr = stabTrend(s); S.stab[c.sym] = { now: tr.now, yoy: tr.yoy, ts: Date.now() }; n++; return; }
        } catch (e) { /* jatuh ke nilai sekarang saja */ }
        S.stab[c.sym] = cur ? { now: cur, yoy: null, ts: Date.now() } : { none: true };
    });
    srcSet('stablecoin', okAll || n ? 'ok' : 'gagal', okAll || n ? 'DefiLlama • ' + n + ' jaringan' : 'DefiLlama tidak terjangkau');
}
export async function loadFx() {
    try { const d = await getJson(CFG.FX, 12000), r = d && d.rates && Number(d.rates.IDR); if (!(r > 5000 && r < 100000)) throw new Error('kosong'); S.fx = { r, ts: Date.now() }; srcSet('kurs', 'ok', 'open.er-api.com'); }
    catch (e) { srcSet('kurs', 'gagal', errTxt(e)); }
}
// ---------- ARUS BESAR: kas kripto perusahaan terbuka (CoinGecko). Tidak ada riwayatnya di sumber gratis, jadi halaman ini menyimpan
//  sendiri angka tiap kali dibuka (paling banyak satu per hari) supaya arahnya terlihat dari waktu ke waktu. ----------
export const TRE = [['BTC', 'bitcoin'], ['ETH', 'ethereum'], ['SOL', 'solana']];
function treTrend(log, now) {                      // membandingkan dengan catatan terlama yang umurnya 25–400 hari
    const old = (Array.isArray(log) ? log : []).filter((x) => now - x.t >= 25 * DAY && now - x.t <= 400 * DAY).sort((a, b) => a.t - b.t)[0], cur = (Array.isArray(log) ? log : []).slice(-1)[0];
    return old && cur && old.n > 0 ? { ch: cur.n / old.n - 1, days: Math.round((cur.t - old.t) / DAY), from: old.t } : null;
}
export async function loadTreasury() {
    srcSet('kas', 'muat');
    const log = lsGet(LS.tre, {}), keep = isObj(log) ? log : {}, now = Date.now();
    let ok = 0, why = '';
    for (let i = 0; i < TRE.length; i++) {
        const sym = TRE[i][0];
        try {
            const d = await getJson(`${CFG.CG}/companies/public_treasury/${TRE[i][1]}${S.cgKey ? '?x_cg_demo_api_key=' + encodeURIComponent(S.cgKey) : ''}`, 20000), n = pos(d && d.total_holdings);
            if (!n || !Array.isArray(d.companies)) throw new Error('kosong');
            const arr = (Array.isArray(keep[sym]) ? keep[sym] : []).filter((x) => isObj(x) && fin(x.t) && fin(x.n) && x.n > 0 && now - x.t < 800 * DAY);
            if (!arr.length || now - arr[arr.length - 1].t > 20 * 3600000) arr.push({ t: now, n }); else arr[arr.length - 1].n = n;
            keep[sym] = arr.slice(-400);
            S.tre[sym] = { n, usd: pos(d.total_value_usd), dom: pos(d.market_cap_dominance), cos: d.companies.length, top: d.companies.slice(0, 3).map((x) => ({ name: str(x && x.name, 40), n: pos(x && x.total_holdings) })).filter((x) => x.name && x.n), trend: treTrend(keep[sym], now), first: keep[sym][0].t, ts: now };
            ok++;
        } catch (e) { why = errTxt(e); S.tre[sym] = { err: why }; }
    }
    if (ok) lsSet(LS.tre, keep);
    srcSet('kas', ok ? 'ok' : 'gagal', ok ? 'CoinGecko • kas perusahaan ' + ok + ' dari ' + TRE.length + ' koin' : 'CoinGecko ' + why + (S.cgKey ? '' : ' (alamat ini mungkin butuh kunci demo CoinGecko)'));
}
export const fxRate = () => (S.cfg.fx > 0 ? S.cfg.fx : S.fx ? S.fx.r : null);
// Aktivitas pengembang: hanya atas klik (GitHub membatasi 60 permintaan per jam tanpa akun)
export async function loadGh(sym) {
    const c = coinOf(sym);
    if (!c || !c.gh || S.busy['gh' + sym]) return;
    S.busy['gh' + sym] = true; renderDetail(true);
    try {
        const since = new Date(Date.now() - 90 * DAY).toISOString();
        const d = await getJson(`${CFG.GH}/repos/${c.gh}/commits?since=${encodeURIComponent(since)}&per_page=100`, 15000, { headers: { Accept: 'application/vnd.github+json' } });
        if (!Array.isArray(d)) throw new Error('kosong');
        S.gh[sym] = { n: d.length, ts: Date.now() };
    } catch (e) { S.gh[sym] = { err: e.status === 403 || e.status === 429 ? 'batas 60 permintaan per jam GitHub tercapai, coba lagi nanti' : errTxt(e), ts: Date.now() }; }
    S.busy['gh' + sym] = false; cacheWrite(); renderAll(true);
}
