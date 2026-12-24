import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { flow, technical } from '../tools/market/lib.mjs';
import { addDividends, askable, calendarOf, flatRuns, holesOf, isoDay, keepNewer, patchHoles, peakOf, pickRate, previousClose, remember, rememberDays, reuse, specials, trimFlat, yearEnds } from '../tools/market/repair.mjs';

const bar = (day, c, v = 1000) => ({ day, c, v, h: c * 1.01, l: c * 0.99 }), days = (rows) => rows.map((r) => r.day);
// Hari kerja saja, supaya "hari bursa" dan "hari kalender" memang berbeda.
const work = (from, n, f) => { const out = []; for (let d = from, i = 0; i < n; d++) { const w = (d + 4) % 7; if (w !== 0 && w !== 6) out.push(bar(d, f(i++))); } return out; };

test('hari kosong di tengah dikenali dari sumbernya sendiri atau dari seri lain; hari libur bursa tidak', () => {
    const full = work(20000, 60, (i) => 100 + i), miss = full[40].day, holed = full.filter((r) => r.day !== miss), cal = calendarOf([full, full, full, holed]);
    assert.deepEqual(holesOf(holed, [], cal), [miss], 'tiga seri lain punya hari itu');
    assert.deepEqual(holesOf(holed, [miss], calendarOf([holed, holed])), [miss], 'sumbernya menyebut hari itu tetapi penutupannya kosong');
    assert.deepEqual(holesOf(holed, [], calendarOf([holed, holed, holed, holed])), [], 'tidak satu seri pun punya: hari libur');
    assert.deepEqual(holesOf(full.slice(0, 41), [], cal), [], 'hari sesudah batang terakhir bukan lubang di tengah');
});

test('hari kosong ditambal dari berkas lama hanya bila skalanya sama', () => {
    const full = work(20000, 60, (i) => 100 + i), x = full[55].day, holed = full.filter((r) => r.day !== x), old = { r: remember(full.slice(0, 57), []) };
    const p = patchHoles(holed, [x], old); assert.deepEqual(days(p.rows), days(full)); assert.deepEqual(p.filled, [x]); assert.equal(p.rows[55].h, full[55].h, 'tertinggi dan terendah ikut');
    const split = patchHoles(holed.map((r) => ({ ...r, c: r.c / 2 })), [x], old); assert.deepEqual(split.left, [x], 'sesudah stock split angka lama tidak dicampur');
    const tail = { d: { t0: full[0].day, t: full.map((r) => r.day - full[0].day), c: full.map((r) => r.c), v: full.map((r) => r.v) } };
    assert.deepEqual(patchHoles(holed, [x], tail).filled, [x], 'berkas dari versi sebelumnya: dari ekor harian');
    assert.deepEqual(patchHoles(holed, [x], null).left, [x]);
    assert.ok(remember(p.rows.concat(work(full[59].day + 1, 20, () => 160)), p.filled).some((r) => r[0] === x), 'hari yang tidak ada di sumber terus diingat walau sudah lewat dari sepuluh hari terakhir');
});

test('penutupan dari ringkasan sumber ditolak bila sumbernya melompati hari kosong itu', () => {
    const rows = [bar(100, 141.44), bar(102, 140.81)];
    assert.equal(previousClose(rows, 101, 134.93).c, 134.93);
    assert.equal(previousClose(rows, 101, 141.44), null, 'sama dengan penutupan sebelum lubang'); assert.equal(previousClose(rows, 101, 14), null, 'salah skala'); assert.equal(previousClose(rows, 101, null), null);
});

