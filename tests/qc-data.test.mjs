// Robot QC data (tools/qc): kerusakan ditanam satu per satu ke data yang sehat, dan robotnya harus menemukan persis yang itu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { forPage, withFund } from '../build.mjs';
import { QC, kurs, periksa, terburuk, tulis } from '../tools/qc/periksa.mjs';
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
    const buku = (s) => ['2024-12-31', '2025-12-31'].map((d) => ({ d, ni: s.last * 50 / 15, eq: s.last * 30, sh: 50 })), laporan = (m) => ({ v: 3, market: list[m].market, fetchedAt: '2026-12-18T12:00:00Z', fx: { USD: { rate: 0.9335, day: LAST - 4 } }, stocks: Object.fromEntries(list[m].stocks.map((s) => [s.code, { cur: ['IDR', 'USD', 'EUR'][m], fy: buku(s) }])) });
    const b = { list, fund: { idx: { ...laporan(0), base: 'IDR' }, usa: { ...laporan(1), base: 'USD', fx: {} }, deu: { ...laporan(2), base: 'EUR' } }, notes: { idx: { updatedAt: '2026-12-22T01:00:00Z', stocks: { S1: { report: { berita: [{ url: 'https://contoh.test/1' }] } } } } }, profil: Object.fromEntries(list.map((d) => [d.market, { short: d.short, tickers: d.stocks.map((s) => ({ code: s.code })) }])), files: [['data/idx.json', '{}']] };
    const cetak = () => ({ 'saham.html': b.list.map((d) => `<script type="application/json" data-market="${d.market}" data-short="x">${JSON.stringify(forPage(withFund(d, b.fund[d.market])))}</script>`).join('\n') });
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
    ['berkas data satu pasar lenyap', 'lengkap', 'gagal', (b) => { b.list.splice(2, 1); }],
    ['saham memakai data lama', 'lengkap', 'awas', (b) => { b.list[0].failed = [{ code: 'S2', error: 'HTTP 429', lama: LAST - 1 }]; }],
    ['harga nol', 'bentuk', 'gagal', (b) => { b.list[0].stocks[0].c[100] = 0; }, ['lompat']],
    ['harga terakhir tidak cocok dengan deretnya', 'bentuk', 'gagal', (b) => { b.list[0].stocks[0].last *= 1.05; }],
    ['teknikal yang tidak cocok dengan deret hariannya', 'bentuk', 'gagal', (b) => { const s = b.list[0].stocks[0]; s.tk = { r21: 0.5, r63: null, rsi: 55, ma20: s.last }; }],
    ['RSI di luar 0 sampai 100', 'bentuk', 'gagal', (b) => { b.list[0].stocks[0].tk = { r21: null, r63: null, rsi: 140, ma20: 1 }; }],
    ['harga beku di riwayat', 'datar', 'awas', (b) => { b.list[0].stocks[0].c.fill(b.list[0].stocks[0].c[200], 200, 230); }],
    ['lompatan tanpa tanda', 'lompat', 'gagal', (b) => { const s = b.list[0].stocks[0]; for (let i = 0; i < 300; i++) s.c[i] /= 4; }],
    ['gerak sehari yang besar', 'gerak', 'catatan', (b) => { const s = b.list[0].stocks[0]; s.d.c[s.d.c.length - 3] *= 1.6; }],
    // Kejadian sungguhan 23 Des 2026: kurs euro 3,1% di bawah kurs silangnya.
    ['kurs yang tidak cocok dengan kurs dolarnya', 'kurs', 'awas', (b) => { b.list[2].idr.rate = 18690; }],
    ['ekuitas anjlok padahal untung', 'laporan', 'awas', (b) => { b.fund.idx.stocks.S1.fy[1].eq *= 0.12; }],
    ['jumlah saham melompat tanpa split', 'laporan', 'catatan', (b) => { b.fund.idx.stocks.S1.fy[1].sh = 190; }],
    ['jumlah saham melompat setahun sebelumnya dan salahnya menetap', 'laporan', 'catatan', (b) => { const r = b.fund.idx.stocks.S1; r.fy.unshift({ ...r.fy[0], d: '2023-12-31', sh: 20 }); }],
    ['laporan keuangan hanya untuk sebagian kecil saham', 'laporan', 'awas', (b) => { delete b.fund.idx.stocks.S1; delete b.fund.idx.stocks.S2; }],
    ['laba seluruh pasar tertulis dalam satuan yang salah', 'laporan', 'awas', (b) => { for (const r of Object.values(b.fund.idx.stocks)) for (const y of r.fy) y.ni /= 10; }],
    ['laporan keuangan tua', 'laporan', 'awas', (b) => { b.fund.deu.fetchedAt = '2026-11-20T00:00:00Z'; }],
    ['catatan agen tanpa sumber', 'agen', 'gagal', (b) => { b.notes.idx.stocks.S1.report.rumor = [{ isi: 'katanya' }]; }],
    ['halaman tidak cocok dengan data', 'halaman', 'gagal', (b, cetak) => { const p = cetak(); b.list[1].stocks[0].last *= 1.0001; return p; }],
    ['riwayat di halaman berbeda, harga terakhirnya sama', 'halaman', 'gagal', (b, cetak) => { const p = cetak(); b.list[1].stocks[0].c[5] *= 1.01; return p; }],
    ['laporan keuangan tidak ikut tertanam di halaman', 'halaman', 'gagal', (b) => { const f = b.fund; return { 'saham.html': b.list.map((d) => `<script type="application/json" data-market="${d.market}">${JSON.stringify(forPage(d.market === 'usa' ? d : withFund(d, f[d.market])))}</script>`).join('') }; }],
    ['dividen yang melompat lewat pembagian lebih banyak', 'dividen', 'catatan', (b) => { b.list[0].stocks[0].div = [[LAST - 900, 1], [LAST - 535, 1], [LAST - 330, 2], [LAST - 170, 2]]; }],
    ['kunci terselip', 'rahasia', 'gagal', (b) => { b.files.push(['data/agent/idx.json', '"sk-ant-' + 'a'.repeat(40) + '"']); }],
];
for (const [nama, id, tingkat, rusak, ikut = []] of KASUS) test(`ditemukan: ${nama}`, () => {
    const q = cari(sehat(rusak)); assert.equal(q[id].tingkat, tingkat, JSON.stringify(q[id])); assert.ok(q[id].daftar.length); assert.deepEqual(buruk(q), [id, ...ikut], 'pemeriksaan lain ikut berbunyi');
});

