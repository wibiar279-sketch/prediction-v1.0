import { aiAvgAdd, aiBudAdd, aiBudOk, aiCap, aiEstTxt, famOf } from './budget.js';
import { echoContent, sseFeed, sseNew, sseResult, sseSplit } from './sse.js';
import { aiErr, aiFail, aiWaitStep } from './status.js';
import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { safeUrl } from '../core/dom.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { isObj, str } from '../core/util.js';
import { tandaiKalimat } from '../domain/pagar.js';

// Penanda sumber [S1], [S2] … hanya ditulis kode dari kutipan API. Yang diketik model sendiri (atau disuruh halaman web) dihapus dari teks utuhnya, juga bila
//  terpotong di dua blok atau disarangkan ("[S[S1]1]"), supaya tidak dianggap kutipan. Selama itu penanda yang asli dititipkan sebagai karakter privat.
const TITIP = /[\uE000\uE001]/g, titip = (n) => '\uE000' + n + '\uE001', bersih = (t) => { for (;;) { const u = t.replace(/\s?\[\s*S\s*\d+\s*\]/gi, ''); if (u === t) return t; t = u; } }, pasang = (t) => bersih(t).replace(/\uE000(\d+)\uE001/g, '[S$1]');
const aiHead = (key) => ({ 'x-api-key': key, 'anthropic-version': CFG.AI_VER, 'anthropic-dangerous-direct-browser-access': 'true' });
// Satu permintaan ke API. Dikirim beraliran (stream) bila bisa; jawaban dirakit menjadi bentuk yang sama dengan jawaban biasa.
//  Dua jam pasir: batas total (CFG.AI_TIMEOUT) dan batas diam (CFG.AI_IDLE: tidak ada data sama sekali selama itu = sambungan dianggap mati).
async function aiPost(key, body, ac, onProgress) {
    const stop = (why) => { ac.why = ac.why || why; ac.abort(); };
    const total = setTimeout(stop, CFG.AI_TIMEOUT, 'lama'); let idle = setTimeout(stop, CFG.AI_IDLE, 'diam'), st = null;
    const bump = () => { clearTimeout(idle); idle = setTimeout(stop, CFG.AI_IDLE, 'diam'); };
    // Pemakaian yang sempat terbaca sebelum aliran putus atau dihentikan. Jumlah pencarian baru ditulis API di akhir, jadi diisi dari yang terlihat.
    const terpakai = () => (st && st.msg ? { usage: Object.assign({ server_tool_use: { web_search_requests: st.searches } }, st.msg.usage), served: st.msg.model } : {});
    const headers = Object.assign({ 'content-type': 'application/json' }, aiHead(key));
    if (body.fallbacks) headers['anthropic-beta'] = CFG.AI_FALLBACK_BETA;
    try {
        const r = await fetch(CFG.AI_URL, { method: 'POST', signal: ac.signal, headers, body: JSON.stringify(S.noStream ? body : Object.assign({ stream: true }, body)) });
        if (!r.ok || !r.body || !/event-stream/i.test(r.headers.get('content-type') || '')) {       // ditolak, atau perantara mengirim jawaban utuh
            let j = null; try { j = await r.json(); } catch (e) { j = null; }
            if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; er.code = str(j && j.error && j.error.details && j.error.details.error_code, 60); throw er; }
            if (!isObj(j)) throw aiFail('empty');
            return j;
        }
        const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '', putus = '';
        st = sseNew();
        for (;;) {
            let x; try { x = await reader.read(); } catch (e) { if (e && e.name === 'AbortError') throw e; putus = str(e && e.message, 80) || 'putus'; break; }      // API sudah menjawab: ini bukan "tidak sampai"
            const { done, value } = x;
            if (done) break;
            bump(); buf += dec.decode(value, { stream: true });
            const p = sseSplit(buf); buf = p.rest; p.events.forEach((ev) => sseFeed(st, ev));
            if (onProgress) onProgress(st);
            if (st.err) break;
        }
        // Galat atau putus DI TENGAH aliran: sebagian jawaban sudah dibuat, jadi bisa tetap ditagih. Pemakaian yang sempat terbaca ikut dilaporkan.
        if (st.err || !st.done || !st.msg) throw aiFail('stream', { ...terpakai(), putus, detail: str(st.err && st.err.message, 140), overloaded: !!(st.err && /overloaded/i.test(st.err.type || '')) });
        return sseResult(st);
    } catch (e) { if (e && e.name === 'AbortError') throw aiFail('henti', { ...terpakai(), why: ac.why || 'lama' }); throw e; } finally { clearTimeout(total); clearTimeout(idle); }
}
// Satu panggilan (dengan lanjutan "pause_turn" bila pencarian belum selesai).
//  opt: { search, uses, max, effort, schema, model, kind }
//  Mengembalikan { text, noted, sources: [{ u, t }], nCited, searched, gagalCari, jeda, cut, refused, model, usd }
//   searched  = pencarian yang benar-benar memberi hasil; gagalCari = yang dibalas galat oleh Anthropic
//   jeda      = pencarian masih "pause_turn" sesudah empat giliran, jadi catatannya belum tentu lengkap
//   noted   = teks dengan penanda [S1], [S2] … tepat di belakang kalimat yang dikutip API dari sumber itu
//   sources = sumber yang DIKUTIP dulu (nCited pertama), lalu hasil pencarian lain yang tidak dikutip
export async function aiCall(system, user, opt) {
    opt = opt || {};
    if (!S.key) throw aiFail('nokey');
    // Batas diperiksa sebelum tindakan dimulai. Langkah lanjutan dari tindakan yang sudah dibayar diteruskan: menghentikannya di tengah jalan membuang yang
    //  sudah dibayar demi menghemat langkah termurahnya. Batas 0 tetap menolak semuanya.
    if (!aiBudOk() && !((S.aiRun.usd > 0 || S.aiRun.tak) && aiCap() > 0)) throw aiFail('cap');
    const key = S.key, model = opt.model || S.cfg.model || CFG.AI_MODEL, kinds = opt.search ? CFG.AI_SEARCH.slice() : [null], ac = new AbortController();
    // Model cadangan di sisi server: bila pengaman Anthropic menolak permintaan, API mengulangnya sendiri di model cadangan dalam panggilan yang sama.
    //  Tidak tersedia untuk Haiku. Bila API menolak isian ini, permintaan diulang tanpa isian (tidak ditagih), sama seperti "effort" dan skema.
    let ki = 0, useEffort = !!opt.effort && !S.noEffort[model], useSchema = !!opt.schema && !opt.search && !S.noSchema[model], spent = 0, dijawab = false;
    let useFallback = !!CFG.AI_FALLBACK_BETA && famOf(model) !== 'haiku' && !!CFG.PRICE[famOf(model)] && !S.noFallback[model];      // dikosongkan di config = dimatikan
    // dijawab: sudah ada jawaban yang bisa ditagih, juga bila tarif modelnya tidak dikenal sehingga `spent` tetap 0.
    const charge = (served, usage) => { const c = aiBudAdd(served || model, usage); dijawab = true; if (c != null) { spent += c; if (S.aiRun) S.aiRun.usd += c; } else if (S.aiRun) S.aiRun.tak = true; };
    const progress = (st) => { if (!S.aiWait) return; const say = st.chars ? 'menulis jawaban • ' + nf(st.chars) + ' huruf' : st.searches ? 'mencari di web • pencarian ke-' + st.searches : ''; if (say && say !== S.aiWait.live) { S.aiWait.live = say; aiWaitStep(S.aiWait.step); } };
    S.aiAbort = ac;
    try {
        for (let guard = 0; guard < 6; guard++) {
            const body = { model, max_tokens: opt.max || 8000, system, messages: [{ role: 'user', content: user }] }, oc = {};
            if (kinds[ki]) { const tool = { type: kinds[ki], name: 'web_search', max_uses: opt.uses || CFG.AI_SEARCH_USES }; if (kinds[ki] !== 'web_search_20250305') tool.allowed_callers = ['direct']; body.tools = [tool]; }
            if (useEffort) oc.effort = opt.effort;
            // Keluaran berskema: API menjamin JSON-nya sah dan sesuai skema. Hanya untuk panggilan tanpa pencarian web (tidak bisa digabung dengan kutipan).
            if (useSchema) oc.format = { type: 'json_schema', schema: opt.schema };
            if (Object.keys(oc).length) body.output_config = oc;
            if (useFallback) body.fallbacks = 'default';
            try {
                const segs = [], cited = [], found = []; let searched = 0, gagalCari = 0, j = null;
                for (let turn = 0; turn < 4; turn++) {                 // "pause_turn": pencarian belum selesai, lanjutkan giliran yang sama
                    j = await aiPost(key, body, ac, progress);               // kunci yang sama untuk semua lanjutan, juga bila diganti di tengah jalan
                    charge(j.model, j.usage);                      // tarif mengikuti model yang BENAR-BENAR menjawab (bisa model cadangan)
                    (Array.isArray(j.content) ? j.content : []).forEach((b) => {
                        if (!isObj(b)) return;
                        if (b.type === 'text') { const cs = (Array.isArray(b.citations) ? b.citations : []).filter((x) => isObj(x) && safeUrl(x.url)); cs.forEach((x) => cited.push({ u: x.url, t: str(x.title, 120) })); segs.push({ t: String(b.text || '').replace(TITIP, ''), c: cs.map((x) => x.url) }); }
                        else if (b.type === 'web_search_tool_result') {
                            if (Array.isArray(b.content)) { searched++; b.content.forEach((x) => { if (isObj(x) && safeUrl(x.url)) found.push({ u: x.url, t: str(x.title, 120) }); }); }
                            else if (isObj(b.content) && b.content.error_code && b.content.error_code !== 'max_uses_exceeded') gagalCari++;
                        }
                    });
                    if (j.stop_reason !== 'pause_turn') break;
                    body.messages = body.messages.concat([{ role: 'assistant', content: echoContent(j.content) }]);
                }
                const idx = {}, sources = [];
                const add = (s) => { if (!idx[s.u] && sources.length < 40) { sources.push(s); idx[s.u] = sources.length; } };
                cited.forEach(add); const nCited = sources.length; found.forEach(add);
                const mark = (c) => c.filter((u, i) => idx[u] && c.indexOf(u) === i).map((u) => titip(idx[u])).join('');
                if (S.key === key) { S.aiSt = 'siap'; emit('kunci:sah'); }
                aiAvgAdd(opt.kind, model, spent);
                return { text: bersih(segs.map((s) => s.t).join('')), noted: pasang(segs.map((s) => (s.c.length ? tandaiKalimat(s.t, mark(s.c)) : s.t)).join('')), sources, nCited, searched, gagalCari, jeda: j.stop_reason === 'pause_turn', cut: j.stop_reason === 'max_tokens', refused: j.stop_reason === 'refusal', model, served: str(j.model, 60) || model, usd: spent };
            } catch (e) {
                e.model = model;
                if (e.usage) { charge(e.served, e.usage); e.usage = null; }               // putus, dihentikan, atau kehabisan waktu: yang sempat terbaca tetap dicatat
                if (e.status === 401 && S.key === key) S.aiSt = 'tolak';
                // Yang diulang sendiri hanya permintaan yang DITOLAK sebelum ada jawaban (tidak ditagih): jenis alat pencarian lama/baru, isian "effort", atau skema.
                if (e.status === 400 && !dijawab) {
                    const m = String(e.message || '');
                    if (kinds[ki] && ki < kinds.length - 1 && /web_search|tool/i.test(m)) { ki++; continue; }
                    if (useFallback && /fallback|anthropic-beta|beta/i.test(m)) { useFallback = false; S.noFallback[model] = true; continue; }
                    if (!S.noStream && /\bstream/i.test(m)) { S.noStream = true; continue; }
                    if (useEffort && /effort|output_config|thinking/i.test(m)) { useEffort = false; S.noEffort[model] = true; continue; }
                    if (useSchema && /output_config|output_format|json_schema|schema|format/i.test(m)) { useSchema = false; S.noSchema[model] = true; continue; }
                }
                throw e;
            }
        }
        throw aiFail('empty');
    } finally { if (S.aiAbort === ac) S.aiAbort = null; }
}
// Tes sambungan: menanyakan daftar model (GET), tidak mengirim teks dan tidak memakai pencarian, jadi tidak ada token yang ditagih.
//  uji = [jenis taksiran, nama tombol] termurah di halaman itu, untuk saran bila alamat daftar model tidak terjangkau.
export async function aiTest(uji = ['tanya', '✦ Tanya']) {
    if (S.busy.test) return;
    if (!S.key) { S.aiTestRes = { ok: false, x: aiErr(aiFail('nokey'), 0) }; emit('render:settings'); return; }
    const key = S.key, model = S.cfg.model || CFG.AI_MODEL, ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    let hasil, status = S.aiSt;
    S.busy.test = true; S.aiTestRes = null; emit('render:settings');
    try {
        const r = await fetch(CFG.AI_MODELS_URL + '/' + encodeURIComponent(model), { signal: ac.signal, headers: aiHead(key) });
        let j = null; try { j = await r.json(); } catch (e) { j = null; }
        if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; er.model = model; throw er; }
        status = 'siap'; hasil = { ok: true, t: 'Kunci diterima dan model "' + str((j && j.display_name) || model, 60) + '" dikenal. Tes ini tidak memakai token.', ts: Date.now() };
    } catch (e) {
        if (e.status === 401) status = 'tolak';
        hasil = { ok: false, x: e.status ? aiErr(e, 0) : { a: e.name === 'AbortError' ? 'Tes terlalu lama dan dihentikan.' : 'Tes tidak bisa dijalankan dari browser ini (alamat daftar model tidak terjangkau).', u: 'Tidak ada biaya.', l: 'Ini belum berarti kuncinya salah. Cara lain mengetes: tekan tombol ' + uji[1] + ' (' + aiEstTxt(uji[0]) + ').' } };
    }
    if (S.key === key) { S.aiSt = status; S.aiTestRes = hasil; if (hasil.ok) emit('kunci:sah'); }                       // kunci diganti saat menunggu: hasil untuk kunci lama tidak ditampilkan
    clearTimeout(t); S.busy.test = false; emit('render');
}
// Langkah 2 riset (menyalin catatan menjadi isian berskema). Bila model perapi tidak dikenal kunci ini (404, tidak ditagih), dipakai model pilihan pengguna.
export async function aiFormat(system, user, schema, max = CFG.AI_TOK.rapi) {
    const o = { max, schema, kind: 'rapi', effort: CFG.AI_EFFORT_FMT };
    if (!S.noFmt) { try { return await aiCall(system, user, Object.assign({ model: CFG.AI_FMT_MODEL }, o)); } catch (e) { if (e.status !== 404) throw e; S.noFmt = true; } }
    return aiCall(system, user, o);
}
export const jsonOf = (text) => { const m = String(text == null ? '' : text).match(/\{[\s\S]*\}/); if (!m) return null; try { const o = JSON.parse(m[0]); return isObj(o) ? o : null; } catch (e) { return null; } };
export const strList = (a, n, len) => (Array.isArray(a) ? a : []).map((x) => str(x, len)).filter(Boolean).slice(0, n);