test('hari yang lenyap dari semua seri tetap diketahui dari berkas lama; batang palsu di hari libur tidak', () => {
    const full = work(20000, 60, (i) => 100 + i), x = full[55].day, holed = full.filter((r) => r.day !== x);
    const old = (l) => ({ d: { t0: l[0].day, t: l.map((r) => r.day - l[0].day), c: l.map((r) => r.c), v: l.map((r) => r.v) } });
    assert.deepEqual(holesOf(holed, [], calendarOf([holed, holed, holed])), [], 'dari sumbernya saja tidak terlihat');
    assert.deepEqual(holesOf(holed, [], rememberDays(calendarOf([holed, holed, holed]), [old(full), old(full), old(full)])), [x]);
    assert.deepEqual(holesOf(holed, [], rememberDays(calendarOf([holed, holed, holed]), [{ r: remember(full, []) }, { r: remember(full, []) }, { r: remember(full, []) }, null])), [x], 'dari baris yang diingat');
    const palsu = old(full.map((r) => (r.day === x ? { ...r, c: full[54].c, v: 0 } : r)));
    assert.deepEqual(holesOf(holed, [], rememberDays(calendarOf([holed, holed, holed]), [palsu, palsu, palsu])), [], 'tanpa volume dan harganya sama dengan kemarin');
    const cal = calendarOf([full, full]); rememberDays(cal, [old(full), old(full)]); assert.equal(cal.get(x), 2, 'angka terbesar, bukan jumlahnya');
});
test('dua hari berturut-turut kosong: ringkasan sumber hanya menjawab hari yang terakhir', () => {
    const full = work(20000, 60, (i) => 100 + i), [a, b, c] = [full[50].day, full[51].day, full[55].day], rows = full.filter((r) => ![a, b, c].includes(r.day));
    assert.deepEqual(askable(rows, [a, b, c]), [b, c]); assert.deepEqual(askable(rows, []), []);
});

test('satu hari hilang tidak menggeser hasil 1, 3, 6 bulan dan arah 20 hari', () => {
    // Seperti Nvidia Des 2026: harga jatuh tajam sekitar sebulan lalu, jadi titik awal yang bergeser sehari membalik tandanya.
    const full = work(20000, 300, (i) => (i < 278 ? 165 : 128 + (i - 278) * 0.5)), x = full[290].day, holed = full.filter((r) => r.day !== x), a = technical(full), b = technical(holed);
    assert.deepEqual([b.r21, b.r63, b.r126], [a.r21, a.r63, a.r126]);
    assert.equal(flow(holed, [x]).p20, flow(full).p20); assert.equal(flow(holed, [x]).p60, flow(full).p60);
    assert.equal(technical(work(20000, 70, (i) => 100 + i)).r126, null, 'riwayat belum enam bulan');
});

test('satu kode tidak mundur: isi lama dipakai hanya bila lebih baru dan masih segar terhadap indeks', () => {
    const fresh = { code: 'A', name: 'Baru', sector: 'S2', lastDay: 100, last: 5 }, old = { code: 'A', name: 'Lama', sector: 'S1', lastDay: 101, last: 6 };
    assert.deepEqual(keepNewer(fresh, old, 101), { code: 'A', name: 'Baru', sector: 'S2', lastDay: 101, last: 6 });
    assert.equal(keepNewer(fresh, { ...old, lastDay: 100 }, 101), fresh);   // hari yang sama: yang baru diambil
    assert.equal(keepNewer(fresh, old, 107), fresh);                        // sudah basi terhadap indeks: jangan ditahan
    assert.equal(keepNewer(fresh, undefined, 101), fresh);
    assert.equal(reuse(old, new Error('HTTP 429'), 105), old); assert.equal(reuse(old, new Error('HTTP 429'), 120), null, 'terlalu tua');
    assert.equal(reuse(old, Object.assign(new Error('HTTP 404'), { final: true }), 101), null, 'simbol yang hilang tidak ditutupi data lama');
});

