import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CG_ID, QT, parseMini, parseSimple, plausible, quoteStream } from '../src/js/data/quotes.js';
import { CFG } from '../src/js/config.js';
import { COINS } from '../src/js/content/coins.js';
import { makeLive } from '../src/js/ui/live.js';
import { KLIK, LIVE } from '../build.mjs';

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
    const ai = new URL(CFG.AI_URL).origin; assert.equal(new URL(CFG.AI_MODELS_URL).origin, ai);
    assert.deepEqual(KLIK, [ai]); assert.deepEqual([...LIVE].sort(), [...CFG.BINANCE_WS, new URL(CFG.CG).origin, ai].sort());
});
// Halaman saham boleh memuat satu berkas yang memanggil jaringan: pemanggil API Claude. Kode harga langsung tidak ikut.
test('halaman saham hanya memuat pemanggil API Claude, dan tidak memanggilnya saat dimuat', () => {
    const akar = new URL('../src/js/', import.meta.url), kena = new Map();
    (function jalan(u) { if (kena.has(u.href)) return; const s = readFileSync(u, 'utf8'); kena.set(u.href, s); for (const m of s.matchAll(/(?:^|\n)(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/g)) jalan(new URL(m[1], u)); }(new URL('saham.js', akar)));
    const nama = (re) => [...kena].filter(([, s]) => re.test(s.replace(/(^|\s)\/\/ .*$/gm, ''))).map(([u]) => u.slice(akar.href.length));
    assert.ok(kena.size > 30, String(kena.size)); assert.deepEqual(nama(/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/), ['ai/client.js']); assert.deepEqual([...kena.keys()].filter((u) => /\/data\/|ui\/live\.js/.test(u)), []);
});

// WebSocket dan fetch tiruan; waktu dijalankan dengan tangan.
const REFS = { BTC: 100, XMR: 400, HYPE: 60 };
function net(t, cg, now = 1e6) {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now });
    const keep = [globalThis.WebSocket, globalThis.fetch, globalThis.addEventListener, globalThis.removeEventListener], n = { socks: [], asked: [], on: new Set(), cg, flush: async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); } };
    globalThis.WebSocket = class { constructor(url) { this.url = url; this.closed = false; n.socks.push(this); } close() { this.closed = true; } };
    globalThis.fetch = async (url) => { n.asked.push(url); if (!n.cg) throw new TypeError('putus'); return { ok: true, json: async () => n.cg }; };
    globalThis.addEventListener = (k, f) => { if (k === 'online') n.on.add(f); }; globalThis.removeEventListener = (k, f) => n.on.delete(f);
    t.after(() => { [globalThis.WebSocket, globalThis.fetch, globalThis.addEventListener, globalThis.removeEventListener] = keep; });
    n.tick = async (ms) => { t.mock.timers.tick(ms); await n.flush(); };
    // Memajukan jam sedikit-sedikit: janji dari fetch diselesaikan di antaranya, dan soket yang hidup terus mengirim harga.
    n.run = async (ms, each = () => {}) => { for (let left = ms; left > 0; left -= 1000) { each(); await n.tick(Math.min(1000, left)); } };
    n.send = (s, sym, c, o = c) => s.onmessage({ data: mini(sym, c, o, { E: Date.now() }) });
    return n;
}
function rig(t, { cg = null } = {}) {
    const n = net(t, cg), got = [], states = [];
    const s = quoteStream(REFS, (l) => got.push(...l), (x) => states.push(x));
    return { ...n, n, s, got, states };
}

