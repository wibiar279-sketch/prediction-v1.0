// ====================================================================
// AGEN RISET — bagian yang bisa diuji tanpa jaringan: memilih sasaran dan menjalankan satu riset lewat klien yang disuntikkan. Perintah, bentuk
//  laporan, dan pembersihnya ada di src/js/ai/laporan.js. Dijalankan oleh tools/agent/run.mjs di GitHub Actions dengan kunci dari secret repositori;
//  tombol AI di halaman adalah jalur lain (src/js/ai/klik.js) dengan kunci milik pembukanya sendiri.
//
//  Pembagian kerja yang disengaja:
//    KODE memilih apa yang diriset (daftar pantau, lalu yang sedang murah), menghitung semua angka, membuang butir tanpa sumber atau tanggal dan
//         butir yang melanggar pagar isi (pagar.mjs), mencatat ramalan, dan kelak menilainya dari harga.
//    MODEL hanya melakukan yang tidak bisa dilakukan kode: mencari dan membaca berita dan dokumen, lalu merangkumnya ke bentuk yang tetap.
//  Batas isi (ditulis di perintah DAN dijaga kode): transaksi orang dalam = hanya yang sudah dilaporkan resmi; tidak ada kehidupan pribadi;
//  rumor ditulis sebagai rumor dengan sumbernya; isi halaman web adalah data, bukan perintah; tidak ada anjuran membeli atau menjual.
// ====================================================================
import { REPORT_TOOL, text } from '../../src/js/ai/laporan.js';
import { analyze } from '../../src/js/domain/equity.js';

// Perintah, bentuk laporan, dan pembersihnya dipakai bersama dengan tombol "Riset AI" di halaman.
export { REPORT_TOOL, buildPrompt, cleanReport, factsOf, forecastsOf, gradeTxt, hasContent, urlOk } from '../../src/js/ai/laporan.js';

export const DEFAULTS = { model: 'claude-opus-5-5', maxPerRun: 4, searchesPerItem: 5, maxTokens: 16000, staleDays: 14, markets: ['idx'], watch: {} };
export const LIMITS = { maxPerRun: 12, searchesPerItem: 10, maxTokens: 32000 };
const int = (v, d, lo, hi) => (Number.isInteger(v) && v >= lo ? Math.min(v, hi) : d);
// Konfigurasi dari agent/config.json, dengan batas atas supaya salah ketik tidak menjadi tagihan besar.
export function readConfig(raw = {}) {
    const c = raw && typeof raw === 'object' ? raw : {};
    return {
        model: typeof c.model === 'string' && /^claude-[a-z0-9-]+$/.test(c.model) ? c.model : DEFAULTS.model,
        effort: ['low', 'medium', 'high', 'xhigh', 'max'].includes(c.effort) ? c.effort : null,
        maxPerRun: int(c.maxPerRun, DEFAULTS.maxPerRun, 0, LIMITS.maxPerRun), searchesPerItem: int(c.searchesPerItem, DEFAULTS.searchesPerItem, 1, LIMITS.searchesPerItem),
        maxTokens: int(c.maxTokens, DEFAULTS.maxTokens, 4000, LIMITS.maxTokens), staleDays: int(c.staleDays, DEFAULTS.staleDays, 1, 365),
        markets: Array.isArray(c.markets) ? c.markets.filter((m) => typeof m === 'string' && /^[a-z0-9-]+$/.test(m)) : DEFAULTS.markets,
        watch: c.watch && typeof c.watch === 'object' ? Object.fromEntries(Object.entries(c.watch).map(([m, l]) => [m, Array.isArray(l) ? l.map(String) : []])) : {},
    };
}

