import test from 'node:test';
import assert from 'node:assert/strict';
import { TK, cumFlow, flowOf, momentumOf, rangeOf, techReading, technicalOf, trendOf } from '../src/js/domain/technical.js';
import { fixtureDaily } from './fixtures/market.mjs';

test('tren: tersusun naik, tersusun turun, dan campuran', () => {
    const up = fixtureDaily(100, true).tk, dn = fixtureDaily(100, false).tk;
    assert.equal(trendOf(up, 100).key, 'naik');
    assert.equal(trendOf(dn, 100).key, 'turun');
    assert.equal(trendOf({ ...up, ma200: 120 }, 100).key, 'campuran');           // di atas MA50, di bawah MA200
    assert.equal(trendOf({ ...up, ma200: null }, 100).key, 'naik');              // riwayat belum 200 hari: hanya MA50
    assert.equal(trendOf(null, 100), null);
    assert.equal(trendOf(up, 100).cross, 40);
    assert.ok(Math.abs(trendOf(up, 100).d50 - (100 / 92 - 1)) < 1e-9);
});

test('momentum: RSI ekstrem dan arah MACD terhadap garis sinyalnya', () => {
    const up = fixtureDaily(100, true).tk, dn = fixtureDaily(100, false).tk;
    assert.equal(momentumOf(up).rsi, 'netral');
    assert.equal(momentumOf(dn).rsi, 'jenuh-jual');
    assert.equal(momentumOf({ ...up, rsi: TK.RSI_HI }).rsi, 'jenuh-beli');
    assert.equal(momentumOf(up).macd, 'naik');                                   // selisih 0,006, lima hari lalu 0,003
    assert.equal(momentumOf({ ...up, macdH5: 0.01 }).macd, 'naik-melemah');
    assert.equal(momentumOf(dn).macd, 'turun');
    assert.equal(momentumOf({ ...dn, macdH5: -0.01 }).macd, 'turun-mereda');
    assert.equal(momentumOf({ rsi: null }), null);
});

test('rentang 60 hari dan kalimat ringkas', () => {
    const dn = fixtureDaily(100, false).tk;
    assert.equal(rangeOf(dn, 100).at, 'dasar');
    assert.equal(rangeOf(fixtureDaily(100, true).tk, 100).at, 'puncak');
    const t = technicalOf(dn, 100);
    assert.equal(t.tone, 'dn');
    assert.match(t.text, /Tren turun/);
    assert.match(t.text, /RSI 27/);
    assert.equal(technicalOf({ rsi: 50 }, 100), null);
});

test('jejak arus: dua ukuran harus searah, dan divergensi ditandai', () => {
    const up = fixtureDaily(100, true).fl, dn = fixtureDaily(100, false).fl;
    assert.deepEqual([flowOf(up).key, flowOf(up).strong, flowOf(up).diverge], ['akumulasi', true, null]);
    assert.deepEqual([flowOf(dn).key, flowOf(dn).strong], ['distribusi', true]);
    assert.equal(flowOf({ ...up, net20: 0.01 }).key, 'netral');                  // CMF positif, volume bersih tidak: tidak diberi nama
    assert.equal(flowOf({ ...up, p20: -0.1 }).diverge, 'akumulasi-turun');
    assert.equal(flowOf({ ...dn, p20: 0.1 }).diverge, 'distribusi-naik');
    assert.equal(flowOf({ ...up, cmf60: -0.1 }).strong, false);
    assert.match(flowOf({ ...up, cmf60: -0.1 }).text, /tidak searah/);
    assert.equal(flowOf(null), null);
    assert.equal(flowOf({ cmf20: null, net20: 0.5 }), null);
});

test('bacaan gabungan zona harga dan tren', () => {
    assert.equal(techReading('murah', 'turun').tone, 'warn');
    assert.match(techReading('murah', 'turun').text, /masih turun/);
    assert.equal(techReading('murah', 'naik').tone, 'up');
    assert.equal(techReading('mahal', 'naik').tone, 'acc');
    assert.equal(techReading(null, 'naik'), null);
});

test('volume bersih kumulatif', () => {
    const cf = cumFlow({ c: [10, 11, 10, 10, 12], v: [100, 200, 300, 50, 350] });
    assert.deepEqual(cf.map((x) => +x.toFixed(3)), [0, 0.2, -0.1, -0.1, 0.25]);
    assert.equal(cumFlow({ c: [1, 2], v: [0, 0] }), null);
    assert.equal(cumFlow(null), null);
});
