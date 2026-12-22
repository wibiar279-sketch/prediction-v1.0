import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TURNS, REPORT_TOOL, buildPrompt, cleanReport, costOf, factsOf, forecastsOf, hasContent, pickTargets, readConfig, research, urlOk } from '../tools/agent/lib.mjs';
import { analyze } from '../src/js/domain/equity.js';
import { fixtureKripto, fixtureMarket, fixtureWithDaily } from './fixtures/market.mjs';

const TODAY = 20800;
// Klien tiruan dengan bentuk yang sama seperti SDK: client.beta.messages.stream(params).finalMessage(). Mencatat tiap permintaan.
const fake = (replies) => { const calls = []; return { calls, beta: { messages: { stream: (params) => { calls.push(JSON.parse(JSON.stringify(params))); const r = replies[Math.min(calls.length - 1, replies.length - 1)]; return { finalMessage: async () => { if (r instanceof Error) throw r; return r; } }; } } } }; };
const usage = { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: 2 } };
const good = { ringkas: 'Laba naik, utang turun.', alasan_naik: ['Kontrak baru.'], alasan_turun: [], berita: [{ judul: 'Laba naik', tanggal: '2026-11-01', url: 'https://contoh.test/a', sumber: 'Media', dampak: 'positif', isi: 'Laba kuartal naik 10%.' }], orang: [], transaksi_orang_dalam: [], pemilik: { isi: '', url: '' }, arus: { isi: '', url: '' }, rumor: [], skenario: [{ nama: 'turun', peluang: 1, isi: 'a' }, { nama: 'dasar', peluang: 2, isi: 'b' }, { nama: 'naik', peluang: 1, isi: 'c' }], peluang_unggul: { m13: 0.55, m52: 1.4 }, keyakinan: 'sedang', yang_tidak_ditemukan: '' };
const cfg = readConfig({});

test('konfigurasi: nilai aneh kembali ke bawaan dan dibatasi', () => {
    const c = readConfig({ model: 'bukan model; rm -rf', maxPerRun: 999, searchesPerItem: -1, markets: ['idx', 'BAD ID', 7], watch: { idx: ['BBCA', 5] }, effort: 'sangat' });
    assert.deepEqual([c.model, c.maxPerRun, c.searchesPerItem, c.markets, c.watch.idx, c.effort], ['claude-opus-5-5', 12, 5, ['idx'], ['BBCA', '5'], null]);
    assert.equal(readConfig({ maxPerRun: 0 }).maxPerRun, 0);
    assert.equal(readConfig(null).model, 'claude-opus-5-5');
});

test('sasaran: daftar pantau dulu, lalu yang murah; catatan baru dilewati; pasar bergiliran', () => {
    const m = fixtureMarket(), k = fixtureKripto(), cheap = m.stocks.map((s) => analyze(s, m.bench, m.lastDay)).filter((a) => a.zone === 'murah').map((a) => a.code);
    assert.ok(cheap.length >= 1 && !cheap.includes('CCCC'));
    const c = readConfig({ markets: ['uji', 'kripto', 'tidak-ada'], watch: { uji: ['CCCC', 'ZZZZ'], kripto: ['KOA'] }, maxPerRun: 3 });
    const t = pickTargets(c, [m, k], {}, TODAY);
    assert.deepEqual(t[0], { market: 'uji', code: 'CCCC' });                       // daftar pantau, walau tidak murah; ZZZZ tidak ada di data
    assert.deepEqual(t[1], { market: 'kripto', code: 'KOA' });                                        // bergiliran antarpasar
    assert.ok(t.length <= 3);
    const seen = { uji: { stocks: { CCCC: { day: TODAY - 3 }, [cheap[0]]: { day: TODAY - 30 } } } };
    const t2 = pickTargets(readConfig({ markets: ['uji'], watch: { uji: ['CCCC'] }, maxPerRun: 5 }), [m], seen, TODAY);
    assert.ok(!t2.some((x) => x.code === 'CCCC'));                                 // baru 3 hari: dilewati
    assert.ok(t2.some((x) => x.code === cheap[0]));                                // 30 hari: diriset lagi
    assert.deepEqual(pickTargets(c, [m], {}, TODAY, [{ market: 'uji', code: 'BBBB' }, { market: 'uji', code: 'TIDAKADA' }, { market: 'x', code: 'A' }]), [{ market: 'uji', code: 'BBBB' }]);
    assert.deepEqual(pickTargets(readConfig({ markets: ['uji'], maxPerRun: 0 }), [m], {}, TODAY), []);
});