test('harga yang diam bertahun-tahun dibuang dari riwayat; harga terendah bursa dan perdagangan tanpa batang tidak', () => {
    const flat = work(15000, 400, () => 527.05), real = work(flat[399].day + 3, 700, (i) => 124 + Math.sin(i / 9) * 20), t = trimFlat(flat.concat(real));
    assert.equal(t.rows[0].c < 200, true); assert.match(t.flags[0], /^potong:8\d:\d+$/); assert.equal(t.flags.length, 1);
    assert.deepEqual(trimFlat(flat.map((r) => ({ ...r, c: 50 })).concat(real), 50).flags, [], 'Rp50 = batas bawah bursa Jakarta');
    const short = work(14998, 150, () => 80); assert.deepEqual(trimFlat(short.concat(real)).flags, ['datar:30'], 'di bawah setahun: hanya ditandai');
    assert.equal(flatRuns([bar(15000, 80), bar(16000, 80)]).length, 0, 'minggu tanpa batang tidak dihitung');
    // Diam setahun lebih lalu lanjut di harga yang sama: saham sepi atau dihentikan, bukan salah skala. Ditandai, tidak dibuang.
    const sepi = trimFlat(work(15000, 400, () => 130).concat(real)); assert.equal(sepi.rows.length, 1100); assert.match(sepi.flags[0], /^datar:/);
    const end = trimFlat(real.concat(work(real[699].day + 3, 300, () => 99))); assert.equal(end.rows.length, 1000, 'yang diam sampai sekarang tidak menghapus riwayatnya'); assert.match(end.flags[0], /^datar:/);
});

test('penutupan akhir tahun dan puncak diambil dari data harian', () => {
    const rows = [['2024-12-30', 95], ['2024-12-31', 93.4], ['2025-01-03', 98.3], ['2027-02-01', 80]].map(([d, c]) => bar(isoDay(d), c));
    assert.deepEqual(yearEnds(rows), { y0: 2024, c: [93.4, 98.3, null, 80] }, 'minggu 30 Des 2024 berisi Januari; akhir tahunnya tetap 31 Desember');
    assert.deepEqual(peakOf(rows), [isoDay('2025-01-03'), 98.3]); assert.equal(yearEnds([]), null); assert.equal(peakOf([]), null);
});

test('kurs langsung yang tidak cocok dengan kurs dolarnya ditolak', () => {
    const one = (c, day = 20809) => [{ day, c }];
    const eur = pickRate(one(19083), one(18379), one(0.9354)); assert.equal(eur.via, 'silang'); assert.ok(Math.abs(eur.rate - 19648) < 2, String(eur.rate)); assert.ok(eur.gap < -0.028);
    const jpy = pickRate(one(113.66), one(18379), one(161.7)); assert.equal(jpy.via, 'langsung'); assert.equal(jpy.rate, 113.66);
    const inr = pickRate([], one(18379), one(92.4)); assert.equal(inr.via, 'silang'); assert.ok(Math.abs(inr.rate - 198.9) < 0.1);
    assert.equal(pickRate(one(18379), [], []).via, 'langsung'); assert.equal(pickRate([], [], one(1)), null);
    assert.equal(pickRate(one(113, 20800), one(18379), one(161.7)).day, 20809, 'kurs langsung yang lebih tua kalah dari hasil silang yang baru');
});

test('sebab kurs silang dipakai selalu disebut, dan kurs yang dulu ditolak tidak masuk lagi saat pengujinya tidak terbaca', () => {
    const one = (c, day = 20809) => [{ day, c }];
    assert.equal(pickRate(one(19083), one(18379), one(0.9354)).why, 'beda'); assert.equal(pickRate([], one(18379), one(92.4)).why, 'kosong'); assert.equal(pickRate(one(113.66, 20808), [...one(18379, 20808), ...one(18379)], [...one(161.7, 20808), ...one(161.7)]).why, 'tertinggal');
    const old = { rate: 19648, day: 20808 }, q = pickRate(one(19083), [], [], old); assert.deepEqual([q.rate, q.day, q.via], [19648, 20808, 'lama']);
    assert.equal(pickRate(one(19600), [], [], old).via, 'langsung'); assert.equal(pickRate(one(19083), [], [], { ...old, day: 20795 }).via, 'langsung', 'kurs lama yang sudah basi tidak dipertahankan');
    assert.equal(pickRate(one(19600), [], [], old).lone, true);
});

