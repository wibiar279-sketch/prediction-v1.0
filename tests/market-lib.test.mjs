import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyStats, despike, despikeWeekly, flagsOf, fundTypes, parseChart, parseTimeseries, toWeekly, weekMonday, weekOf } from '../tools/market/lib.mjs';

const D = 86400, OFF = 25200;                                    // jam Jakarta = UTC+7
const ts = (day) => day * D - OFF + 9 * 3600;                    // pukul 09.00 waktu bursa pada hari itu
const yahoo = (days, close, extra = {}) => ({ chart: { result: [{ meta: { gmtoffset: OFF, currency: 'IDR', longName: 'Uji Tbk' }, timestamp: days.map(ts), indicators: { quote: [{ close, volume: close.map(() => 1000) }] }, ...extra }], error: null } });

test('minggu berjalan Senin–Minggu', () => {
    assert.equal(weekOf(3), 0);                                   // Minggu, 4 Jan 1970
    assert.equal(weekOf(4), 1);                                   // Senin, 5 Jan 1970
    assert.equal(weekMonday(1), 4);
    assert.equal(new Date(weekMonday(weekOf(20805)) * 864e5).getUTCDay(), 1);
});

test('parseChart: hari menurut jam bursa, penutupan kosong dibuang, dividen dan split terurut', () => {
    const j = yahoo([100, 101, 102], [10, null, 12], { events: { dividends: { b: { date: ts(101), amount: 2 }, a: { date: ts(90), amount: 1 } }, splits: { s: { date: ts(95), numerator: 5, denominator: 1 } } } });
    const p = parseChart(j);
    assert.deepEqual(p.rows.map((r) => [r.day, r.c]), [[100, 10], [102, 12]]);
    assert.deepEqual(p.div, [[90, 1], [101, 2]]);
    assert.deepEqual(p.split, [[95, 5, 1]]);
    assert.equal(p.currency, 'IDR');
});

test('parseChart membuang batang sesi yang belum tutup, dan hanya itu', () => {
    const j = yahoo([100, 101, 102], [10, 11, 12]);
    j.chart.result[0].meta.currentTradingPeriod = { regular: { start: ts(102), end: ts(102) + 7 * 3600 } };
    assert.deepEqual(parseChart(j, ts(102) + 3600).rows.map((r) => r.day), [100, 101], 'bursa sedang buka: hari ini dibuang');
    assert.deepEqual(parseChart(j, ts(102) + 8 * 3600).rows.map((r) => r.day), [100, 101, 102], 'sesudah tutup: hari ini dipakai');
    assert.deepEqual(parseChart(j, ts(102) - 3600).rows.map((r) => r.day), [100, 101, 102], 'sebelum buka: tidak ada yang dibuang');
    assert.deepEqual(parseChart(j).rows.map((r) => r.day), [100, 101, 102], 'tanpa jam: tidak ada yang dibuang');
});

test('parseChart menolak jawaban tanpa deret harga', () => {
    assert.throws(() => parseChart({ chart: { result: null, error: { description: 'No data found' } } }), /No data found/);
    assert.throws(() => parseChart({}), /tanpa deret harga/);
});

test('despike menambal titik tunggal yang salah skala, bukan perubahan tingkat yang menetap', () => {
    const rows = [670, 119.2, 580, 560].map((c, i) => ({ day: i, c, v: 1 }));
    const a = despike(rows);
    assert.equal(a.fixed, 1);
    assert.deepEqual(a.rows.map((r) => r.c), [670, 670, 580, 560]);
    assert.equal(rows[1].c, 119.2, 'masukan tidak diubah');
    const shift = despike([100, 300, 310, 305].map((c, i) => ({ day: i, c, v: 1 })));
    assert.equal(shift.fixed, 0);
    const wk = despikeWeekly({ w0: 7, c: [182, 203, 1015, 222, 194], filled: 0 });
    assert.equal(wk.fixed, 1); assert.deepEqual(wk.c, [182, 203, 203, 222, 194]); assert.equal(wk.w0, 7);
    assert.equal(despikeWeekly({ w0: 0, c: [100, 180, 175], filled: 0 }).fixed, 0, 'naik 80% seminggu masih mungkin asli');
});

test('toWeekly: penutupan terakhir tiap minggu, minggu kosong memakai penutupan sebelumnya', () => {
    const rows = [[4, 10], [8, 11], [11, 12], [25, 20]].map(([day, c]) => ({ day, c, v: 1 }));   // minggu 1, 1, 2, lalu lompat ke minggu 4
    const w = toWeekly(rows);
    assert.equal(w.w0, 1);
    assert.deepEqual(w.c, [11, 12, 12, 20]);
    assert.equal(w.filled, 1);
});

