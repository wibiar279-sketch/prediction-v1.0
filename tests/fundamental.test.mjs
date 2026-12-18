import test from 'node:test';
import assert from 'node:assert/strict';
import { FN, checks, fundamentals, gradeOf, isFinancial, isoDay, lookBack, readingOf, valuation } from '../src/js/domain/fundamental.js';
import { withFund } from '../build.mjs';
import { fixtureFund, fixtureMarket } from './fixtures/market.mjs';

const D = fixtureFund(fixtureMarket()), env = { scale: 1, base: 'IDR', fx: D.fund.fx, lastDay: D.lastDay };
const st = (code) => D.stocks.find((s) => s.code === code), run = (code, dy = null) => fundamentals(D.fund.stocks[code], st(code), env, dy);
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('bank sehat: PER dari dua jalan yang cocok, pemeriksaan utang dan arus kas dilewati, lolos semua', () => {
    const f = run('AAAA', 0.05);
    near(f.per, 12); near(f.pbv, 2); near(f.roe, 1 / 6); near(f.payout, 0.6);
    assert.equal(f.flow.kind, 'ttm'); assert.equal(f.bank, true); assert.equal(f.converted, false);
    assert.deepEqual(f.checks.map((q) => q.ok), [true, true, true, null, null, true]);
    assert.equal(f.grade, 'lolos'); assert.equal(f.pass, 4); assert.equal(f.of, 4);
});

test('12 bulan terakhir rugi: tanpa PER, golongan lemah walau tahun-tahun bukunya laba', () => {
    const f = run('BBBB', 0.03);
    assert.equal(f.per, null); assert.equal(f.perWhy, 'rugi'); assert.equal(f.payout, null);
    assert.equal(f.checks.find((q) => q.key === 'laba').ok, false);
    assert.equal(f.checks.find((q) => q.key === 'rev').ok, false);
    assert.equal(f.grade, 'lemah');
    assert.ok(f.pbv > 0, 'PBV tetap bisa dihitung dari neraca tahun buku terakhir');
});

test('laporan dalam mata uang lain: harga dikonversi dengan kurs; utang besar membuatnya campuran', () => {
    const f = run('CCCC');
    near(f.per, 10); assert.equal(f.converted, true); assert.equal(f.rate, 16000); assert.equal(f.flow.kind, 'fy');
    const u = f.checks.find((q) => q.key === 'utang'); assert.equal(u.ok, false); near(u.ratio, 2);
    assert.equal(f.checks.find((q) => q.key === 'kas').ok, true);
    assert.equal(f.grade, 'campuran'); assert.equal(f.of, 6); assert.equal(f.pass, 5);
    const noFx = fundamentals(D.fund.stocks.CCCC, st('CCCC'), { ...env, fx: {} });
    assert.equal(noFx.per, null); assert.equal(noFx.perWhy, 'kurs'); assert.equal(noFx.pbv, null);
    assert.equal(noFx.grade, 'campuran', 'pemeriksaan tidak butuh kurs');
});

test('dua cara hitung PER berselisih jauh → PER dan PBV tidak ditulis', () => {
    const f = run('EEEE');
    assert.equal(f.per, null); assert.equal(f.perWhy, 'ragu'); assert.equal(f.pbv, null);
    const v = valuation({ cur: 'IDR', fy: [{ d: '2025-12-31', ni: 100, eps: 1, eq: 500, sh: 100 }], ttm: null, bs: null }, { price: 1500, scale: 100, base: 'IDR', fx: {}, splits: [], lastDay: isoDay('2026-06-30') });
    near(v.per, 15); near(v.pbv, 3);                               // scale 100: harga 1.500 pence = 15 satuan mata uang laporan
});

test('valuasi: unit per saham, jumlah saham yang janggal, split baru, dan batas kewajaran', () => {
    const day = isoDay('2026-06-30'), base = { cur: 'IDR', fy: [{ d: '2025-12-31', ni: 100, eps: 1, eq: 500, sh: 100 }], ttm: null, bs: null }, ctx = { price: 15, scale: 1, base: 'IDR', fx: {}, splits: [], lastDay: day };
    near(valuation({ ...base, units: 10 }, { ...ctx, price: 1.5 }).per, 15);                       // 10 unit di bursa = 1 saham di laporan
    const odd = valuation({ ...base, bs: { d: '2026-03-31', eq: 500, sh: 8 } }, ctx);              // neraca kuartalan menulis jumlah saham 12× lebih kecil
    near(odd.per, 15); assert.equal(odd.mcap, null); assert.equal(odd.pbv, null);
    const noQ = valuation({ ...base, fy: [{ ...base.fy[0], eps: null }], bs: { d: '2026-03-31', eq: 600, sh: null } }, ctx);
    near(noQ.per, 15); near(noQ.pbv, 2.5);                                                         // jumlah saham kuartalan kosong → pakai tahun buku
    const sp = valuation(base, { ...ctx, splits: [[day - 30, 10, 1]] });
    assert.equal(sp.per, null); assert.equal(sp.perWhy, 'split'); assert.equal(sp.pbv, null);
    near(valuation(base, { ...ctx, splits: [[day - 200, 10, 1]] }).per, 15);                       // split lama: sumber sudah menyesuaikan
    assert.equal(valuation(base, { ...ctx, price: 1 }).perWhy, 'ragu');                            // PER 1× = salah satuan
    assert.equal(valuation(base, { ...ctx, price: 400 }).perWhy, 'tipis');
});

