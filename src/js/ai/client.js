import { aiAvgAdd, aiBudAdd, aiBudOk, aiEstTxt } from './budget.js';
import { aiErr, aiFail } from './status.js';
import { CFG } from '../config.js';
import { safeUrl } from '../core/dom.js';
import { S } from '../core/state.js';
import { isObj, str } from '../core/util.js';
import { renderAll, renderSettings } from '../ui/sections.js';

const aiHead = () => ({ 'x-api-key': S.key, 'anthropic-version': CFG.AI_VER, 'anthropic-dangerous-direct-browser-access': 'true' });
async function aiPost(body, ac) {
    const t = setTimeout(() => { ac.why = ac.why || 'lama'; ac.abort(); }, CFG.AI_TIMEOUT);
    try {
        const r = await fetch(CFG.AI_URL, { method: 'POST', signal: ac.signal, headers: Object.assign({ 'content-type': 'application/json' }, aiHead()), body: JSON.stringify(body) });
        let j = null; try { j = await r.json(); } catch (e) { j = null; }
        if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; throw er; }
        if (!isObj(j)) throw aiFail('empty');
        return j;
    } catch (e) { if (e && e.name === 'AbortError') e.why = ac.why || 'lama'; throw e; } finally { clearTimeout(t); }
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
    let ki = 0, useEffort = !!opt.effort && !S.noEffort[model], useSchema = !!opt.schema && !opt.search && !S.noSchema[model], spent = 0;
    S.aiAbort = ac;
    try {
        for (let guard = 0; guard < 6; guard++) {
            const body = { model, max_tokens: opt.max || 8000, system, messages: [{ role: 'user', content: user }] }, oc = {};
            if (kinds[ki]) { const tool = { type: kinds[ki], name: 'web_search', max_uses: opt.uses || CFG.AI_SEARCH_USES }; if (kinds[ki] !== 'web_search_20250305') tool.allowed_callers = ['direct']; body.tools = [tool]; }
            if (useEffort) oc.effort = opt.effort;
            // Keluaran berskema: API menjamin JSON-nya sah dan sesuai skema. Hanya untuk panggilan tanpa pencarian web (tidak bisa digabung dengan kutipan).
            if (useSchema) oc.format = { type: 'json_schema', schema: opt.schema };
            if (Object.keys(oc).length) body.output_config = oc;
            try {
                const segs = [], cited = [], found = []; let searched = 0, j = null;
                for (let turn = 0; turn < 4; turn++) {                 // "pause_turn": pencarian belum selesai, lanjutkan giliran yang sama
                    j = await aiPost(body, ac);
                    const c = aiBudAdd(model, j.usage);
                    if (c != null) { spent += c; if (S.aiRun) S.aiRun.usd += c; }
                    (Array.isArray(j.content) ? j.content : []).forEach((b) => {
                        if (!isObj(b)) return;
                        if (b.type === 'text') { const cs = (Array.isArray(b.citations) ? b.citations : []).filter((x) => isObj(x) && safeUrl(x.url)); cs.forEach((x) => cited.push({ u: x.url, t: str(x.title, 120) })); segs.push({ t: String(b.text || ''), c: cs.map((x) => x.url) }); }
                        else if (b.type === 'web_search_tool_result') (Array.isArray(b.content) ? b.content : []).forEach((x) => { if (isObj(x) && safeUrl(x.url)) found.push({ u: x.url, t: str(x.title, 120) }); });
                        else if (b.type === 'server_tool_use') searched++;
                    });
                    if (j.stop_reason !== 'pause_turn') break;
                    body.messages = body.messages.concat([{ role: 'assistant', content: j.content }]);
                }
                const idx = {}, sources = [];
                const add = (s) => { if (!idx[s.u] && sources.length < 40) { sources.push(s); idx[s.u] = sources.length; } };
                cited.forEach(add); const nCited = sources.length; found.forEach(add);
                const mark = (c) => c.filter((u, i) => idx[u] && c.indexOf(u) === i).map((u) => '[S' + idx[u] + ']').join('');
                S.aiSt = 'siap'; aiAvgAdd(opt.kind, model, spent);
                return { text: segs.map((s) => s.t).join(''), noted: segs.map((s) => s.t + mark(s.c)).join(''), sources, nCited, searched, cut: j.stop_reason === 'max_tokens', refused: j.stop_reason === 'refusal', model, usd: spent };
            } catch (e) {
                e.model = model;
                if (e.status === 401) S.aiSt = 'tolak';
                // Yang diulang sendiri hanya permintaan yang DITOLAK sebelum ada jawaban (tidak ditagih): jenis alat pencarian lama/baru, isian "effort", atau skema.
                if (e.status === 400 && spent === 0) {
                    const m = String(e.message || '');
                    if (kinds[ki] && ki < kinds.length - 1 && /web_search|tool/i.test(m)) { ki++; continue; }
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
    if (!S.key) { S.aiTestRes = { ok: false, x: aiErr(aiFail('nokey'), 0) }; renderSettings(); return; }
    const model = S.cfg.model || CFG.AI_MODEL, ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    S.busy.test = true; S.aiTestRes = null; renderSettings();
    try {
        const r = await fetch(CFG.AI_MODELS_URL + '/' + encodeURIComponent(model), { signal: ac.signal, headers: aiHead() });
        let j = null; try { j = await r.json(); } catch (e) { j = null; }
        if (!r.ok) { const er = new Error((j && j.error && j.error.message) || 'HTTP ' + r.status); er.status = r.status; er.model = model; throw er; }
        S.aiSt = 'siap'; S.aiTestRes = { ok: true, t: 'Kunci diterima dan model "' + str((j && j.display_name) || model, 60) + '" dikenal. Tes ini tidak memakai token.', ts: Date.now() };
    } catch (e) {
        if (e.status === 401) S.aiSt = 'tolak';
        S.aiTestRes = { ok: false, x: e.status ? aiErr(e, 0) : { a: e.name === 'AbortError' ? 'Tes terlalu lama dan dihentikan.' : 'Tes tidak bisa dijalankan dari browser ini (alamat daftar model tidak terjangkau).', u: 'Tidak ada biaya.', l: 'Ini belum berarti kuncinya salah. Cara lain mengetes: minta "Komentar AI" pada satu koin (' + aiEstTxt('komentar') + ').' } };
    }
    clearTimeout(t); S.busy.test = false; renderAll();
}
export const jsonOf = (text) => { const m = String(text == null ? '' : text).match(/\{[\s\S]*\}/); if (!m) return null; try { const o = JSON.parse(m[0]); return isObj(o) ? o : null; } catch (e) { return null; } };
export const strList = (a, n, len) => (Array.isArray(a) ? a : []).map((x) => str(x, len)).filter(Boolean).slice(0, n);
