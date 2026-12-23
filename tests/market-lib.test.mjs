import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyStats, despike, despikeWeekly, flagsOf, fundTypes, keepNewer, parseChart, parseTimeseries, toWeekly, weekMonday, weekOf } from '../tools/market/lib.mjs';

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

test('parseChart mengisi penutupan kosong terakhir dari harga penutupan di meta, hanya bila sesinya sudah tutup', () => {
    const end = ts(102) + 7 * 3600, make = (closes, meta) => { const j = yahoo([100, 101, 102], closes); Object.assign(j.chart.result[0].meta, { regularMarketPrice: 12, regularMarketTime: end - 60, regularMarketDayHigh: 13, regularMarketDayLow: 11, regularMarketVolume: 500, currentTradingPeriod: { regular: { start: ts(103), end: ts(103) + 7 * 3600 } } }, meta); return j; };
    const night = ts(102) + 16 * 3600, p = parseChart(make([10, 11, null]), night);
    assert.deepEqual(p.rows[2], { day: 102, c: 12, v: 500, h: 13, l: 11 }); assert.deepEqual(p.tail, []);
    const last = (closes, meta, now = night) => parseChart(make(closes, meta), now).rows.at(-1).day;
    assert.equal(last([10, 11, null], { currentTradingPeriod: { regular: { start: ts(102), end } }, regularMarketTime: ts(102) + 3600 }, ts(102) + 3700), 101, 'sesi masih buka: harga berjalan bukan penutupan');
    assert.equal(last([10, 11, null], { regularMarketTime: ts(103) + 60 }), 101, 'harga milik hari lain (misalnya kripto yang berjalan terus)');
    assert.equal(last([10, 11, null], { regularMarketPrice: null }), 101, 'tanpa harga di meta');
    assert.equal(last([10, 11, null], { currentTradingPeriod: undefined }), 101, 'tanpa jam sesi: tidak ditebak');
    assert.equal(parseChart(make([10, 11, 12.5]), night).rows[2].c, 12.5, 'penutupan yang ada tidak ditimpa');
});

