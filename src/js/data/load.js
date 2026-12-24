import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { umur } from '../core/format.js';
import { S, srcSet } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, pickKeys } from '../core/util.js';
import { TRE, loadFees, loadFx, loadStable, loadTreasury } from './fundamentals.js';
import { histCacheRead, histCacheWrite, loadHistAll } from './history.js';
import { loadFed, loadGold, loadSpot, loadTvl } from './macro.js';
import { loadMarkets } from './markets.js';
import { fcGrade } from '../domain/scorecard.js';

// Tembolok: data pasar, fee, stablecoin, suku bunga The Fed, emas/perak sekarang, TVL, kurs, dan hasil GitHub. Riwayat harga disimpan terpisah (lihat histCacheWrite).
export function cacheWrite() { lsSet(LS.cache, { ts: S.loadedAt || Date.now(), mk: S.mk, fees: S.fees, stab: S.stab, stabAll: S.stabAll, fx: S.fx, gh: S.gh, tre: S.tre, tvl: S.tvl, ref: { stab: S.ref.stab, fed: S.ref.fed, spot: S.ref.spot } }); }
// '' = tidak ada simpanan yang layak; 'fresh' = lebih muda dari 30 menit; 'stale' = sampai 7 hari (ditampilkan dulu sambil diperbarui)
function cacheRead() {
    const c = lsGet(LS.cache, null), age = isObj(c) ? Date.now() - c.ts : NaN;
    if (!isObj(c) || !(age < CFG.STALE_MS) || age < -60000 || !isObj(c.mk)) return '';
    const syms = S.coins.map((x) => x.sym), mk = Object.assign({}, pickKeys(c.mk, syms));
    if (!Object.keys(mk).length) return '';
    S.mk = mk; S.fees = Object.assign({}, pickKeys(c.fees, syms)); S.stab = Object.assign({}, pickKeys(c.stab, syms)); S.gh = Object.assign({}, pickKeys(c.gh, syms));
    S.tre = isObj(c.tre) ? Object.assign({}, pickKeys(c.tre, TRE.map((x) => x[0]))) : {}; S.stabAll = isObj(c.stabAll) ? c.stabAll : null; S.fx = isObj(c.fx) && c.fx.r > 5000 && c.fx.r < 100000 && fin(c.fx.ts) ? { r: c.fx.r, ts: c.fx.ts, sim: true } : null; S.tvl = isObj(c.tvl) ? c.tvl : {};
    const okKs = (x) => isObj(x) && Array.isArray(x.ks) && x.ks.length > 1 && x.ks.every((k) => Array.isArray(k) && fin(k[0]) && fin(k[1]));
    if (isObj(c.ref)) { if (okKs(c.ref.stab)) S.ref.stab = c.ref.stab; if (okKs(c.ref.fed) && fin(c.ref.fed.eff)) S.ref.fed = c.ref.fed; if (isObj(c.ref.spot)) S.ref.spot = c.ref.spot; }
    ['pasar', 'stablecoin', 'kas', 'tvl'].concat(S.ref.fed ? ['fed'] : [], S.fx ? ['kurs'] : [], Object.keys(S.fees).length ? ['fee'] : []).forEach((k) => srcSet(k, 'ok', 'dari simpanan ' + umur(age)));
    S.loadedAt = c.ts;
    return age < CFG.CACHE_MS ? 'fresh' : 'stale';
}
export async function loadAll(force) {
    if (S.busy.load) { S.again = S.again || !!force; return; }
    S.busy.load = true;
    const st = force ? '' : cacheRead(), hs = force ? '' : histCacheRead();
    S.stale = st === 'stale' || (hs === 'stale' && st !== 'fresh') ? { ts: (st ? S.loadedAt : S.histTs) || Date.now() } : null;      // umur yang ditulis di layar = umur simpanan yang sedang tampil
    if (st || hs) emit('render'); else emit('render:stat');                // ada simpanan: seluruh halaman tampil sekarang juga, jaringan menyusul
    const jobs = [];
    if (hs !== 'fresh') jobs.push(loadHistAll(!!force), loadGold(!!force));
    if (st !== 'fresh' || !S.ref.fed) jobs.push(loadFed());
    if (st === 'fresh' && !S.src.fee) jobs.push(loadFees());              // simpanan dibuat saat DefiLlama gagal: fee diminta lagi, tidak menunggu 30 menit
    if (st === 'fresh' && !S.src.kurs) jobs.push(loadFx());
    if (st !== 'fresh') jobs.push(loadMarkets().then(loadTreasury), loadFees(), loadStable(), loadFx(), loadTvl(), loadSpot());      // kas perusahaan diminta SETELAH data pasar: sumbernya sama, jangan dibanjiri
    await Promise.all(jobs.map((p) => { const soon = () => emit('render:soon'); return p.then(soon, soon); }));
    const okPasar = !!(S.src.pasar && S.src.pasar.st === 'ok');
    if (st !== 'fresh' && okPasar) S.loadedAt = Date.now();               // gagal diperbarui: umur data tetap umur simpanannya; tanpa simpanan tetap 0 ("Belum ada data")
    S.busy.load = false;
    if (okPasar && (st !== 'fresh' || jobs.length)) cacheWrite();
    if (hs !== 'fresh') histCacheWrite();
    if (okPasar) S.stale = null;
    fcGrade(Date.now());
    emit('render');
    if (S.again) { S.again = false; loadAll(true); }
}
