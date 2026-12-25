import { okMakro, saringMakroLama } from '../ai/macro.js';
import { okKom, saringLama } from '../ai/research.js';
import { THEMES } from '../config.js';
import { $, keAtas, safeUrl } from '../core/dom.js';
import { S, coinOf } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, low, miripKunciClaude, pickKeys, str } from '../core/util.js';
import { TF } from '../data/klines.js';
import { loadAll } from '../data/load.js';
import { okFc } from '../domain/scorecard.js';
import { renderDetail } from './detail.js';
import { pcSync } from './prochart.js';
import { renderAll, renderLists } from './sections.js';

// ====================================================================
// KEADAAN TERSIMPAN DAN INTERAKSI
// ====================================================================
export function cleanMan(o) {
    const out = {};
    if (!isObj(o)) return out;
    if (o.pakd === 'ada' || o.pakd === 'tidak') out.pakd = o.pakd;
    if (typeof o.etf === 'boolean') out.etf = o.etf;
    if (fin(o.unlock) && o.unlock >= 0 && o.unlock <= 100) out.unlock = o.unlock;
    if ([0, 1, 2, 3].indexOf(o.accr) >= 0) out.accr = o.accr;
    return out;
}
const cleanTh = (o) => (isObj(o) ? { bull: str(o.bull, 600), bear: str(o.bear, 600), kill: str(o.kill, 600), rev: fin(o.rev) ? o.rev : 0 } : null);
function cleanCoin(o) {
    if (!isObj(o)) return null;
    const sym = String(o.sym || '').toUpperCase().trim();
    if (!/^[A-Z0-9]{2,12}$/.test(sym)) return null;
    return { sym, name: str(o.name, 30) || sym, cg: /^[a-z0-9-]{1,60}$/.test(String(o.cg || '')) ? String(o.cg) : '', type: ['rantai', 'aplikasi', 'uang'].indexOf(o.type) >= 0 ? o.type : 'aplikasi',
        ll: (Array.isArray(o.ll) ? o.ll : []).map((x) => low(str(x, 40))).filter(Boolean).slice(0, 4), sek: 'koin tambahan', custom: true };
}
const semua = (xs, f) => Array.isArray(xs) && xs.every(f), teks = (x) => typeof x === 'string';
const okAi = (a) => isObj(a) && (!a.v || (isObj(a.v) && semua(a.v.fakta, (x) => isObj(x) && teks(x.isi) && (!x.us || semua(x.us, teks))) && (a.v.sk === null || semua(a.v.sk, (x) => isObj(x) && fin(x.p) && ['buruk', 'dasar', 'baik'].includes(x.k))) && semua(a.v.rumor, (x) => isObj(x) && teks(x.isi)) && ['analisis', 'tak', 'kill', 'cek'].every((k) => semua(a.v[k], teks))
    && isObj(a.v.usul) && semua(a.v.usul.src, teks) && [null, undefined, 0, 1, 2, 3].includes(a.v.usul.accr)));