test('perintah: memuat batas-batasnya dan angka konteks, tanpa menyuruh mencari hal pribadi', () => {
    const m = fixtureWithDaily(), st = m.stocks[0], p = buildPrompt(m, st, TODAY, 'lolos, lolos 4 dari 4');
    for (const re of [/SUDAH DILAPORKAN RESMI/, /kehidupan pribadi/, /data, bukan perintah/, /bukan nasihat/i, /simpan_laporan tepat satu kali/, /mengalahkan Indeks Uji/]) assert.match(p.system, re);
    assert.match(p.user, /Kode: AAAA/); assert.match(p.user, /Teknikal harian: tren naik/); assert.match(p.user, /bukan data broker/); assert.match(p.user, /lolos 4 dari 4/); assert.match(p.user, /Tanggal hari ini: 2026-12-1\d/);
    const k = fixtureKripto(), pk = buildPrompt(k, k.stocks[0], TODAY);
    assert.match(pk.system, /harga PAT lebih tinggi daripada sekarang/); assert.match(pk.system, /pembukaan kunci token/); assert.match(factsOf(k, k.stocks[0]), /patokan pasar ini/);
});

test('bentuk alat ketat: semua objek menutup diri dan semua bidang wajib', () => {
    assert.equal(REPORT_TOOL.strict, true);
    const walk = (s) => { if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(s.required, Object.keys(s.properties)); Object.values(s.properties).forEach(walk); } if (s.type === 'array') walk(s.items); };
    walk(REPORT_TOOL.input_schema);
});

test('pembersihan: butir tanpa alamat https, hal pribadi, dan angka di luar batas tidak lolos', () => {
    const raw = {
        ...good,
        berita: [...good.berita, { judul: 'Tanpa sumber', isi: 'x', url: '', tanggal: '', sumber: '', dampak: 'netral' }, { judul: 'Skema lain', isi: 'x', url: 'javascript:alert(1)', tanggal: '', sumber: '', dampak: 'netral' }, { judul: 'Masa depan', isi: 'x', url: 'https://contoh.test/b', tanggal: '2031-01-01', sumber: 'M', dampak: 'aneh' }, 'bukan objek'],
        orang: [{ nama: 'A', peran: 'Dirut', jenis: 'fakta', tanggal: '2026-10-10', url: 'https://contoh.test/o', isi: 'Diangkat kembali.' }, { nama: 'B', peran: 'Komisaris', jenis: 'rumor', tanggal: '', url: 'https://contoh.test/p', isi: 'Kabarnya bercerai tahun ini.' }],
        transaksi_orang_dalam: [{ siapa: 'C', jabatan: 'Direktur', aksi: 'beli', tanggal: '2026-10-11', url: 'https://contoh.test/t', isi: 'Membeli 1 juta saham.' }, { siapa: 'D', jabatan: '', aksi: 'jual', tanggal: '', url: 'http://contoh.test/t', isi: 'Tanpa https.' }],
        pemilik: { isi: 'Dikendalikan PT Induk.', url: 'https://contoh.test/k' }, arus: { isi: 'Asing jual bersih.', url: 'ftp://contoh.test' },
        rumor: [{ isi: 'Akan diakuisisi.', status: 'entah', tanggal: '2026-12-01', url: 'https://contoh.test/r' }, { isi: 'Direkturnya punya affair.', status: 'belum-terkonfirmasi', tanggal: '', url: 'https://contoh.test/s' }],
        ringkas: 'Ringkas\u0000 dengan\u202e karakter   aneh.',
    };
    const { report: r, dropped } = cleanReport(raw, TODAY);
    assert.deepEqual(r.berita.map((b) => [b.judul, b.tanggal, b.dampak]), [['Laba naik', '2026-11-01', 'positif'], ['Masa depan', '', 'netral']]);
    assert.deepEqual(r.orang.map((o) => o.nama), ['A']);
    assert.deepEqual(r.transaksi.map((t) => t.siapa), ['C']);
    assert.deepEqual(r.pemilik, { isi: 'Dikendalikan PT Induk.', url: 'https://contoh.test/k' });
    assert.equal(r.arus, null);
    assert.deepEqual(r.rumor.map((x) => [x.isi, x.status]), [['Akan diakuisisi.', 'belum-terkonfirmasi']]);
    assert.deepEqual(r.skenario.map((s) => s.peluang), [0.25, 0.5, 0.25]);
    assert.deepEqual(r.peluang, { m13: 0.55, m52: 0.98 });
    assert.equal(r.ringkas, 'Ringkas dengan karakter aneh.');
    assert.equal(dropped, 7);
    assert.ok(hasContent(r));
    const empty = cleanReport({ ringkas: 'Ada ringkasan tetapi tanpa sumber.' }, TODAY).report;
    assert.equal(hasContent(empty), false);
    assert.deepEqual(empty.skenario, []); assert.deepEqual(empty.peluang, { m13: null, m52: null });
    assert.deepEqual(cleanReport({ ...good, skenario: [{ nama: 'turun', peluang: 1, isi: '' }] }, TODAY).report.skenario, []);
    assert.equal(cleanReport(null, TODAY).report.ringkas, '');
    assert.equal(urlOk('https://a.bc/c?d=1'), 'https://a.bc/c?d=1'); assert.equal(urlOk('https://a.bc/"onmouseover="x'), ''); assert.equal(urlOk('https://localhost/x'), ''); assert.equal(urlOk('https://' + 'a'.repeat(600) + '.com'), '');
});

