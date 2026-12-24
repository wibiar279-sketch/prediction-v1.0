import test from 'node:test';
import assert from 'node:assert/strict';
import { EQ, OUT_MIN, analyze, backtest, cheapness, doubtful, episodes, excess, fromPeak, labelOf, maRatio, maxDrawdown, outlook, pctlSeries, quantile, ret, track, zoneOf } from '../src/js/domain/equity.js';
import { fixtureMarket, walk } from './fixtures/market.mjs';

const ser = (c, w0 = 0) => ({ w0, c });
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('hasil dan selisih terhadap pembanding', () => {
    const s = ser([100, 110, 121], 10), b = ser([50, 50, 55], 10);
    near(ret(s, 2), 0.21);
    assert.equal(ret(s, 3), null);
    near(excess(s, b, 2), 1.21 / 1.1 - 1);
    assert.equal(excess(s, ser([50, 55], 11), 2), null, 'pembanding tidak punya minggu awal');
});

test('nisbah terhadap rata-rata bergerak', () => {
    const r = maRatio([2, 4, 6, 8], 2);
    assert.equal(r[0], null); near(r[1], 4 / 3); near(r[3], 8 / 7);
    assert.equal(quantile([1, 2, 3, 4, 5], 0.5), 3);
    near(quantile([10, 20], 0.2), 12);
});

test('puncak dan jatuh terdalam', () => {
    const s = ser([10, 20, 5, 15]);
    near(fromPeak(s).dd, -0.25); assert.equal(fromPeak(s).peakW, 1);
    near(maxDrawdown(s), -0.75);
});

test('jatuh terdalam tidak pernah lebih dangkal daripada jarak dari puncak sekarang', () => {
    // Puncaknya tengah minggu (hanya terlihat di data harian), dan sekarang justru titik terdalamnya.
    const c = Array.from({ length: 300 }, (_, i) => 100 + (i < 200 ? i * 0.5 : 100 - (i - 200) * 1.2)), st = { code: 'A', w0: 0, c, last: c[299], lastDay: 299 * 7, flags: [], pk: [200 * 7, 212] }, b = { w0: 0, c: c.map(() => 100) }, a = analyze(st, b, 299 * 7);
    near(a.dd, c[299] / 212 - 1); near(a.mdd, a.dd); assert.ok(maxDrawdown(st) > a.dd);
    const tua = analyze({ ...st, w0: -400, c: new Array(400).fill(100).concat(c), pk: [-300 * 7, 900] }, { w0: -400, c: new Array(700).fill(100) }, 299 * 7); assert.ok(tua.mdd > tua.dd, 'puncak di luar 10 tahun tidak dicampur ke ukuran 10 tahun');
});

test('cheapness: riwayat pendek tidak dinilai; harga di dasar sejarahnya = persentil 0 dan zona murah', () => {
    assert.equal(cheapness(ser(walk(3, EQ.MA + EQ.MIN_HIST - 2))), null);
    const c = walk(4, 700, { sd: 0.02 }); c[c.length - 1] = Math.min(...c) * 0.5;
    const ch = cheapness(ser(c));
    assert.equal(ch.pctl, 0); assert.equal(zoneOf(ch.pctl), 'murah');
    assert.ok(ch.cheapBelow < ch.dearAbove);
    near(ch.ma * ch.ratio, c[c.length - 1], 1e-6);
});

test('pctlSeries tidak mengintip ke depan', () => {
    const c = walk(5, 800), a = pctlSeries(c), cut = 650, b = pctlSeries(c.slice(0, cut));
    assert.deepEqual(a.slice(0, cut), b);
    assert.equal(a[EQ.MA + EQ.MIN_HIST - 2], null);
    assert.notEqual(a[EQ.MA + EQ.MIN_HIST - 1], null);
});

test('episodes: masa murah yang berdekatan digabung, hasil dihitung dari minggu masuk', () => {
    const n = 700, c = new Array(n).fill(100);
    for (let i = 520; i < 530; i++) c[i] = 70;                 // masa murah pertama
    for (let i = 535; i < 540; i++) c[i] = 60;                 // jeda 5 minggu < GAP → masih masa yang sama
    c[n - 1] = 50;                                             // masa kedua, masih berjalan di ujung data
    const e = episodes(ser(c, 1000));
    assert.equal(e.length, 2);
    assert.equal(e[0].w, 1520); assert.equal(e[0].price, 70); assert.equal(e[0].weeks, 20); assert.equal(e[0].inZone, 15, 'jeda lima minggu di tengahnya bukan minggu murah');
    near(e[0].further, 60 / 70 - 1); near(e[0].f1, 100 / 70 - 1);
    assert.equal(e[0].open, false); assert.equal(e[1].open, true); assert.equal(e[1].f1, null);
});

test('episodes: titik terendah dicari sampai setahun sesudah masuk, jadi tidak pernah di atas hasil 1 tahun', () => {
    const c = new Array(700).fill(100); for (let i = 520; i < 523; i++) c[i] = 70; for (let i = 523; i < 600; i++) c[i] = 90; c[560] = 71; c[572] = 65;
    const e = episodes(ser(c, 1000))[0]; assert.equal(e.w, 1520); assert.ok(e.further <= e.f1, `${e.further} > ${e.f1}`); near(e.further, 65 / 70 - 1);
});

