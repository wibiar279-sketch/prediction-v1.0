import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { rngOf } from '../src/js/core/rng.js';
import { parseCsv, unzipOne } from '../tools/backtest/fetch.mjs';
import { WEEK, bucketsOf, buildPanel, featuresAt, icByCohort, outcomeAt, summarize, universeOf, verdictOf } from '../tools/backtest/lib.mjs';

const T0 = Date.UTC(2018, 0, 1);
const ser = (n, fn, t0 = T0) => Array.from({ length: n }, (_, i) => { const c = fn(i); return [t0 + i * WEEK, c * 1.02, c, 7e6]; });
const flat = (n, t0) => ser(n, () => 100, t0);

test('arsip Binance: zip satu berkas terbaca, dan cap waktu mikrodetik (sejak 2025) dinormalkan', () => {
    const csv = '1614556800000,45134.1,52640,44950.5,50971.75,490819.5,1615161599999,24017266082.75,1,2,3,0\n1735689600000000,1,3,0.5,2,10,1736294399999999,20,1,2,3,0\n';
    const data = deflateRawSync(Buffer.from(csv)), name = Buffer.from('a.csv'), lh = Buffer.alloc(30), cd = Buffer.alloc(46), eo = Buffer.alloc(22);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt16LE(name.length, 26);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(data.length, 20); cd.writeUInt16LE(name.length, 28); cd.writeUInt32LE(0, 42);
    eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 10); eo.writeUInt32LE(46 + name.length, 12); eo.writeUInt32LE(30 + name.length + data.length, 16);
    const rows = parseCsv(unzipOne(Buffer.concat([lh, name, data, cd, name, eo])));
    assert.deepEqual(rows, [[1614556800000, 52640, 50971.75, 24017266082.75], [1735689600000, 3, 2, 20]]);
});

test('semesta: token berpengungkit dan stablecoin dibuang, JUP tetap; ganti simbol disambung hanya bila harganya bersambung', () => {
    const K = { BTCUSDT: flat(300), BTCUPUSDT: flat(50), JUPUSDT: flat(50), USDCUSDT: flat(50), MATICUSDT: flat(200), POLUSDT: ser(60, () => 101, T0 + 200 * WEEK), FTMUSDT: flat(200), SUSDT: ser(60, () => 900, T0 + 200 * WEEK) };
    const { U, log } = universeOf(K);
    assert.ok(U.JUP && U.BTC && !U.BTCUP && !U.USDC);
    assert.ok(!U.MATIC && U.POL.length === 260, 'MATIC disambung ke POL');
    assert.ok(U.FTM && U.S.length === 60, 'FTM tidak disambung: harganya melompat 9 kali');
    assert.ok(log.tidakSambung.includes('FTM→S'));
});

test('tidak mengintip: ciri pada T tidak berubah walau masa depan diubah', () => {
    const btc = ser(300, (i) => 100 + i), a = ser(300, (i) => 50 + Math.sin(i / 5) * 10 + i * 0.1), T = T0 + 150 * WEEK;
    const b = a.map((r) => (r[0] + WEEK > T ? [r[0], r[1] * 50, r[2] * 50, r[3] * 9] : r)), btc2 = btc.map((r) => (r[0] + WEEK > T ? [r[0], 1, 1, 1] : r));
    assert.deepEqual(featuresAt(a, btc, T), featuresAt(b, btc2, T));
    assert.equal(featuresAt(a.slice(0, 5), btc, T), null, 'riwayat terlalu pendek');
    assert.equal(featuresAt(a.slice(0, 100), btc, T), null, 'sudah tidak diperdagangkan pada T');
});

test('hasil: runtuh lalu dihapus = mati; dihapus tanpa runtuh = hilang; jangka belum selesai = tidak dinilai', () => {
    const btc = flat(300), T = T0 + 100 * WEEK, endT = T0 + 300 * WEEK;
    const runtuh = ser(130, (i) => (i < 120 ? 100 : 2)), ganti = ser(130, () => 100), hidup = ser(300, (i) => (i < 100 ? 100 : 150));
    assert.deepEqual(outcomeAt(runtuh, btc, T, 52, endT).mati, 1);
    assert.equal(outcomeAt(runtuh, btc, T, 52, endT).dihapus, true);
    assert.deepEqual(outcomeAt(ganti, btc, T, 52, endT), { hilang: true, mati: null, usd: null, x: null });
    const o = outcomeAt(hidup, btc, T, 52, endT); assert.equal(o.mati, 0); assert.ok(Math.abs(o.x - Math.log(1.5)) < 1e-9);
    assert.equal(outcomeAt(hidup, btc, T, 156, T0 + 200 * WEEK), null);
});

test('aturan putusan: ciri yang meramal didukung, yang terbalik terbantah, derau belum terbukti', () => {
    const rnd = rngOf(11), g = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return s - 3; }, rows = [];
    for (let y = 2019; y < 2025; y++) for (let i = 0; i < 120; i++) { const sinyal = g(), x = 2 * sinyal + g() * 2 + (y - 2021) * 3; rows.push({ sym: 'C' + i, year: y, cohort: 'Jan ' + y, f: { baik: sinyal, balik: -sinyal, acak: g(), kel: sinyal > 0 ? 1 : 0 }, out: { 52: { hilang: false, mati: x < -3 ? 1 : 0, x } } }); }
    const v = (f, sign) => verdictOf(summarize(icByCohort(rows, f, 'x', 52)), sign);
    assert.equal(v('baik', 1), 'didukung');
    assert.equal(v('balik', 1), 'terbantah');
    assert.equal(v('acak', 1), 'belum terbukti');
    assert.equal(verdictOf(summarize(icByCohort(rows.filter((r) => r.year < 2021), 'baik', 'x', 52)), 1), 'data kurang');
    // Tabel kelompok membandingkan dengan sebaya pada tanggal yang sama: pergeseran antar tahun (±3 per tahun di atas) tidak boleh bocor.
    const b = bucketsOf(rows, 'kel', [['rendah', (q) => q === 0], ['tinggi', (q) => q === 1]], 52);
    assert.ok(b[1].kali > 1.2 && b[0].kali < 0.9 && b[1].lebihBaik === 6);
});

