import test from 'node:test';
import assert from 'node:assert/strict';
import { AG, addForecasts, awalRamalan, clampP, nasibRamalan, resolveLog, scoreSummary, sebabBuntu, takBisaDinilai } from '../src/js/domain/agentlog.js';

const st = { w0: 100, c: [10, 10, 10, 12, 9, 15] }, bench = { w0: 100, c: [100, 100, 100, 100, 100, 100] }, self = { w0: 100, c: [100, 100, 100, 90, 100, 110] };
const series = (market, code) => (market !== 'uji' ? null : code === 'AAA' ? { st, bench } : code === 'PAT' ? { st: self, bench: self } : null);

test('ramalan dinilai dari harga hanya bila sudah jatuh tempo', () => {
    const log = [
        { market: 'uji', code: 'AAA', w: 100, h: 3, p: 0.7, x: null, y: null },   // 10 → 12: mengalahkan pembanding
        { market: 'uji', code: 'AAA', w: 101, h: 3, p: 0.7, x: null, y: null },   // 10 → 9: kalah
        { market: 'uji', code: 'AAA', w: 104, h: 3, p: 0.6, x: null, y: null },   // belum jatuh tempo
        { market: 'uji', code: 'PAT', w: 100, h: 3, p: 0.4, abs: true, x: null, y: null }, // patokan: 100 → 90, turun
        { market: 'lain', code: 'ZZZ', w: 100, h: 3, p: 0.5, x: null, y: null },  // pasar tidak dikenal: dibiarkan
        { market: 'uji', code: 'AAA', w: 100, h: 1, p: 0.9, x: 0.5, y: 1 },       // sudah dinilai: tidak disentuh
    ];
    const r = resolveLog(log, series);
    assert.equal(r.done, 3);
    assert.deepEqual(r.log.map((e) => e.y), [1, 0, null, 0, null, 1]);
    assert.equal(r.log[0].x, 0.2);
    assert.equal(r.log[3].x, -0.1);
    assert.equal(r.log[5].x, 0.5);
    assert.equal(resolveLog(r.log, series).done, 0);                               // menilai ulang tidak mengubah apa pun
    assert.deepEqual(resolveLog(null, series), { log: [], done: 0 });
});

test('ramalan ulang di minggu yang sama mengganti yang belum dinilai, bukan yang sudah', () => {
    const old = [{ market: 'uji', code: 'AAA', w: 5, h: 13, p: 0.6, y: null }, { market: 'uji', code: 'AAA', w: 5, h: 52, p: 0.6, y: 1 }, { market: 'uji', code: 'BBB', w: 5, h: 13, p: 0.5, y: null }];
    const out = addForecasts(old, [{ market: 'uji', code: 'AAA', w: 5, h: 13, p: 0.4, y: null }, { market: 'uji', code: 'AAA', w: 5, h: 52, p: 0.4, y: null }, { market: 'uji', code: 'CCC', w: 5, h: 13, p: NaN, y: null }]);
    assert.deepEqual(out.map((e) => [e.code, e.h, e.p, e.y]), [['AAA', 52, 0.6, 1], ['BBB', 13, 0.5, null], ['AAA', 13, 0.4, null], ['AAA', 52, 0.4, null]]);
});

test('ringkasan: skor Brier, arah, kalibrasi, dan putusan', () => {
    const mk = (p, y, h = 13) => ({ code: 'A', w: 1, h, p, y });
    const few = scoreSummary([mk(0.8, 1), mk(0.2, 0), mk(0.6, null)]);
    assert.equal(few.n, 2); assert.equal(few.open, 1); assert.equal(few.verdict, 'kurang');
    assert.ok(Math.abs(few.brier - 0.04) < 1e-9);
    assert.equal(few.hit, 1);
    const good = scoreSummary(Array.from({ length: AG.MIN_N }, (_, i) => mk(i % 2 ? 0.8 : 0.2, i % 2)));
    assert.equal(good.verdict, 'lebih-baik');
    const bad = scoreSummary(Array.from({ length: AG.MIN_N }, (_, i) => mk(0.9, i % 4 === 0 ? 1 : 0, 52)));
    assert.equal(bad.verdict, 'tidak-lebih-baik');
    assert.ok(bad.brier > AG.BASE);
    assert.deepEqual(bad.byH.map((q) => q.n), [0, AG.MIN_N]);
    assert.equal(bad.cal[2].n, AG.MIN_N);
    assert.ok(Math.abs(bad.cal[2].rate - 0.25) < 1e-9);                            // agen berkata 90%, yang terjadi 25%
    assert.equal(scoreSummary([]).verdict, 'kurang');
    assert.equal(scoreSummary(null).n, 0);
});

test('peluang dijepit supaya satu ramalan tidak bisa bernilai pasti', () => {
    assert.equal(clampP(1), AG.P_MAX); assert.equal(clampP(-3), AG.P_MIN); assert.equal(clampP(0.5), 0.5); assert.equal(clampP('0.5'), null); assert.equal(clampP(NaN), null);
});