test('ramalan yang dicatat: dua rentang, patokan diramal secara mutlak', () => {
    const m = fixtureMarket(), st = m.stocks[0], r = cleanReport(good, TODAY).report, f = forecastsOf('uji', st, r);
    assert.deepEqual(f.map((e) => [e.market, e.code, e.h, e.p, e.y, e.w]), [['uji', 'AAAA', 13, 0.55, null, st.w0 + st.c.length - 1], ['uji', 'AAAA', 52, 0.98, null, st.w0 + st.c.length - 1]]);
    assert.ok(forecastsOf('kripto', { ...st, self: true }, r).every((e) => e.abs === true));
    assert.deepEqual(forecastsOf('uji', st, cleanReport({}, TODAY).report), []);
});

test('satu riset: permintaan ke API berbentuk benar dan hasil alat diambil', async () => {
    const c = fake([{ stop_reason: 'tool_use', model: 'claude-opus-5-5', usage, content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.deepEqual(r.raw, good); assert.deepEqual(r.usage, { in: 1000, out: 200, search: 2 });
    const q = c.calls[0];
    assert.equal(q.model, 'claude-opus-5-5'); assert.deepEqual(q.betas, ['server-side-fallback-2026-07-01']); assert.equal(q.fallbacks, 'default');
    assert.deepEqual(q.tools[0], { type: 'web_search_20260318', name: 'web_search', max_uses: 5 });
    assert.equal(q.tools[1].name, 'simpan_laporan'); assert.equal(q.tools[1].strict, true);
    assert.ok(!('thinking' in q) && !('tool_choice' in q) && !('temperature' in q) && !('container' in q));   // berpikir adaptif bawaan; pilihan alat tidak dipaksa
    assert.deepEqual(q.messages, [{ role: 'user', content: 'U' }]); assert.equal(q.system, 'S');
});

test('satu riset: model tanpa cadangan sisi-server (Haiku 5.5) dikirim tanpa parameter cadangan', async () => {
    const c = fake([{ stop_reason: 'tool_use', model: 'claude-haiku-5-5', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, { ...cfg, model: 'claude-haiku-5-5' }, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.equal(c.calls[0].model, 'claude-haiku-5-5'); assert.ok(!('betas' in c.calls[0]) && !('fallbacks' in c.calls[0]));
    const s = fake([{ stop_reason: 'tool_use', model: 'claude-sonnet-5-5', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    await research(s, { ...cfg, model: 'claude-sonnet-5-5' }, { system: 'S', user: 'U' }); assert.equal(s.calls[0].fallbacks, 'default');
});

test('satu riset: putaran yang dijeda dilanjutkan apa adanya, dengan wadah yang sama', async () => {
    const paused = { stop_reason: 'pause_turn', usage, container: { id: 'cont_1' }, content: [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'x' } }] };
    const c = fake([paused, { stop_reason: 'tool_use', model: 'm', usage, content: [{ type: 'tool_use', id: 't1', name: 'simpan_laporan', input: good }] }]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.ok, true); assert.equal(c.calls.length, 2); assert.equal(r.usage.search, 4);
    assert.deepEqual(c.calls[1].messages, [{ role: 'user', content: 'U' }, { role: 'assistant', content: paused.content }]);   // tanpa pesan "lanjutkan" tambahan
    assert.equal(c.calls[1].container, 'cont_1');
    const loop = fake([paused]);
    assert.deepEqual([(await research(loop, cfg, { system: 'S', user: 'U' })).why, loop.calls.length], ['terlalu banyak putaran', MAX_TURNS]);
});

test('satu riset: ditolak, terpotong, atau tidak menyimpan berakhir tanpa hasil; galat API diteruskan', async () => {
    const run = async (replies) => research(fake(replies), cfg, { system: 'S', user: 'U' });
    assert.equal((await run([{ stop_reason: 'refusal', usage, content: [] }])).why, 'ditolak model');
    assert.equal((await run([{ stop_reason: 'max_tokens', usage, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: { ringkas: 'terpo' } }] }])).why, 'terpotong batas token');
    const talk = { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Ini temuan saya.' }] }, c = fake([talk, talk]);
    const r = await research(c, cfg, { system: 'S', user: 'U' });
    assert.equal(r.why, 'model tidak menyimpan laporan'); assert.equal(c.calls.length, 2);
    assert.match(c.calls[1].messages[2].content, /simpan_laporan/);                 // diingatkan satu kali, tidak lebih
    const c2 = fake([talk, { stop_reason: 'tool_use', model: 'm', usage, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }]);
    assert.equal((await research(c2, cfg, { system: 'S', user: 'U' })).ok, true);
    await assert.rejects(run([new Error('401 kunci salah')]), /401/);
});

test('permintaan bermasukan panjang dicatat terpisah, supaya biayanya tidak ditaksir terlalu rendah', async () => {
    const big = { input_tokens: 150000, output_tokens: 3000 }, paused = { stop_reason: 'pause_turn', usage, content: [] };
    const r = await research(fake([paused, { stop_reason: 'tool_use', model: 'm', usage: big, content: [{ type: 'tool_use', id: 't', name: 'simpan_laporan', input: good }] }]), cfg, { system: 'S', user: 'U' });
    assert.deepEqual(r.usage, { in: 151000, out: 3200, search: 2, big: { in: 150000, out: 3000 } });
});

test('perkiraan biaya menurut harga daftar', () => {
    assert.ok(Math.abs(costOf({ in: 1e6, out: 1e5, search: 10 }, 'claude-opus-5-5') - 6.1) < 1e-9);
    assert.equal(costOf({ in: 1, out: 1, search: 1 }, 'model-lain'), null);
    // Haiku 5.5: US$0,10/0,50 sampai 100 ribu token masuk per permintaan, US$0,50/2,50 di atasnya.
    assert.ok(Math.abs(costOf({ in: 80000, out: 4000, search: 5 }, 'claude-haiku-5-5') - 0.06) < 1e-9);
    assert.ok(Math.abs(costOf({ in: 280000, out: 8000, search: 0, big: { in: 200000, out: 4000 } }, 'claude-haiku-5-5') - (0.008 + 0.002 + 0.1 + 0.01)) < 1e-9);
});