test('dailyStats dan flagsOf', () => {
    const rows = Array.from({ length: 400 }, (_, i) => ({ day: i, c: 100 + i, v: 10 }));
    const s = dailyStats(rows);
    assert.equal(s.last, 499); assert.equal(s.hi52, 499); assert.equal(s.lo52, 135); assert.equal(s.lastDay, 399);
    const w = toWeekly(rows);
    assert.deepEqual(flagsOf(w, s, 399), ['pendek:' + w.c.length]);
    assert.ok(flagsOf(w, s, 420).some((f) => f === 'basi:21'));
    assert.ok(flagsOf({ c: [100, 300, 310], filled: 0 }, s, 399, 2).includes('lompat:1'));
    assert.equal(flagsOf({ c: [100, 300, 310], filled: 0 }, s, 399, 2)[0], 'tambal:2');
});

// Bentuk jawaban fundamentals-timeseries: satu butir per pos; pos tanpa data hanya punya meta.
const ts1 = (type, rows) => ({ meta: { symbol: ['UJI'], type: [type] }, ...(rows ? { [type]: rows.map((r) => (r ? { asOfDate: r[0], periodType: r[3] || '12M', currencyCode: r[2] || 'USD', reportedValue: { raw: r[1], fmt: 'x' } } : null)) } : {}) });
test('parseTimeseries: tahun buku, 12 bulan terakhir, neraca kuartalan, dan nama cadangan', () => {
    const json = { timeseries: { error: null, result: [
        ts1('annualTotalRevenue', [['2023-12-31', 1000], ['2024-12-31', 1100], ['2025-12-31', 1234567]]),
        ts1('annualNetIncomeCommonStockholders'),                                                  // kosong → pakai NetIncome
        ts1('annualNetIncome', [['2025-12-31', 130], ['2024-12-31', 110], null, ['2023-12-31', 100]]),
        ts1('annualDilutedEPS', [['2025-12-31', 1.3], ['2024-12-31', 1.1, 'EUR']]),                // mata uang lain dibuang
        ts1('annualStockholdersEquity', [['2025-12-31', 900]]),
        ts1('annualTotalDebt', [['2025-12-31', 400], ['2025-06-30', 999, 'USD', '6M']]),           // bukan periode 12 bulan → tidak dipakai
        ts1('trailingNetIncome', [['2026-06-30', 150, 'USD', 'TTM']]),
        ts1('trailingTotalRevenue', [['2026-06-30', 1300, 'USD', 'TTM'], ['2026-03-31', 1, 'USD', 'TTM']]),
        ts1('quarterlyStockholdersEquity', [['2026-06-30', 950, 'USD', '3M']]),
        ts1('quarterlyOrdinarySharesNumber', [['2026-06-30', 100, 'USD', '3M']]),
        ts1('quarterlyTotalDebt', [['2026-03-31', 410, 'USD', '3M']]),                             // tanggal lain → tidak dicampur
    ] } };
    const f = parseTimeseries(json);
    assert.equal(f.cur, 'USD');
    assert.deepEqual(f.fy.map((y) => y.d), ['2023-12-31', '2024-12-31', '2025-12-31']);
    assert.deepEqual(f.fy.map((y) => y.ni), [100, 110, 130]);
    assert.equal(f.fy[2].rev, 1234600, 'dibulatkan ke 5 angka penting');
    assert.deepEqual(f.fy.map((y) => y.eps), [null, null, 1.3]);
    assert.equal(f.fy[2].debt, 400); assert.equal(f.fy[1].eq, null);
    assert.deepEqual(f.ttm, { d: '2026-06-30', rev: 1300, ni: 150, eps: null, ocf: null, fcf: null });
    assert.deepEqual(f.bs, { d: '2026-06-30', debt: null, cash: null, eq: 950, sh: 100 });
});
test('parseTimeseries: tanpa laporan tahunan atau jawaban penolakan → galat yang terbaca', () => {
    assert.throws(() => parseTimeseries({ timeseries: { result: [ts1('annualNetIncome')], error: null } }), /tanpa laporan tahunan/);
    assert.throws(() => parseTimeseries({ finance: { result: null, error: { code: 'Unauthorized', description: 'Invalid Crumb' } } }), /Invalid Crumb/);
    assert.throws(() => parseTimeseries(null), /tanpa deret laporan/);
    const old = parseTimeseries({ timeseries: { result: [ts1('annualNetIncome', [['2024-12-31', 5]]), ts1('trailingNetIncome', [['2024-06-30', 9, 'USD', 'TTM']])] } });
    assert.equal(old.ttm, null, 'angka 12 bulan yang lebih tua dari tahun buku terakhir tidak dipakai');
    const bare = parseTimeseries({ timeseries: { result: [ts1('annualNetIncome', [['2024-12-31', 5]]), { meta: { type: ['annualDilutedEPS'] }, annualDilutedEPS: [{ asOfDate: '2024-12-31', periodType: '12M', reportedValue: { raw: 0.5 } }] }] } });
    assert.equal(bare.fy[0].eps, 0.5, 'pos tanpa kode mata uang ikut mata uang laporannya');
    assert.ok(fundTypes().includes('annualTotalRevenue') && fundTypes().includes('trailingDilutedEPS') && fundTypes().includes('quarterlyTotalDebt') && !fundTypes().includes('quarterlyTotalRevenue'));
});
