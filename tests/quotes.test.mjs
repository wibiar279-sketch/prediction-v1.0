import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CG_ID, QT, parseMini, parseSimple, plausible, quoteStream } from '../src/js/data/quotes.js';
import { CFG } from '../src/js/config.js';
import { COINS } from '../src/js/content/coins.js';
import { LIVE } from '../build.mjs';

const mini = (s, c, o, x = {}) => JSON.stringify({ stream: s.toLowerCase() + '@miniTicker', data: { e: '24hrMiniTicker', E: 1000, s, c: String(c), o: String(o), ...x } });

test('pesan Binance dibaca, yang bukan harga ditolak', () => {
    const q = parseMini(mini('BTCUSDT', 110, 100));
    assert.equal(q.code, 'BTC'); assert.equal(q.px, 110); assert.ok(Math.abs(q.ch - 0.1) < 1e-12); assert.equal(q.src, 'Binance');
    for (const bad of ['', '{}', '{"data":null}', '{"result":null,"id":1}', mini('BTCUSDT', 0, 1), mini('BTCUSDT', 'x', 1), mini('BTCEUR', 5, 5), mini('BTCUSDT', 5, 5, { e: 'trade' })]) assert.equal(parseMini(bad), null, bad);
    assert.equal(parseMini(mini('BTCUSDT', 5, 0)).ch, null);
});

test('jawaban CoinGecko dibaca per kode; koin yang tidak ada dilewati', () => {
    const r = parseSimple({ monero: { usd: 400, usd_24h_change: -2.5, last_updated_at: 100 }, bitcoin: { usd: null } }, ['XMR', 'BTC', 'ETH', 'TIDAKADA']);
    assert.deepEqual(r, [{ code: 'XMR', px: 400, ch: -0.025, t: 100000, src: 'CoinGecko' }]);
    assert.deepEqual(parseSimple(null, ['XMR']), []);
});

test('harga yang tidak masuk akal terhadap penutupan terakhir dibuang', () => {
    assert.ok(plausible(100, 100) && plausible(290, 100) && plausible(34, 100));
    assert.ok(!plausible(301, 100) && !plausible(33, 100) && !plausible(5, null) && !plausible(NaN, 5));
});

test('tiap koin di halaman riset punya nama CoinGecko, sama dengan yang dipakai Kripto langsung', () => {
    const codes = JSON.parse(readFileSync(new URL('../markets/kripto.json', import.meta.url))).tickers.map((t) => t.code);
    assert.deepEqual(codes.filter((c) => !CG_ID[c]), []); assert.equal(new Set(Object.values(CG_ID)).size, Object.keys(CG_ID).length);
    COINS.filter((c) => CG_ID[c.sym]).forEach((c) => assert.equal(CG_ID[c.sym], c.cg));
});

test('alamat yang diizinkan CSP sama persis dengan yang dihubungi', () => {
    assert.deepEqual([...LIVE].sort(), [...CFG.BINANCE_WS, new URL(CFG.CG).origin].sort());
});

// WebSocket dan fetch tiruan; waktu dijalankan dengan tangan.
function rig(t, { cg = null } = {}) {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e6 });
    const socks = [], asked = [], got = [], states = [], keep = [globalThis.WebSocket, globalThis.fetch];
    globalThis.WebSocket = class { constructor(url) { this.url = url; this.closed = false; socks.push(this); } close() { this.closed = true; } };
    globalThis.fetch = async (url) => { asked.push(url); if (!cg) throw new TypeError('putus'); return { ok: true, json: async () => cg }; };
    t.after(() => { [globalThis.WebSocket, globalThis.fetch] = keep; });
    const s = quoteStream({ BTC: 100, XMR: 400, HYPE: 60 }, (l) => got.push(...l), (x) => states.push(x)), flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
    return { s, socks, asked, got, states, flush, tick: async (ms) => { t.mock.timers.tick(ms); await flush(); } };
}

test('aliran: Binance dipakai, koin yang tidak ada atau janggal di sana ditanya ke CoinGecko saja', async (t) => {
    const r = rig(t, { cg: { monero: { usd: 410 }, hyperliquid: { usd: 61 }, bitcoin: { usd: 999 } } });
    assert.match(r.socks[0].url, /data-stream\.binance\.vision\/stream\?streams=btcusdt@miniTicker\/xmrusdt@miniTicker\/hypeusdt@miniTicker$/);
    r.socks[0].onopen(); r.socks[0].onmessage({ data: mini('BTCUSDT', 101, 100) }); r.socks[0].onmessage({ data: mini('HYPEUSDT', 1, 1) });
    assert.deepEqual(r.states, ['sambung', 'langsung']); assert.deepEqual(r.got.map((q) => q.code), ['BTC']);
    await r.tick(QT.GAP_MS);
    assert.equal(r.asked.length, 1); assert.match(r.asked[0], /ids=monero,hyperliquid&/);
    assert.deepEqual(r.got.map((q) => q.code + q.px), ['BTC101', 'XMR410', 'HYPE61']); assert.equal(r.states.at(-1), 'langsung');
    r.s.close();
    assert.ok(r.socks[0].closed); await r.tick(10 * QT.POLL_MS); assert.equal(r.socks.length, 1); assert.equal(r.asked.length, 1);
});

test('aliran: Binance tertutup → alamat kedua → CoinGecko tiap menit, lalu Binance dicoba lagi', async (t) => {
    const r = rig(t, { cg: { bitcoin: { usd: 102 } } });
    r.socks[0].onerror(); await r.flush(); await r.tick(100); assert.match(r.socks[1].url, /stream\.binance\.com:9443/);
    await r.tick(CFG.WS_OPEN_MS);                                    // alamat kedua menggantung: ditinggalkan, bukan ditunggu selamanya
    assert.ok(r.socks[1].closed); assert.equal(r.states.at(-1), 'berkala'); assert.equal(r.got.at(-1).px, 102);
    const n = r.asked.length; await r.tick(QT.POLL_MS); assert.equal(r.asked.length, n + 1);
    await r.tick(QT.RETRY_MS); assert.equal(r.socks.length, 3); r.s.close();
});

test('aliran: semua sumber gagal ditulis putus; aliran yang diam dianggap putus dan disambung lagi', async (t) => {
    const r = rig(t);
    r.socks[0].onerror(); await r.flush(); assert.equal(r.states.at(-1), 'putus');
    await r.tick(100); r.socks[1].onopen(); r.socks[1].onmessage({ data: mini('BTCUSDT', 101, 100) }); assert.equal(r.states.at(-1), 'langsung');
    await r.tick(QT.SILENT_MS + 10000); assert.ok(r.socks[1].closed); assert.notEqual(r.states.at(-1), 'langsung');
    await r.tick(3000); assert.equal(r.socks.length, 3); assert.match(r.socks[2].url, /9443/); r.s.close();
});
