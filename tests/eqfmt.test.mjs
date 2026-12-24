// Tulisan di halaman saham dan riset kripto: tanggal, label sumbu, dan status "segar atau basi".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FRESH, axisMoney, dayStr, freshness, setWeek, wibDay, wibTime, wkStr } from '../src/js/ui/eqfmt.js';
import { JUMP } from '../src/js/domain/equity.js';
import { axisTicks } from '../src/js/ui/plot.js';
import { JUMP as FETCH_JUMP, weekOf } from '../tools/market/lib.mjs';

const day = (s) => Date.parse(s + 'T00:00:00Z') / 864e5;
const num = (t) => { const m = /^([\d.]+(?:,\d+)?)( M| jt| rb)?$/.exec(t); assert.ok(m, 'label tidak terbaca: ' + t); return Number(m[1].replaceAll('.', '').replace(',', '.')) * ({ ' M': 1e9, ' jt': 1e6, ' rb': 1e3 }[m[2]] || 1); };

test('waktu pengambilan ditulis menurut WIB: 18.04 UTC sudah tanggal berikutnya', () => {
    assert.equal(dayStr(wibDay('2026-12-23T18:04:46Z')), '24 Des 2026');
    assert.equal(wibTime('2026-12-23T18:04:46Z'), '01.04 WIB');
    assert.equal(dayStr(wibDay('2026-12-23T16:59:59Z')), '23 Des 2026');
    for (const bad of [null, undefined, '', 'bukan tanggal']) { assert.equal(wibDay(bad), null); assert.equal(wibTime(bad), ''); }
});

test('bulan sebuah minggu mengikuti hari penutupannya, dan tidak melewati hari data terakhir', () => {
    const w = weekOf(day('2026-11-30'));                 // Senin 30 Nov, tutup Jumat 4 Des
    setWeek(false, day('2026-12-23')); assert.equal(wkStr(w), 'Des 2026');
    setWeek(false, day('2026-11-30')); assert.equal(wkStr(w), 'Nov 2026');
    setWeek(true, day('2026-12-23')); assert.equal(wkStr(weekOf(day('2026-10-26'))), 'Nov 2026');   // kripto tutup Minggu 1 Nov
    setWeek(false, null); assert.equal(wkStr(weekOf(day('2026-10-26'))), 'Okt 2026');
});

test('label sumbu tidak pernah kembar dan tidak meleset lebih dari 1% dari nilai tandanya', () => {
    let n = 0;
    for (const f of [1, 11.7, 16300, 18379]) for (let e = -3; e < 6; e += 0.37) for (const span of [1.04, 1.15, 1.4, 2, 5, 30]) for (const log of [true, false]) {
        const lo = 10 ** e, ticks = axisTicks(lo * f, lo * span * f, log), txt = ticks.map(({ v, step }) => axisMoney(v, Number.isFinite(step) ? step : undefined));
        assert.equal(new Set(txt).size, txt.length, `kembar: ${txt.join(' | ')}`);
        if (ticks.length > 1) ticks.forEach(({ v }, i) => { if (v > 0.001) assert.ok(Math.abs(num(txt[i]) / v - 1) < 0.01, `${txt[i]} untuk ${v}`); });
        n += txt.length;
    }
    assert.ok(n > 1000);
});
test('grafik harga selalu punya beberapa tanda di sumbu tegak, juga bila rentangnya sempit', () => {
    for (const [lo, hi] of [[118, 182], [230, 331], [6100, 9000], [1.01, 1.4]]) assert.ok(axisTicks(lo, hi, true).length >= 3, `${lo}–${hi}`);
});

test('status data: libur bursa bukan data basi, dan tab yang dibiarkan terbuka tidak selamanya hijau', () => {
    const last = day('2026-12-23'), at = (d, fetched, kripto = false) => freshness({ today: day(d), lastDay: last, fetched, kripto });
    assert.equal(at('2026-12-24', '2026-12-23T18:03:00Z').key, 'segar');
    // Senin 28 Des siang: IDX libur 24 dan 25, pasar lain baru saja diambil.
    assert.equal(at('2026-12-28', '2026-12-25T23:40:00Z').key, 'libur');
    // Tidak ada pasar yang baru sama sekali: pembaruannya berhenti.
    assert.equal(at('2027-01-02', '2026-12-24T18:00:00Z').key, 'basi');
    // Pasar lain jalan terus tetapi pasar ini diam lebih lama daripada libur bursa mana pun.
    assert.equal(at('2027-01-05', '2027-01-04T18:00:00Z').key, 'basi');
    // Kripto tidak pernah libur.
    assert.equal(at('2026-12-25', '2026-12-25T01:00:00Z', true).key, 'segar');
    assert.equal(at('2026-12-26', '2026-12-26T01:00:00Z', true).key, 'basi');
    assert.equal(at('2027-01-05', null).key, 'basi');
    assert.ok(FRESH.KRIPTO < FRESH.AGE && FRESH.AGE < FRESH.HOLIDAY);
});
test('status data: "libur" butuh bukti, dan tab yang dibiarkan terbuka disebut perlu dimuat ulang, bukan pembaruannya mati', () => {
    const last = day('2026-12-23'), at = (d, fetched, o = {}) => freshness({ today: day(d), lastDay: last, fetched, kripto: false, ...o }).key;
    // Pengambilan terakhir empat hari lalu dan tidak satu pasar pun lebih maju: bukan libur.
    assert.equal(at('2026-12-28', '2026-12-24T01:00:00Z', { newest: last }), 'basi');
    assert.equal(at('2026-12-28', '2026-12-24T01:00:00Z', { newest: last + 1 }), 'libur', 'pasar lain sudah lebih maju');
    assert.equal(at('2026-12-28', '2026-12-27T01:00:00Z', { newest: last }), 'libur', 'baru kemarin diambil');
    // Halaman dibuka saat datanya masih baik, lalu tab-nya dibiarkan lima hari.
    assert.equal(at('2026-12-29', '2026-12-23T18:00:00Z', { newest: last, opened: day('2026-12-24') }), 'tab');
    assert.equal(at('2026-12-29', '2026-12-23T18:00:00Z', { newest: last, opened: day('2026-12-29') }), 'basi', 'baru dibuka dan datanya memang tua');
    assert.equal(at('2026-12-29', '2026-12-23T18:00:00Z', { newest: last, opened: null }), 'basi', 'berkas unduhan: memuat ulang tidak menolong');
    assert.equal(at('2026-12-27', '2026-12-24T10:00:00Z', { kripto: true, opened: day('2026-12-24') }), 'tab');
});

test('ambang lompatan yang tertulis di halaman sama dengan yang dipakai pengambil data', async () => {
    const kripto = JSON.parse(await readFile(new URL('../markets/kripto.json', import.meta.url), 'utf8'));
    assert.deepEqual(JUMP.saham, FETCH_JUMP); assert.deepEqual(JUMP.kripto, kripto.jump);
});
