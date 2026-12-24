import { aiAvgAdd, aiBudAdd, aiBudOk, aiEstTxt, famOf } from './budget.js';
import { echoContent, sseFeed, sseNew, sseResult, sseSplit } from './sse.js';
import { aiErr, aiFail, aiWaitStep } from './status.js';
import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { safeUrl } from '../core/dom.js';
import { nf } from '../core/format.js';
import { S } from '../core/state.js';
import { isObj, str } from '../core/util.js';

const aiHead = () => ({ 'x-api-key': S.key, 'anthropic-version': CFG.AI_VER, 'anthropic-dangerous-direct-browser-access': 'true' });
// Satu permintaan ke API. Dikirim beraliran (stream) bila bisa; jawaban dirakit menjadi bentuk yang sama dengan jawaban biasa.
//  Dua jam pasir: batas total (CFG.AI_TIMEOUT) dan batas diam (CFG.AI_IDLE: tidak ada data sama sekali selama itu = sambungan dianggap mati).
async function aiPost(body, ac, onProgress) {
    const stop = () => { ac.why = ac.why || 'lama'; ac.abort(); };
    const total = setTimeout(stop, CFG.AI_TIMEOUT); let idle = setTimeout(stop, CFG.AI_IDLE);
    const bump = () => { clearTimeout(idle); idle = setTimeout(stop, CFG.AI_IDLE); };
    const headers = Object.assign({ 'content-type': 'application/json' }, aiHead());
    if (body.fallbacks) headers['anthropic-beta'] = CFG.AI_FALLBACK_BETA;
    try {
        const r = await fetch(CFG.AI_URL, { method: 'POST', signal: ac.signal, headers, body: JSON.stringify(S.noStream ? body : Object.assign({ stream: true }, body)) });
        if (!r.ok || !r.body || !/event-stream/i.test(r.headers.get('content-type') || '')) {       // ditolak, atau perantara mengirim jawaban utuh
            let j = null; try { j = await r.json(); } catch (e) { j = null; }
            if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; throw er; }
            if (!isObj(j)) throw aiFail('empty');
            return j;
        }
        const reader = r.body.getReader(), dec = new TextDecoder(), st = sseNew(); let buf = '';
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            bump(); buf += dec.decode(value, { stream: true });
            const p = sseSplit(buf); buf = p.rest; p.events.forEach((ev) => sseFeed(st, ev));
            if (onProgress) onProgress(st);
            if (st.err) break;
        }
        // Galat atau putus DI TENGAH aliran: sebagian jawaban sudah dibuat, jadi bisa tetap ditagih. Pemakaian yang sempat terbaca ikut dilaporkan.
        if (st.err || !st.done || !st.msg) throw aiFail('stream', { usage: st.msg && st.msg.usage, served: st.msg && st.msg.model, detail: str(st.err && st.err.message, 140), overloaded: !!(st.err && /overloaded/i.test(st.err.type || '')) });
        return sseResult(st);
    } catch (e) { if (e && e.name === 'AbortError') e.why = ac.why || 'lama'; throw e; } finally { clearTimeout(total); clearTimeout(idle); }
}
// Satu panggilan (dengan lanjutan "pause_turn" bila pencarian belum selesai).
//  opt: { search, uses, max, effort, schema, model, kind }
//  Mengembalikan { text, noted, sources: [{ u, t }], nCited, searched, cut, refused, model, usd }
//   noted   = teks dengan penanda [S1], [S2] … tepat di belakang kalimat yang dikutip API dari sumber itu
//   sources = sumber yang DIKUTIP dulu (nCited pertama), lalu hasil pencarian lain yang tidak dikutip
export async function aiCall(system, user, opt) {
    opt = opt || {};
    if (!S.key) throw aiFail('nokey');
    if (!aiBudOk()) throw aiFail('cap');
    const model = opt.model || S.cfg.model || CFG.AI_MODEL, kinds = opt.search ? CFG.AI_SEARCH.slice() : [null], ac = new AbortController();
    // Model cadangan di sisi server: bila pengaman Anthropic menolak permintaan, API mengulangnya sendiri di model cadangan dalam panggilan yang sama.
    //  Tidak tersedia untuk Haiku. Bila API menolak isian ini, permintaan diulang tanpa isian (tidak ditagih), sama seperti "effort" dan skema.
    let ki = 0, useEffort = !!opt.effort && !S.noEffort[model], useSchema = !!opt.schema && !opt.search && !S.noSchema[model], spent = 0;
    let useFallback = !!CFG.AI_FALLBACK_BETA && famOf(model) !== 'haiku' && !!CFG.PRICE[famOf(model)] && !S.noFallback[model];      // dikosongkan di config = dimatikan
    const charge = (served, usage) => { const c = aiBudAdd(served || model, usage); if (c != null) { spent += c; if (S.aiRun) S.aiRun.usd += c; } };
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
                const segs = [], cited = [], found = []; let searched = 0, j = null;
                for (let turn = 0; turn < 4; turn++) {                 // "pause_turn": pencarian belum selesai, lanjutkan giliran yang sama
                    j = await aiPost(body, ac, progress);
                    charge(j.model, j.usage);                      // tarif mengikuti model yang BENAR-BENAR menjawab (bisa model cadangan)
                    (Array.isArray(j.content) ? j.content : []).forEach((b) => {
                        if (!isObj(b)) return;
                        if (b.type === 'text') { const cs = (Array.isArray(b.citations) ? b.citations : []).filter((x) => isObj(x) && safeUrl(x.url)); cs.forEach((x) => cited.push({ u: x.url, t: str(x.title, 120) })); segs.push({ t: String(b.text || ''), c: cs.map((x) => x.url) }); }
                        else if (b.type === 'web_search_tool_result') (Array.isArray(b.content) ? b.content : []).forEach((x) => { if (isObj(x) && safeUrl(x.url)) found.push({ u: x.url, t: str(x.title, 120) }); });
                        else if (b.type === 'server_tool_use') searched++;
                    });
                    if (j.stop_reason !== 'pause_turn') break;
                    body.messages = body.messages.concat([{ role: 'assistant', content: echoContent(j.content) }]);
                }
                const idx = {}, sources = [];
                const add = (s) => { if (!idx[s.u] && sources.length < 40) { sources.push(s); idx[s.u] = sources.length; } };
                cited.forEach(add); const nCited = sources.length; found.forEach(add);
                const mark = (c) => c.filter((u, i) => idx[u] && c.indexOf(u) === i).map((u) => '[S' + idx[u] + ']').join('');
                S.aiSt = 'siap'; aiAvgAdd(opt.kind, model, spent);
                return { text: segs.map((s) => s.t).join(''), noted: segs.map((s) => s.t + mark(s.c)).join(''), sources, nCited, searched, cut: j.stop_reason === 'max_tokens', refused: j.stop_reason === 'refusal', model, served: str(j.model, 60) || model, usd: spent };
            } catch (e) {
                e.model = model;
                if (e.kind === 'stream' && e.usage) { charge(e.served, e.usage); e.usage = null; }
                if (e.status === 401) S.aiSt = 'tolak';
                // Yang diulang sendiri hanya permintaan yang DITOLAK sebelum ada jawaban (tidak ditagih): jenis alat pencarian lama/baru, isian "effort", atau skema.
                if (e.status === 400 && spent === 0) {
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
export async function aiTest() {
    if (S.busy.test) return;
    if (!S.key) { S.aiTestRes = { ok: false, x: aiErr(aiFail('nokey'), 0) }; emit('render:settings'); return; }
    const model = S.cfg.model || CFG.AI_MODEL, ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    S.busy.test = true; S.aiTestRes = null; emit('render:settings');
    try {
        const r = await fetch(CFG.AI_MODELS_URL + '/' + encodeURIComponent(model), { signal: ac.signal, headers: aiHead() });
        let j = null; try { j = await r.json(); } catch (e) { j = null; }
        if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; er.model = model; throw er; }
        S.aiSt = 'siap'; S.aiTestRes = { ok: true, t: 'Kunci diterima dan model "' + str((j && j.display_name) || model, 60) + '" dikenal. Tes ini tidak memakai token.', ts: Date.now() };
    } catch (e) {
        if (e.status === 401) S.aiSt = 'tolak';
        S.aiTestRes = { ok: false, x: e.status ? aiErr(e, 0) : { a: e.name === 'AbortError' ? 'Tes terlalu lama dan dihentikan.' : 'Tes tidak bisa dijalankan dari browser ini (alamat daftar model tidak terjangkau).', u: 'Tidak ada biaya.', l: 'Ini belum berarti kuncinya salah. Cara lain mengetes: ajukan satu pertanyaan lewat tombol ✦ Tanya (' + aiEstTxt('tanya') + ').' } };
    }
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