test('panel: tiap baris punya ciri dari masa lalu dan hasil dari masa depan, Bitcoin sendiri tidak ikut', () => {
    const U = { BTC: ser(260, (i) => 100 + i), AAA: ser(260, (i) => 10 + i * 0.2), ZZZ: ser(90, (i) => (i < 80 ? 5 : 0.1)) }, endT = T0 + 260 * WEEK, rows = buildPanel(U, 'BTC', endT);
    assert.ok(rows.length > 0 && rows.every((r) => r.sym !== 'BTC'));
    const z = rows.filter((r) => r.sym === 'ZZZ' && r.out[52]); assert.ok(z.length && z.every((r) => r.out[52].mati === 1));
});

test('hasil yang ditanam di halaman taat aturan putusan', async () => {
    const { BACKTEST: B } = await import('../src/js/content/backtest.js');
    assert.ok(B.uji.length >= 6 && B.meta.koin > 300);
    for (const u of B.uji.concat(B.fee ? B.fee.uji : [])) {
        const lo = u.sign > 0 ? u.lo : -u.hi, hi = u.sign > 0 ? u.hi : -u.lo;      // searah klaim
        if (u.putusan === 'didukung') assert.ok(lo > 0 && u.searah / u.tanggal >= 0.75 && u.tahun >= 3, u.k);
        if (u.putusan === 'terbantah') assert.ok(hi < 0 && u.tahun >= 3, u.k);
    }
    for (const h of [52, 104, 156]) { const d = B.dasar[h]; assert.ok(d.menang > 0 && d.menang < 0.5 && d.mati >= 0 && d.matiLo <= d.mati && d.mati <= d.matiHi); }
});

test('fee: ciri hanya memakai hari sebelum tanggal, dan fee setahun butuh riwayat hampir setahun', async () => {
    const { feeFeaturesAt, tokenSeries } = await import('../tools/backtest/fees.mjs');
    const DAY = 864e5, T = Date.UTC(2023, 0, 1), days = (n, v, end) => Array.from({ length: n }, (_, i) => [end - (n - i) * DAY, v]);
    const tok = { fees: days(400, 1e6, T).concat(days(200, 9e9, T + 200 * DAY)), rev: days(400, 0, T) };          // lonjakan besar SETELAH T tidak boleh terbaca
    const f = feeFeaturesAt(tok, T, null);
    assert.ok(Math.abs(f.fee365 - 365e6) < 1 && Math.abs(f.tren - 30 * 12 / 365) < 1e-9);
    assert.equal(f.lvPakai, 2); assert.equal(f.lvTumbuh, 1); assert.equal(f.revNol, 1); assert.equal(f.rantaiMin, 0);
    assert.deepEqual(feeFeaturesAt({ fees: days(100, 1e6, T), rev: null }, T, null), {});                     // riwayat 100 hari: belum dinilai
    const st = feeFeaturesAt(null, T, [[T - 400 * DAY, 1e8], [T - 10 * DAY, 1.5e8], [T + 5 * DAY, 9e9]]);
    assert.ok(Math.abs(st.stabYoy - 0.5) < 1e-9 && st.lvStab === 2);
    // Pemetaan: versi dalam satu keluarga dijumlah; kode yang sama milik keluarga lain tidak ikut; kode rantai hanya memakai fee jaringannya.
    const m = tokenSeries({
        protocols: [{ slug: 'a-v2', symbol: 'AAA', parent: 'parent#a' }, { slug: 'a-v3', symbol: 'AAA', parent: 'parent#a' }, { slug: 'tiruan', symbol: 'AAA', parent: null }, { slug: 'dex-di-eth', symbol: 'ETH', parent: null }],
        overview: [{ slug: 'a-v2', protocolType: 'protocol', parent: 'parent#a', totalAllTime: 5 }, { slug: 'a-v3', protocolType: 'protocol', parent: 'parent#a', totalAllTime: 5 }, { slug: 'tiruan', protocolType: 'protocol', totalAllTime: 1 }, { slug: 'dex-di-eth', protocolType: 'protocol', totalAllTime: 99 }, { slug: 'ethereum', name: 'Ethereum', protocolType: 'chain', totalAllTime: 50 }],
        chains: [{ name: 'Ethereum', symbol: 'ETH' }],
        load: (s) => ({ 'a-v2': { fees: [[T, 1]], rev: null }, 'a-v3': { fees: [[T, 2]], rev: [[T, 1]] }, tiruan: { fees: [[T, 100]], rev: null }, 'dex-di-eth': { fees: [[T, 100]], rev: null }, ethereum: { fees: [[T, 7]], rev: null } })[s]
    });
    assert.deepEqual(m.tokens.get('AAA').fees, [[T, 3]]); assert.deepEqual(m.tokens.get('ETH').fees, [[T, 7]]); assert.equal(m.tabrakan[0][0], 'AAA');
});
