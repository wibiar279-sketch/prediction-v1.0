// AI di Kripto langsung: komentar dan riset lama disaring, simpanan antar tab tidak saling menimpa, pencarian yang gagal diberitahukan.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { klikJawab, sseBody } from '../tools/mock-network.mjs';

const mem = new Map(), toko = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
globalThis.localStorage = toko(mem); globalThis.sessionStorage = toko(new Map());
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, documentElement: { dataset: {}, setAttribute() {} } };
const { S } = await import('../src/js/core/state.js'), { LS } = await import('../src/js/core/storage.js'), { aiBudLoad } = await import('../src/js/ai/budget.js');
const { aiCheckCand, aiCheckCoin, aiFree, aiParseKom, aiResearch, saringLama } = await import('../src/js/ai/research.js'), { aiCheckMakro, aiMakro } = await import('../src/js/ai/macro.js');
const { fcGrade, fcStats, simpanFc } = await import('../src/js/domain/scorecard.js');

let calls = [], jawab = null;
const balas = (teks, status = 200) => new Response(teks, { status, headers: { 'content-type': status === 200 ? 'text/event-stream' : 'application/json' } });
globalThis.fetch = async (url, o = {}) => { calls.push(JSON.parse(o.body)); return jawab(calls.at(-1), calls.length); };
beforeEach(() => { mem.clear(); calls = []; S.key = 'sk-ant-kunci-tiruan-untuk-uji-0000'; S.busy = {}; S.ai = {}; S.fc = []; S.makro = null; S.cfg.model = 'claude-sonnet-5-5'; S.cfg.cap = 10; S.noFmt = false; aiBudLoad(); });
const tersimpan = (k) => JSON.parse(mem.get(k));

