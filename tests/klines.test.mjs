import test from 'node:test';
import assert from 'node:assert/strict';
import { klineFeed, klineStream, mergeRows, tfOf } from '../src/js/data/klines.js';
import { pcLegend, pcLook } from '../src/js/ui/prochart.js';

const MIN = 60000, JAM = 60 * MIN;
// Bursa tiruan: candle ke-i dibuka di T0 + i × ms. `now` menentukan candle berjalan; volumenya tumbuh menurut bagian waktu yang sudah lewat.
const T0 = Date.UTC(2026, 11, 1);
function bursa(ms) {
    const B = { now: T0, minta: [], gagal: false };
    B.candle = (i, at = B.now) => { const t = T0 + i * ms, p = Math.min(1, Math.max(0, (at - t) / ms)), c = 100 + i + p; return { t, o: 100 + i, h: c, l: 100 + i, c, v: 1000 * p }; };
    B.idx = (at = B.now) => Math.floor((at - T0) / ms);
    B.rest = (n) => { const z = B.idx(), out = []; for (let i = Math.max(0, z - n + 1); i <= z; i++) out.push(B.candle(i)); return out; };
    B.load = async (sym, tf, n) => { B.minta.push(n); if (B.gagal) throw new Error('putus'); return B.rest(n); };
    B.stream = (sym, tf, onKline, onState) => { B.kirim = () => onKline(B.candle(B.idx())); B.ke = onState; B.tutup = 0; return { close() { B.tutup++; } }; };
    return B;
}
const tunggu = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });
// Tiap candle yang sudah tutup harus penuh (volume 1000), berurutan, dan tidak ada waktu buka yang terlewat
function utuh(rows, ms) {
    rows.forEach((k, i) => { if (i) assert.equal(k.t - rows[i - 1].t, ms, 'lubang di candle ' + i); if (i < rows.length - 1) assert.equal(k.v, 1000, 'candle ' + i + ' membeku'); });
}
async function siap(tf, n, max = 1500) {
    const ms = tfOf(tf).ms, B = bursa(ms); B.now = T0 + n * ms + ms * 0.3;
    const rows = B.rest(n), ubah = [], dep = { load: B.load, stream: B.stream, now: () => B.now, jeda: 20 };
    const buka = () => klineFeed('BTC', tf, rows, max, (r) => ubah.push(r), () => {}, dep);
    return { B, rows, ubah, buka, ms };
}

