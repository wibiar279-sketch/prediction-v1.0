import test from 'node:test';
import assert from 'node:assert/strict';
import { FN, SIEVES, checks, fundamentals, gradeOf, isFinancial, isoDay, lookBack, readingOf, sieve, sieveNeedsFund, shareLeap, valuation } from '../src/js/domain/fundamental.js';
import { EQ, pctlSeries } from '../src/js/domain/equity.js';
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

test('lookBack.cheap: gabungan "murah saat itu" + golongan laporan, tanpa mengintip harga sesudahnya', () => {
    const lb = lookBack(D.stocks, D.bench, D.fund.stocks);
    assert.deepEqual(lb.cheap.rows.map((r) => r.key), ['lolos', 'campuran', 'lemah']);
    assert.equal(lb.cheap.rows.reduce((a, r) => a + r.n, 0), lb.cheap.n); assert.ok(lb.cheap.n <= lb.n); assert.equal(lb.cheap.edge, null);
    // Saham yang sama dua belas kali: enam berlaporan baik, enam berlaporan buruk. Yang masuk "cheap" persis yang murah pada minggu awal periode.
    const w = Math.floor((isoDay('2024-12-31') + 3) / 7) + FN.LAG, cheapAt = (s) => { const p = pctlSeries(s.c)[w - s.w0]; return p != null && p <= EQ.CHEAP; };
    const other = D.stocks.find((s) => s.c.length > 600 && !cheapAt(s)), src = st('CCCC'), k = w - src.w0;
    assert.ok(other, 'fixture punya saham yang tidak murah pada minggu itu');
    const pick = { ...src, c: src.c.map((v, i) => (i >= k - 8 ? v * 0.3 : v)) };   // jatuh 70% tepat sebelum minggu awal: paling murah dalam sejarahnya sendiri
    assert.ok(cheapAt(pick), 'saham buatan ini murah pada minggu awal periode');
    const bad = { ...D.fund.stocks.BBBB, fy: D.fund.stocks.BBBB.fy.map((y, n) => (n === 2 ? { ...y, ni: -1 } : y)) };
    const mk = (from, n, tag) => Array.from({ length: n }, (_, i) => ({ ...from, sector: 'Bank', code: tag + i })), fund = (list) => Object.fromEntries(list.map((s, i) => [s.code, i < 6 ? D.fund.stocks.AAAA : bad]));
    const dear = mk(other, 12, 'D'), none = lookBack(dear, D.bench, fund(dear));
    assert.equal(none.n, 12); assert.equal(none.cheap.n, 0, 'saham yang saat itu tidak murah tidak masuk gabungan'); assert.equal(none.cheap.edge, null);
    const many = mk(pick, 12, 'C'), all = lookBack(many, D.bench, fund(many));
    assert.equal(all.cheap.n, 12); assert.equal(all.cheap.rows[0].n, 6); assert.equal(all.cheap.rows[2].n, 6); assert.ok(Number.isFinite(all.cheap.edge));
    // Harga SESUDAH minggu awal tidak boleh mengubah siapa yang dianggap murah saat itu: naik 20× sesudahnya, tetap masuk gabungan.
    const later = many.map((s) => ({ ...s, c: s.c.map((v, i) => (i > k ? v * 20 : v)) }));
    assert.equal(lookBack(later, D.bench, fund(later)).cheap.n, 12);
});

test('sieve: saringan gabungan hanya memilih baris, dan butuh zona murah', () => {
    const a = (zone, rec, grade) => ({ zone, rec, fn: grade ? { grade } : null });
    const rows = [a('murah', 'kuat', 'lolos'), a('murah', 'lemah', 'lolos'), a('murah', 'kuat', 'lemah'), a('murah', 'campuran', 'campuran'), a('murah', null, null), a('wajar', 'kuat', 'lolos'), a('mahal', 'kuat', 'lolos'), a(null, null, 'lolos')];
    const count = (k) => rows.filter((r) => sieve(r, k)).length;
    assert.deepEqual(SIEVES.map(count), [8, 5, 2, 2, 1, 1]);
    assert.equal(count('tidak-ada'), 0, 'kunci yang tidak dikenal tidak meloloskan apa pun');
    assert.deepEqual(SIEVES.filter(sieveNeedsFund), ['murah-lolos', 'murah-lemah', 'tiga']);
    assert.equal(sieve(a('murah', 'kuat', null), 'murah-lolos'), false, 'tanpa laporan keuangan tidak pernah dianggap lolos');
    assert.equal(sieve(a('murah', 'kuat', 'kurang'), 'tiga'), false);
});

