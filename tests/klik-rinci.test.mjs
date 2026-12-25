// AI klik, bagian yang paling mahal bila salah: uang, kunci, sumber, dan ramalan. Ditulis dari kerusakan buatan yang lolos dari uji v3.5.0 pertama.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buildEquityHtml } from '../build.mjs';
import { fixtureKini, fixtureKripto, fixtureMarket } from './fixtures/market.mjs';
import { KLIK_TIRUAN, klikJawab, sseBody } from '../tools/mock-network.mjs';

const mem = new Map(), ses = new Map(), toko = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
globalThis.localStorage = toko(mem); globalThis.sessionStorage = toko(ses);
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
const { S } = await import('../src/js/core/state.js'), { LS } = await import('../src/js/core/storage.js');
const { aiBud, aiBudAdd, aiBudLoad, aiCostOf, aiLeft } = await import('../src/js/ai/budget.js');
const { aiStop, aiErr } = await import('../src/js/ai/status.js'), { aiTest } = await import('../src/js/ai/client.js'), { CFG } = await import('../src/js/config.js');
const { KL, klikHapus, klikHapusSemua, klikId, klikLoad, klikNilai, klikRapikan, klikRiset, klikTanya } = await import('../src/js/ai/klik.js');
const { loadAi, saveKey } = await import('../src/js/ui/aiset.js'), { noteHtml } = await import('../src/js/ui/aibox.js'), { klikSection } = await import('../src/js/ui/klik.js');

const m = fixtureKini(), st = m.stocks.find((s) => s.code === 'CCCC'), ctx = { m, st, grade: null, extra: [] }, id = klikId(m.market, 'CCCC'), KUNCI = 'sk-ant-kunci-tiruan-untuk-uji-0000', tgl = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
let calls = [], jawab = null;
const balas = (teks, status = 200) => new Response(teks, { status, headers: { 'content-type': status === 200 ? 'text/event-stream' : 'application/json' } }), galat = (status, message) => balas(JSON.stringify({ error: { type: 'x', message } }), status);
const kirim = async (url, o = {}) => { calls.push({ url, headers: o.headers, raw: o.body, body: JSON.parse(o.body) }); return jawab(calls.at(-1).body, calls.length); };
globalThis.fetch = kirim;
beforeEach(() => { mem.clear(); ses.clear(); calls = []; jawab = (b) => balas(klikJawab(b, tgl)); S.key = KUNCI; S.busy = {}; S.cfg.model = 'claude-sonnet-5-5'; S.cfg.cap = 10; S.noFmt = false; S.noStream = false; S.aiSt = ''; aiBudLoad(); klikHapusSemua(); });