for (const [nama, jeda] of [['40 menit', 40 * MIN], ['2 jam', 2 * JAM], ['9 hari', 9 * 24 * JAM]]) test('grafik 1 jam yang dijeda ' + nama + ' tersambung lagi tanpa lubang dan tanpa candle beku', async () => {
    const { B, rows, ubah, buka, ms } = await siap('1h', 200);
    let f = buka(); B.ke('sambung'); B.ke('langsung'); await tunggu(); B.kirim(); f.close();
    B.now += jeda; ubah.length = 0;
    f = buka(); B.ke('sambung'); B.ke('langsung');
    B.kirim(); assert.equal(ubah.length, 0, 'candle langsung ditahan sampai tambalan masuk');
    await tunggu(); utuh(rows, ms);
    assert.equal(rows[rows.length - 1].t, B.candle(B.idx()).t);
    assert.equal(ubah.reduce((a, r) => a + r.baru, 0), B.idx() - 200); f.close();
});
test('grafik 1 menit yang terputus 10 menit lalu tersambung lagi ditambal, juga bila putusnya berulang', async () => {
    const { B, rows, buka, ms } = await siap('1m', 120), f = buka(); B.ke('langsung'); await tunggu(); B.kirim();
    for (let k = 0; k < 3; k++) { B.ke('putus'); B.now += 10 * MIN; B.ke('sambung'); B.ke('langsung'); B.kirim(); await tunggu(); utuh(rows, ms); }
    assert.equal(rows.length, 120 + 30); assert.equal(B.minta[B.minta.length - 1], 13); f.close();
    const n = B.minta.length; B.now += JAM; B.kirim(); assert.equal(B.minta.length, n); assert.equal(rows.length, 150, 'sesudah ditutup tidak ada yang berubah');
});
test('jalur berkala (tanpa WebSocket) ditambal sekali saat mulai, dan lagi sesudah sempat putus', async () => {
    const { B, rows, buka, ms } = await siap('1m', 60), f = buka();
    B.ke('berkala'); B.kirim(); await tunggu(); B.ke('berkala'); B.kirim(); await tunggu(); assert.equal(B.minta.length, 1);
    B.ke('putus'); B.now += 7 * MIN; B.ke('berkala'); B.kirim(); await tunggu(); assert.equal(B.minta.length, 2); utuh(rows, ms); f.close();
});
test('tambalan yang gagal: candle langsung tetap tampil, lalu lubangnya diisi begitu REST pulih', async () => {
    const { B, rows, buka, ms } = await siap('1m', 60), f = buka(); B.gagal = true; B.now += 5 * MIN;
    B.ke('langsung'); B.kirim(); await tunggu();
    assert.equal(rows[rows.length - 1].t, B.candle(B.idx()).t); assert.throws(() => utuh(rows, ms));
    B.now += MIN; B.gagal = false; B.kirim(); await tunggu(60); utuh(rows, ms); f.close();
});
test('lubang yang muncul di tengah aliran, dan jam perangkat yang terlambat, juga ditambal', async () => {
    const { B, rows, buka, ms } = await siap('1m', 60), f = buka(); B.ke('langsung'); await tunggu();
    B.now += 4 * MIN; B.kirim(); await tunggu(60); utuh(rows, ms); f.close();
    const g = klineFeed('BTC', '1m', rows, 1500, () => {}, () => {}, { load: B.load, stream: B.stream, now: () => B.now - 3 * JAM, jeda: 20 });
    B.now += 30 * MIN; B.minta.length = 0; B.ke('langsung'); await tunggu(5); utuh(rows, ms); assert.deepEqual(B.minta, [3, 1000]); g.close();
});
test('jeda yang lebih panjang dari 1.000 candle: bagian lama dibuang, bukan disambung dengan lubang', async () => {
    const { B, rows, ubah, buka, ms } = await siap('1s', 300), f = buka(); B.now += 40 * MIN; B.ke('langsung'); await tunggu();
    utuh(rows, ms); assert.equal(rows.length, 1000); assert.equal(ubah[0].ganti, true); f.close();
});
test('candle yang sudah tutup dan datang belakangan menimpa angka yang beku, tanpa menambah candle', async () => {
    const { B, rows, ubah, buka, ms } = await siap('1s', 60), kirim = []; const dep = { load: B.load, stream: (s, tf, k, st) => { kirim.push(k); B.ke = st; return { close() {} }; }, now: () => B.now, jeda: 20 };
    void buka; const f = klineFeed('BTC', '1s', rows, 1500, (r) => ubah.push(r), () => {}, dep); B.ke('berkala'); await tunggu();
    rows[rows.length - 2].v = 1; const n = rows.length, tutup = B.candle(B.idx() - 1); kirim[0](tutup); assert.equal(rows[n - 2].v, 1000); assert.equal(rows.length, n);
    kirim[0]({ ...tutup, t: rows[0].t - ms }); assert.equal(rows.length, n, 'candle sebelum awal deret diabaikan'); utuh(rows, ms); f.close();
});