test('komentar: satu kalimat yang melanggar tidak membuang poinnya; habis disaring bukan "salah rujukan"', () => {
    const sheet = { a: 1, b: 2 }, kom = (isi) => JSON.stringify({ sikap: 'SETUJU', alasanSikap: 'Datanya cukup.', poin: [{ judul: 'Daya tahan', isi: isi[0], rujukan: ['a'] }, { judul: 'Ruang naik', isi: isi[1], rujukan: ['b'] }], bertentangan: [], cekDulu: ['Cek likuiditas di bursa sebelum membeli.', 'Beli sekarang.'] });
    const v = aiParseKom(kom(['Pendapatannya bertahan. Sebaiknya beli sekarang.', 'Pasokannya masih bertambah.']), sheet); assert.deepEqual(v.poin.map((p) => p.isi), ['Pendapatannya bertahan.', 'Pasokannya masih bertambah.']); assert.equal(v.saring, 2); assert.deepEqual(v.cek, ['Cek likuiditas di bursa sebelum membeli.']);
    assert.throws(() => aiParseKom(kom(['Beli sekarang.', 'Jual semua.']), sheet), (e) => e.kind === 'saring'); assert.equal(aiParseKom('{"sikap":"SETUJU","poin":[]}', sheet), null);
});
test('riset lama tanpa hitungan saringan disaring saat dibaca, satu kali saja', () => {
    const a = saringLama({ note: 'RINGKASAN\nJaringannya tumbuh. Sebaiknya beli sekarang.', sources: [], v: { ring: 'Tumbuh. Target harga US$500.', fakta: [{ isi: 'Biaya naik 20%.', u: 'https://a.test/1' }, { isi: 'Beli sekarang.', u: 'https://a.test/1' }], analisis: ['Persaingan ketat.'], rumor: [{ isi: 'Pendirinya bercerai.', asal: 'forum' }], tak: [], kill: [], gagal: '', sk: null }, free: { q: 'x', raw: 'Jual semua. Pesaingnya tiga.' } });
    assert.doesNotMatch(a.note, /beli sekarang/); assert.equal(a.v.ring, 'Tumbuh.'); assert.deepEqual(a.v.fakta.map((x) => x.isi), ['Biaya naik 20%.']); assert.deepEqual(a.v.rumor, []); assert.equal(a.v.buang, 3); assert.equal(a.free.raw, 'Pesaingnya tiga.');
    const s = JSON.stringify(a); assert.equal(JSON.stringify(saringLama(a)), s);
});
test('riset: asal rumor, nama kandidat, dan tanggal tidak menjadi jalan masuk anjuran', () => {
    const src = [{ u: 'https://media.test/a', t: 'A' }], v = aiCheckCoin({ ringkasan: 'Jaringannya tumbuh.', fakta: [{ isi: 'Biaya naik 20%.', sumber: [1], tanggal: 'beli sekarang' }, { isi: 'Pengguna naik.', sumber: [1], tanggal: '2026-12-01' }], analisis: ['Persaingan ketat.'], rumor: [{ isi: 'Akan bekerja sama dengan bank.', asal: 'Beli sekarang.' }], syarat_gugur: ['Pengguna turun separuh.'], andai_gagal: 'Pesaing lebih murah.' }, src, 1, null);
    assert.deepEqual(v.fakta.map((x) => x.tgl), ['', '2026-12-01']); assert.deepEqual(v.rumor.map((x) => [x.isi, x.asal]), [['Akan bekerja sama dengan bank.', '']]);
    const c = aiCheckCand({ kandidat: [{ simbol: 'ZZZ', nama: 'Beli sekarang', jenis: 'aplikasi', alasan: 'Pendapatannya tumbuh.', risiko: 'Persaingan.', sumber: [1] }], catatan: '' }, src, 1); assert.equal(c.list.length, 0); assert.equal(c.buang, 1);
});
test('simpanan: riset koin lain dan komentar yang lebih baru dari tab lain tidak tertimpa', async () => {
    const t = Date.now(); mem.set(LS.ai, JSON.stringify({ ETH: { ts: t - 5000, note: 'catatan ETH dari tab lain' }, BTC: { ts: t - 9000, note: 'lama', kom: { ts: t - 1000, v: { a: 1 } } } }));
    S.ai = { BTC: { ts: t - 9000, note: 'lama', kom: { ts: t - 8000, v: { a: 0 } } } }; jawab = (b) => balas(klikJawab({ ...b, messages: [{ role: 'user', content: 'Pertanyaan: x' }] }, '2026-12-01')); await aiFree('BTC', 'Apa pesaingnya?');
    const s = tersimpan(LS.ai); assert.equal(s.ETH.note, 'catatan ETH dari tab lain'); assert.equal(s.BTC.kom.v.a, 1); assert.equal(s.BTC.free.q, 'Apa pesaingnya?'); assert.equal(S.ai.BTC.free.jeda, false);
});
test('ramalan: digabung per koin dan waktu, hasil penilaian dari tab lain tidak hilang', () => {
    const f = (ts, sym, res) => ({ ts, sym, px: 10, p: [50, 40, 60], res }); mem.set(LS.fc, JSON.stringify([f(1, 'BTC', [1, null, null]), f(3, 'ETH', [null, null, null]), { rusak: true }]));
    S.fc = [f(1, 'BTC', [null, null, null]), f(2, 'SOL', [0, null, null])]; simpanFc(); assert.deepEqual(S.fc.map((x) => [x.ts, x.sym, x.res[0]]), [[1, 'BTC', 1], [2, 'SOL', 0], [3, 'ETH', null]]); assert.deepEqual(tersimpan(LS.fc), S.fc); assert.equal(fcStats()[0].n, 2);
    S.hist = {}; S.mk = {}; fcGrade(Date.now()); assert.equal(S.fc.length, 3);
});
test('pencarian gagal di sisi Anthropic: riset, dan fakta makro, berhenti sesudah langkah 1 dan menulis sebabnya', async () => {
    const galat = { type: 'web_search_tool_result', tool_use_id: 'srv_0', content: { type: 'web_search_tool_result_error', error_code: 'unavailable' } };
    jawab = (b) => balas(sseBody([['cari'], ['hasil', []], ['teks', 'RINGKASAN\nTidak berhasil mencari, tetapi menurut ingatan saya jaringan ini tumbuh terus sejak dulu.']], { model: b.model }).replace(/\{"type":"web_search_tool_result"[^}]*\}/, JSON.stringify(galat)));
    await aiResearch('BTC'); assert.equal(calls.length, 1); assert.match(S.ai.BTC.err.a, /Pencarian web di sisi Anthropic gagal/); assert.ok(S.ai.BTC.note);
    calls = []; await aiMakro(); assert.equal(calls.length, 1); assert.match(S.makro.err.a, /Pencarian web di sisi Anthropic gagal/);
});
test('makro: laporan keputusan The Fed boleh menyebut "menahan"; butir lain yang berisi anjuran ditolak', () => {
    const now = Date.now(), tgl = new Date(now - 864e5).toISOString().slice(0, 10), src = [{ u: 'https://www.federalreserve.gov/x', t: 'Fed' }], butir = (kunci, teks, o = {}) => ({ kunci, teks, per_tanggal: tgl, sumber: [1], ...o });
    const v = aiCheckMakro({ butir: [butir('fed_keputusan_terakhir', 'The Fed menahan suku bunga di rapat Desember.', { tanggal: tgl }), butir('fed_batas_atas', 'Sebaiknya beli sekarang.', { angka: 3.75 })] }, src, 1, now);
    assert.deepEqual(v.ok.map((x) => x.k), ['fed_keputusan_terakhir']); assert.deepEqual(v.tolak.map((x) => [x.k, x.why]), [['fed_batas_atas', 'kalimatnya ditolak saringan isi']]);
});