test('dividen khusus dari pengumuman disimpan sebagai porsi, dan yang tanpa tautan diabaikan', () => {
    const url = 'https://contoh.test/a';
    assert.deepEqual(specials([{ ex: '2026-09-08', khusus: 0.7, dari: 1.35, url }, { ex: '2026-01-20', khusus: 1, dari: 1, url }]), [[isoDay('2026-01-20'), 1, url], [isoDay('2026-09-08'), 0.518519, url]]);
    assert.deepEqual(specials([{ ex: '2026-09-08', khusus: 0.7, dari: 1.35 }, { ex: '2026-09-08', khusus: 2, dari: 1, url }, { ex: 'kemarin', khusus: 1, dari: 1, url }]), []); assert.deepEqual(specials(undefined), []);
    assert.deepEqual(keepNewer({ code: 'A', lastDay: 100, khusus: [[1, 1, url]] }, { code: 'A', lastDay: 101 }, 101).khusus, [[1, 1, url]]);
});

test('dividen tambahan dibuang begitu sumbernya memuat pembagian yang sama', () => {
    const e = [{ ex: '2026-11-11', amt: 1286.83, url: 'https://contoh.test/a' }], d = isoDay('2026-11-11');
    assert.deepEqual(addDividends([[d - 200, 992]], e), [[d - 200, 992], [d, 1286.83, 'https://contoh.test/a']]);
    const src = [[d - 200, 992], [d + 2, 1286]]; assert.equal(addDividends(src, e), src); assert.equal(addDividends(src, undefined), src);
    assert.equal(addDividends(src, [{ ex: '2025-01-01', amt: 5 }]), src, 'tanpa tautan pengumuman tidak dipakai');
});

// ---------- ujung ke ujung: fetch.mjs dengan sumber tiruan ----------
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), T0 = Math.floor(Date.now() / 864e5);
function run({ profile, old, source }) {
    const dir = mkdtempSync(path.join(tmpdir(), 'i2-mf-'));
    try {
        cpSync(path.join(ROOT, 'tools', 'market'), path.join(dir, 'tools', 'market'), { recursive: true }); mkdirSync(path.join(dir, 'markets')); mkdirSync(path.join(dir, 'data'));
        writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}'); writeFileSync(path.join(dir, 'markets', 'uji.json'), JSON.stringify(profile)); if (old) writeFileSync(path.join(dir, 'data', 'uji.json'), JSON.stringify(old));
        writeFileSync(path.join(dir, 'source.json'), JSON.stringify(source));
        writeFileSync(path.join(dir, 'mock.mjs'), `import { readFileSync } from 'node:fs';
const S = JSON.parse(readFileSync(new URL('./source.json', import.meta.url))), off = 25200;
globalThis.setTimeout = ((real) => (f, ms, ...a) => real(f, Math.min(ms, 1), ...a))(globalThis.setTimeout);
globalThis.fetch = async (url) => {
    const u = new URL(url), sym = decodeURIComponent(u.pathname.split('/').pop()), s = S[sym], p1 = +u.searchParams.get('period1');
    if (!s) return { ok: false, status: 404, json: async () => ({}) };
    if (s.status) return { ok: false, status: s.status, json: async () => ({}) };
    const ts = (d) => d * 86400 - off + 32400, rows = s.rows.filter(([d]) => ts(d) >= p1), prev = (s.all || s.rows).filter(([d, c]) => ts(d) < p1 && c != null).pop();
    return { ok: true, status: 200, json: async () => ({ chart: { result: [{ meta: { gmtoffset: off, currency: s.cur || 'JPY', chartPreviousClose: prev ? prev[1] : null }, timestamp: rows.map(([d]) => ts(d)), indicators: { quote: [{ close: rows.map(([, c]) => c), volume: rows.map(() => 1000), high: rows.map(([, c]) => c), low: rows.map(([, c]) => c) }] } }], error: null } }) };
};
`);
        const log = execFileSync(process.execPath, ['--import', path.join(dir, 'mock.mjs'), path.join(dir, 'tools', 'market', 'fetch.mjs'), 'uji'], { encoding: 'utf8', env: { ...process.env, MARKET_PAUSE: '1' } });
        return { log, data: JSON.parse(readFileSync(path.join(dir, 'data', 'uji.json'), 'utf8')) };
    } finally { rmSync(dir, { recursive: true, force: true }); }
}
const profile = { id: 'uji', short: 'Uji', name: 'Bursa Uji', currency: 'JPY', suffix: '.T', universe: 'uji', benchmark: { symbol: '^U', name: 'Indeks Uji' }, tickers: ['A', 'B', 'C', 'D', 'E'].map((code) => ({ code, name: code, sector: 'Uji' })) };
const line = (n, f, end = T0 - 1) => work(end - Math.ceil(n * 1.4) - 3, n + 9, f).filter((r) => r.day <= end).slice(-n).map((r) => [r.day, +r.c.toFixed(3)]);