test('uang: aliran yang putus tetap dicatat, dan yang gagal sesudah berbayar atau karena layanan sibuk tidak diulang sendiri', async () => {
    jawab = (b) => balas(klikJawab(b, tgl).split('event: message_delta')[0]); await klikRiset(ctx);
    assert.equal(calls.length, 1); assert.ok(KL.items[id].err); assert.ok(aiBud.usd > 0, 'token masuk yang terbaca sebelum putus tidak dicatat');
    calls = []; jawab = () => galat(529, 'Overloaded'); await klikRiset(ctx); assert.equal(calls.length, 1, '529 diulang sendiri');
    calls = []; jawab = (b, n) => (n === 1 ? balas(sseBody([['cari'], ['hasil', [{ url: 'https://a.test/1', title: 'A' }]]], { model: b.model, stop: 'pause_turn', cari: 1 })) : galat(400, 'web_search tool error')); S.cfg.cap = 100; await klikRiset(ctx); assert.equal(calls.length, 2, 'permintaan yang sudah berbayar diulang dari awal');
});
test('uang: belanja tab lain ikut dihitung, bulan baru mulai dari nol, dan batas simpanan dibaca', async () => {
    const bln = aiBud.month; mem.set(LS.bud, JSON.stringify({ month: bln, usd: 10, calls: 9, avg: {} })); await klikRiset(ctx); assert.equal(calls.length, 0, 'batas yang dihabiskan tab lain diabaikan');
    S.cfg.cap = 100; jawab = (b) => { mem.set(LS.bud, JSON.stringify({ month: bln, usd: 20, calls: 9, avg: {} })); return balas(klikJawab(b, tgl)); }; await klikTanya(ctx, 'Apa pesaingnya?'); assert.ok(JSON.parse(mem.get(LS.bud)).usd > 20, 'belanja tab lain selagi menunggu tertimpa');
    mem.set(LS.bud, JSON.stringify({ month: '2020-01', usd: 99, calls: 1, avg: {} })); aiBudLoad(); assert.equal(aiBud.usd, 0);
    mem.set(LS.cfg, JSON.stringify({ cap: 1, model: 'claude-haiku-5-5' })); loadAi(); assert.equal(S.cfg.cap, 1); assert.equal(S.cfg.model, 'claude-haiku-5-5');
});
test('protokol: header browser, allowed_callers, pause_turn dilanjutkan, terpotong dan ditolak dikenali, kunci hanya di header', async () => {
    jawab = (b, n) => (n === 1 ? balas(sseBody([['cari'], ['hasil', [{ url: 'https://a.test/1', title: 'A' }]]], { model: b.model, stop: 'pause_turn', cari: 1 })) : balas(klikJawab(b, tgl))); await klikRiset(ctx);
    assert.equal(calls.length, 3); assert.equal(calls[1].body.messages.length, 2); assert.equal(calls[1].body.messages[1].role, 'assistant'); assert.ok(KL.items[id].report);
    for (const c of calls) { assert.equal(c.headers['anthropic-dangerous-direct-browser-access'], 'true'); assert.ok(c.headers['anthropic-version']); assert.ok(!c.raw.includes(KUNCI)); }
    assert.deepEqual(calls[0].body.tools[0].allowed_callers, ['direct']);
    calls = []; jawab = (b) => balas(sseBody(KLIK_TIRUAN.note(tgl), { model: b.model, stop: 'max_tokens' })); await klikRiset(ctx); assert.equal(calls.length, 1); assert.equal(KL.items[id].cut, true); assert.ok(KL.items[id].note);
    calls = []; const lama = KL.items[id].note; jawab = (b) => balas(sseBody([['teks', 'Maaf, permintaan ini tidak bisa dilayani karena alasan tertentu yang panjang sekali.']], { model: b.model, stop: 'refusal' })); await klikRiset(ctx); assert.equal(calls.length, 1); assert.ok(KL.items[id].err); assert.equal(KL.items[id].note, lama);
});
test('nomor sumber: penanda di catatan dan tautannya menunjuk halaman yang benar-benar dikutip', async () => {
    await klikRiset(ctx); const r = KL.items[id], no = (re) => Number((re.exec(r.note) || [])[1]);
    assert.equal(r.sources[no(/Laba kuartal ketiga[^[]*\[S(\d+)\]/) - 1].u, KLIK_TIRUAN.url.resmi); assert.equal(r.sources[no(/Utang jatuh tempo[^[]*\[S(\d+)\]/) - 1].u, KLIK_TIRUAN.url.media2);
    assert.equal(r.nCited, 3); jawab = (b) => balas(b.tools ? sseBody([['cari'], ['hasil', [{ url: 'https://a.test/tidak-dikutip', title: 'X' }, { url: 'https://a.test/dikutip', title: 'Y' }]], ['teks', 'RINGKASAN\nKontrak baru menambah pendapatan sampai 2030 menurut perusahaan.', ['https://a.test/dikutip']]], { model: b.model, cari: 1 }) : klikJawab(b, tgl)); await klikRiset(ctx); assert.equal(KL.items[id].sources[0].u, 'https://a.test/dikutip', 'yang dikutip didahulukan');
    assert.match(noteHtml('Utang.[S2]', [{ u: 'https://a.test/1' }, { u: 'https://b.test/2' }]), /href="https:\/\/b\.test\/2"[^>]*>2</);
});
test('teks AI tidak pernah menjadi HTML, dan penanda minggu ramalan mengikuti catatannya', async () => {
    assert.doesNotMatch(noteHtml('<img src=x onerror=1>', []), /<img/); await klikRiset(ctx); const w = KL.items[id].awal.w;
    KL.items[id].report = { ...KL.items[id].report, ringkas: '<img src=x>' }; const h = klikSection(m, false, [{ market: m.market, short: 'U' }]); assert.doesNotMatch(h, /<img/); assert.match(h, /&lt;img src=x&gt;/); assert.match(h, /Rapor ramalan AI klik/);
    const l = klikSection(m, false, [{ market: 'lain', short: 'L' }]); assert.match(l, /AI klik: riset/); assert.ok(!l.includes('Rapor ramalan') && !l.includes('&lt;img'), 'rapor atau catatan mencampur pasar halaman lain');
    mem.delete(LS.klog); const maju = { ...st, w0: st.w0, c: [...st.c, st.last] }; await klikRapikan({ ...ctx, st: maju }); assert.ok(KL.log.length && KL.log.every((e) => e.w === w));
    klikHapusSemua(); klikLoad(); assert.equal(KL.log.length, 0); assert.equal(klikNilai(() => null), 0);
});
test('kunci: tanpa centang tidak pernah masuk localStorage; token masuk dan kunci admin ditolak', () => {
    assert.equal(saveKey(KUNCI, false), ''); assert.ok(![...mem.values()].join().includes('sk-ant')); assert.ok([...ses.values()].join().includes('sk-ant'));
    for (const k of ['sk-ant-admin01-xxxxxxxxxxxxxxxx', 'sk-ant-oat01-xxxxxxxxxxxxxxxxxx', 'sk-ant-ort01-xxxxxxxxxxxxxxxxxx', 'sk-proj-xxxxxxxxxxxxxxxxxxxx', 'ghp_xxxxxxxxxxxxxxxxxxxxxxxx']) assert.notEqual(saveKey(k, true), '', k);
});
test('CSP seutuhnya, dan tidak ada API yang lebih baru daripada browser sasaran di kode hasil build', async () => {
    for (const [page, d, connect] of [['saham', fixtureMarket(), 'https://api.anthropic.com'], ['kripto', fixtureKripto(), 'wss://data-stream.binance.vision wss://stream.binance.com:9443 https://api.coingecko.com https://api.anthropic.com']]) {
        const { html } = await buildEquityHtml([d], { page }), csp = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)[1];
        assert.equal(csp.replace(/'sha256-[^']+'/, 'SIDIK'), `default-src 'none'; script-src SIDIK; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src ${connect}; base-uri 'none'; form-action 'none'; object-src 'none'`);
        assert.doesNotMatch(html.slice(html.lastIndexOf('<script>')), /\.replaceAll\(|\.at\(|\.findLast|\.toSorted\(|structuredClone|Object\.hasOwn|\(\?<[=!]/, page);
    }
});

test('uang: kalimat biaya jujur (putus = "bisa ada biaya", ditolak = "tidak ditagih"), dan yang dihentikan tetap dicatat', async () => {
    jawab = (b) => balas(klikJawab(b, tgl).split('event: message_delta')[0]); await klikRiset(ctx); assert.doesNotMatch(KL.items[id].err.u, /^Tidak ada biaya/);
    jawab = () => galat(401, 'invalid x-api-key'); klikHapusSemua(); await klikRiset(ctx); assert.match(KL.items[id].err.u, /tidak ditagih/); assert.equal(S.aiSt, 'tolak');
    // Dihentikan pemakai sesudah token masuk terbaca: tercatat, dan pesannya bukan "waktu habis".
    klikHapusSemua(); const awal = aiBud.usd, enc = new TextEncoder();
    globalThis.fetch = async (url, o) => new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode(klikJawab(JSON.parse(o.body), tgl).slice(0, 700))); o.signal.addEventListener('abort', () => c.error(Object.assign(new Error('abort'), { name: 'AbortError' }))); } }), { headers: { 'content-type': 'text/event-stream' } });
    const p = klikRiset(ctx); await new Promise((r) => setTimeout(r, 60)); aiStop(); await p; globalThis.fetch = kirim;
    assert.ok(KL.items[id].err, 'penghentian diberitahukan'); assert.ok(aiBud.usd > awal, 'biaya sebelum dihentikan tidak dicatat'); assert.equal(S.busy.klik, '');
});
test('uang: batas yang terlewati di langkah 1 tidak membuang riset yang sudah dibayar, tetapi tindakan berikutnya ditolak', async () => {
    S.cfg.cap = 0.02; await klikRiset(ctx); assert.equal(calls.length, 2); assert.ok(KL.items[id].report); assert.equal(aiLeft(), 0);
    calls = []; await klikTanya(ctx, 'Apa pesaingnya?'); await klikRiset(ctx); assert.equal(calls.length, 0); assert.match(KL.items[id].err.a, /Batas belanja/); assert.ok(KL.items[id].report, 'laporan lama tetap ada');
});
test('uang: model lama memakai tarifnya sendiri, percobaan model cadangan ikut dihitung, model asing tidak dikarang', () => {
    const u = { input_tokens: 1e6, output_tokens: 0 }; assert.equal(aiCostOf('claude-opus-4-1', u), CFG.PRICE_LAMA['opus-4'][0]); assert.equal(aiCostOf('claude-opus-5-5', u), CFG.PRICE.opus[0]); assert.equal(aiCostOf('model-asing', u), null);
    const dasar = aiCostOf('claude-opus-4-8', { input_tokens: 1000, output_tokens: 1000 }), dua = aiCostOf('claude-opus-4-8', { input_tokens: 1000, output_tokens: 1000, iterations: [{ type: 'message', model: 'claude-sonnet-5-5', input_tokens: 1000, output_tokens: 500 }, { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 1000, output_tokens: 1000 }] });
    assert.ok(Math.abs(dua - dasar - (1000 * CFG.PRICE.sonnet[0] + 500 * CFG.PRICE.sonnet[1]) / 1e6) < 1e-12);
    aiBud.month = '2020-01'; aiBud.usd = 99; aiBudAdd('claude-haiku-5-5', { input_tokens: 1000, output_tokens: 0 }); assert.ok(aiBud.usd < 1, 'bulan berganti selagi tab terbuka');
});
test('pencarian gagal di sisi Anthropic: catatan tanpa sumber disimpan dan sebabnya ditulis, langkah 2 tidak dibayar', async () => {
    jawab = (b) => balas(sseBody([['cari'], ['teks', 'RINGKASAN\nSaya tidak berhasil mencari, tetapi menurut ingatan saya perusahaan ini tumbuh terus.']], { model: b.model }).replace('event: content_block_start\ndata: {"type":"content_block_start","index":1', 'event: content_block_start\ndata: ' + JSON.stringify({ type: 'content_block_start', index: 9, content_block: { type: 'web_search_tool_result', tool_use_id: 'srv_0', content: { type: 'web_search_tool_result_error', error_code: 'unavailable' } } }) + '\n\nevent: content_block_stop\ndata: {"type":"content_block_stop","index":9}\n\nevent: content_block_start\ndata: {"type":"content_block_start","index":1'));
    await klikRiset(ctx); assert.equal(calls.length, 1); assert.match(KL.items[id].err.a, /Pencarian web di sisi Anthropic gagal/); assert.ok(KL.items[id].note); assert.equal(KL.log.length, 0);
});
test('penanda sumber yang diketik model sendiri dihapus; hanya kutipan dari API yang bernomor', async () => {
    jawab = (b) => balas(b.tools ? sseBody([['cari'], ['hasil', [{ url: 'https://a.test/1', title: 'A' }]], ['teks', 'RINGKASAN\nKalimat ini mengaku bersumber padahal tidak dikutip.[S1] '], ['teks', 'Kalimat ini memang dikutip dari halamannya.', ['https://a.test/1']]], { model: b.model, cari: 1 }) : klikJawab(b, tgl));
    await klikRiset(ctx); assert.match(KL.items[id].note, /padahal tidak dikutip\.(?!\s?\[S)/); assert.match(KL.items[id].note, /dari halamannya\.\[S1\]/);
});
test('riset ulang yang gagal: laporan lama masih ada, juga sesudah halaman dimuat ulang', async () => {
    await klikRiset(ctx); const lap = KL.items[id].report; jawab = (b) => (b.tools ? balas(klikJawab(b, tgl)) : galat(529, 'Overloaded')); await klikRiset(ctx);
    assert.equal(KL.items[id].report, null); assert.deepEqual(KL.items[id].lama.report, lap); klikLoad(); assert.deepEqual(KL.items[id].lama.report, lap);
    jawab = (b) => balas(klikJawab(b, tgl)); await klikRapikan(ctx); assert.ok(KL.items[id].report); assert.equal(KL.items[id].lama, null, 'laporan baru jadi: yang lama dilepas');
});
test('ramalan: tidak dicatat dari data harga yang basi, dan titik awalnya harga saat riset', async () => {
    const tua = fixtureMarket(), s2 = tua.stocks.find((s) => s.code === 'CCCC'); await klikRiset({ ...ctx, m: { ...tua, market: 'uji' }, st: { ...s2, lastDay: 20000 } }); assert.ok(KL.items[id].report); assert.ok(KL.items[id].basi > CFG.KLIK.BASI); assert.equal(KL.log.length, 0);
    klikHapusSemua(); await klikRiset(ctx); assert.equal(KL.log.length, 2); const n = st.c.length, e = KL.log[0]; assert.equal(e.w, st.w0 + n - 1); assert.ok(Math.abs(e.rs - st.c[n - 1] / st.c[n - 2]) < 1e-5); assert.equal(e.y, null);
});
test('ramalan: kode yang sama di pasar lain tidak menilai atau menghapusnya', async () => {
    await klikRiset(ctx); const lain = { ...ctx, m: { ...m, market: 'lain' } }; await klikRiset(lain); assert.equal(KL.log.length, 4);
    mem.set(LS.klog, JSON.stringify(KL.log.map((e) => ({ ...e, w: e.w - e.h - 1 })))); assert.equal(klikNilai((mk, c) => (mk === 'lain' && c === 'CCCC' ? { st, bench: m.bench } : null)), 2); assert.ok(KL.log.filter((e) => e.market === m.market).every((e) => e.y === null));
    klikHapusSemua(['lain']); assert.ok(KL.items[id]); assert.ok(!KL.items['lain:CCCC']); assert.ok(KL.log.length === 2 && KL.log.every((e) => e.market === m.market)); klikHapus(id); assert.equal(KL.items[id], undefined);
});
test('kunci: bentuk yang salah tempel ditolak tanpa disimpan, dan kunci yang terbawa teks lain diambil kuncinya saja', () => {
    S.key = ''; for (const k of ['', '   ', 'sk-ant-pendek', 'sk-ant-api03-abcdefghij klmnopqrst', 'sk-ant-api03-abcdefghijklm\nnopqrstuvwxyz', 'AIzaSyD-xxxxxxxxxxxxxxxxxxxxxxxxx', 'kata sandi saya 123456789012']) { assert.notEqual(saveKey(k, true), '', JSON.stringify(k)); assert.equal(S.key, ''); }
    assert.equal(mem.get(LS.key), undefined); assert.equal(saveKey('ANTHROPIC_API_KEY="' + KUNCI + '"', true), ''); assert.equal(S.key, KUNCI); assert.equal(JSON.parse(mem.get(LS.key)), KUNCI);
    assert.equal(saveKey(KUNCI, false), ''); assert.equal(mem.get(LS.key), undefined, 'centang dilepas: yang tersimpan ikut dihapus');
});
test('kunci: yang tersimpan didahulukan dari milik tab, dan yang sudah dihapus di tab lain tidak hidup lagi', () => {
    const lain = 'sk-ant-kunci-lain-untuk-uji-11111'; saveKey(KUNCI, false); mem.set(LS.key, JSON.stringify(lain)); loadAi(); assert.equal(S.key, lain);
    mem.delete(LS.key); saveKey(KUNCI, false); loadAi(); assert.equal(S.key, KUNCI, 'muat ulang di tab yang sama');
    mem.set(LS.keyDel, String(Date.now() + 5)); loadAi(); assert.equal(S.key, ''); assert.ok(![...ses.values()].join().includes('sk-ant'));
});
test('kunci: jam komputer yang sempat maju saat "Hapus kunci" tidak membuang kunci baru waktu halaman dimuat ulang', () => {
    mem.set(LS.keyDel, String(Date.now() + 864e5)); assert.equal(saveKey(KUNCI, false), ''); loadAi(); assert.equal(S.key, KUNCI);
});
test('tes sambungan: tidak mengirim teks apa pun, dan hasil untuk kunci lama tidak ditampilkan pada kunci baru', async () => {
    const minta = []; globalThis.fetch = async (url, o = {}) => { minta.push([url, o.method, o.body]); S.key = 'sk-ant-kunci-lain-untuk-uji-11111'; return new Response('{"error":{"message":"x"}}', { status: 401 }); };
    S.aiTestRes = null; await aiTest(); globalThis.fetch = kirim; assert.equal(minta.length, 1); assert.ok(minta[0][0].startsWith(CFG.AI_MODELS_URL)); assert.equal(minta[0][2], undefined); assert.notEqual(S.aiSt, 'tolak'); assert.equal(S.aiTestRes, null);
});
test('pesan galat menyebut apa yang terjadi, biayanya, dan langkah berikutnya', () => {
    for (const kind of ['nokey', 'cap', 'cari', 'cut1', 'cut2', 'cut', 'refused', 'stream', 'empty', 'shape', 'kosong', 'saring', 'guard', 'henti']) { const e = aiErr(Object.assign(new Error(kind), { kind }), 0.01); assert.ok(e.a && e.u && e.l, kind); }
});
test('uang: model yang tarifnya tidak dikenal tidak diulang sendiri sesudah dijawab, dan galatnya tidak mengaku gratis', async () => {
    S.cfg.model = 'claude-zebra-1'; const jeda = (b) => balas(sseBody([['cari'], ['hasil', [{ url: 'https://a.test/1', title: 'A' }]]], { model: b.model, stop: 'pause_turn', cari: 1 }));
    jawab = (b, n) => (n % 2 ? jeda(b) : galat(400, 'web_search tool error')); await klikRiset(ctx); assert.equal(calls.length, 2, 'pencarian berbayar diulang sendiri');
    assert.match(KL.items[id].err.u, /Jawaban sebelumnya tetap ditagih; jumlahnya tidak bisa dihitung/);
    calls = []; jawab = (b, n) => (n === 1 ? galat(400, 'web_search tool error') : balas(klikJawab(b, tgl))); await klikRiset(ctx); assert.ok(KL.items[id].report, 'yang ditolak sebelum ada jawaban tetap dicoba dengan alat lama');
    assert.match(aiErr({ kind: 'shape' }, { usd: 0.03, tak: true }).u, /0,030.*sebagian lagi jumlahnya/); assert.equal(aiErr({ kind: 'shape' }, { usd: 0 }).u, 'Tidak tercatat biaya.');
});
test('kunci: token sesi dan dua kunci yang menyambung ditolak; hitungan belanja minus tidak menambah batas', () => {
    for (const k of ['sk-ant-sid01-abcdefghijklmnopqrstuvwx', KUNCI + KUNCI]) { S.key = ''; assert.ok(saveKey(k, true), k); assert.equal(S.key, ''); assert.equal(mem.get(LS.key), undefined); }
    mem.set(LS.bud, JSON.stringify({ month: aiBud.month, usd: -100, calls: -3, avg: {} })); aiBudLoad(); assert.equal(aiLeft(), S.cfg.cap); assert.equal(aiBud.calls, 0);
});
