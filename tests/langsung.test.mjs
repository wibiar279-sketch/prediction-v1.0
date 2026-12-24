// Kripto langsung: putusan saat sumber data gagal, umur data, kurs cadangan, tanggal kalender, dan catatan sejarah penurunan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY } from '../src/js/config.js';
import { COINS } from '../src/js/content/coins.js';
import { fxNote, tgl, tglUtc } from '../src/js/core/format.js';
import { S } from '../src/js/core/state.js';
import { loadAll } from '../src/js/data/load.js';
import { fedParse } from '../src/js/data/macro.js';
import { readCoin } from '../src/js/domain/reading.js';
import { assess, ddPast, histOf } from '../src/js/domain/scoring.js';
import { valueCase } from '../src/js/domain/valuecase.js';

const now = Date.UTC(2026, 11, 3), W = 7 * DAY;
const mkS = (vals, end) => histOf(vals.map((v, i) => ({ t: end - (vals.length - 1 - i) * W, h: v, l: v, c: v })));
const vals = Array.from({ length: 330 }, (_, i) => (i < 100 ? 1 + i : i < 160 ? 100 - (i - 100) * 1.58 : 5.2 + (i - 160) * 0.09));
const mk = { price: 20, cap: 4e9, rank: 20, fdv: 4.2e9, vol: 3e8, circ: 9.6e8, total: 1e9, max: 1e9, ath: 100 };
const fee = { f30: 20e6, f1y: 200e6, r30: 9e6, r1y: 100e6, fEst: false, names: ['AAA'] };
const D = (o) => Object.assign({ mk, hist: mkS(vals, now), fees: fee, stab: { now: 5e9, yoy: 0.3 }, gh: null, man: { pakd: 'ada', unlock: 4 }, btc: mkS(vals.map((v) => v * 2), now), now }, o || {});
const baca = (c, d, x) => readCoin(c, d, assess(c, d), Object.assign({ now }, x));

test('putusan ditunda selama data fee belum masuk atau gagal, untuk semua koin yang lolos saringan', () => {
    for (const c of COINS) {
        const V = baca(c, D({ fees: null }), { feeSt: 'gagal' }).v;
        assert.equal(V.k, 'data', c.sym); assert.equal(V.title, 'Belum bisa diputuskan: data fee belum masuk'); assert.match(V.text, /gagal diambil.*muat ulang.*Skor sementara: daya tahan \d/);
        assert.doesNotMatch(V.text, /Belum ada alasan|Putusan sementara|garis batas/);
    }
    assert.match(baca(COINS[0], D({ fees: null }), { feeSt: 'muat' }).v.text, /belum masuk/);
});
// Pernah terlihat: CoinGecko dan CoinPaprika gagal, lalu Bitcoin tertulis "Lemah di keduanya".
test('putusan juga ditunda selama data pasar belum masuk atau gagal', () => {
    for (const c of COINS) { const V = baca(c, D({ mk: null })).v; assert.equal(V.k, 'data', c.sym); assert.equal(V.title, 'Belum bisa diputuskan: data pasar belum masuk'); assert.match(V.text, /CoinGecko dan CoinPaprika.*Skor sementara: /); assert.doesNotMatch(V.text, /garis batas/); }
    assert.notEqual(baca(COINS[0], D()).v.k, 'data');
});
test('begitu DefiLlama menjawab, putusannya kembali ke empat kuadran, juga bila koinnya tidak ada di sana', () => {
    const k = ['cari', 'tahan', 'spek', 'lemah'];
    for (const c of COINS) for (const fees of [fee, { none: true }]) {
        const d = D({ fees }), A = assess(c, d), V = baca(c, d).v;
        assert.equal(V.k, k[(A.surv.got >= 25 ? 0 : 2) + (A.up.got >= 25 ? 0 : 1)], c.sym);
    }
    assert.equal(baca(COINS[0], D({ mk: Object.assign({}, mk, { vol: 5e5 }), fees: null })).v.k, 'gugur', 'saringan tidak menunggu data fee');
});
test('keterangan fee membedakan "belum masuk" dari "tidak ada di DefiLlama"', () => {
    const sol = COINS.find((c) => c.sym === 'SOL'), how = (d, x) => baca(sol, d, x).kosong.filter((i) => i.k === 'fee' || i.k === 'val').map((i) => i.how);
    assert.deepEqual(how(D({ fees: null }), { feeSt: 'gagal' }), ['data DefiLlama gagal diambil', 'data DefiLlama gagal diambil']);
    assert.match(how(D({ fees: { none: true } }))[0], /tidak ada baris yang cocok/);
    const pakai = (d) => valueCase(sol, d, assess(sol, d)).links.find((l) => l.k === 'pakai');
    assert.match(JSON.stringify(pakai(D({ fees: null }))), /belum masuk atau gagal diambil/); assert.match(JSON.stringify(pakai(D({ fees: { none: true } }))), /tidak ditemukan di DefiLlama/);
});
test('semua sumber gagal tanpa simpanan: umur data tetap kosong, bukan "baru saja"', async () => {
    const asli = globalThis.fetch; globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    try { await loadAll(true); } finally { globalThis.fetch = asli; }
    assert.equal(S.loadedAt, 0); assert.equal(S.src.pasar.st, 'gagal'); assert.equal(S.src.riwayat.st, 'gagal'); assert.equal(S.src.fee.st, 'gagal');
    assert.doesNotMatch(S.src.spot.note, /PAXG/, 'cadangan PAXG tidak dijanjikan sebelum diketahui ada');
});
test('asal dan tanggal kurs: isian, langsung, simpanan', () => {
    const cfg = S.cfg.fx, fx = S.fx, ts = new Date(2026, 11, 22, 12).getTime();
    S.cfg.fx = null; S.fx = null; assert.equal(fxNote(), '');
    S.fx = { r: 17000, ts }; assert.equal(fxNote(), 'open.er-api.com, diambil 22 Des 2026');
    S.fx = { r: 17000, ts, sim: true }; assert.equal(fxNote(), 'dari simpanan 22 Des 2026');
    S.cfg.fx = 16000; assert.equal(fxNote(), 'isian Anda');
    S.cfg.fx = cfg; S.fx = fx;
});
test('tanggal kalender dari sumber tidak mundur sehari di zona waktu barat UTC', () => {
    const tz = process.env.TZ, f = fedParse({ refRates: [{ effectiveDate: '2027-01-01', type: 'EFFR', percentRate: 4.12, targetRateFrom: 4, targetRateTo: 4.25 }] });
    try {
        for (const z of ['America/New_York', 'Asia/Jakarta', 'Pacific/Kiritimati']) { process.env.TZ = z; assert.equal(tglUtc(f.date), '1 Jan 2027', z); }
        process.env.TZ = 'America/New_York'; assert.equal(tgl(f.date), '31 Des 2026', 'tgl() tetap menurut jam perangkat');
    } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});
test('ddPast: minggu yang sedalam ini dihitung dari penutupan, minggu berjalan tidak ikut', () => {
    const ks = Array.from({ length: 60 }, (_, i) => [i * W, i < 10 ? 10 + i * 10 : i < 20 ? 40 : i === 20 ? 20 : i < 59 ? 80 : 10]);
    const h = ddPast(ks, -0.6);
    assert.deepEqual([h.n, h.m, h.from, h.minT], [59, 11, 0, 20 * W]); assert.ok(Math.abs(h.min + 0.8) < 1e-9);
    assert.equal(ddPast(ks, -0.81).m, 0); assert.equal(ddPast(ks.slice(0, 40), -0.5), null); assert.equal(ddPast(null, -0.5), null);
});
