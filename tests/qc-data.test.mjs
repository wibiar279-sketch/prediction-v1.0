// Robot QC data (tools/qc): kerusakan ditanam satu per satu ke data yang sehat, dan robotnya harus menemukan persis yang itu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forPage } from '../build.mjs';
import { QC, periksa, terburuk, tulis } from '../tools/qc/periksa.mjs';
import { walk } from './fixtures/market.mjs';

const LAST = 20810, HARI = Array.from({ length: 180 }, (_, i) => LAST - 179 + i).filter((x) => (x + 3) % 7 < 5), W0 = 1930, N = Math.floor((LAST + 3) / 7) - W0 + 1;
function seri(code, seed, o = {}) {
    const c = walk(seed, N, { start: 100, sd: 0.02 }), last = c[N - 1], d = HARI.map((_, i) => +(last * (1 + 0.004 * Math.sin(i))).toPrecision(6)); d[d.length - 1] = last;
    return { code, name: code, sector: 'Uji', w0: W0, c, last, lastDay: LAST, hi52: Math.max(...c.slice(-52)), lo52: Math.min(...c.slice(-52)), mdv: 1e9, div: [], split: [], flags: [], pk: [LAST - 40, Math.max(...c) * 1.01], ye: { y0: 2025, c: [last * 0.9, last] }, d: { t0: HARI[0], t1: LAST, t: HARI.map((x) => x - HARI[0]), c: d, v: d.map(() => 1000) }, ...o };
}
const pasar = (id, short, currency, idr, o = {}) => ({ v: 1, market: id, short, name: short, currency, ...(idr ? { idr } : {}), lastDay: LAST, fetchedAt: '2026-12-23T23:00:00.000Z', bench: { ...seri('IDX', 9), code: undefined, symbol: '^' + id, name: 'Indeks ' + short }, stocks: [1, 2, 3, 4, 5].map((k) => seri('S' + k, k + id.length * 10)), failed: [], ...o });
// Data sehat: dua pasar, laporan keuangan, dan halaman yang dibuat dari data yang sama.
function sehat(ubah = () => {}) {
    const list = [pasar('idx', 'IDX', 'IDR'), pasar('usa', 'USA', 'USD', { rate: 18000, day: LAST - 1 }), pasar('deu', 'Jerman', 'EUR', { rate: 19300, day: LAST - 1 })];
    const fy = ['2024-12-31', '2025-12-31'].map((d) => ({ d, ni: 10, eq: 100, sh: 50 })), laporan = () => ({ v: 3, fetchedAt: '2026-12-18T12:00:00Z', fx: { USD: { rate: 0.9335, day: LAST - 4 } }, stocks: Object.fromEntries([1, 2, 3, 4, 5].map((k) => ['S' + k, { fy: structuredClone(fy) }])) });
    const b = { list, fund: { idx: laporan(), usa: { ...laporan(), fx: {} }, deu: laporan() }, notes: { idx: { updatedAt: '2026-12-22T01:00:00Z', stocks: { S1: { report: { berita: [{ url: 'https://contoh.test/1' }] } } } } }, profil: Object.fromEntries(list.map((d) => [d.market, { tickers: d.stocks.map((s) => ({ code: s.code })) }])), files: [['data/idx.json', '{}']] };
    const cetak = () => ({ 'saham.html': b.list.map((d) => `<script type="application/json" data-market="${d.market}" data-short="x">${JSON.stringify(forPage(d))}</script>`).join('\n') });
    const pages = ubah(b, cetak); b.pages = pages || cetak(); return b;
}
const cari = (b, today = LAST + 1) => { const q = periksa(b, today); return Object.fromEntries(q.map((x) => [x.id, x])); }, buruk = (q) => Object.values(q).filter((x) => x.tingkat !== 'lulus').map((x) => x.id);

test('data yang sehat lulus semua pemeriksaan', () => {
    const q = cari(sehat()); assert.deepEqual(buruk(q), [], JSON.stringify(Object.values(q).filter((x) => x.tingkat !== 'lulus')));
});