test('hanya rahasia dan halaman yang salah yang menahan penyimpanan, dan rahasianya tidak ikut tertulis', () => {
    const henti = KASUS.filter(([, id,, rusak]) => cari(sehat(rusak))[id].henti).map(([, id]) => id); assert.deepEqual([...new Set(henti)], ['halaman', 'rahasia']); assert.equal(henti.length, KASUS.filter(([, id]) => id === 'halaman' || id === 'rahasia').length);
    const b = sehat(KASUS[KASUS.length - 1][3]); assert.doesNotMatch(tulis(periksa(b, LAST + 1), b.list, 'x'), /sk-ant-a/);
});
test('umur: libur panjang satu bursa bukan kegagalan, tetapi semua pasar berhenti iya', () => {
    assert.equal(cari(sehat(), LAST + QC.UMUR).umur.tingkat, 'lulus'); assert.equal(cari(sehat(), LAST + QC.UMUR + 1).umur.tingkat, 'gagal');
    const satu = (n) => cari(sehat((b) => { b.list[0].lastDay = LAST - n; }), LAST).umur.tingkat; assert.deepEqual([satu(QC.UMUR), satu(8), satu(QC.UMUR_MAKS), satu(QC.UMUR_MAKS + 1)], ['lulus', 'awas', 'awas', 'gagal']);
});
// 22 Des 2026: tidak satu saham AS pun punya hari itu, jadi dari dalam pasarnya sendiri tidak terlihat apa-apa.
test('hari yang hilang dari seluruh satu pasar terlihat dari pasar lain; pada kripto itu selalu janggal', () => {
    const buang = (d, x) => { for (const s of [d.bench, ...d.stocks]) { const i = s.d.t.indexOf(x - s.d.t0); s.d.t.splice(i, 1); s.d.c.splice(i, 1); s.d.v.splice(i, 1); } }, tambah = (b) => { for (const [id, short] of [['can', 'Kanada'], ['aus', 'Australia']]) { b.list.push(pasar(id, short, 'IDR')); } };
    const x = LAST - 1, q = (f) => { const b = sehat(); tambah(b); f(b); return periksa({ ...b, profil: {} }, LAST + 1).find((r) => r.id === 'lubang'); };
    assert.equal(q(() => {}).tingkat, 'lulus');
    const satu = q((b) => buang(b.list[1], x)); assert.equal(satu.tingkat, 'catatan'); assert.equal(satu.daftar.length, 1); assert.match(satu.daftar[0], /^USA, .*4 dari 4 pasar lain buka; libur bursa, atau hilang/);
    assert.equal(q((b) => b.list.forEach((d) => buang(d, x))).tingkat, 'lulus', 'semua libur');
    const k = q((b) => { b.list[4].kind = 'kripto'; }); assert.equal(k.tingkat, 'awas'); assert.match(k.daftar[0], /kripto tidak pernah libur/);
});
test('kurs: selisih yang wajar melebar bila tanggal kursnya berbeda', () => {
    const at = (gap, beda) => kurs([pasar('usa', 'USA', 'USD', { rate: 18000, day: LAST }), pasar('deu', 'Jerman', 'EUR', { rate: 18000 / 0.9 * (1 + gap), day: LAST })], { deu: { fx: { USD: { rate: 0.9, day: LAST - beda } } } }, LAST + 1).tingkat;
    assert.deepEqual([at(0.011, 0), at(0.013, 0), at(0.02, 4), at(0.031, 4)], ['lulus', 'awas', 'lulus', 'awas']);
});
test('laporannya tidak memuat jam pemeriksaan: data yang sama menghasilkan berkas yang sama', () => {
    const b = sehat(), a = tulis(periksa(b, LAST + 1), b.list, '2026-12-23 23:00'); assert.equal(a, tulis(periksa(b, LAST + 1), b.list, '2026-12-23 23:00')); assert.match(a, /\*\*14 lulus, 0 catatan, 0 awas, 0 gagal\.\*\*/);
    assert.equal(terburuk(['lulus', 'awas', 'catatan']), 'awas');
});