// Jaringan tiruan untuk klineStream: WebSocket dan fetch dipasang di globalThis, jamnya jam palsu node:test.
test('jalur berkala mencoba WebSocket lagi: tiap 15 detik bila pernah tersambung, dan segera saat jaringan kembali', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: T0 });
    const socks = [], asal = { WebSocket: globalThis.WebSocket, fetch: globalThis.fetch, add: globalThis.addEventListener, rem: globalThis.removeEventListener }, dengar = {}, status = [], candle = [], limit = [];
    globalThis.WebSocket = class { constructor(u) { this.url = u; socks.push(this); } close() { this.closed = true; } };
    globalThis.fetch = async (u) => { const n = +new URL(u).searchParams.get('limit'); limit.push(n); const now = Date.now(), rows = Array.from({ length: n }, (_, i) => { const o = (Math.floor(now / 1000) - n + 1 + i) * 1000; return [o, '1', '2', '1', '1.5', '9']; }); return new Response(JSON.stringify(rows)); };
    globalThis.addEventListener = (k, f) => { dengar[k] = f; }; globalThis.removeEventListener = (k) => { delete dengar[k]; };
    const reda = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => { setImmediate(r); }); }, maju = async (ms) => { for (let x = 0; x < ms; x += 1000) { t.mock.timers.tick(1000); await reda(); } };
    try {
        const s = klineStream('BTC', '1s', (k) => candle.push(k), (x) => status.push(x)), akhir = () => socks[socks.length - 1];
        akhir().onopen(); assert.equal(status.at(-1), 'langsung');
        // Putus, dan semua alamat menolak: pindah ke jalur berkala.
        for (let i = 0; i < 40 && status.at(-1) !== 'berkala'; i++) { if (!akhir().closed && akhir().onclose) akhir().onclose(); await maju(1000); }
        assert.equal(status.at(-1), 'berkala'); assert.ok(limit[0] >= 4, 'tiap 2 detik pada candle 1 detik: minta lebih dari dua candle'); assert.ok(candle.length);
        const n = socks.length, st = status.length; await maju(16000); assert.ok(socks.length > n, 'mencoba lagi dalam 15 detik'); assert.ok(status.slice(st).every((x) => x === 'berkala'), 'percobaannya tidak mengubah status');
        akhir().onopen(); assert.equal(status.at(-1), 'langsung'); const k = limit.length; await maju(6000); assert.equal(limit.length, k, 'tersambung: berhenti bertanya berkala');
        const m = socks.length; dengar.online(); assert.equal(socks.length, m + 1, 'jaringan kembali: soket baru saat itu juga');
        s.close(); assert.equal(dengar.online, undefined); const z = socks.length; await maju(20000); assert.equal(socks.length, z, 'sesudah ditutup tidak ada yang dicoba');
    } finally { globalThis.WebSocket = asal.WebSocket; globalThis.fetch = asal.fetch; globalThis.addEventListener = asal.add; globalThis.removeEventListener = asal.rem; }
});
test('mergeRows: menimpa menurut waktu buka, menyisipkan yang hilang, dan tidak memundurkan candle yang lebih baru', () => {
    const k = (t, v, c = 1) => ({ t, o: 1, h: 2, l: 1, c, v }), arr = [k(1, 9), k(2, 9), k(3, 4), k(6, 5, 1.5)];
    assert.deepEqual(mergeRows(arr, [k(2, 9), k(3, 9), k(4, 9), k(5, 9), k(6, 3)], 10, 1), { baru: 0, ganti: false, ubah: true });
    assert.deepEqual(arr.map((x) => [x.t, x.v]), [[1, 9], [2, 9], [3, 9], [4, 9], [5, 9], [6, 5]]);
    assert.deepEqual(mergeRows(arr, [k(5, 9), k(6, 5, 1.5)], 10, 1), { baru: 0, ganti: false, ubah: false });
    assert.equal(mergeRows(arr, [k(6, 9), k(7, 9), k(8, 1)], 4, 1).baru, 2); assert.deepEqual(arr.map((x) => x.t), [5, 6, 7, 8]);
    assert.deepEqual(mergeRows(arr, [], 4, 1), { baru: 0, ganti: false, ubah: false });
});
test('keterangan grafik mengikuti bentuk yang digambar pada lebar candle itu', () => {
    assert.equal(pcLook('garis', 20), 'garis'); assert.equal(pcLook('candle', 1.5), 'garis'); assert.equal(pcLook('candle', 2.4), 'isi'); assert.equal(pcLook('candle', 4.2), 'isi'); assert.equal(pcLook('candle', 5.1), 'rongga'); assert.equal(pcLook('candle', 20), 'rongga');
    assert.match(pcLegend('rongga', true), /naik \(berongga\).*turun \(terisi\).*pita 90%/); assert.doesNotMatch(pcLegend('isi', false), /berongga|terisi|pita/);
    assert.match(pcLegend('isi', true), /naik \(hijau\).*turun \(merah\)/); assert.doesNotMatch(pcLegend('garis', false), /candle/);
});
