// AI klik: ikatan untuk temuan pemeriksaan ulang 25 Des 2026 (docs/QC.md). Tiap uji di sini gagal pada kode sebelum perbaikannya.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fixtureKini } from './fixtures/market.mjs';
import { klikJawab, sseBody } from '../tools/mock-network.mjs';

const mem = new Map(), ses = new Map(), toko = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
globalThis.localStorage = toko(mem); globalThis.sessionStorage = toko(ses);
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: { dataset: {}, setAttribute() {} } };
const { S } = await import('../src/js/core/state.js'), { LS } = await import('../src/js/core/storage.js'), { CFG } = await import('../src/js/config.js'), { on } = await import('../src/js/core/bus.js');
const { miripKunciClaude, potong } = await import('../src/js/core/util.js'), { aiBudLoad, aiEstOf, golOf } = await import('../src/js/ai/budget.js');
const { cleanReport, dariNomor, forecastsOf } = await import('../src/js/ai/laporan.js'), { saringMakroLama } = await import('../src/js/ai/macro.js'), { aiCheckCoin, saringLama } = await import('../src/js/ai/research.js');
const { KL, klikHapusSemua, klikId, klikLoad, klikRiset } = await import('../src/js/ai/klik.js'), { tandaiKalimat } = await import('../src/js/domain/pagar.js');

const m = fixtureKini(), st = m.stocks.find((s) => s.code === 'CCCC'), ctx = { m, st, grade: null, extra: [] }, id = klikId(m.market, 'CCCC'), hari = Math.floor((Date.now() + 7 * 36e5) / 864e5), tgl = new Date(hari * 864e5).toISOString().slice(0, 10);
let calls = [], jawab = null;
const balas = (teks, status = 200) => new Response(teks, { status, headers: { 'content-type': status === 200 ? 'text/event-stream' : 'application/json' } });
globalThis.fetch = async (url, o = {}) => { calls.push(JSON.parse(o.body)); return jawab(calls[calls.length - 1], calls.length); };
beforeEach(() => { mem.clear(); ses.clear(); calls = []; jawab = (b) => balas(klikJawab(b, tgl)); S.key = 'sk-ant-kunci-tiruan-untuk-uji-0000'; S.busy = {}; S.cfg.model = 'claude-sonnet-5-5'; S.cfg.cap = 10; S.noFmt = false; S.aiSt = ''; aiBudLoad(); klikHapusSemua(); });