test('golongan: data kurang, laporan basi, dan ekuitas negatif', () => {
    const one = { cur: 'IDR', fy: [{ d: '2025-12-31', rev: 10, ni: 1, eq: 5, debt: 1, cash: 0, fcf: 1 }], ttm: null, bs: null };
    assert.equal(gradeOf(checks(one, 'Ritel'), one, isoDay('2026-06-30')).key, 'kurang');
    const two = { cur: 'IDR', fy: [{ d: '2024-12-31', rev: 10, ni: 1, eq: 5, debt: 1, cash: 0, fcf: 1 }, { d: '2025-12-31', rev: 12, ni: 1.2, eq: 6, debt: 1, cash: 0, fcf: 1 }], ttm: null, bs: null };
    assert.equal(gradeOf(checks(two, 'Ritel'), two, isoDay('2026-06-30')).key, 'lolos');
    assert.equal(gradeOf(checks(two, 'Ritel'), two, isoDay('2025-12-31') + FN.STALE + 1).key, 'kurang');
    const neg = { ...two, fy: two.fy.map((y) => ({ ...y, eq: -3 })) }, c = checks(neg, 'Ritel');
    assert.equal(c.list.find((q) => q.key === 'utang').ok, false); assert.equal(c.list.find((q) => q.key === 'roe').ok, null, 'ekuitas negatif dihitung sekali saja');
    assert.equal(isFinancial('Bank'), true); assert.equal(isFinancial('Keuangan'), true); assert.equal(isFinancial('Teknologi'), false);
    assert.equal(fundamentals(null, st('AAAA'), env), null); assert.equal(fundamentals({ fy: [] }, st('AAAA'), env), null);
});

test('readingOf menggabungkan zona harga dengan golongan laporan, dan diam bila data kurang', () => {
    assert.equal(readingOf('murah', 'lolos').tone, 'up'); assert.equal(readingOf('murah', 'lemah').tone, 'dn'); assert.equal(readingOf('murah', 'campuran').tone, 'warn');
    assert.equal(readingOf('mahal', 'lemah').tone, 'dn'); assert.equal(readingOf(null, 'lolos').tone, 'acc'); assert.equal(readingOf('murah', 'kurang'), null);
});

test('withFund hanya menempelkan laporan pasar yang sama dan emiten yang harganya ada', () => {
    const base = fixtureMarket(), fund = { v: 1, market: 'uji', base: 'IDR', fx: {}, fetchedAt: 'x', stocks: { AAAA: { cur: 'IDR', fy: [] }, ZZZZ: { cur: 'IDR', fy: [] } } };
    assert.deepEqual(Object.keys(withFund(base, fund).fund.stocks), ['AAAA']);
    assert.equal(withFund(base, { ...fund, market: 'lain' }).fund, undefined);
    assert.equal(withFund(base, null), base); assert.equal(withFund(base, { ...fund, v: 9 }), base);
});

test('lookBack: golongan dari tahun buku sebelumnya, tidak mengintip tahun buku terakhir', () => {
    const lb = lookBack(D.stocks, D.bench, D.fund.stocks);
    assert.equal(lb.n, 3, 'DDDD tanpa laporan dan EEEE (2 tahun buku) tidak ikut');
    assert.deepEqual(lb.rows.map((r) => r.key), ['lolos', 'campuran', 'lemah']);
    assert.equal(lb.rows.reduce((a, r) => a + r.n, 0), 3); assert.equal(lb.edge, null, 'kurang dari lima saham per golongan → tanpa selisih');
    assert.ok(lb.weeks > 60 && lb.weeks < 100, String(lb.weeks));
    const changed = JSON.parse(JSON.stringify(D.fund.stocks));
    for (const f of Object.values(changed)) { const L = f.fy[f.fy.length - 1]; L.ni = -9e15; L.rev = 1; L.eq = -1; f.ttm = null; }
    assert.deepEqual(lookBack(D.stocks, D.bench, changed), lb, 'mengubah tahun buku terakhir tidak mengubah hasil');
    const many = Array.from({ length: 12 }, (_, i) => ({ ...st(i < 6 ? 'AAAA' : 'BBBB'), code: 'S' + i })), fs = Object.fromEntries(many.map((s, i) => [s.code, i < 6 ? D.fund.stocks.AAAA : { ...D.fund.stocks.BBBB, fy: D.fund.stocks.BBBB.fy.map((y, k) => (k === 2 ? { ...y, ni: -1 } : y)) }]));
    const big = lookBack(many, D.bench, fs);
    assert.equal(big.rows[0].n, 6); assert.equal(big.rows[2].n, 6); assert.ok(Number.isFinite(big.edge));
});
