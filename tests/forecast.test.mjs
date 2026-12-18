import test from 'node:test';
import assert from 'node:assert/strict';
import { coneBacktest, coneOf, emaOf, ewmaVar, logRets, wilson } from '../src/js/domain/forecast.js';
import { rngOf } from '../src/js/core/rng.js';

const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
// Jalan acak geometris dengan simpangan baku tetap per langkah
function gbm(n, sd, seed) { const r = rngOf(seed), c = [100]; for (let i = 1; i < n; i++) c.push(c[i - 1] * Math.exp(gauss(r) * sd)); return c; }
// Gejolak yang berkelompok: tenang lalu ribut bergantian (di sinilah EWMA seharusnya unggul atas "gejolak tetap")
function clustered(n, seed) { const r = rngOf(seed), c = [100]; for (let i = 1; i < n; i++) c.push(c[i - 1] * Math.exp(gauss(r) * (Math.floor(i / 150) % 2 ? 0.03 : 0.006))); return c; }

test('logRets dan ewmaVar: ragam tetap dikenali', () => {
    const c = gbm(3000, 0.02, 7), r = logRets(c), e = ewmaVar(r);
    assert.equal(r.length, 2999);
    assert.ok(Math.abs(Math.sqrt(e.next) - 0.02) < 0.006, 'simpangan baku EWMA dekat 0,02: ' + Math.sqrt(e.next));
    assert.ok(e.s2.every((v) => v >= 0));
});

test('coneOf: lebar pita 90% mengikuti σ√H pada jalan acak', () => {
    const c = gbm(1500, 0.01, 11), H = 25, k = coneOf(c, H, 123);
    assert.ok(k);
    const width = k.last[4] - k.last[0], want = 2 * 1.645 * 0.01 * Math.sqrt(H);
    assert.ok(Math.abs(width / want - 1) < 0.3, `lebar ${width} vs ${want}`);
    // kuantil selalu berurutan dan melebar seiring waktu
    for (const q of k.q) for (let i = 1; i < q.length; i++) assert.ok(q[i] >= q[i - 1]);
    assert.ok(k.q[H - 1][4] - k.q[H - 1][0] > k.q[0][4] - k.q[0][0]);
    assert.ok(Math.abs(k.last[2]) < 0.02, 'median dekat nol (tanpa arah)');
});

test('coneOf: sama benih = sama hasil; data kurang atau datar = null', () => {
    const c = gbm(400, 0.01, 3);
    assert.deepEqual(coneOf(c, 10, 5).last, coneOf(c, 10, 5).last);
    assert.equal(coneOf(c.slice(0, 50), 10, 5), null);
    assert.equal(coneOf(new Array(300).fill(42), 10, 5), null);
});

test('coneBacktest: pita 90% terkalibrasi pada jalan acak, dan arah tidak bisa diramal', () => {
    const b = coneBacktest(gbm(1000, 0.012, 21), 30, 99);
    assert.ok(b.n >= 40, 'titik uji: ' + b.n);
    assert.ok(b.cov90 > 0.78 && b.cov90 <= 1, 'cakupan 90%: ' + b.cov90);
    assert.ok(b.cov50 > 0.3 && b.cov50 < 0.72, 'cakupan 50%: ' + b.cov50);
    assert.ok(b.dir.lo < 0.5 && b.dir.hi > 0.5, 'selang arah memuat 50%');
    assert.notEqual(b.verdict, 'kurang');
});

test('coneBacktest: pada gejolak berkelompok, EWMA lebih dekat ke 90% daripada pita gejolak tetap', () => {
    let ewma = 0, naive = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) { const b = coneBacktest(clustered(1000, seed), 12, seed * 17); ewma += Math.abs(b.cov90 - 0.9); naive += Math.abs(b.covNaive - 0.9); }
    assert.ok(ewma < naive, `galat cakupan EWMA ${ewma} harus lebih kecil dari gejolak tetap ${naive}`);
});

test('wilson dan emaOf', () => {
    const w = wilson(50, 100);
    assert.ok(w.lo < 0.5 && w.hi > 0.5 && w.lo > 0.39 && w.hi < 0.61);
    assert.equal(wilson(0, 0), null);
    const e = emaOf([1, 1, 1, 1], 3);
    assert.deepEqual(Array.from(e), [1, 1, 1, 1]);
    assert.ok(emaOf([0, 10], 3)[1] === 5);
});
