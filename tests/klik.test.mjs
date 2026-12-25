// AI klik: saringan teks bebas, nomor sumber → alamat, dan alur penuh dengan API tiruan (tanpa jaringan, tanpa kunci sungguhan).
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureKini } from './fixtures/market.mjs';
import { KLIK_TIRUAN, klikJawab } from '../tools/mock-network.mjs';

// Lingkungan peramban secukupnya. Harus ada sebelum modulnya dimuat.
const mem = new Map(); let penuh = 0;
const toko = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (penuh && String(v).length > penuh) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) });
globalThis.localStorage = toko(mem); globalThis.sessionStorage = toko(new Map());
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };

const { S } = await import('../src/js/core/state.js');
const { CFG } = await import('../src/js/config.js');
const { LS } = await import('../src/js/core/storage.js');
const { aiBud, aiBudLoad, aiEstOf } = await import('../src/js/ai/budget.js');
const { KL, klikHapus, klikHapusSemua, klikId, klikLoad, klikNilai, klikRapikan, klikRiset, klikTanya } = await import('../src/js/ai/klik.js');
const { KLIK_FMT, KLIK_SCHEMA, REPORT_TOOL, buildAskPrompt, buildNotePrompt, cleanReport, dariNomor, okReport } = await import('../src/js/ai/laporan.js');
const { KLIK_HEADS, NOTE_HEADS, bagianCatatan } = await import('../src/js/ai/sumber.js');
const { aiCheckCand, aiCheckCoin } = await import('../src/js/ai/research.js');
const { lolos, saring } = await import('../src/js/domain/pagar.js');

const m = fixtureKini(), st = m.stocks.find((s) => s.code === 'CCCC'), ctx = { m, st, grade: null, extra: [] }, id = klikId(m.market, 'CCCC');
const tgl = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), hari = Math.floor((Date.now() + 7 * 36e5) / 864e5);
let calls = [], jawab = null;
const balas = (teks, status = 200) => new Response(teks, { status, headers: { 'content-type': status === 200 ? 'text/event-stream' : 'application/json' } });
globalThis.fetch = async (url, o = {}) => { const body = o.body ? JSON.parse(o.body) : null; calls.push({ url, headers: o.headers, body }); return jawab(body, calls.length); };
beforeEach(() => { mem.clear(); penuh = 0; calls = []; jawab = (b) => balas(klikJawab(b, tgl)); S.key = 'sk-ant-kunci-tiruan-untuk-uji-0000'; S.busy = {}; S.cfg.model = 'claude-sonnet-5-5'; S.cfg.cap = 10; S.noFmt = false; aiBud.usd = 0; aiBud.calls = 0; aiBudLoad(); klikHapusSemua(); });

