import { CFG } from '../config.js';
import { COINS } from '../content/coins.js';

export const S = {
    coins: COINS.slice(), sel: 'SOL', filter: 'semua',
    mk: {}, hist: {}, fees: {}, stab: {}, gh: {},           // per simbol
    stabAll: null, fx: null, tvl: {}, depth: {},
    ref: {},                                               // deret pembanding: gold (PAXG mingguan), spot (emas/perak sekarang), fed (NY Fed), stab (stablecoin mingguan)
    makro: null,                                           // fakta bertanggal dari AI (atas klik)
    src: {},                                               // keadaan tiap sumber data: { st: 'ok' | 'gagal' | 'muat', note, ts }
    man: {}, th: {}, ai: {}, fc: [], bkt: [],
    cfg: { model: CFG.AI_MODEL, cap: CFG.BUDGET_USD, fx: null, cur: 'idr', theme: 'anggur', range: 'all', log: true, sub: 'btc', seen: false,
        pc: { tf: '1h', tipe: 'candle', ema: true, log: false, cone: true, cmp: [] },      // v2.0: pilihan grafik multi-rentang
        plan: Object.assign({ dana: 0 }, CFG.PLAN) },
    key: '', cgKey: '', busy: {}, cand: null, loadedAt: 0, again: false, tab: 'nilai', noSchema: {}, noEffort: {}, noFallback: {}, noStream: false, noFmt: false, aiSt: '', aiRun: { usd: 0 }, aiWait: null, aiAbort: null, aiTestRes: null, tre: {},
    stale: null,                                           // v1.1: { ts } selama layar masih memakai simpanan lama yang sedang diperbarui
    histTs: 0,                                             // v1.1: waktu simpanan riwayat harga yang sedang dipakai
    lab: { st: 'idle' },                                   // v1.1: keadaan Lab kuantum (tidak disimpan)
    pc: { st: 'idle', sym: '', tf: '', rows: [], live: '', cone: null, bt: null, n: 140, off: 0, hover: null, cmp: {} },   // v2.0: grafik multi-rentang (tidak disimpan)
    risk: null                                             // v2.0: hasil meja risiko terakhir (tidak disimpan)
};
export const coinOf = (sym) => S.coins.find((c) => c.sym === sym);
export const bnOf = (sym) => { const c = coinOf(sym); return (c && c.bn) || sym; };      // simbol pasangan di Binance (lihat content/coins.js)
export function srcSet(k, st, note) { S.src[k] = { st, note: note || '', ts: Date.now() }; }
// Kurs dolar ke rupiah: yang diisi pemakai, lalu yang langsung (open.er-api.com), lalu kurs harian yang ditanam saat build. Tanpa cadangan
//  terakhir itu, pilihan IDR diam-diam kembali ke dolar tiap kali sumber kursnya tidak terjangkau.
const metaFx = () => { try { const [r, day] = document.querySelector('meta[name="i2-kurs"]').content.split('|'); return Number(r) > 5000 && Number(r) < 100000 ? { r: Number(r), day } : null; } catch (e) { return null; } };
export const fxBuilt = metaFx();
export const fxRate = () => (S.cfg.fx > 0 ? S.cfg.fx : S.fx ? S.fx.r : fxBuilt ? fxBuilt.r : null);
// ====================================================================
// Semua teks dari data luar (nama, jawaban AI, alamat sumber)
// melewati esc() sebelum masuk ke halaman. Grafik digambar di kanvas; warna dibaca dari tema yang aktif.
// ====================================================================
export const dataOf = (sym, now) => ({ mk: S.mk[sym] || null, hist: S.hist[sym] || null, fees: S.fees[sym] || null, stab: S.stab[sym] || null, gh: S.gh[sym] || null, man: S.man[sym] || null, btc: S.hist.BTC || null, now });
