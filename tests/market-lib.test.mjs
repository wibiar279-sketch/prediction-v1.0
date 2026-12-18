import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyStats, despike, despikeWeekly, flagsOf, parseChart, toWeekly, weekMonday, weekOf } from '../tools/market/lib.mjs';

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