test('jumlah saham yang melompat tanpa stock split mengosongkan PER dan PBV, kecuali lompatannya diketahui nyata', () => {
    const day = isoDay('2026-06-30'), ctx = { price: 15, scale: 1, base: 'IDR', fx: {}, splits: [], lastDay: day }, y = (d, sh, eps = 1) => ({ d, ni: 100, eps, eq: 500, sh });
    const f = { cur: 'IDR', fy: [y('2024-12-31', 50), y('2025-12-31', 100)], ttm: null, bs: null }, v = valuation(f, ctx);
    assert.deepEqual([v.per, v.perWhy, v.pbv, v.pbvWhy, v.mcap], [null, 'lompat', null, 'lompat', null], 'laba per saham memakai jumlah saham yang sama, jadi tidak dijadikan jalan memutar');
    near(valuation({ ...f, shOk: true }, ctx).per, 15); near(valuation({ ...f, shOk: true }, ctx).pbv, 3);
    near(valuation(f, { ...ctx, splits: [[isoDay('2025-06-01'), 2, 1]] }).per, 15);                 // ada split di antara dua tahun buku itu
    near(valuation({ ...f, fy: [y('2024-12-31', 70), f.fy[1]] }, ctx).per, 15);                      // naik 43%: penerbitan saham biasa
});

test('lompatan jumlah saham dicari di semua tahun buku, bukan hanya di dua yang terakhir', () => {
    const y = (d, sh) => ({ d, sh }), of = (l, o = {}, splits = []) => shareLeap({ fy: l, bs: null, ...o }, splits);
    // Bombardier: 2025 melompat 1,8× tanpa split. Setahun kemudian lompatannya sudah bukan di ujung, tetapi jumlahnya tetap salah.
    const l = [y('2023-12-31', 97), y('2024-12-31', 98), y('2025-12-31', 178), y('2026-12-31', 179)]; assert.equal(of(l).d, '2025-12-31'); assert.equal(of(l, { shOk: true }), null);
    assert.equal(of(l, {}, [[isoDay('2025-07-01'), 2, 1]]), null, 'dijelaskan stock split'); assert.equal(of([y('2024-12-31', 98), y('2025-12-31', null)], { bs: { sh: 178 } }).x > 1.8, true, 'tahun terakhir memakai neraca kuartalan');
    assert.equal(of([y('2024-12-31', 98), y('2025-12-31', 120)]), null); assert.equal(of([y('2025-12-31', 120)]), null);
});

test('sebab PER dan PBV kosong selalu disebut', () => {
    const day = isoDay('2026-06-30'), ctx = { price: 15, scale: 1, base: 'IDR', fx: {}, splits: [], lastDay: day }, run1 = (o, bs = null) => valuation({ cur: 'IDR', fy: [{ d: '2025-12-31', ni: 100, eps: null, eq: 500, sh: 100, ...o }], ttm: null, bs }, ctx);
    assert.deepEqual([run1({ sh: null }).perWhy, run1({ sh: null }).pbvWhy], ['nihil', 'nihil']);
    const q = run1({}, { d: '2026-03-31', eq: 500, sh: 8 }); assert.deepEqual([q.perWhy, q.pbvWhy], ['beda', 'beda']);
    assert.equal(run1({ eq: -5 }).pbvWhy, 'negatif'); assert.equal(run1({}).pbvWhy, null);
    assert.equal(valuation({ cur: 'IDR', eqWhy: 'sumber keliru', fy: [{ d: '2025-12-31', ni: 100, eps: 1, eq: null, sh: 100 }], ttm: null, bs: null }, ctx).pbvWhy, 'ekuitas');
});

test('pemeriksaan utang memakai neraca tahunan bila neraca kuartalannya tidak memuat utang, dan menyebut tanggalnya', () => {
    const fy = [{ d: '2024-12-31', ni: 90, eq: 400, sh: 100 }, { d: '2025-12-31', ni: 100, eq: 500, sh: 100, debt: 300, cash: 100 }], u = (bs) => checks({ cur: 'IDR', fy, ttm: null, bs }, 'Industri').list.find((q) => q.key === 'utang');
    const a = u({ d: '2026-03-31', eq: 90, sh: 100, debt: null, cash: 40 }); assert.equal(a.at, '2025-12-31'); near(a.ratio, 0.4); assert.equal(a.ok, true, 'utang, kas, dan ekuitas dari tanggal yang sama');
    const b = u({ d: '2026-03-31', eq: 100, sh: 100, debt: 300, cash: 40 }); assert.equal(b.at, null); assert.equal(b.ok, false);
});