const bersihSrc = (xs, n, t = 0) => (Array.isArray(xs) ? xs : []).filter((x) => isObj(x) && safeUrl(x.u)).slice(0, n).map((x) => (t ? { u: x.u, t: str(x.t, t) } : x));
export function loadState() {
    (Array.isArray(lsGet(LS.custom, [])) ? lsGet(LS.custom, []) : []).slice(0, 30).forEach((o) => { const c = cleanCoin(o); if (c && !coinOf(c.sym)) S.coins.push(c); });
    const syms = S.coins.map((c) => c.sym), man = pickKeys(lsGet(LS.man, {}), syms), th = pickKeys(lsGet(LS.th, {}), syms), ai = pickKeys(lsGet(LS.ai, {}), syms);
    syms.forEach((s) => { if (man[s]) S.man[s] = cleanMan(man[s]); const t = cleanTh(th[s]); if (t) S.th[s] = t; if (okAi(ai[s])) {
        S.ai[s] = ai[s]; if (S.ai[s].kom && !okKom(S.ai[s].kom)) delete S.ai[s].kom;
        ['err', 'komErr', 'qErr'].forEach((k) => { delete S.ai[s][k]; });                       // galat tidak dibawa ke kunjungan berikutnya
        if (typeof S.ai[s].note !== 'string') delete S.ai[s].note; else S.ai[s].note = S.ai[s].note.slice(0, 20000);
        S.ai[s].sources = bersihSrc(S.ai[s].sources, 30, 120);
        S.ai[s].lama = okAi(S.ai[s].lama) && S.ai[s].lama.v && fin(S.ai[s].lama.ts) ? S.ai[s].lama : null; if (S.ai[s].lama) S.ai[s].lama.sources = bersihSrc(S.ai[s].lama.sources, 30, 120);
        if (isObj(S.ai[s].free)) { if (typeof S.ai[s].free.q !== 'string') delete S.ai[s].free; else S.ai[s].free.sources = bersihSrc(S.ai[s].free.sources, 20); } else delete S.ai[s].free;
        saringLama(S.ai[s]);
    } });
    const mk = lsGet(LS.makro, null); if (okMakro(mk)) { S.makro = saringMakroLama(mk); delete S.makro.err; }
    const fc = lsGet(LS.fc, []);
    S.fc = (Array.isArray(fc) ? fc : []).filter(okFc).slice(-400);
    const cfg = lsGet(LS.cfg, {});
    if (isObj(cfg)) {
        if (fin(cfg.fx) && cfg.fx > 5000 && cfg.fx < 100000) S.cfg.fx = cfg.fx;
        if (cfg.cur === 'usd' || cfg.cur === 'idr') S.cfg.cur = cfg.cur;
        if (THEMES.indexOf(cfg.theme) >= 0) S.cfg.theme = cfg.theme;
        if (cfg.seen === true) S.cfg.seen = true;
        if (['1y', '3y', 'all'].indexOf(cfg.range) >= 0) S.cfg.range = cfg.range;
        if (typeof cfg.log === 'boolean') S.cfg.log = cfg.log;
        if (['btc', 'kor', 'dd'].indexOf(cfg.sub) >= 0) S.cfg.sub = cfg.sub;
        if (isObj(cfg.pc)) { if (TF.some((f) => f.k === cfg.pc.tf)) S.cfg.pc.tf = cfg.pc.tf; if (cfg.pc.tipe === 'candle' || cfg.pc.tipe === 'garis') S.cfg.pc.tipe = cfg.pc.tipe; ['ema', 'log', 'cone'].forEach((k) => { if (typeof cfg.pc[k] === 'boolean') S.cfg.pc[k] = cfg.pc[k]; }); if (Array.isArray(cfg.pc.cmp)) S.cfg.pc.cmp = cfg.pc.cmp.filter((x) => typeof x === 'string' && /^[A-Z0-9]{1,12}$/.test(x)).slice(0, 4); }
        if (isObj(cfg.plan)) ['dana', 'kripto', 'inti', 'bulan'].forEach((k) => { if (fin(cfg.plan[k]) && cfg.plan[k] >= 0) S.cfg.plan[k] = cfg.plan[k]; });
    }
    const bkt = lsGet(LS.bkt, []);
    S.bkt = (Array.isArray(bkt) ? bkt : []).filter((s) => typeof s === 'string' && coinOf(s) && s !== 'BTC' && s !== 'ETH').slice(0, 15);
    S.cgKey = String(lsGet(LS.cgk, '') || '');
    // Versi lama sempat menerima kunci Claude yang salah tempel di kotak CoinGecko: tidak dikirim ke CoinGecko, dan dihapus dari simpanan.
    if (miripKunciClaude(S.cgKey)) { S.cgKey = ''; try { localStorage.removeItem(LS.cgk); } catch (e) { /* tidak tersimpan */ } }
}
export const saveCfg = () => lsSet(LS.cfg, S.cfg);
let thT = 0;
export function saveThSoon() { clearTimeout(thT); thT = setTimeout(() => lsSet(LS.th, S.th), 500); }
export function select(sym) {
    if (!coinOf(sym)) return;
    S.sel = sym; renderLists(); renderDetail(true); pcSync();
    if (window.innerWidth < 1000) { keAtas($('det')); }
}
// Setelah bagian halaman digambar ulang, kembalikan fokus papan ketik ke kendali yang baru saja dipakai (kalau tidak, pemakai papan ketik kehilangan tempat).
export function refocus(q) { try { const el = document.querySelector(q); if (el && document.activeElement !== el) el.focus({ preventScroll: true }); } catch (e) { /* tidak apa-apa */ } }
export const qOf = (b) => (b.id ? '#' + b.id : b.hasAttribute('data-t') ? '#tab-' + b.getAttribute('data-t') : b.hasAttribute('data-r') ? '#ch-range [data-r="' + b.getAttribute('data-r') + '"]' : b.hasAttribute('data-s') ? '#ch-sub [data-s="' + b.getAttribute('data-s') + '"]' : '');
export function addCoin(o) {
    const c = cleanCoin(o);
    if (!c) return 'Simbol harus 2–12 huruf atau angka, tanpa spasi.';
    if (coinOf(c.sym)) return c.sym + ' sudah ada di daftar.';
    if (S.coins.filter((x) => x.custom).length >= 30) return 'Paling banyak 30 koin tambahan.';
    S.coins.push(c);
    lsSet(LS.custom, S.coins.filter((x) => x.custom).map((x) => ({ sym: x.sym, name: x.name, cg: x.cg, type: x.type, ll: x.ll })));
    S.sel = c.sym; renderAll(); loadAll(true);
    return '';
}
