import test from 'node:test';
import assert from 'node:assert/strict';
import { dividends, regularYield } from '../src/js/domain/dividend.js';
import { fixtureDividends } from './fixtures/market.mjs';

const day = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5, LAST = day('2026-12-21'), near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
// Saham berharga tetap `px` sejak `from`; pembagian ditulis [tanggal, nominal].
const stock = (div, { px = 1000, from = '2007-01-01' } = {}) => { const w0 = Math.floor((day(from) + 3) / 7), n = Math.floor((LAST + 3) / 7) - w0 + 1; return { w0, c: new Array(n).fill(px), last: px, div: div.map(([d, a]) => [day(d), a]) }; };
const run = (div, o) => dividends(stock(div, o), LAST);

test('tanpa dividen: belum pernah, tanpa angka karangan', () => {
    const d = run([]);
    assert.equal(d.f.key, 'belum'); assert.equal(d.last, null); assert.equal(d.next, null); assert.equal(d.round.sum, 0); assert.deepEqual(d.years, []);
});

test('sekali setahun walaupun ex-date bergeser melewati batas 12 bulan: tidak dihitung dua kali dan tidak hilang', () => {
    // Dua ex-date jatuh dalam 365 hari terakhir (23 Des 2025 dan 18 Des 2026), tetapi itu dua tahun yang berbeda.
    const d = run([['2023-12-19', 40], ['2024-12-20', 45], ['2025-12-23', 50], ['2026-12-18', 55]]);
    assert.equal(d.f.key, 'tetap'); assert.equal(d.f.per, 1); assert.deepEqual(d.f.n, [2, 0, 1]);
    assert.equal(d.round.sum, 55); near(d.round.y, 0.055);
    // Sebaliknya: pembagian tahun ini belum datang, yang lalu sudah 370 hari.
    const e = run([['2022-12-14', 40], ['2023-12-15', 45], ['2024-12-16', 50], ['2025-12-16', 55]]);
    assert.equal(e.f.per, 1); assert.equal(e.round.sum, 55); assert.equal(e.next, day('2026-12-16')); assert.ok(e.next < LAST, 'sudah lewat dan belum tercatat');
});

test('dividen final yang jauh lebih besar daripada interim bukan pembagian janggal', () => {
    const d = run([['2023-03-27', 265], ['2024-03-20', 354], ['2025-04-14', 466], ['2026-01-06', 100], ['2026-05-11', 377], ['2026-09-16', 66]], { px: 5000 });
    assert.ok(d.ev.every((e) => !e.odd)); assert.equal(d.f.key, 'berubah'); assert.equal(d.f.prev, 1); assert.equal(d.f.now, 3); assert.equal(d.round.sum, 543);
});

