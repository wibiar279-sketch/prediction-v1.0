import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY } from '../src/js/config.js';
import { assess, histOf } from '../src/js/domain/scoring.js';
import { valueCase } from '../src/js/domain/valuecase.js';

const now = Date.UTC(2026, 11, 3), W = 7 * DAY;
const mkS = (vals, end) => histOf(vals.map((v, i) => ({ t: end - (vals.length - 1 - i) * W, h: v, l: v, c: v })));
const vals = Array.from({ length: 330 }, (_, i) => (i < 100 ? 1 + i : i < 160 ? 100 - (i - 100) * 1.58 : 5.2 + (i - 160) * 0.09));
const mk = { price: 20, cap: 4e9, rank: 20, fdv: 4.2e9, vol: 3e8, circ: 9.6e8, total: 1e9, max: 1e9, ath: 100 };
const D = (o) => Object.assign({ mk, hist: mkS(vals, now), fees: { f30: 20e6, f1y: 200e6, r30: 9e6, r1y: 100e6, fEst: false, names: ['AAA'] }, stab: { now: 5e9, yoy: 0.3 }, gh: { n: 40 }, man: { pakd: 'ada', unlock: 4 }, btc: mkS(vals.map((v) => v * 2), now), now }, o || {});
const net = { sym: 'AAA', name: 'A', type: 'rantai', ll: ['aaa'], chain: 'AAA', etf: true, accr: 3, since: 2019 };
const vc = (c, d) => valueCase(c, d, assess(c, d));
const st = (V) => Object.fromEntries(V.links.map((l) => [l.k, l.st]));

test('rantai nilai: jaringan yang semua mata rantainya tersambung dinyatakan utuh, dengan alasan dan tanda patah', () => {
    const V = vc(net, D());
    assert.deepEqual(st(V), { pakai: 'kuat', tumbuh: 'kuat', sampai: 'kuat', encer: 'kuat', harga: 'kuat' });
    assert.equal(V.v.k, 'utuh');
    assert.equal(V.alasan.length, 5);
    assert.equal(V.lawan.length, 0);
    assert.equal(V.patah.length, 5);
    assert.match(V.draf.bull, /fee 12 bulan/);
    assert.match(V.v.text, /bukan jaminan/);
});

test('rantai nilai: satu mata rantai putus memutus semuanya, walau yang lain kuat', () => {
    const V = vc(Object.assign({}, net, { accr: 0 }), D());
    assert.equal(st(V).sampai, 'putus');
    assert.equal(V.v.k, 'putus');
    assert.match(V.v.text, /sampai ke pemegang token/);
    const Z = vc(net, D({ fees: { f30: 20e6, f1y: 200e6, r30: 0, r1y: 0, fEst: false, rEst: false, names: ['AAA'] } }));
    assert.equal(st(Z).sampai, 'putus');
    assert.equal(st(Z).harga, 'lemah');
    const U = vc(net, D({ man: { pakd: 'ada', unlock: 22 } }));
    assert.equal(st(U).encer, 'putus');
});

test('rantai nilai: yang terlemah menentukan putusan; data kosong tidak dianggap tersambung', () => {
    const mahal = vc(net, D({ mk: Object.assign({}, mk, { cap: 60e9, fdv: 62e9 }) }));
    assert.equal(st(mahal).harga, 'lemah');
    assert.equal(mahal.v.k, 'lemah');
    const buta = vc(net, D({ fees: { none: true }, stab: null }));
    assert.equal(st(buta).pakai, 'kosong');
    assert.equal(st(buta).tumbuh, 'kosong');
    assert.equal(buta.v.k, 'buta');
    const tanpaUnlock = vc(net, D({ man: { pakd: 'ada' }, mk: Object.assign({}, mk, { circ: 8.5e8 }) }));
    assert.equal(st(tanpaUnlock).encer, 'sedang');
    assert.ok(tanpaUnlock.v.k === 'setengah' || tanpaUnlock.v.k === 'utuh');
});

test('rantai nilai: koin jenis uang dinilai lewat kelangkaan dan pemegang, bukan pendapatan', () => {
    const uang = { sym: 'MMM', name: 'M', type: 'uang', ll: [], etf: true, since: 2013 };
    const V = vc(uang, D({ fees: null, stab: null }));
    assert.deepEqual(V.links.map((l) => l.k), ['dipegang', 'pembeli', 'langka', 'saing']);
    assert.equal(st(V).langka, 'kuat');
    assert.equal(st(V).pembeli, 'kuat');
    const tanpaBatas = vc(uang, D({ fees: null, stab: null, mk: Object.assign({}, mk, { max: null }) }));
    assert.equal(st(tanpaBatas).langka, 'lemah');
    assert.equal(tanpaBatas.v.k, 'lemah');
    const btc = vc(Object.assign({}, uang, { sym: 'BTC' }), D({ fees: null, stab: null }));
    assert.deepEqual(btc.links.map((l) => l.k), ['dipegang', 'pembeli', 'langka']);
});
