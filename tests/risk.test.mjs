import test from 'node:test';
import assert from 'node:assert/strict';
import { alignReturns, betaOf, covOf, fanOf, horizonSamples, maxDrawdown, portfolioRisk, shockTest, stressTest, varHist, varNormal } from '../src/js/risk/portfolio.js';
import { rngOf } from '../src/js/core/rng.js';

const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
// Dua koin: ALT = 1,5 × BTC + derau sendiri
function market(n, seed) {
    const r = rngOf(seed), BTC = {}, ALT = {}, SOLO = {};
    for (let w = 1000; w < 1000 + n; w++) { const b = gauss(r) * 0.06; BTC[w] = b; ALT[w] = 1.5 * b + gauss(r) * 0.04; SOLO[w] = gauss(r) * 0.05; }
    return { BTC, ALT, SOLO };
}

test('alignReturns hanya memakai minggu yang lengkap', () => {
    const A = alignReturns(['A', 'B'], { A: { 1: 0.1, 2: 0.2, 3: 0.3 }, B: { 2: 0.0, 3: -0.1 } }, 3, 10);
    assert.deepEqual(A.weeks, [2, 3]);
    assert.deepEqual(A.R, [[0.2, 0.0], [0.3, -0.1]]);
});

test('covOf: ragam dan kovarians contoh', () => {
    const { mu, C } = covOf([[1, 2], [3, 6], [5, 10]]);
    assert.deepEqual(mu.map((x) => +x.toFixed(9)), [3, 6]);
    assert.ok(Math.abs(C[0][0] - 4) < 1e-9 && Math.abs(C[1][1] - 16) < 1e-9 && Math.abs(C[0][1] - 8) < 1e-9 && C[1][0] === C[0][1]);
});

test('varHist, varNormal, maxDrawdown', () => {
    const s = []; for (let i = 1; i <= 100; i++) s.push((i - 50.5) / 100);          // −0,495 … +0,495
    const v = varHist(s, 0.95);
    assert.ok(v.var > 0.44 && v.var < 0.46, 'VaR 95%: ' + v.var);
    assert.ok(v.cvar > v.var, 'CVaR selalu lebih besar dari VaR');
    const n = varNormal(0, 0.1, 1.6448536269514722, 0.95);
    assert.ok(Math.abs(n.var - 0.16449) < 1e-4 && Math.abs(n.cvar - 0.20627) < 1e-4);
    assert.ok(Math.abs(maxDrawdown([0.1, -0.5, 0.2, -0.1]) - -0.5) < 1e-12);       // dasar terdalam terjadi tepat setelah −50%; pemulihan sesudahnya tidak mengubahnya
    assert.ok(Math.abs(maxDrawdown([0.1, -0.2, -0.25, 0.5]) - (0.8 * 0.75 - 1)) < 1e-12);
    assert.equal(maxDrawdown([0.1, 0.2]), 0);
});

test('portfolioRisk: sumbangan risiko berjumlah 100% dan beta dikenali', () => {
    const m = market(200, 5), R = portfolioRisk([{ sym: 'BTC', w: 0.5 }, { sym: 'ALT', w: 0.3 }, { sym: 'SOLO', w: 0.2 }], m, 1199);
    assert.ok(R.ok && R.n === 200);
    assert.ok(Math.abs(R.contrib.reduce((a, c) => a + c.rc, 0) - 1) < 1e-9);
    assert.ok(Math.abs(R.betas.ALT - 1.5) < 0.25, 'beta ALT: ' + R.betas.ALT);
    assert.ok(Math.abs(R.betas.SOLO) < 0.3, 'beta SOLO dekat nol: ' + R.betas.SOLO);
    const alt = R.contrib.find((c) => c.sym === 'ALT');
    assert.ok(alt.rc > alt.w, 'koin berbeta tinggi menyumbang risiko lebih besar dari bobotnya');
    assert.ok(R.sysShare > 0.5 && R.sysShare <= 1);
    assert.ok(R.divRatio > 0 && R.divRatio < 1, 'sebar mengurangi risiko');
    assert.ok(R.h99.var >= R.h95.var && R.h95.cvar >= R.h95.var);
});