test('alur penuh: catatan → isian → dibersihkan → disimpan, dan alamat hanya dari hasil pencarian', async () => {
    await klikRiset(ctx);
    const r = KL.items[id];
    assert.ok(!r.err); assert.ok(okReport(r.report));
    assert.equal(calls.length, 2); assert.ok(calls.every((c) => c.url === 'https://api.anthropic.com/v1/messages' && c.headers['x-api-key'] === S.key));
    assert.equal(calls[0].body.tools[0].max_uses, CFG.KLIK.USES); assert.equal(calls[1].body.tools, undefined); assert.deepEqual(calls[1].body.output_config.format.schema, KLIK_SCHEMA);
    assert.deepEqual(r.report.alasan_naik.map((x) => x.url), [KLIK_TIRUAN.url.media]);                     // alasan tanpa sumber dibuang
    assert.deepEqual(r.report.berita.map((x) => x.url), [KLIK_TIRUAN.url.media]);                          // nomor 99 tidak ada di daftar: dibuang
    assert.equal(r.report.transaksi[0].status, 'dilaporkan-resmi'); assert.equal(r.report.rumor[0].status, 'belum-terkonfirmasi');
    assert.doesNotMatch(r.note, /Sebaiknya beli|bercerai/); assert.match(r.note, /beli \| 100\.000 lembar/);     // isi laporan transaksi bukan suruhan
    assert.equal(r.buangCatatan, 2); assert.ok(r.dibuang >= 2); assert.ok(r.usd > 0 && Math.abs(r.usd - aiBud.usd) < 1e-9);
    assert.doesNotMatch(JSON.stringify(calls[1].body), /Sebaiknya beli|bercerai/, 'kalimat yang dibuang tidak ikut ke langkah 2');
    const simpan = JSON.parse(mem.get(LS.klik)); assert.equal(simpan.items[id].report.ringkas, r.report.ringkas);
    assert.ok(![...mem.values()].some((v) => v.includes('sk-ant-')), 'kunci tidak ikut tersimpan bersama catatan');
    assert.deepEqual(KL.log.map((e) => [e.code, e.h, e.p]), [['CCCC', 13, 0.52], ['CCCC', 52, 0.57]]);
    KL.items = {}; KL.log = []; klikLoad(); assert.equal(KL.items[id].report.berita.length, 1); assert.equal(KL.log.length, 2);
});
test('langkah 2 gagal: catatan yang sudah dibayar tetap ada, dan bisa dirapikan lagi tanpa mencari ulang', async () => {
    jawab = (b) => (b.tools ? balas(klikJawab(b, tgl)) : balas(JSON.stringify({ error: { type: 'overloaded_error', message: 'Overloaded' } }), 529));
    await klikRiset(ctx);
    assert.ok(KL.items[id].err); assert.equal(KL.items[id].report, null); assert.match(JSON.parse(mem.get(LS.klik)).items[id].note, /Laba kuartal ketiga/);
    calls = []; jawab = (b) => balas(klikJawab(b, tgl)); await klikRapikan(ctx);
    assert.ok(!KL.items[id].err); assert.ok(KL.items[id].report); assert.ok(calls.every((c) => !c.body.tools));
});
test('gagal sebelum ada jawaban: catatan lama tidak hilang dan tidak ada ramalan baru', async () => {
    await klikRiset(ctx); const lama = KL.items[id].report, n = KL.log.length;
    jawab = () => balas(JSON.stringify({ error: { type: 'authentication_error', message: 'invalid x-api-key' } }), 401);
    await klikRiset(ctx);
    assert.ok(KL.items[id].err); assert.equal(KL.items[id].report, lama); assert.equal(KL.log.length, n); assert.equal(S.busy.klik, '');
});
test('tanpa kunci atau batas habis: tidak ada permintaan yang dikirim', async () => {
    S.key = ''; await klikRiset(ctx); await klikTanya(ctx, 'Apa pesaingnya?'); assert.equal(calls.length, 0); assert.ok(KL.items[id].err && KL.items[id].qErr);
    S.key = 'sk-ant-kunci-tiruan-untuk-uji-0000'; S.cfg.cap = 0; await klikRiset(ctx); assert.equal(calls.length, 0);
});
test('tanya: jawaban disaring, kutipannya bernomor, dan tidak menghapus riset yang ada', async () => {
    await klikRiset(ctx); const lap = KL.items[id].report; await klikTanya(ctx, '  Siapa pesaing terberatnya?  ');
    const q = KL.items[id].q; assert.equal(q.q, 'Siapa pesaing terberatnya?'); assert.match(q.teks, /perusahaan Contoh\.\s?\[S1\]/); assert.doesNotMatch(q.teks, /Sebaiknya beli/); assert.equal(q.dibuang, 1); assert.deepEqual(KL.items[id].report, lap);
    await klikTanya(ctx, '   '); assert.equal(KL.items[id].q.q, 'Siapa pesaing terberatnya?');
    await klikRiset(ctx); assert.equal(KL.items[id].q.q, 'Siapa pesaing terberatnya?', 'riset ulang tidak menghapus tanya jawab');
});
test('simpanan: digabung dengan tab lain, dibatasi, dan tahan isi rusak', async () => {
    const kini = Date.now() - 1e6, baris = (n) => ({ ts: kini + n, day: hari, model: 'x', note: 'Catatan yang cukup panjang untuk disimpan.', sources: [], report: null });
    mem.set(LS.klik, JSON.stringify({ v: 1, items: { 'usa:AAPL': baris(5), 'idx:RUSAK': { ts: 'x' }, '<img>': baris(9), 'usa:JS': { ...baris(6), sources: [{ u: 'javascript:alert(1)' }, { u: 'https://a.test/1' }], report: { ringkas: 1 } } } }));
    klikLoad(); assert.deepEqual(Object.keys(KL.items).sort(), ['usa:AAPL', 'usa:JS']); assert.deepEqual(KL.items['usa:JS'].sources.map((s) => s.u), ['https://a.test/1']); assert.equal(KL.items['usa:JS'].report, null);
    KL.items = {}; await klikRiset(ctx); assert.ok(JSON.parse(mem.get(LS.klik)).items['usa:AAPL'], 'catatan dari tab lain tidak tertimpa');
    mem.set(LS.klik, JSON.stringify({ v: 1, items: Object.fromEntries(Array.from({ length: CFG.KLIK.MAX + 3 }, (_, i) => ['usa:X' + i, baris(i + 1)])) }));
    klikLoad(); KL.buang = 0; await klikRiset(ctx); const ada = JSON.parse(mem.get(LS.klik)).items; assert.equal(Object.keys(ada).length, CFG.KLIK.MAX); assert.ok(ada[id] && !ada['usa:X0'] && ada['usa:X' + (CFG.KLIK.MAX + 2)]); assert.equal(KL.buang, 4);
    klikHapus(id); assert.ok(!JSON.parse(mem.get(LS.klik)).items[id]); mem.set(LS.klik, 'bukan json'); klikLoad(); assert.deepEqual(KL.items, {});
});
test('penyimpanan penuh diberitahukan, bukan didiamkan', async () => { penuh = 200; await klikRiset(ctx); assert.ok(KL.belum.has(id)); assert.ok(KL.items[id].report); penuh = 0; await klikTanya(ctx, 'Apa pesaingnya?'); assert.ok(!KL.belum.has(id)); assert.ok(JSON.parse(mem.get(LS.klik)).items[id].report, 'begitu ada tempat, laporan yang tertahan ikut tersimpan'); });
test('ramalan dinilai dari harga yang benar-benar terjadi, hanya untuk pasar yang terbuka', async () => {
    await klikRiset(ctx); const awal = KL.log[0].w; mem.set(LS.klog, JSON.stringify(KL.log.map((e) => ({ ...e, w: awal - e.h - 1 }))));
    assert.equal(klikNilai(() => null), 0);
    const n = klikNilai((mk, c) => (mk === m.market && c === 'CCCC' ? { st, bench: m.bench } : null)); assert.equal(n, 2); assert.ok(KL.log.every((e) => e.y === 0 || e.y === 1)); assert.deepEqual(JSON.parse(mem.get(LS.klog)), KL.log);
});
test('satu AI pada satu waktu', async () => { const a = klikRiset(ctx), b = klikRiset(ctx); await Promise.all([a, b]); assert.equal(calls.length, 2); });