test('orang: tuduhan atau hal pribadi yang ditaruh di kolom nama atau jabatan ikut disaring', () => {
    const o = (x) => cleanReport({ ringkas: 'Ada kabar.', orang: [{ nama: 'Budi', peran: 'direktur', isi: 'Diangkat kembali oleh RUPS.', url: 'https://media.test/a', tanggal: tgl, jenis: 'fakta', ...x }] }, hari).report.orang.length;
    assert.equal(o({}), 1); assert.equal(o({ nama: 'Budi, terpidana insider trading' }), 0); assert.equal(o({ peran: 'direktur yang bercerai' }), 0); assert.equal(o({ isi: 'Sebaiknya beli sebelum ia diangkat.' }), 0);
});
test('yang ditulis model tetapi tidak masuk akal dibuang DAN disebut; yang memang tidak tertulis tidak dituduh', () => {
    const r = (x) => cleanReport({ ringkas: 'Ada kabar.', ...x }, hari).report.ditolak;
    assert.deepEqual(r({ skenario: [{ nama: 'naik', peluang: 0.9, isi: 'a' }, { nama: 'dasar', peluang: 0.9, isi: 'b' }, { nama: 'turun', peluang: 0.9, isi: 'c' }], peluang_unggul: { m13: 150, m52: 0.6 } }), ['skenario', 'm13']);
    assert.equal(r({ skenario: [], peluang_unggul: { m13: -1, m52: -1 } }), undefined);
});
test('nomor resmi tidak dipinjam dari baris yang hanya memuat sebagian nama pelakunya', () => {
    const src = [{ u: 'https://www.idx.co.id/x' }, { u: 'https://media.test/a' }], t = (siapa, note) => dariNomor({ transaksi_orang_dalam: [{ siapa, isi: 'Membeli.', nomor: [1] }] }, src, note).transaksi_orang_dalam[0].url;
    assert.equal(t('Budi Santoso', '- 2026-12-01 | Budi Santoso | direktur | beli [S1]'), 'https://www.idx.co.id/x'); assert.equal(t('Budi Santoso', '- 2026-12-01 | Budi Hartono | direktur | beli [S1]'), ''); assert.equal(t('PT Contoh Tbk', '- 2026-12-01 | PT Contoh | induk | beli [S1]'), 'https://www.idx.co.id/x');
});
test('ramalan tanpa harga awal tidak dicatat, dan catatan yang rusak tidak ikut rapor', () => {
    const rep = { peluang: { m13: 0.6, m52: null } }; assert.equal(forecastsOf('uji', st, rep, { w: 2900 }).length, 0); assert.deepEqual(forecastsOf('uji', st, rep, { w: 2900, rs: 1.1, rb: 1 }).map((e) => [e.w, e.rs, e.rb]), [[2900, 1.1, 1]]);
    const e = { market: 'uji', code: 'CCCC', w: 2900, h: 13, p: 0.5, x: null, y: null }; mem.set(LS.klog, JSON.stringify([e, { ...e, w: 1e12 }, { ...e, w: 2900.5 }, { ...e, p: 1 }, { ...e, h: 7 }, { ...e, y: 5 }, null])); klikLoad(); assert.deepEqual(KL.log, [e]);
});
test('minggu berjalan yang datanya belum ada: laporannya jadi, ramalannya tidak dicatat, dan sebabnya disimpan', async () => {
    const pendek = { ...st, c: st.c.slice(-1), w0: st.w0 + st.c.length - 1 }; await klikRiset({ ...ctx, st: pendek }); assert.ok(KL.items[id].report); assert.equal(KL.log.length, 0); assert.equal(KL.items[id].tak, 'awal'); klikLoad(); assert.equal(KL.items[id].tak, 'awal');
});
test('penanda sumber menempel di tiap kalimat potongan yang dikutip, bukan hanya kalimat terakhirnya', async () => {
    assert.equal(tandaiKalimat('Laba naik 10%. Utang turun. ', '[S1]'), 'Laba naik 10%.[S1] Utang turun.[S1] '); assert.equal(tandaiKalimat('TRANSAKSI ORANG DALAM\n- Laba naik.', '[S1]'), 'TRANSAKSI ORANG DALAM\n- Laba naik.[S1]'); assert.equal(tandaiKalimat('1. Laba naik.', '[S1]'), '1. Laba naik.[S1]');
    for (const x of ['3,75%', 'US$ 1,2 M', '1.250.000', 'DBS 51%', 'BBCA', '5']) assert.equal(tandaiKalimat(x + ' ', '[S1]'), x + '[S1] ', 'potongan angka atau kode tetap punya sumber'); assert.equal(tandaiKalimat(' \n', '[S1]'), ' \n');
    jawab = (b) => balas(b.tools ? sseBody([['cari'], ['hasil', [{ url: 'https://a.test/1', title: 'A' }]], ['teks', 'RINGKASAN\n'], ['teks', 'Laba naik 10% tahun ini. Utangnya turun separuh.', ['https://a.test/1']], ['teks', ' Kalimat ini pendapat model [ s 1 ][S[S1]1].']], { model: b.model, cari: 1 }) : klikJawab(b, tgl)); await klikRiset(ctx);
    const n = KL.items[id].note; assert.match(n, /tahun ini\.\[S1\] Utangnya turun separuh\.\[S1\]/); assert.match(n, /pendapat model\s*\./); assert.doesNotMatch(n.split('pendapat')[1], /S\s*1/i);
});
test('taksiran biaya: rata-rata nyata dipakai sesudah halaman dibuka lagi, dan tidak bocor ke golongan tarif lain', () => {
    assert.equal(golOf('claude-sonnet-5-5'), 'sonnet'); assert.notEqual(golOf('claude-haiku-4-5'), golOf('claude-haiku-5-5'));
    mem.set(LS.bud, JSON.stringify({ month: '2020-01', usd: 9, calls: 9, avg: { 'klik:sonnet': { n: 4, usd: 0.31 }, ['klik:' + golOf('claude-haiku-4-5')]: { n: 3, usd: 0.9 }, '<b>': { n: 1, usd: 1 } } })); aiBudLoad();
    assert.equal(aiEstOf('klik').n, 4); assert.ok(aiEstOf('klik').usd >= 0.31); S.cfg.model = 'claude-haiku-5-5'; assert.equal(aiEstOf('klik').n, 0); S.cfg.model = 'claude-haiku-4-5'; assert.equal(aiEstOf('klik').n, 3);
    aiBudLoad(); mem.delete(LS.bud); aiBudLoad(); S.cfg.model = 'claude-sonnet-4-6'; const lama = aiEstOf('klik').usd; S.cfg.model = 'claude-sonnet-5-5'; assert.ok(lama > aiEstOf('klik').usd, 'model lama yang tarifnya lebih mahal ditaksir sama');
    S.cfg.model = CFG.AI_MODEL;
});
test('simpanan lama di Kripto langsung: komentar, riset sebelumnya, dan fakta makro ikut disaring', () => {
    const v = () => ({ ring: 'Tumbuh. Sebaiknya beli sekarang.', fakta: [], analisis: [], rumor: [], tak: [], kill: [], gagal: '', sk: null }), a = saringLama({ kom: { ts: 1, v: { sikap: 'SETUJU', why: 'Datanya cukup. Jual semua.', poin: [{ judul: 'A', isi: 'Beli sekarang.' }, { judul: 'B', isi: 'Pasokannya bertambah.' }], lawan: ['Target harga US$500.'], cek: ['Cek jadwal unlock.'] } }, lama: { note: 'x', sources: [], v: v() } });
    assert.equal(a.kom.v.why, 'Datanya cukup.'); assert.deepEqual(a.kom.v.poin.map((p) => p.judul), ['B']); assert.deepEqual(a.kom.v.lawan, []); assert.deepEqual(a.kom.v.cek, ['Cek jadwal unlock.']); assert.equal(a.kom.v.saring, 3); assert.equal(a.lama.v.ring, 'Tumbuh.');
    const k = saringMakroLama({ note: 'fed_batas_atas | The Fed menahan suku bunga.\nSebaiknya beli sekarang.', sources: [], v: { ok: [{ k: 'fed_keputusan_terakhir', teks: 'The Fed menahan suku bunga.' }, { k: 'inflasi', teks: 'Beli sekarang.' }], tolak: [], miss: [] } });
    assert.doesNotMatch(k.note, /Sebaiknya/); assert.match(k.note, /menahan suku bunga/); assert.deepEqual(k.v.ok.map((x) => x.k), ['fed_keputusan_terakhir']); assert.equal(k.buang, 2); const s = JSON.stringify(k); assert.equal(JSON.stringify(saringMakroLama(k)), s);
});
test('riset koin: "fakta" yang sumbernya hanya forum turun menjadi rumor dengan asalnya', () => {
    const v = aiCheckCoin({ ringkasan: 'Jaringannya tumbuh.', fakta: [{ isi: 'Timnya menandatangani kontrak besar.', sumber: [1] }, { isi: 'Biaya naik 20%.', sumber: [2] }], analisis: [], rumor: [], syarat_gugur: [], andai_gagal: '' }, [{ u: 'https://www.reddit.com/r/x', t: 'R' }, { u: 'https://media.test/a', t: 'A' }], 2, null);
    assert.deepEqual(v.fakta.map((x) => x.isi), ['Biaya naik 20%.']); assert.equal(v.rumor.length, 1); assert.match(v.rumor[0].asal, /reddit/);
});
test('kunci Claude yang salah kotak dikenali, dan kunci yang diterima mengabari halaman', async () => {
    for (const k of ['sk-ant-api03-xxxx', ' "sk-ant-x', 'ANTHROPIC_API_KEY=sk-ant-api03-xxxx', 'sk-proj-xxxx']) assert.ok(miripKunciClaude(k), k); for (const k of ['CG-abcdefghijk', '', null, 'desk-ant']) assert.ok(!miripKunciClaude(k), String(k));
    let sah = 0; on('kunci:sah', () => { sah++; }); await klikRiset(ctx); assert.ok(sah >= 1); jawab = () => balas(JSON.stringify({ error: { type: 'x', message: 'invalid x-api-key' } }), 401); const n = sah; await klikRiset(ctx); assert.equal(sah, n, 'kunci yang ditolak tidak boleh dianggap sah');
});
test('memotong teks panjang tidak membelah satu huruf menjadi dua', () => { assert.ok(!/[\uD800-\uDBFF]$/.test(potong('a'.repeat(9) + '😀', 10))); assert.ok(potong('abc def ghi', 7).length <= 7); assert.equal(potong('abc', 7), 'abc'); });
test('nama pelaku dicocokkan per kata utuh, untuk sumber resmi maupun media; ejaan yang wajar berbeda tetap cocok', () => {
    const src = [{ u: 'https://www.idx.co.id/x' }, { u: 'https://media.test/a' }], t = (siapa, baris, n = 1) => dariNomor({ transaksi_orang_dalam: [{ siapa, isi: 'Membeli saham.', nomor: [n] }] }, src, `- 2026-12-22 | ${baris} | direktur | beli | Dilaporkan mereka kembali dari bursa, tidak jadi dibatalkan.[S${n}]`).transaksi_orang_dalam[0].url;
    for (const x of ['Eka', 'Ali', 'Ida', 'Adi', 'Ari', 'Tono', 'Li Bo']) for (const n of [1, 2]) assert.equal(t(x, x === 'Li Bo' ? 'Ali Bobby' : 'Budi Hartono', n), '', x);
    for (const [isian, catatan] of [['Bo Li', 'Li Bo'], ['Wu Xi', 'Wu, Xi'], ['Li Bo (李波)', 'Li Bo'], ['Bapak Budi Santoso', 'Budi Santoso'], ['Budi Santoso dan Ani Yudho', 'Budi Santoso & Ani Yudho'], ['Djony Bunarto Tjondro', 'Djony B. Tjondro'], ['Citadel Advisors LLC', 'Citadel Advisors'], ['José Muñoz', 'Jose Munoz'], ["Pat O’Brien", "Pat O'Brien"], ['Dr. Budi Santoso, S.E.', 'Budi Santoso'], ['李波', '李波']]) assert.equal(t(isian, catatan), src[0].u, isian);
});
test('beberapa sumber: yang resmi dulu, lalu media, forum paling akhir di urutan mana pun', () => {
    const src = [{ u: 'https://www.reddit.com/r/x' }, { u: 'https://media.test/a' }, { u: 'https://www.idx.co.id/x' }], u = (nomor) => dariNomor({ berita: [{ judul: 'Laba naik', isi: 'Laba naik.', nomor }] }, src).berita[0].url;
    assert.deepEqual([u([1, 2]), u([2, 1]), u([1, 2, 3]), u([1])], [src[1].u, src[1].u, src[2].u, src[0].u]);
    const o = dariNomor({ orang_penting: [{ nama: 'Budi', isi: 'Dituduh menggelapkan dana nasabah.', nomor: [2, 3] }] }, src, '- Laba naik.[S3]\n- Budi hadir di RUPS.[S2]'); assert.equal(o.orang_penting[0].url, src[1].u, 'tuduhan tidak meminjam nomor bursa dari baris lain');
});
test('fakta resmi dua kalimat di Kripto langsung tetap ada, dan simpanan yang rusak tidak mematikan halaman', async () => {
    const v = aiCheckCoin({ ringkasan: 'Ringkasan yang cukup panjang.', fakta: [{ isi: 'SEC mendakwa pendirinya melakukan manipulasi harga token. Ia membayar denda US$5 juta.', sumber: [1], tanggal: '2026-12-01' }] }, [{ u: 'https://www.sec.gov/x', t: 'SEC' }], 1, null); assert.equal(v.fakta.length, 1); assert.equal(v.buang, 0);
    const { loadState } = await import('../src/js/ui/actions.js'), { S } = await import('../src/js/core/state.js'), baik = { ...v, fakta: [], usul: { etf: null, unlock: null, accr: null, src: [] } }, a = (x) => ({ ts: 1, note: 'Catatan.', sources: [], v: null, lama: { ts: 1, sources: [], v: { ...baik, ...x } } });
    for (const x of [{ sk: [null] }, { sk: [{ k: 'lain', p: 50, t: '' }] }, { fakta: [null] }, { fakta: [{ isi: 'x', us: 'y' }] }, { rumor: [null] }, { tak: [null] }, { usul: { accr: 9, src: [] } }]) { mem.set(LS.ai, JSON.stringify({ SOL: a(x) })); delete S.ai.SOL; loadState(); assert.equal(S.ai.SOL.lama, null, JSON.stringify(x)); }
    mem.set(LS.ai, JSON.stringify({ SOL: a({}) })); delete S.ai.SOL; loadState(); assert.ok(S.ai.SOL.lama.v);
    const { okMakro } = await import('../src/js/ai/macro.js'), { okKom } = await import('../src/js/ai/research.js'), mk = (tolak) => ({ ts: 1, v: { ok: [], tolak, miss: [] } }), k = (asing) => ({ ts: 1, v: { sikap: 'SETUJU', poin: [{ judul: 'a', isi: 'b', ref: [], asing }], buang: [], lawan: [], cek: [] } });
    assert.deepEqual([okMakro(mk([])), okMakro(mk([null])), okKom(k([])), okKom(k(undefined)), okKom(k('teks'))], [true, false, true, true, false]);
});