test('fetch.mjs: lubang ditanyakan ke ringkasan sumber, kurs diuji silang, saham yang gagal sesaat memakai baris lama', () => {
    const all = line(320, (i) => 100 + i * 0.1), x = all[all.length - 3][0], holed = all.map(([d, c]) => [d, d === x ? null : c]), s = (k) => ({ rows: holed.map(([d, c]) => [d, c && c * k]), all: all.map(([d, c]) => [d, c * k]) });
    const fx = (c) => [[T0 - 2, c], [T0 - 1, c]], source = { '^U': s(10), 'A.T': s(1), 'B.T': s(2), 'C.T': s(3), 'D.T': { status: 503 }, 'JPYIDR=X': { cur: 'IDR', rows: fx(100) }, 'USDIDR=X': { cur: 'IDR', rows: fx(18000) }, 'USDJPY=X': { cur: 'JPY', rows: fx(150) } };
    const old = { v: 1, market: 'uji', lastDay: T0 - 4, bench: {}, stocks: [{ code: 'D', name: 'lama', sector: 'lama', w0: 1, c: [1], last: 7, lastDay: T0 - 4, flags: [] }] };
    const { log, data } = run({ profile, old, source }), A = data.stocks.find((q) => q.code === 'A');
    assert.ok(A.d.t.includes(x - A.d.t0) && data.bench.d.t.includes(x - data.bench.d.t0), 'hari yang kosong terisi'); assert.equal(A.g, undefined); assert.match(log, /Hari kosong ditambal/);
    assert.equal(data.idr.rate, 120); assert.equal(data.idr.silang, 'beda'); assert.match(log, /JPYIDR=X berselisih -16\.7%/);
    assert.equal(data.stocks.find((q) => q.code === 'D').last, 7); assert.deepEqual(data.failed.map((f) => [f.code, f.lama]), [['D', T0 - 4], ['E', undefined]]); assert.equal(data.stocks.length, 4);
    assert.equal(A.ye.c.at(-1), A.last); assert.equal(A.pk[1], A.last); assert.ok(A.r.length >= 10);
    // Pengambilan berikutnya: ringkasan sumber ikut melompati hari itu, tetapi harinya sudah tersimpan dan tidak boleh hilang lagi.
    const again = run({ profile, old: data, source: { ...source, '^U': { rows: s(10).rows }, 'A.T': { rows: s(1).rows }, 'B.T': { rows: s(2).rows }, 'C.T': { rows: s(3).rows } } }), A2 = again.data.stocks.find((q) => q.code === 'A');
    assert.deepEqual(A2.d, A.d); assert.deepEqual(again.data.bench.d, data.bench.d);
});

test('fetch.mjs: hari yang tetap kosong disimpan di data dan diperingatkan di log', () => {
    const all = line(320, (i) => 100 + i * 0.1), x = all[all.length - 3][0], s = (k) => ({ rows: all.map(([d, c]) => [d, d === x ? null : c * k]) });
    const { log, data } = run({ profile, source: { '^U': s(10), 'A.T': s(1), 'B.T': s(2), 'C.T': s(3), 'D.T': s(4), 'E.T': s(5) } });
    assert.deepEqual(data.stocks.map((q) => q.g), [[x], [x], [x], [x], [x]]); assert.deepEqual(data.bench.g, [x]);
    assert.match(log, /::warning title=Hari bursa kosong di sumber::Uji: .*6 dari 6 seri/); assert.equal(data.idr, undefined); assert.match(log, /Kurs rupiah gagal diambil/);
});