test('parseChart menyebut alasan tiap hari sesudah batang terakhir yang terpakai', () => {
    const j = yahoo([100, 101, 102, 103], [null, 11, null, 13]);
    j.chart.result[0].meta.currentTradingPeriod = { regular: { start: ts(103), end: ts(103) + 24 * 3600 } };
    const p = parseChart(j, ts(103) + 3600);
    assert.deepEqual(p.rows.map((r) => r.day), [101]);
    assert.deepEqual(p.tail, [[102, 'penutupan kosong di sumber'], [103, 'sesi belum tutup']], 'hari kosong di tengah riwayat (100) tidak ikut disebut');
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
    assert.equal(despikeWeekly({ w0: 0, c: [100, 400, 100], filled: 0 }).fixed, 1); assert.equal(despikeWeekly({ w0: 0, c: [100, 400, 100], filled: 0 }, [6, 0.15]).fixed, 0, 'ambang lompatan per profil (kripto)');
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
    assert.ok(!flagsOf({ c: [100, 300, 310], filled: 0 }, s, 399, 2, [6, 0.15]).some((f) => f.startsWith('lompat')));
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

// ---------- teknikal dan jejak arus ----------
const { dailyTail, flow, technical } = await import('../tools/market/lib.mjs');
const bars = (n, f) => Array.from({ length: n }, (_, i) => { const x = f(i); return { day: 1000 + i, c: x.c, v: x.v ?? 1000, h: x.h ?? x.c * 1.01, l: x.l ?? x.c * 0.99 }; });

test('technical: tren naik lurus → di atas semua rata-rata, RSI 100, potong ke atas tidak pernah terjadi', () => {
    const t = technical(bars(300, (i) => ({ c: 100 + i })));
    assert.ok(t.ma20 > t.ma50 && t.ma50 > t.ma200 && 399 > t.ma20);
    assert.equal(t.rsi, 100); assert.ok(t.macd > 0); assert.equal(t.cross, null, 'MA50 selalu di atas MA200: tidak ada perpotongan');
    assert.ok(Math.abs(t.r21 - (399 / 378 - 1)) < 1e-3); assert.ok(t.atr > 0.015 && t.atr < 0.03); assert.equal(t.vr, 1);
    assert.equal(technical(bars(59, (i) => ({ c: 100 + i }))), null, 'kurang dari 60 hari bursa: tidak dihitung');
    assert.equal(technical(bars(100, (i) => ({ c: 100 + i }))).ma200, null);
});

test('technical: berbalik turun → RSI rendah, MA50 memotong MA200 ke bawah dan harinya dihitung', () => {
    const t = technical(bars(520, (i) => ({ c: i < 300 ? 100 + i : 400 - (i - 300) * 1.2 })));
    assert.ok(t.rsi < 5); assert.ok(t.macd < 0); assert.ok(t.cross < 0 && t.cross > -220, String(t.cross));
    assert.ok(t.lo60 < t.hi60 && t.lo60 <= 400 - 219 * 1.2);
    const flat = technical(bars(120, () => ({ c: 50 })));
    assert.equal(flat.rsi, 50, 'harga yang tidak bergerak = RSI 50, bukan 0 atau 100'); assert.equal(flat.macd, 0);
});

test('flow: tutup di puncak dengan volume besar saat naik = arus masuk; kebalikannya arus keluar', () => {
    const inn = flow(bars(100, (i) => { const c = 100 + i * 0.2 * (i % 2 ? 1 : 0.9); return { c, h: c, l: c * 0.97, v: i % 2 ? 3000 : 1000 }; }));
    assert.ok(inn.cmf20 > 0.9 && inn.cmf60 > 0.9, JSON.stringify(inn));
    const up = flow(bars(100, (i) => ({ c: 100 + (i % 2 ? 2 : 0) + i * 0.01, v: i % 2 ? 3000 : 1000 })));
    assert.ok(up.net20 > 0.4 && up.net60 > 0.4, JSON.stringify(up));
    const out = flow(bars(100, (i) => { const c = 200 - i * 0.5; return { c, h: c * 1.03, l: c, v: 2000 }; }));
    assert.ok(out.cmf20 < -0.9 && out.net20 === -1 && out.p20 < 0);
    const spike = flow(bars(100, (i) => ({ c: 100 + i * 0.1, v: i === 95 ? 9000 : 1000 })));
    assert.equal(spike.spU, 1); assert.equal(spike.spD, 0); assert.ok(spike.vr > 2);
    assert.equal(flow(bars(100, (i) => ({ c: 100 + i, v: 0 }))), null, 'indeks tanpa volume: tidak dihitung');
    assert.equal(flow(bars(64, (i) => ({ c: 100 + i }))), null);
});

test('parseChart membawa tertinggi dan terendah harian; batang yang ditambal kehilangan rentangnya', () => {
    const j = yahoo([100, 101, 102, 103], [10, 50, 10, 11]);
    j.chart.result[0].indicators.quote[0].high = [11, 55, 10.5, null]; j.chart.result[0].indicators.quote[0].low = [9, 45, 12, 10];
    const rows = parseChart(j).rows;
    assert.deepEqual(rows.map((r) => [r.h, r.l]), [[11, 9], [55, 45], [10.5, 10], [11, 10]], 'terendah di atas penutupan dan tertinggi kosong diganti penutupan');
    const fixed = despike(rows);
    assert.equal(fixed.fixed, 1); assert.deepEqual([fixed.rows[1].c, fixed.rows[1].h, fixed.rows[1].l], [10, 10, 10]);
    const tail = dailyTail(bars(200, (i) => ({ c: 100 + i })), 130);
    assert.equal(tail.c.length, 130); assert.equal(tail.t1, 1199); assert.equal(tail.t0, 1070); assert.equal(tail.t.length, 130); assert.equal(tail.t[0], 0); assert.equal(tail.t[129], tail.t1 - tail.t0); assert.equal(dailyTail(bars(10, () => ({ c: 1 }))), null);
    assert.equal(dailyStats([{ day: 1, c: 10, v: 500 }], true).mdv, 500, 'volume yang sudah dalam mata uang tidak dikalikan harga');
    assert.equal(dailyStats([{ day: 1, c: 10, v: 500 }]).mdv, 5000);
});

test('satu kode tidak mundur: isi lama dipakai hanya bila lebih baru dan masih segar terhadap indeks', () => {
    const fresh = { code: 'A', name: 'Baru', sector: 'S2', lastDay: 100, last: 5 }, old = { code: 'A', name: 'Lama', sector: 'S1', lastDay: 101, last: 6 };
    assert.deepEqual(keepNewer(fresh, old, 101), { code: 'A', name: 'Baru', sector: 'S2', lastDay: 101, last: 6 });
    assert.equal(keepNewer(fresh, { ...old, lastDay: 100 }, 101), fresh);   // hari yang sama: yang baru diambil
    assert.equal(keepNewer(fresh, old, 107), fresh);                        // sudah basi terhadap indeks: jangan ditahan
    assert.equal(keepNewer(fresh, undefined, 101), fresh);
});
