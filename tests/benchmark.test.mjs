// Uji pembanding mapan: kriteria, daftar pembanding, dan hitungan perbandingan di grafik.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCH, alignCloses, benchCheck, benchList, cmpChange, cmpStats, recoveries, volAnn } from '../src/js/domain/benchmark.js';

const W = 7 * 86400000;
const ks = (cl) => cl.map((c, i) => [i * W, c]);
// deret tenang: naik-turun ±a tiap minggu, 200 minggu
const calm = (a, n = 200, p0 = 100) => { const o = []; let p = p0; for (let i = 0; i < n; i++) { p *= i % 2 ? 1 + a : 1 - a; o.push(p); } return o; };

test('pulih: hanya jatuh ≥ 70% yang disusul puncak baru yang dihitung', () => {
    assert.equal(recoveries(ks([100, 25, 120])), 1);                       // jatuh 75%, lalu puncak baru
    assert.equal(recoveries(ks([100, 40, 120])), 0);                       // jatuh 60%: tidak cukup dalam
    assert.equal(recoveries(ks([100, 25, 90])), 0);                        // jatuh dalam, belum puncak baru
    assert.equal(recoveries(ks([100, 25, 120, 30, 130])), 2);
    assert.equal(recoveries(ks([100, 25, 60, 20, 120])), 1);               // satu lembah panjang dihitung sekali
    assert.equal(recoveries(null), 0);
});

test('gejolak: null bila riwayat kurang, dan hanya melihat jendela terakhir', () => {
    assert.equal(volAnn(ks(calm(0.05, BENCH.MIN_W - 5))), null);
    const tenang = calm(0.02), lonjak = tenang.slice(); lonjak[10] *= 3; for (let i = 11; i < lonjak.length; i++) lonjak[i] *= 3;   // lonjakan di minggu ke-10, di luar 104 minggu terakhir
    assert.ok(Math.abs(volAnn(ks(tenang)) - volAnn(ks(lonjak))) < 1e-9, 'lonjakan di luar jendela tidak ikut dihitung');
    const baru = tenang.slice(); for (let i = 190; i < baru.length; i++) baru[i] *= 3;
    assert.ok(volAnn(ks(baru)) > volAnn(ks(tenang)) * 2, 'lonjakan di dalam jendela menaikkan gejolak');
});

test('rapor: empat kriteria, data kosong tidak dihitung lolos', () => {
    const btc = { ks: ks(calm(0.03)) }, deep = [100, 20, 150, 30, 200].concat(calm(0.03, 200, 200));
    const r = benchCheck({ rank: 3, vol: 9e9, price: 180, ath: 200 }, { ks: ks(deep) }, btc);
    assert.equal(r.n, 4); assert.equal(r.known, 4);
    assert.deepEqual(r.rows.map((x) => x.k), ['pulih', 'besar', 'tenang', 'utuh']);
    const kecil = benchCheck({ rank: 40, vol: 9e9, price: 180, ath: 200 }, { ks: ks(deep) }, btc);
    assert.equal(kecil.rows[1].ok, false); assert.equal(kecil.n, 3);
    const sepi = benchCheck({ rank: 3, vol: 1e8, price: 180, ath: 200 }, { ks: ks(deep) }, btc);
    assert.equal(sepi.rows[1].ok, false);
    const hancur = benchCheck({ rank: 3, vol: 9e9, price: 15, ath: 200 }, { ks: ks(deep) }, btc);
    assert.equal(hancur.rows[3].ok, false);
    const liar = benchCheck({ rank: 3, vol: 9e9, price: 180, ath: 200 }, { ks: ks([100, 20, 150, 30, 200].concat(calm(0.09, 200, 200))) }, btc);
    assert.equal(liar.rows[2].ok, false); assert.ok(liar.rows[2].x > BENCH.CALM);
    const kosong = benchCheck(null, null, btc);
    assert.equal(kosong.n, 0); assert.equal(kosong.known, 0); assert.ok(kosong.rows.every((x) => x.ok === null));
});

test('daftar: BTC dan ETH selalu ada; yang lain butuh 3 dari 4; tanpa riwayat tidak masuk', () => {
    const btc = { ks: ks(calm(0.03)) }, deep = { ks: ks([100, 20, 150, 30, 200].concat(calm(0.03, 200, 200))) }, muda = { ks: ks(calm(0.03, 80)) };
    const D = {
        BTC: { mk: { rank: 1, vol: 3e10, price: 95, ath: 100 }, hist: btc },
        ETH: { mk: { rank: 2, vol: 1e10, price: 50, ath: 100 }, hist: { ks: ks(calm(0.09)) } },   // liar dan belum pernah pulih: tetap tampil
        AAA: { mk: { rank: 5, vol: 2e9, price: 180, ath: 200 }, hist: deep },                    // lolos 4
        BBB: { mk: { rank: 30, vol: 2e9, price: 180, ath: 200 }, hist: deep },                   // lolos 3
        CCC: { mk: { rank: 30, vol: 2e9, price: 95, ath: 100 }, hist: muda },                    // lolos 2
        DDD: { mk: { rank: 4, vol: 2e9, price: 95, ath: 100 }, hist: { none: true } }
    };
    const L = benchList(Object.keys(D).reverse().map((sym) => ({ sym })), (s) => D[s]);
    assert.deepEqual(L.map((b) => b.sym), ['BTC', 'ETH', 'AAA', 'BBB']);
    assert.deepEqual(L.map((b) => !!b.fixed), [true, true, false, false]);
    assert.ok(L[1].chk.n < BENCH.PASS, 'ETH tampil walau tidak lolos batas: patokan pilihan pemakai');
});

test('banding: penjajaran waktu, perubahan relatif, dan statistik', () => {
    const rows = [0, 1, 2, 3, 4].map((i) => ({ t: i * 60000, c: 10 + i })), other = [{ t: 60000, c: 5 }, { t: 180000, c: 6 }, { t: 999999, c: 9 }];
    assert.deepEqual(alignCloses(rows, other), [null, 5, null, 6, null]);
    const ch = cmpChange([100, 110, 121], [50, 50, 55], 0, 2);
    assert.ok(Math.abs(ch.a - 0.21) < 1e-12 && Math.abs(ch.b - 0.10) < 1e-12 && Math.abs(ch.rel - 0.1) < 1e-12);
    assert.equal(cmpChange([100, 110], [null, 50], 0, 1), null);
    assert.equal(cmpStats([1, 2, 3], [1, 2, 3]), null);                       // kurang dari 30 pasang
    const b = [], a = []; let pb = 100, pa = 100; for (let i = 0; i < 80; i++) { const r = (i % 3 - 1) * 0.01; pb *= 1 + r; pa *= 1 + 2 * r; b.push(pb); a.push(pa); }
    const st = cmpStats(a, b);
    assert.ok(st.corr > 0.99 && Math.abs(st.beta - 2) < 0.1 && Math.abs(st.volRatio - 2) < 0.1, JSON.stringify(st));
});
