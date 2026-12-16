import test from 'node:test';
import assert from 'node:assert/strict';
import { selfTestPure } from '../src/js/selftest.js';
import { histMerge, histPack, histUnpack } from '../src/js/data/history.js';
import { mergeKline, parseKline, TF } from '../src/js/data/klines.js';

test('uji diri bawaan halaman (skor, saringan, statistik, lab, penjaga AI) lulus semua di Node', () => {
    const res = selfTestPure(), bad = res.filter((r) => !r.ok).map((r) => r.name);
    assert.ok(res.length >= 47, 'jumlah uji: ' + res.length);
    assert.deepEqual(bad, []);
});

test('riwayat harga: kemas–buka tanpa kehilangan, sambungan hanya bila candle tertutup sama persis', () => {
    const DAY = 86400000, t0 = Date.UTC(2024, 0, 1), raw = Array.from({ length: 30 }, (_, i) => [t0 + i * 7 * DAY, 100 + i, 99 + i]);
    assert.deepEqual(histUnpack(histPack(raw)), raw);
    const tail = raw.slice(-5).concat([[t0 + 30 * 7 * DAY, 131, 130]]);
    assert.equal(histMerge(raw, tail).length, 31);
    const beda = tail.map((k) => k.slice()); beda[1][2] += 0.01;
    assert.equal(histMerge(raw, beda), null);
});

test('candle langsung: urai jawaban Binance dan sambung ke deret', () => {
    const k = parseKline([1700000000000, '10.0', '12.5', '9.5', '11.0', '321.5', 1700000059999]);
    assert.deepEqual(k, { t: 1700000000000, o: 10, h: 12.5, l: 9.5, c: 11, v: 321.5 });
    assert.equal(parseKline([0, 'x']), null);
    const arr = [{ t: 1, o: 1, h: 1, l: 1, c: 1, v: 1 }, { t: 2, o: 1, h: 1, l: 1, c: 1, v: 1 }];
    assert.equal(mergeKline(arr, { t: 2, o: 1, h: 3, l: 1, c: 2, v: 5 }, 10), 'ubah');
    assert.equal(arr[1].c, 2);
    assert.equal(mergeKline(arr, { t: 3, o: 2, h: 2, l: 2, c: 2, v: 1 }, 3), 'baru');
    assert.equal(mergeKline(arr, { t: 4, o: 2, h: 2, l: 2, c: 2, v: 1 }, 3), 'baru');
    assert.deepEqual(arr.map((x) => x.t), [2, 3, 4]);
    assert.equal(mergeKline(arr, { t: 1, o: 2, h: 2, l: 2, c: 2, v: 1 }, 3), '');
    assert.ok(TF.every((f) => f.ms > 0 && f.H > 0) && TF[0].k === '1s' && TF[TF.length - 1].k === '1w');
});