test('puncak harian dipakai bila ada, dan seri yang harganya diam tidak ikut uji mundur', () => {
    const m = fixtureMarket(), s = m.stocks[0], top = Math.max(...s.c) * 1.03, day = (s.w0 + 500) * 7 - 3 + 2, a = analyze({ ...s, pk: [day, top] }, m.bench, m.lastDay), b = analyze(s, m.bench, m.lastDay);
    assert.equal(a.peak, top); assert.equal(a.peakDay, day); assert.equal(a.peakW, s.w0 + 500); near(a.dd, s.last / top - 1); assert.equal(b.peakDay, null);
    assert.equal(doubtful({ flags: ['datar:30'] }), true); assert.equal(doubtful({ flags: ['basi:12'] }), false); assert.equal(doubtful({ flags: ['potong:80:1000'] }), false); assert.equal(doubtful({}), false);
    assert.equal(analyze({ ...s, flags: ['datar:30'] }, m.bench, m.lastDay).suspect, true);
});

test('rekam jejak dan label gabungan', () => {
    const m = fixtureMarket(), A = Object.fromEntries(m.stocks.map((s) => [s.code, analyze(s, m.bench, m.lastDay)]));
    assert.equal(track(m.stocks[2], m.bench).wins, 3);          // CCCC: hanyutan jauh di atas indeks
    assert.equal(A.CCCC.rec, 'kuat'); assert.equal(A.BBBB.rec, 'lemah');
    assert.equal(A.DDDD.ch, null); assert.equal(labelOf(A.DDDD, 'X').key, 'pendek');
    assert.equal(A.EEEE.suspect, true);
    assert.match(labelOf(A.BBBB, 'Indeks Uji').text, /Indeks Uji|wajar|Mahal|Murah/);
});

test('backtest: harga yang selalu kembali ke trennya mendukung klaim waktu; tanpa pengamatan = data kurang', () => {
    const bench = ser(walk(1, 1040, { start: 5000, mu: 0.0008, sd: 0.02 }), 1930);
    const stocks = Array.from({ length: 8 }, (_, k) => ({ code: 'S' + k, w0: 1930, c: walk(100 + k, 1040, { mu: 0.001, sd: 0.06, pull: 0.04 }) }));
    const b = backtest(stocks, bench, 52);
    assert.ok(b.n > 300 && b.nM > EQ.MIN_BUCKET);
    assert.equal(b.rows.reduce((a, r) => a + r.a.n, 0), b.n);
    assert.equal(b.lain.a.n + b.rows[0].a.n, b.n);
    assert.ok(b.waktu.edge > 0);
    assert.equal(b.waktu.verdict, 'terdukung');
    const none = backtest([{ code: 'X', w0: 1930, c: walk(9, 300) }], bench, 52);
    assert.equal(none.n, 0); assert.equal(none.waktu.verdict, 'kurang-data'); assert.equal(none.silang.verdict, 'kurang-data');
});

test('seri yang menjadi pembandingnya sendiri tidak diberi rekam jejak', () => {
    const m = fixtureMarket(), self = { ...m.stocks[0], c: m.bench.c, w0: m.bench.w0, self: true }, a = analyze(self, m.bench, m.lastDay);
    assert.deepEqual([a.self, a.tr.of, a.rec, a.x1], [true, 0, null, null]);
    assert.doesNotMatch(labelOf(a, 'Indeks Uji').text, /kalah|kuat/);
    assert.equal(analyze(m.stocks[0], m.bench, m.lastDay).self, false);
});

test('ke depan: sebaran hasil sesudah zona yang sama, tanpa mengintip', () => {
    const m = fixtureMarket(), st = m.stocks[0], o = outlook(st, 52), zone = zoneOf(cheapness(st).pctl);
    assert.equal(o.zone, zone);
    const p = pctlSeries(st.c), xs = [];
    for (let i = 0; i + 52 < st.c.length; i++) if (p[i] != null && (st.w0 + i) % EQ.STEP === 0 && zoneOf(p[i]) === zone) xs.push(st.c[i + 52] / st.c[i] - 1);
    assert.equal(o.n, xs.length);
    if (o.n >= OUT_MIN) { assert.ok(o.q25 <= o.median && o.median <= o.q75 && o.worst <= o.q25 && o.q75 <= o.best); near(o.hit, xs.filter((x) => x > 0).length / xs.length); }
    assert.equal(outlook(m.stocks[3], 52), null);                                   // riwayat terlalu pendek
    const flat = { w0: 0, c: Array.from({ length: 800 }, () => 100) }, of = outlook(flat, 52);
    assert.equal(of.zone, 'wajar'); assert.ok(of.n >= OUT_MIN); assert.equal(of.median, 0); assert.equal(of.hit, 0);
});

test('rekam jejak: tetap terisi saat harga saham sudah masuk minggu baru tetapi indeksnya belum (dan sebaliknya)', () => {
    const line = (n, g) => Array.from({ length: n }, (_, i) => 100 * g ** i), s = { w0: 1000, c: line(541, 1.002) }, b = { w0: 1000, c: line(540, 1.001) };
    const want = (1.002 / 1.001) ** 156 - 1;
    assert.ok(Math.abs(excess(s, b, 156) - want) < 1e-9);
    assert.ok(Math.abs(excess(b, s, 156) - (1 / (want + 1) - 1)) < 1e-9);
});