test('titik awal ramalan = harga saat riset, bukan penutupan akhir minggu yang baru terjadi sesudahnya', () => {
    const W = 2900, hari = (w) => w * 7 - 3 + 2, s0 = { w0: W - 3, c: [90, 95, 100, 110] }, b0 = { w0: W - 3, c: [100, 100, 100, 100] };     // riset saat minggu W berjalan, harga 110
    const a = awalRamalan(s0, b0, hari(W)); assert.deepEqual(a, { w: W, rs: 1.1, rb: 1 });
    // Sesudahnya minggu W ditutup di 130, lalu 13 minggu kemudian harganya 120: terhadap harga saat riset (110) itu naik, terhadap penutupan akhir minggu itu turun.
    const c = [90, 95, 100, 130, ...Array(12).fill(125), 120, 90], st2 = { w0: W - 3, c }, b2 = { w0: W - 3, c: Array(c.length).fill(100) };
    const nilai = (e, s = st2, b = b2) => resolveLog([{ market: 'uji', code: 'A', h: 13, p: 0.5, x: null, y: null, ...e }], () => ({ st: s, bench: b })).log[0];
    assert.equal(nilai(a).y, 1); assert.ok(Math.abs(nilai(a).x - (120 / 110 - 1)) < 1e-3); assert.equal(nilai({ w: W }).y, 0, 'ramalan lama tanpa nisbah tetap dinilai seperti dulu');
    const pecah = { w0: W - 3, c: c.map((x) => x / 5) }; assert.equal(nilai(a, pecah).x, nilai(a).x, 'pemecahan saham tidak mengubah nilainya');
    assert.deepEqual(awalRamalan({ w0: W - 9, c: [1, 1] }, b0, hari(W)).rs, undefined, 'data yang tertinggal: tanpa nisbah'); assert.equal(awalRamalan({ ...s0, self: true }, null, hari(W)).rb, 1);
});
test('seri bertanda lompat yang melompat di dalam rentang ramalan tidak dinilai', () => {
    const s = { w0: 100, c: [10, 10, 10, 90, 90, 90, 90], flags: ['lompat:1'] }, e = { market: 'uji', code: 'A', w: 101, h: 3, p: 0.5, x: null, y: null }, nilai = (q, x = e) => resolveLog([x], () => ({ st: q, bench })).log[0].y;
    assert.equal(takBisaDinilai(e, s), true); assert.equal(nilai(s), null); assert.equal(nilai({ ...s, flags: [] }), 1); assert.equal(nilai(s, { ...e, w: 103, h: 2 }), 0, 'lompatan sebelum ramalannya tidak berpengaruh');
});
test('putusan rapor: harus mengalahkan dua patokan, bukan hanya jawaban 50%', () => {
    const mk = (p, y, i) => ({ market: 'uji', code: 'K' + (i % 4), w: 1, h: 13, p, y }), berat = scoreSummary(Array.from({ length: 40 }, (_, i) => mk(0.8, i % 10 === 0 ? 0 : 1, i)));     // 90% terjadi
    assert.ok(berat.brier < AG.BASE && berat.brier > berat.naif); assert.equal(berat.verdict, 'tidak-lebih-baik'); assert.equal(berat.codes, 4); assert.ok(Math.abs(berat.naif - 0.09) < 1e-9);
});
test('minggu terakhirnya harus sudah lewat: selama masih berjalan, hasilnya bergantung hari halaman dibuka', () => {
    const e = { market: 'uji', code: 'A', w: 100, h: 3, p: 0.5, x: null, y: null }, nilai = (c) => resolveLog([e], () => ({ st: { w0: 98, c }, bench: { w0: 98, c: c.map(() => 100) } })).done;
    assert.equal(nilai([10, 10, 10, 11, 12, 13]), 0, 'minggu ke-3 masih berjalan'); assert.equal(nilai([10, 10, 10, 11, 12, 13, 14]), 1);
});
test('nasib ramalan yang menunggu: kode yang hilang, harga yang melompat, dan pasar lain yang sudah jatuh tempo dihitung terpisah', () => {
    const e = (code, w, o = {}) => ({ market: 'uji', code, w, h: 13, p: 0.5, x: null, y: null, ...o }), D = { market: 'uji', stocks: [{ code: 'ADA', w0: 100, c: [10, 10, 10, 90, 90], flags: ['lompat:1'] }] };
    const n = nasibRamalan([e('HILANG', 101), e('ADA', 101), e('ADA', 103), e('X', 101, { market: 'lain' }), e('X', 190, { market: 'lain' }), e('HILANG', 101, { y: 1 })], D, 150);
    assert.deepEqual([n.hilang, n.lompat, n.buntu, n.pasar], [1, 1, 2, { lain: 1 }]); assert.match(n.sebab, /keluar dari daftar; harganya melompat/); assert.equal(nasibRamalan([], D, 150).sebab, '');
});
test('harga yang berhenti sebelum jatuh tempo, ajakan membuka pasar lain, dan tanda yang disimpan', () => {
    const seri = (code, w0, n) => ({ code, w0, c: Array(n).fill(100), flags: [] }), D = { market: 'uji', bench: seri('IDX', 100, 60), stocks: [seri('JALAN', 100, 60), seri('HENTI', 100, 20)] }, e = (code, w, x = {}) => ({ market: 'uji', code, w, h: 13, p: 0.6, x: null, y: null, ...x });
    assert.equal(sebabBuntu(e('HENTI', 110), D), 'berhenti'); assert.equal(sebabBuntu(e('JALAN', 110), D), ''); assert.equal(sebabBuntu(e('HENTI', 150), D), '', 'belum jatuh tempo: belum diputus');
    const n = nasibRamalan([e('HENTI', 110), e('X', 137, { market: 'lain' }), e('X', 136, { market: 'lain' }), e('Y', 110, { market: 'lain', tb: 1 })], D, 151); assert.deepEqual([n.berhenti, n.lain, n.buntu, n.pasar], [1, 1, 2, { lain: 1 }]); assert.match(n.sebab, /berhenti diperbarui.*pasar lain/);
});