test('dividen khusus dipisahkan, juga bila sebelumnya pernah ada dividen khusus', () => {
    const q = []; for (let y = 2017; y <= 2026; y++) for (const m of ['02', '05', '08', '11']) q.push([`${y}-${m}-05`, 1 + (y - 2017) * 0.1]);
    const d = run([...q, ['2020-12-01', 10], ['2023-12-27', 15], ['2026-11-24', 30]].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    assert.deepEqual(d.ev.filter((e) => e.odd).map((e) => e.amt), [10, 15, 30]);
    assert.equal(d.f.per, 4); near(d.round.reg, 4 * 1.9, 1e-9); near(d.round.sum, 30 + 4 * 1.9, 1e-9); assert.equal(d.round.odd.length, 1);
    assert.deepEqual(d.months, [1, 4, 7, 10]); assert.equal(d.moved.dn, 0, 'tahun sesudah dividen khusus tidak tampak seperti pemangkasan');
    near(d.grow.cagr, Math.pow(1.8 / 1.3, 1 / 5) - 1, 1e-9);
});

test('kenaikan permanen bukan pembagian janggal', () => {
    const d = run([...['2023', '2024', '2025'].flatMap((y) => ['03', '06', '09', '12'].map((m) => [`${y}-${m}-05`, 0.01])), ['2026-03-05', 0.01], ['2026-06-05', 0.25], ['2026-09-05', 0.25], ['2026-12-05', 0.25]]);
    assert.ok(d.ev.every((e) => !e.odd)); assert.equal(d.f.per, 4); near(d.round.sum, 0.76);
});

test('satu pembagian di atas 15% harga selalu ditandai, dan tidak dipakai sebagai imbal rutin', () => {
    const s = stock([['2024-06-03', 30], ['2025-06-03', 30], ['2026-06-03', 400]]), d = dividends(s, LAST);
    assert.equal(d.last.odd, true); assert.equal(d.round.sum, 400); assert.equal(d.round.reg, 0); assert.equal(regularYield(s, LAST), 0);
    assert.equal(regularYield(stock([['2025-03-03', 90], ['2025-09-03', 90], ['2026-03-03', 90], ['2026-09-03', 90]]), LAST), null, 'imbal rutin di atas 15% tidak dipakai');
});

test('frekuensi yang berubah, tidak tiap tahun, berhenti, dan baru mulai', () => {
    const f = (l, o) => run(l, o).f;
    assert.deepEqual(['key', 'prev', 'now'].map((k) => f([['2024-03-25', 200], ['2024-11-21', 50], ['2025-03-21', 250], ['2025-12-03', 55], ['2026-03-30', 281], ['2026-06-17', 20], ['2026-08-31', 25], ['2026-11-30', 35]])[k]), ['berubah', 2, 4]);
    const g = f([['2024-05-10', 5], ['2026-05-10', 5]]); assert.equal(g.key, 'beragam'); assert.equal(g.lo, 0);
    assert.equal(f([['2022-05-10', 5], ['2023-05-10', 5]]).key, 'henti');
    const n = f([['2026-05-10', 5]], { from: '2026-01-05' }); assert.equal(n.key, 'baru'); assert.equal(n.again, false); assert.deepEqual(n.n, [1, null, null]);
    assert.equal(f([['2015-05-10', 5], ['2026-05-10', 5]]).again, true);
});

test('pembagian triwulanan yang luput dari sumber dilaporkan sebagai jeda, bukan sebagai pemangkasan', () => {
    const l = []; for (const y of [2021, 2022, 2023, 2024, 2025, 2026]) for (const m of ['01', '04', '07', '10']) if (!(y === 2025 && m === '10') && !(y === 2026 && m === '01')) l.push([`${y}-${m}-12`, 1 + (y - 2021) * 0.1]);
    const d = run(l);
    assert.equal(d.f.per, 4); assert.deepEqual([d.f.hole.from, d.f.hole.to], [day('2025-07-12'), day('2026-04-12')]);
    assert.equal(d.years.find((q) => q.y === 2025).chg, null); assert.equal(d.moved.dn, 0); assert.deepEqual(d.months, [0, 3, 6, 9]);
});

test('ex-date yang bergeser dari Januari ke Desember tidak tampak seperti pemangkasan', () => {
    const d = run([['2022-03-11', 100], ['2023-01-10', 57], ['2023-03-24', 231], ['2024-01-02', 84], ['2024-03-14', 235], ['2024-12-27', 135], ['2025-04-11', 208], ['2025-12-30', 137], ['2026-04-21', 209]]);
    assert.equal(d.f.per, 2); assert.equal(d.years.find((q) => q.y === 2024).n, 3);
    assert.equal(d.years.find((q) => q.y === 2024).chg, null); assert.equal(d.years.find((q) => q.y === 2025).chg, null); assert.equal(d.round.sum, 346);
});

test('data masa depan tidak dibaca, dan tahun pertama yang tidak penuh tidak dipakai untuk membandingkan', () => {
    const d = run([['2020-08-10', 5], ['2021-08-10', 10], ['2022-08-10', 11], ['2027-01-10', 99]], { from: '2020-06-01' });
    assert.equal(d.ev.length, 3); assert.equal(d.years.find((q) => q.y === 2021).chg, null); near(d.years.find((q) => q.y === 2022).chg, 0.1); assert.equal(d.of, 5);
});

test('data tiruan halaman: triwulanan, naik terus, satu dividen khusus', () => {
    const s = { ...stock([]), div: fixtureDividends(LAST) }, d = dividends(s, LAST);
    assert.equal(d.f.per, 4); assert.deepEqual(d.ev.filter((e) => e.odd).map((e) => e.amt), [500]); assert.equal(d.moved.dn, 0);
});