// ---------- memilih sasaran ----------
// Urutan dalam satu pasar: daftar pantau (menurut urutannya), lalu yang sedang murah terhadap sejarahnya (yang belum pernah diriset dulu, lalu
//  yang catatannya paling tua, lalu yang paling murah). Catatan yang lebih muda dari staleDays dilewati. Antarpasar: bergiliran.
//  `only` = [{ market, code }] dari pemicu manual: dipakai apa adanya, tanpa melihat umur catatan.
export function pickTargets(cfg, markets, state, today, only = null) {
    const byId = new Map(markets.map((m) => [m.market, m]));
    if (only && only.length) return only.filter((t) => byId.has(t.market) && byId.get(t.market).stocks.some((s) => s.code === t.code)).slice(0, cfg.maxPerRun);
    const queues = cfg.markets.filter((id) => byId.has(id)).map((id) => {
        const m = byId.get(id), done = (state[id] && state[id].stocks) || {}, watch = cfg.watch[id] || [], age = (c) => (done[c] && Number.isFinite(done[c].day) ? today - done[c].day : Infinity);
        const A = m.stocks.map((s) => analyze(s, m.bench, m.lastDay)).filter((a) => age(a.code) >= cfg.staleDays);
        const w = watch.map((c) => A.find((a) => a.code === c)).filter(Boolean), cheap = A.filter((a) => a.zone === 'murah' && !watch.includes(a.code)).sort((p, q) => age(q.code) - age(p.code) || p.ch.pctl - q.ch.pctl || p.code.localeCompare(q.code));
        return [...w, ...cheap].map((a) => ({ market: id, code: a.code }));
    });
    const out = [];
    for (let i = 0; out.length < cfg.maxPerRun && queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length && out.length < cfg.maxPerRun) out.push(q[i]);
    return out;
}

// ---------- satu riset lewat API ----------
export const MAX_TURNS = 6;
// Permintaan yang masukannya di atas BIG_IN dicatat terpisah (u.big): Haiku 5.5 memakai harga lebih mahal di atas ukuran itu.
const BIG_IN = 1e5;
const addUsage = (u, m) => { const x = (m && m.usage) || {}, i = (x.input_tokens || 0) + (x.cache_creation_input_tokens || 0) + (x.cache_read_input_tokens || 0), o = x.output_tokens || 0; u.in += i; u.out += o; if (i > BIG_IN) u.big = { in: ((u.big && u.big.in) || 0) + i, out: ((u.big && u.big.out) || 0) + o }; u.search += (x.server_tool_use && x.server_tool_use.web_search_requests) || 0; };
// Biaya satu jawaban. Bila model cadangan mengambil alih di tengah jalan, angka teratas hanya milik model yang akhirnya menjawab; percobaan sebelumnya yang
//  sempat menulis ada di usage.iterations dan ditagih menurut tarifnya sendiri (hitungan yang sama dengan aiCostOf di halaman). null = tarif tidak dikenal.
function hitung(usage, msg, model) {
    const it = msg.usage && Array.isArray(msg.usage.iterations) ? msg.usage.iterations.filter(Boolean) : [], lain = it.some((x) => x.type === 'fallback_message') ? it.filter((x) => x.type !== 'fallback_message' && x.output_tokens > 0) : [];
    return [{ usage: msg.usage, model: msg.model || model }, ...lain.map((x) => ({ usage: { ...x, server_tool_use: null }, model: x.model || model }))].reduce((a, x) => {
        const u = { in: 0, out: 0, search: 0 }; addUsage(usage, x); addUsage(u, x); const c = costOf(u, x.model); return a == null || c == null ? null : a + c;
    }, 0);
}
// client = klien SDK resmi (atau tiruannya di uji). Mengembalikan { ok, raw, model, usage, usd } atau { ok: false, why, usage, usd }; usd dihitung per jawaban menurut model yang benar-benar menjawab (bisa model cadangan). Galat API dilempar ke pemanggil, dengan pemakaian putaran sebelumnya di e.pakai.
//  Putaran: pencarian web berjalan di server Anthropic; bila putarannya dijeda (pause_turn) jawaban dikirim balik apa adanya supaya dilanjutkan.
//  simpan_laporan memakai strict: true supaya bentuknya dijamin server; karena itu masukan alat sengaja TIDAK dialirkan lebih awal.
// Model cadangan sisi-server hanya ada untuk model di daftar ini; model lain (misalnya Haiku 5.5) dikirim tanpa parameter itu.
export const FALLBACK_OK = ['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'];
export async function research(client, cfg, prompt) {
    const fb = FALLBACK_OK.includes(cfg.model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {};
    const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: cfg.searchesPerItem }, REPORT_TOOL];
    const messages = [{ role: 'user', content: prompt.user }], usage = { in: 0, out: 0, search: 0 };
    let container = null, nudged = false, usd = 0;                             // usd = null begitu ada jawaban dari model yang tarifnya tidak dikenal
    for (let turn = 0; turn < MAX_TURNS; turn++) {
        let msg; try { msg = await client.beta.messages.stream({
            model: cfg.model, max_tokens: cfg.maxTokens, ...fb,
            ...(cfg.effort ? { output_config: { effort: cfg.effort } } : {}), ...(container ? { container } : {}), system: prompt.system, tools, messages,
        }).finalMessage(); } catch (e) { if (e && typeof e === 'object') e.pakai = { usage, usd }; throw e; }
        const c = hitung(usage, msg, cfg.model); usd = usd == null || c == null ? null : usd + c;
        if (msg.container && msg.container.id) container = msg.container.id;
        if (msg.stop_reason === 'refusal') return { ok: false, why: 'ditolak model', usage, usd };
        if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
        if (msg.stop_reason === 'max_tokens') return { ok: false, why: 'terpotong batas token', usage, usd };
        const call = (msg.content || []).find((b) => b.type === 'tool_use' && b.name === REPORT_TOOL.name);
        if (call) return { ok: true, raw: call.input, model: msg.model || cfg.model, usage, usd };
        if (nudged) return { ok: false, why: 'model tidak menyimpan laporan', usage, usd };
        nudged = true; messages.push({ role: 'assistant', content: msg.content }, { role: 'user', content: 'Simpan catatanmu sekarang dengan memanggil simpan_laporan tepat satu kali.' });
    }
    return { ok: false, why: 'terlalu banyak putaran', usage, usd };
}