test('portfolioRisk: riwayat kurang dari setahun ditolak, bukan ditebak', () => {
    const m = market(30, 5), R = portfolioRisk([{ sym: 'BTC', w: 1 }], m, 1029);
    assert.equal(R.ok, false);
    assert.equal(R.n, 30);
});

test('stressTest: koin yang belum ada ditaksir dari beta dan ditandai', () => {
    const px = (sym, t) => (sym === 'BTC' ? (t < Date.UTC(2020, 2, 1) ? 10000 : 5000) : sym === 'OLD' ? (t < Date.UTC(2020, 2, 1) ? 10 : 4) : null);
    const out = stressTest([{ sym: 'BTC', w: 0.5 }, { sym: 'OLD', w: 0.25 }, { sym: 'NEW', w: 0.25 }], px, { NEW: 2 });
    const covid = out.find((s) => s.k === 'covid');
    assert.ok(Math.abs(covid.btc + 0.5) < 1e-12);
    assert.deepEqual(covid.est, ['NEW']);
    // BTC −50%, OLD −60%, NEW = exp(2·ln 0,5) − 1 = −75%
    assert.ok(Math.abs(covid.loss - (0.5 * -0.5 + 0.25 * -0.6 + 0.25 * -0.75)) < 1e-9);
});

test('shockTest: portofolio hanya-Bitcoin rugi persis sebesar guncangan; rugi tidak pernah di bawah −100%', () => {
    const a = shockTest([{ sym: 'BTC', w: 1 }], {});
    a.forEach((x) => assert.ok(Math.abs(x.loss - x.btc) < 1e-12));
    const b = shockTest([{ sym: 'X', w: 1 }], { X: 5 });
    b.forEach((x) => assert.ok(x.loss >= -1 && x.loss < x.btc));
});

test('fanOf: kuantil berurutan, tanpa arah mediannya tidak naik, dan hasil bisa diulang', () => {
    const m = market(200, 9), A = alignReturns(['BTC', 'ALT'], m, 1199, 200), w = [0.6, 0.4];
    const f0 = fanOf(A.R, w, 42, true), f1 = fanOf(A.R, w, 42, true);
    assert.deepEqual(f0.q, f1.q);
    f0.q.forEach((q) => { for (let i = 1; i < q.length; i++) assert.ok(q[i] >= q[i - 1]); });
    assert.ok(f0.q[f0.q.length - 1][2] < 1.05, 'median tanpa arah tidak jauh di atas modal');
    assert.ok(f0.pLoss > 0.4 && f0.pLoss <= 1);
    assert.equal(fanOf(A.R.slice(0, 20), w, 1, true), null);
    const hs = horizonSamples(A.R, w, 4, 500, 7);
    assert.equal(hs.length, 500);
    assert.ok(hs.every((x) => x > -1));
});

test('betaOf: kemiringan dikenali, data terlalu sedikit = null', () => {
    const x = [], y = []; const r = rngOf(3); for (let i = 0; i < 300; i++) { const a = gauss(r); x.push(a); y.push(0.7 * a + gauss(r) * 0.1); }
    assert.ok(Math.abs(betaOf(x, y) - 0.7) < 0.05);
    assert.equal(betaOf([1, 2], [1, 2]), null);
});

test('fanOf: jendela pendek yang kedua ujungnya turun tetap tanpa arah (blok melingkar)', () => {
    // 60 minggu: 3 minggu pertama dan 3 minggu terakhir −10%, sisanya naik sedikit. Blok yang tidak melingkar jarang mengambil ujung-ujung itu,
    // sehingga nilai tengah 3 tahun naik ±2 kali walau rata-ratanya sudah dinolkan.
    const R = []; for (let t = 0; t < 60; t++) R.push([t < 3 || t >= 57 ? -0.10 : 0.012 + 0.03 * Math.sin(t * 1.7)]);
    const f = fanOf(R, [1], 11, true), med = f.q[f.q.length - 1][2];
    assert.ok(Math.abs(med - 1) < 0.08, 'median 3 tahun ' + med);
    assert.ok(f.pLoss > 0.42 && f.pLoss < 0.58, 'peluang di bawah modal ' + f.pLoss);
    const hs = horizonSamples(R, [1], 52, 4000, 5), mean = hs.reduce((a, x) => a + Math.log(1 + x), 0) / hs.length;
    assert.ok(Math.abs(mean) < 0.02, 'rata-rata log setahun ' + mean);
});