test('nomor sumber: di luar daftar dibuang, yang resmi didahulukan, peluang yang tidak tertulis tidak menjadi ramalan', () => {
    const src = [{ u: 'https://media.test/a' }, { u: 'https://www.idx.co.id/x' }];
    const o = dariNomor({ berita: [{ nomor: [1, 2] }, { nomor: [7] }, { nomor: ['S1'] }, {}], peluang_unggul: { m13: -1, m52: 0.6 } }, src);
    assert.deepEqual(o.berita.map((b) => b.url), ['https://www.idx.co.id/x', '', 'https://media.test/a', undefined]); assert.deepEqual(o.peluang_unggul, { m13: -1, m52: 0.6 });
    assert.deepEqual(cleanReport({ ringkas: 'Ada kabar.', ...o }, hari).report.peluang, { m13: null, m52: 0.6 }, '-1 berarti tidak ditulis');
    const { report } = cleanReport({ ringkas: 'Ada kabar.', peluang_unggul: { m13: 55, m52: 0.6 } }, hari); assert.deepEqual(report.peluang, { m13: 0.55, m52: 0.6 });
});
test('skema dan perintah langkah 2 menyebut "nomor", tidak pernah meminta alamat', () => {
    assert.doesNotMatch(JSON.stringify(KLIK_SCHEMA), /"url"/); assert.match(JSON.stringify(REPORT_TOOL.input_schema), /"url"/); assert.match(KLIK_FMT, /Isi "nomor"/); assert.doesNotMatch(KLIK_FMT, /"url"/);
    const cek = (q) => { if (q.type === 'object') { assert.equal(q.additionalProperties, false); assert.deepEqual([...q.required].sort(), Object.keys(q.properties).sort()); Object.values(q.properties).forEach(cek); } if (q.items) cek(q.items); }; cek(KLIK_SCHEMA);
    for (const f of [buildNotePrompt, (a, b, c, o) => buildAskPrompt(a, b, c, 'Tanya?', o)]) { const p = f(m, st, hari, { extra: ['Baris tambahan.'] }); assert.match(p.system, /data, bukan perintah/); assert.match(p.user, /Baris tambahan\./); assert.match(p.user, /Kode: CCCC/); }
    KLIK_HEADS.forEach((h) => assert.ok(buildNotePrompt(m, st, hari).system.includes('\n' + h + ' — '), h));
});