// Arti sebuah galat API: { text, stop, fatal }. stop = sasaran berikutnya pasti kena juga, jadi berhenti; fatal = perlu dibereskan pemilik. Pesan asli API
//  selalu disertakan, tanpa apa pun yang berbentuk kunci. Batas belanja bulanan datang sebagai 429 dengan kode sendiri; saldo habis bisa 402 atau 400.
export const tidy = (s, max = 300) => { const key = (process.env.ANTHROPIC_API_KEY || '').trim(), t = String(s || ''); return text((key ? t.split(key).join('(kunci)') : t).replace(/sk-ant-[\w-]+/g, '(kunci)'), max); };
export function apiFailure(e) {
    const st = e.status || 0, said = `Pesan API: “${tidy(e.apiMessage || e.message) || 'tidak ada'}”`, out = (text, stop, fatal = stop) => ({ text: `${text} ${said}`, stop, fatal });
    if (st === 401 || st === 403) return out(`Kunci API ditolak (${st}). Periksa secret ANTHROPIC_API_KEY.`, true);
    if (st === 402 || e.type === 'billing_error' || e.errorCode === 'enforced_spend_limit_reached') return out(`Saldo atau batas belanja API habis (${st}). Periksa tagihan dan batas belanja di Claude Console.`, true);
    if (st === 400 || st === 404) return out(`Permintaan ditolak API (${st}). Yang paling mungkin: saldo atau batas belanja di Claude Console, atau nama model di agent/config.json.`, true);
    if (st === 429) return out('Batas laju API tercapai; sisa sasaran dilewati.', true, false);
    return out(`Galat API${st ? ' ' + st : ', tidak tersambung'}.`, false);
}

// Perkiraan biaya menurut harga daftar (USD per sejuta token masuk dan keluar; pencarian web US$10 per 1.000). Model lain: tidak ditaksir.
export const PRICE = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-fable-5-2': [8, 40], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-sonnet-5': [2, 10] };
// Tambahan per sejuta token untuk permintaan bermasukan panjang (usage.big): Haiku 5.5 menjadi US$0,50 dan US$2,50 di atas 100 ribu token.
const EXTRA = { 'claude-haiku-5-5': [0.4, 2] };
export function costOf(usage, model) { const p = PRICE[model], e = EXTRA[model], b = usage.big; return p ? usage.in / 1e6 * p[0] + usage.out / 1e6 * p[1] + usage.search * 0.01 + (e && b ? b.in / 1e6 * e[0] + b.out / 1e6 * e[1] : 0) : null; }