test('aliran: Binance dipakai, koin yang tidak ada atau janggal di sana ditanya ke CoinGecko saja', async (t) => {
    const r = rig(t, { cg: { monero: { usd: 410 }, hyperliquid: { usd: 61 }, bitcoin: { usd: 999 } } });
    assert.match(r.socks[0].url, /data-stream\.binance\.vision\/stream\?streams=btcusdt@miniTicker\/xmrusdt@miniTicker\/hypeusdt@miniTicker\/usdcusdt@miniTicker$/);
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

test('kesegaran per koin: Binance hanya yang mengirim di sambungan ini, CoinGecko hanya bila jawabannya paling tua 3 menit', async (t) => {
    const r = rig(t, { cg: { monero: { usd: 410 } } }), keep = () => r.send(r.socks.at(-1), 'BTCUSDT', 101), all = () => Object.keys(REFS).map((c) => r.s.fresh(c));
    r.socks[0].onopen(); keep(); await r.run(QT.GAP_MS, keep);
    assert.deepEqual(all(), ['Binance', 'CoinGecko', '']);                  // HYPE tidak dijawab siapa pun
    r.n.cg = null; await r.run(2 * QT.POLL_MS, keep); assert.deepEqual([r.s.fresh('XMR'), r.s.info().cgDown], ['CoinGecko', true]);
    await r.run(QT.CG_FRESH_MS + 15000, keep); assert.deepEqual(all(), ['Binance', '', '']); assert.equal(r.states.at(-1), 'langsung');
    r.n.cg = { bitcoin: { usd: 102 }, monero: { usd: 410 } }; r.socks[0].onclose(); assert.deepEqual(all(), ['', '', '']);
    await r.flush(); assert.equal(r.states.at(-1), 'berkala'); assert.deepEqual(all(), ['CoinGecko', 'CoinGecko', '']);
    await r.tick(2000); const s = r.socks.at(-1); assert.notEqual(s, r.socks[0]); s.onopen(); r.send(s, 'XMRUSDT', 405);
    assert.deepEqual(all(), ['CoinGecko', 'Binance', '']);                  // BTC belum mengirim apa pun di sambungan yang baru
    r.s.close();
});

test('sambung ulang: 15 detik bila Binance pernah tersambung, 5 menit bila belum pernah, dan CoinGecko tidak ikut diketuk tiap 15 detik', async (t) => {
    const r = rig(t, { cg: { bitcoin: { usd: 101 } } });
    r.socks[0].onclose(); await r.tick(60); r.socks[1].onclose(); await r.tick(QT.AGAIN_MS); assert.equal(r.socks.length, 2);
    await r.tick(QT.RETRY_MS); assert.equal(r.socks.length, 3); r.socks[2].onopen(); r.send(r.socks[2], 'BTCUSDT', 101);
    // Jaringan hilang 10 menit: tiap soket langsung ditolak.
    r.socks[2].onclose(); const n = r.asked.length; let done = 3, last = 0;
    await r.run(600000, () => { while (done < r.socks.length) { r.socks[done++].onclose(); last = Date.now(); } });
    assert.ok(Date.now() - last <= QT.AGAIN_MS + 1000, 'percobaan terakhir terlalu lama yang lalu'); assert.ok(r.asked.length - n <= 12, `${r.asked.length - n} permintaan CoinGecko dalam 10 menit`);
    r.s.close();
});

test("sambung ulang: peristiwa 'online' mencoba saat itu juga, soket yang menggantung ditinggalkan, aliran yang hidup tidak diganggu", async (t) => {
    const r = rig(t), online = () => r.on.forEach((f) => f());
    r.socks[0].onclose(); await r.tick(60); r.socks[1].onclose(); await r.flush(); assert.equal(r.states.at(-1), 'putus');
    r.n.cg = { monero: { usd: 410 } }; online(); await r.flush(); assert.equal(r.socks.length, 3); assert.equal(r.states.at(-1), 'berkala');
    online(); assert.ok(r.socks[2].closed); assert.equal(r.socks.length, 4);
    r.socks[3].onopen(); r.send(r.socks[3], 'BTCUSDT', 101); online(); assert.equal(r.socks.length, 4); assert.ok(!r.socks[3].closed);
    r.s.close(); assert.equal(r.on.size, 0); await r.tick(2 * QT.RETRY_MS); assert.equal(r.socks.length, 4);
});

test('koin yang jatuh lebih dari 3×: harga Binance ditinggalkan, CoinGecko ditanya dan jawabannya tidak disaring', async (t) => {
    const r = rig(t, { cg: { bitcoin: { usd: 20 }, monero: { usd: 410 } } }), s = r.socks[0], keep = () => r.send(s, 'HYPEUSDT', 61);
    s.onopen(); r.send(s, 'BTCUSDT', 90); keep(); await r.run(20000, keep); assert.equal(r.s.fresh('BTC'), 'Binance'); assert.equal(r.s.odd('BTC'), false);
    r.send(s, 'BTCUSDT', 20); assert.deepEqual([r.s.fresh('BTC'), r.s.odd('BTC')], ['', true]);
    await r.flush(); await r.run(QT.POLL_MS, keep); assert.equal(r.s.fresh('BTC'), 'CoinGecko');
    assert.deepEqual(r.got.filter((q) => q.code === 'BTC').map((q) => q.src + q.px).filter((x, i, l) => l.indexOf(x) === i), ['Binance90', 'CoinGecko20']);
    r.send(s, 'BTCUSDT', 80); assert.deepEqual([r.s.fresh('BTC'), r.s.odd('BTC')], ['Binance', false]); r.s.close();
});

// Lapisan tampilan dengan dokumen tiruan: yang diperiksa hanya kalimat status, baris rincian, dan keterangan di tabel.
function page(t, cg, now) {
    const n = net(t, cg, now), el = () => ({ innerHTML: '' }), st = el(), ln = el(), ch = Object.fromEntries(Object.keys(REFS).map((c) => [c, { ...el(), getAttribute: () => c }])), hear = [], keep = globalThis.document;
    globalThis.document = { hidden: false, getElementById: (id) => ({ 'live-st': st, 'live-line': ln })[id], querySelectorAll: (q) => (q === '[data-live-ch]' ? Object.values(ch) : []), addEventListener: (k, f) => hear.push(f) };
    t.after(() => { globalThis.document = keep; });
    const kit = { money: (v) => 'US$' + v, asli: (v) => 'US$' + v, info: (c) => ({ last: REFS[c], zone: 'wajar', ch: { cheapBelow: 1, dearAbove: 1e6 } }), day: () => 20809, sel: () => kit.code, code: 'BTC' }, L = makeLive(kit), txt = (e) => e.innerHTML.replace(/<[^>]*>/g, '');
    L.start(REFS);
    return { ...n, n, kit, L, status: () => txt(st), line: () => { L.paint(); return txt(ln); }, ch: (c) => txt(ch[c]), hide: (h) => { document.hidden = h; hear.forEach((f) => f()); } };
}
const T0 = Date.UTC(2026, 11, 24, 9, 49);                                   // 24 Des 2026, 16.49 WIB

test('status: koin yang tidak lagi dijawab CoinGecko tidak dihitung langsung, walau Binance hidup', async (t) => {
    const p = page(t, { monero: { usd: 410, last_updated_at: T0 / 1000 } }, T0), keep = () => p.send(p.socks[0], 'BTCUSDT', 101, 100);
    p.socks[0].onopen(); await p.run(10000, keep);
    assert.match(p.status(), /^Harga langsung dari Binance untuk 1 koin, dan tiap menit dari CoinGecko untuk 1 koin; 1 koin memakai penutupan harian • 16\.49 WIB$/);
    p.n.cg = null; await p.run(10 * 60000, keep);
    assert.match(p.status(), /^Harga langsung dari Binance untuk 1 koin; CoinGecko tidak menjawab, jadi 1 koin memakai harga lama dan 1 koin memakai penutupan harian • 16\.59 WIB$/);
    assert.equal(p.ch('XMR'), 'harga lama'); assert.match(p.ch('BTC'), /1,0% 24 jam/);
    p.kit.code = 'XMR'; assert.match(p.line(), /^Harga terakhir yang diterima, 16\.49\.00 WIB, dari CoinGecko\. Zona/); assert.doesNotMatch(p.line(), /24 jam|Harga langsung/);
    p.kit.code = 'HYPE'; assert.match(p.line(), /^Penutupan harian\./);
    p.kit.code = 'BTC'; assert.match(p.line(), /^Harga langsung 16\.59\.\d\d WIB dari Binance \(1 USDT dianggap 1 dolar\) • 24 jam \+1,0%\./);
    p.hide(true);
});

test('status: harga dari hari lain memakai tanggal, menurut WIB; tab yang disembunyikan membuat semua harga lama', async (t) => {
    const p = page(t, null, T0);
    p.socks[0].onopen(); p.send(p.socks[0], 'BTCUSDT', 101, 100); await p.tick(1000); assert.match(p.status(), /^Harga langsung dari Binance untuk 1 koin.*16\.49 WIB$/);
    p.hide(true); assert.ok(p.socks[0].closed); assert.match(p.status(), /^Harga langsung terputus.*harga terakhir, 16\.49 WIB$/); assert.equal(p.ch('BTC'), 'harga lama');
    await p.tick(8 * 36e5); p.hide(false); p.socks[1].onclose(); await p.tick(1000);                 // 25 Des 00.49 WIB, padahal di UTC masih 24 Des
    assert.match(p.status(), /harga terakhir, 24 Des 2026, 16\.49 WIB$/); assert.match(p.line(), /^Harga terakhir yang diterima, 24 Des 2026, 16\.49\.00 WIB, dari Binance/);
    p.hide(true);
});

test('status: "tidak terjangkau dari jaringan ini" hanya bila Binance belum pernah tersambung', async (t) => {
    const cg = { bitcoin: { usd: 101 } }, p = page(t, cg, T0);
    p.socks[0].onclose(); await p.tick(1000); assert.match(p.status(), /^Harga tiap menit dari CoinGecko untuk 1 koin; 2 koin memakai penutupan harian\. Binance tidak terjangkau dari jaringan ini • 16\.49 WIB$/);
    p.socks[1].onopen(); await p.run(30000, () => p.send(p.socks[1], 'BTCUSDT', 101)); p.socks[1].onclose(); await p.flush(); await p.tick(1000);
    assert.match(p.status(), /Binance terputus, sedang disambung lagi/); p.hide(true);
});

test('harga: jawaban CoinGecko yang lebih tua tidak menimpa harga Binance, yang lebih baru menimpa', async (t) => {
    const cg = { bitcoin: { usd: 95, last_updated_at: T0 / 1000 - 60 } }, p = page(t, cg, T0);
    p.socks[0].onopen(); p.send(p.socks[0], 'BTCUSDT', 101); await p.tick(1000); p.socks[0].onclose(); await p.tick(1000); assert.equal(p.asked.length, 1);
    // Yang tampil masih harga Binance, sedangkan yang segar CoinGecko: tidak boleh disebut langsung.
    assert.match(p.line(), /^Harga terakhir yang diterima, 16\.49\.00 WIB, dari Binance/);
    cg.bitcoin.last_updated_at = T0 / 1000 + 30; await p.tick(QT.POLL_MS); assert.match(p.line(), /16\.49\.30 WIB dari CoinGecko/); p.hide(true);
});

// Koin yang benar-benar jatuh lebih dari 3× selagi tab terbuka: harga Binance yang tersimpan tidak bisa dipegang lagi, walau jawaban CoinGecko lebih tua.
test('koin yang menjadi janggal selagi tab terbuka: harga lamanya tidak lagi disebut langsung, dan jawaban CoinGecko diterima walau lebih tua', async (t) => {
    const p = page(t, null, T0), s = p.socks[0];
    s.onopen(); p.send(s, 'BTCUSDT', 101); await p.tick(1000); assert.match(p.line(), /^Harga langsung .*dari Binance/);
    p.send(s, 'BTCUSDT', 20); p.send(s, 'XMRUSDT', 400); await p.tick(1000);
    assert.match(p.line(), /^Harga terakhir yang diterima, .*dari Binance.*berbeda lebih dari 3×/);
    p.n.cg = { bitcoin: { usd: 20, last_updated_at: T0 / 1000 - 90 } }; await p.run(QT.POLL_MS, () => { p.send(s, 'BTCUSDT', 20); p.send(s, 'XMRUSDT', 400); });
    assert.match(p.line(), /^Harga langsung .*dari CoinGecko/); assert.doesNotMatch(p.line(), /berbeda lebih/); p.hide(true);
});

test('USDT dan USDC berpisah lebih dari 1%: ditulis sebagai peringatan, harganya tidak dikoreksi', async (t) => {
    const p = page(t, null, T0), s = p.socks[0];
    s.onopen(); p.send(s, 'USDCUSDT', 1.004); p.send(s, 'BTCUSDT', 101); await p.tick(1000); assert.doesNotMatch(p.status(), /Perhatian/);
    p.send(s, 'USDCUSDT', 1 / 0.95); p.send(s, 'BTCUSDT', 101); await p.tick(1000);
    assert.match(p.status(), /Perhatian: di Binance 1 USDT kini 0,950 USDC, jadi salah satunya lepas dari 1 dolar.*anggapan 1 USDT = 1 dolar/); assert.match(p.status(), /untuk 1 koin; 2 koin memakai penutupan/);
    p.hide(true); assert.doesNotMatch(p.status(), /Perhatian/);
});

test('koin yang harganya janggal di Binance dan tidak dijawab CoinGecko diberi keterangan', async (t) => {
    const p = page(t, null, T0), s = p.socks[0];
    s.onopen(); p.send(s, 'XMRUSDT', 400); p.send(s, 'BTCUSDT', 20); await p.tick(1000);
    assert.match(p.line(), /^Penutupan harian\. .*Harga di Binance sekarang berbeda lebih dari 3× dari penutupan itu, jadi tidak ditampilkan; periksa di sumber lain\.$/);
    p.n.cg = { bitcoin: { usd: 20 } }; await p.run(QT.POLL_MS, () => p.send(s, 'XMRUSDT', 400)); assert.match(p.line(), /^Harga langsung .*dari CoinGecko/); assert.doesNotMatch(p.line(), /berbeda lebih/); p.hide(true);
});