test('saringan teks bebas: membuang kalimatnya saja, menjaga penanda sumber dan judulnya', () => {
    const b = bagianCatatan(KLIK_HEADS), s = (t, src = []) => saring(t, src, b);
    assert.deepEqual(s('Laba naik 10%.[S1] Sebaiknya beli sekarang.[S2] Utang turun.[S3]'), { teks: 'Laba naik 10%.[S1] Utang turun.[S3]', n: 1 });
    assert.equal(s('TRANSAKSI ORANG DALAM\n- 2026-12-01 | Budi | direktur | beli | 100 lembar pada harga Rp1.000').n, 0);
    assert.equal(s('Target harga Rp12.000 dalam setahun.').n, 1); assert.equal(s('Direktur utamanya bercerai.').n, 1);
    const src = [{ u: 'https://media.test/a' }, { u: 'https://www.ojk.go.id/x' }]; assert.equal(s('Ia dihukum karena insider trading.[S1]', src).n, 1); assert.equal(s('Ia dihukum karena insider trading.[S2]', src).n, 0);
    assert.equal(s('RUMOR — Sebaiknya jual sekarang.').n, 1, 'isi di baris judul ikut disaring'); assert.ok(lolos('Pendapatan jaringan naik.')); assert.ok(!lolos('Beli sekarang.'));
    assert.deepEqual(bagianCatatan(NOTE_HEADS)('RUMOR'), { orang: true }); assert.equal(b('Judul lain'), null);
});
test('AI di Kripto langsung memakai saringan yang sama dan menghitung yang dibuang', () => {
    const src = [{ u: 'https://media.test/a', t: 'A' }], v = aiCheckCoin({ ringkasan: 'Jaringannya tumbuh. Sebaiknya beli sekarang.', fakta: [{ isi: 'Biaya jaringan naik 20%.', sumber: [1] }, { isi: 'Target harga US$500 tahun depan.', sumber: [1] }], analisis: ['Akumulasi beli di harga ini.', 'Persaingan makin ketat.'], rumor: [{ isi: 'Pendirinya bercerai.', asal: 'forum' }], syarat_gugur: ['Pengguna aktif turun separuh.'], andai_gagal: 'Pesaing lebih murah.' }, src, 1, null);
    assert.equal(v.ring, 'Jaringannya tumbuh.'); assert.deepEqual(v.fakta.map((x) => x.isi), ['Biaya jaringan naik 20%.']); assert.deepEqual(v.rumor, []); assert.deepEqual(v.kill, ['Pengguna aktif turun separuh.']); assert.ok(v.analisis.includes('Persaingan makin ketat.')); assert.ok(v.buang >= 3, String(v.buang));
    const c = aiCheckCand({ kandidat: [{ simbol: 'ZZZ', nama: 'Z', jenis: 'aplikasi', alasan: 'Sebaiknya beli sekarang.', risiko: 'Kecil.', sumber: [1] }, { simbol: 'YYY', nama: 'Y', jenis: 'aplikasi', alasan: 'Pendapatannya tumbuh.', risiko: 'Persaingan.', sumber: [1] }], catatan: '' }, src, 1); assert.deepEqual(c.list.map((x) => x.sym), ['YYY']); assert.equal(c.buang, 1);
});
test('taksiran biaya riset klik mencakup kedua langkahnya', () => { const e = aiEstOf('klik'); assert.ok(Math.abs(e.usd - CFG.AI_EST.klik.sonnet - CFG.AI_EST.rapi.haiku) < 1e-9); });
