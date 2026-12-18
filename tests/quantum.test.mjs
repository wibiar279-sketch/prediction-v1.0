import test from 'node:test';
import assert from 'node:assert/strict';
import { qaeRun } from '../src/js/quantum/qae.js';
import { lossBins, mcVar, qaeScaling, qaeVar, varExactBin } from '../src/js/quantum/qvar.js';
import { labBins, labSims } from '../src/js/quantum/lab.js';
import { qaoaRun } from '../src/js/quantum/qaoa.js';
import { LAB } from '../src/js/quantum/params.js';
import { rngOf } from '../src/js/core/rng.js';

const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
const samples = (n, seed) => { const r = rngOf(seed), out = new Float64Array(n); for (let i = 0; i < n; i++) out[i] = gauss(r) * 0.12 - 0.01; return out; };

test('qaeRun: taksiran amplitudo dekat jawaban pasti dan galat bakunya masuk akal', () => {
    const bins = labBins(labSims(Array.from(samples(160, 1)), 52, 4, 4096, rngOf(2)), 6), q = qaeRun(bins.p, bins.kneg, rngOf(3), LAB.SHOTS, LAB.MS);
    assert.ok(Math.abs(q.a - bins.exact) < 5 * q.se + 0.01, `QAE ${q.a} vs pasti ${bins.exact} ± ${q.se}`);
    assert.equal(q.qubits, 7);
    assert.equal(q.depth, 16);
    assert.equal(q.queries, LAB.SHOTS * LAB.MS.reduce((a, m) => a + 2 * m + 1, 0));
});

test('lossBins: peluang berjumlah 1 dan ekor menurun', () => {
    const b = lossBins(samples(4096, 4), 6);
    assert.ok(Math.abs(b.p.reduce((a, x) => a + x, 0) - 1) < 1e-9);
    assert.ok(Math.abs(b.tail[0] - 1) < 1e-9 && b.tail[b.M] === 0);
    for (let k = 1; k <= b.M; k++) assert.ok(b.tail[k] <= b.tail[k - 1] + 1e-12);
});

test('qaeVar: VaR 95% lewat QAE jatuh di kotak yang sama (±1) dengan jawaban pasti', () => {
    const b = lossBins(samples(4096, 5), 6), exact = varExactBin(b, 0.05), q = qaeVar(b, 0.05, 77, LAB.SHOTS, LAB.MS), mc = mcVar(b, 0.05, q.queries, 78);
    assert.ok(b.tail[exact] <= 0.05 && b.tail[exact - 1] > 0.05);
    assert.ok(Math.abs(q.k - exact) <= 1, `kotak QAE ${q.k} vs pasti ${exact}`);
    assert.equal(q.steps, 6, 'bagi dua atas 64 kotak = 6 langkah');
    assert.ok(Math.abs(mc.k - exact) <= 3);
});

test('qaeScaling: galat QAE turun lebih curam daripada undian biasa', () => {
    const b = lossBins(samples(4096, 6), 6), s = qaeScaling(b, varExactBin(b, 0.05), 5, LAB.SHOTS, 24);
    assert.ok(s.slopeQ < s.slopeM - 0.15, `kemiringan QAE ${s.slopeQ} harus lebih curam dari MC ${s.slopeM}`);
    assert.ok(s.slopeM > -0.8 && s.slopeM < -0.25, 'undian biasa ≈ −0,5: ' + s.slopeM);
    const last = s.rows[s.rows.length - 1];
    assert.ok(last.qae < last.mc, 'pada panggilan terbanyak, galat QAE lebih kecil');
});

test('qaoaRun: susunan yang dipilih selalu tepat K koin dan jawaban pastinya memang terbaik', () => {
    const n = 8, score = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2], rho = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : ((i * 7 + j * 13) % 10) / 12)));
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) rho[i][j] = rho[j][i];
    const q = qaoaRun(score, rho, 4);
    assert.equal(q.exact.length, 4);
    assert.equal(q.got.length, 4);
    assert.ok(q.rank >= 1 && q.rank <= q.nFeas);
    assert.equal(q.nFeas, 70);
    assert.ok(q.pTop >= q.uTop * 0.9, 'QAOA tidak lebih buruk dari memilih acak');
});