const KASUS = [
    ['pasar berhenti lebih dari sepuluh hari', 'umur', 'gagal', (b) => { const d = b.list[2]; d.lastDay -= 14; for (const s of [d.bench, ...d.stocks]) { s.c = s.c.slice(0, -2); s.last = s.c[s.c.length - 1]; s.d.t1 -= 14; if (!s.bench && s.lastDay) s.lastDay -= 14; s.ye.c[1] = s.last; s.hi52 = Infinity; s.lo52 = 0; s.pk[1] = Infinity; const k = s.d.t.findIndex((t) => s.d.t0 + t > d.lastDay); s.d.t = s.d.t.slice(0, k); s.d.c = s.d.c.slice(0, k); s.d.c[k - 1] = s.last; } }],
    ['indeks membeku', 'indeks', 'gagal', (b) => { const d = b.list[0], s = d.bench; d.lastDay -= 1; s.d.t = s.d.t.slice(0, -1); s.d.c = s.d.c.slice(0, -1); s.d.c[s.d.c.length - 1] = s.last; s.d.t1 -= 1; }],
    ['hari kosong pada satu saham', 'lubang', 'awas', (b) => { const s = b.list[1].stocks[2]; s.d.t.splice(-4, 1); s.d.c.splice(-4, 1); }],
    ['hari kosong pada seluruh pasar', 'lubang', 'awas', (b) => { for (const s of [b.list[1].bench, ...b.list[1].stocks]) { s.g = [LAST - 1]; s.d.t.splice(-2, 1); s.d.c.splice(-2, 1); } }],
    ['hari kosong pada hampir semua seri, tanpa catatan lubang', 'lubang', 'awas', (b) => { for (const s of b.list[1].stocks.slice(0, 2).concat(b.list[1].bench)) { s.d.t.splice(-2, 1); s.d.c.splice(-2, 1); } }],
    ['saham hilang dari daftar', 'lengkap', 'gagal', (b) => { b.list[0].stocks.splice(1, 2); }],
    ['saham memakai data lama', 'lengkap', 'awas', (b) => { b.list[0].failed = [{ code: 'S2', error: 'HTTP 429', lama: LAST - 1 }]; }],
    ['harga nol', 'bentuk', 'gagal', (b) => { b.list[0].stocks[0].c[100] = 0; }, ['lompat']],
    ['harga terakhir tidak cocok dengan deretnya', 'bentuk', 'gagal', (b) => { b.list[0].stocks[0].last *= 1.05; }],
    ['harga beku di riwayat', 'datar', 'awas', (b) => { b.list[0].stocks[0].c.fill(b.list[0].stocks[0].c[200], 200, 230); }],
    ['lompatan tanpa tanda', 'lompat', 'gagal', (b) => { const s = b.list[0].stocks[0]; for (let i = 0; i < 300; i++) s.c[i] /= 4; }],
    ['gerak sehari yang besar', 'gerak', 'catatan', (b) => { const s = b.list[0].stocks[0]; s.d.c[s.d.c.length - 3] *= 1.6; }],
    // Kejadian sungguhan 23 Des 2026: kurs euro 3,1% di bawah kurs silangnya.
    ['kurs yang tidak cocok dengan kurs dolarnya', 'kurs', 'awas', (b) => { b.list[2].idr.rate = 18690; }],
    ['ekuitas anjlok padahal untung', 'laporan', 'awas', (b) => { b.fund.idx.stocks.S1.fy[1].eq = 12; }],
    ['jumlah saham melompat tanpa split', 'laporan', 'catatan', (b) => { b.fund.idx.stocks.S1.fy[1].sh = 190; }],
    ['laporan keuangan tua', 'laporan', 'awas', (b) => { b.fund.deu.fetchedAt = '2026-11-20T00:00:00Z'; }],
    ['catatan agen tanpa sumber', 'agen', 'gagal', (b) => { b.notes.idx.stocks.S1.report.rumor = [{ isi: 'katanya' }]; }],
    ['halaman tidak cocok dengan data', 'halaman', 'gagal', (b, cetak) => { const p = cetak(); b.list[1].stocks[0].last *= 1.0001; return p; }],
    ['kunci terselip', 'rahasia', 'gagal', (b) => { b.files.push(['data/agent/idx.json', '"sk-ant-' + 'a'.repeat(40) + '"']); }],
];
for (const [nama, id, tingkat, rusak, ikut = []] of KASUS) test(`ditemukan: ${nama}`, () => {
    const q = cari(sehat(rusak)); assert.equal(q[id].tingkat, tingkat, JSON.stringify(q[id])); assert.ok(q[id].daftar.length); assert.deepEqual(buruk(q), [id, ...ikut], 'pemeriksaan lain ikut berbunyi');
});

test('hanya rahasia dan halaman yang salah yang menahan penyimpanan, dan rahasianya tidak ikut tertulis', () => {
    const henti = KASUS.filter(([, id,, rusak]) => cari(sehat(rusak))[id].henti).map(([, id]) => id); assert.deepEqual(henti, ['halaman', 'rahasia']);
    const b = sehat(KASUS[KASUS.length - 1][3]); assert.doesNotMatch(tulis(periksa(b, LAST + 1), b.list, 'x'), /sk-ant-a/);
});
test('umur: libur panjang satu bursa bukan kegagalan, tetapi semua pasar berhenti iya', () => {
    assert.equal(cari(sehat(), LAST + QC.UMUR).umur.tingkat, 'lulus'); assert.equal(cari(sehat(), LAST + QC.UMUR + 1).umur.tingkat, 'gagal');
    const satu = sehat((b) => { b.list[0].lastDay = LAST - 8; }); assert.equal(cari(satu).umur.tingkat, 'awas');
});
test('laporannya tidak memuat jam pemeriksaan: data yang sama menghasilkan berkas yang sama', () => {
    const b = sehat(), a = tulis(periksa(b, LAST + 1), b.list, '2026-12-23 23:00'); assert.equal(a, tulis(periksa(b, LAST + 1), b.list, '2026-12-23 23:00')); assert.match(a, /\*\*14 lulus, 0 catatan, 0 awas, 0 gagal\.\*\*/);
    assert.equal(terburuk(['lulus', 'awas', 'catatan']), 'awas');
});
