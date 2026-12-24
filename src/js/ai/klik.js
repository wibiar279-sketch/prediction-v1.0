// ====================================================================
// AI KLIK — riset satu saham atau satu koin yang HANYA jalan saat pembuka halaman menekan tombolnya, dengan kunci API miliknya sendiri.
//  Bedanya dengan agen terjadwal (tools/agent/): yang memicu orang, bukan jadwal; bisa untuk kode mana pun; hasilnya tinggal di browser ini.
//  Isi dan batasnya sama dengan agen, karena perintah dan pembersihnya sama (ai/laporan.js, domain/pagar.js). Dua hal lebih ketat daripada agen:
//   • Alamat sumber tidak ditulis model. Ia menunjuk nomor, kode mengambil alamatnya dari hasil pencarian yang dikirim API.
//   • Catatan yang sudah dibayar disimpan DULU sebelum dirapikan, jadi tidak hilang bila langkah kedua gagal.
//  Hasilnya tidak pernah mengubah zona, skor, saringan, atau grafik. Ramalannya dicatat dan dinilai kode dari harga yang benar-benar terjadi.
// ====================================================================
import { aiCall, aiFormat, jsonOf } from './client.js';
import { KLIK_FMT, KLIK_SCHEMA, buildAskPrompt, buildNotePrompt, cleanReport, dariNomor, forecastsOf, hasContent, okReport } from './laporan.js';
import { KLIK_HEADS, bagianCatatan, srcList } from './sumber.js';
import { aiBusy, aiErr, aiErrLine, aiFail, aiWaitStart, aiWaitStep, aiWaitStop } from './status.js';
import { CFG } from '../config.js';
import { emit } from '../core/bus.js';
import { safeUrl, setText } from '../core/dom.js';
import { S } from '../core/state.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin, isObj, str } from '../core/util.js';
import { addForecasts, resolveLog } from '../domain/agentlog.js';
import { lastW } from '../domain/equity.js';
import { saring } from '../domain/pagar.js';

// items: { 'idx:BBCA': catatan }; log: ramalan; buang: catatan lama yang dilepas; penuh: penyimpanan browser menolak.
export const KL = { items: {}, log: [], buang: 0, penuh: false };
export const klikId = (market, code) => market + ':' + code;
const hariIni = () => Math.floor((Date.now() + 7 * 36e5) / 864e5);      // tanggal WIB
const ID = /^[a-z]{2,12}:[A-Z0-9.&-]{1,20}$/;

// ---------- simpanan (selalu dibaca dengan hati-hati: isinya bisa rusak atau diubah) ----------
const sumber = (a) => (Array.isArray(a) ? a : []).filter((x) => isObj(x) && safeUrl(x.u)).slice(0, 40).map((x) => ({ u: x.u, t: str(x.t, 120) }));
const angka = (x) => (fin(x) && x >= 0 ? x : 0);
function rapihkan(r) {
    if (!isObj(r) || !fin(r.ts)) return null;
    const out = { ts: r.ts, day: fin(r.day) ? r.day : Math.floor(r.ts / 864e5), w: fin(r.w) ? r.w : null, model: str(r.model, 60), searched: angka(r.searched), usd: angka(r.usd), note: typeof r.note === 'string' ? r.note.slice(0, 20000) : '', sources: sumber(r.sources), nCited: 0, buangCatatan: angka(r.buangCatatan), dibuang: angka(r.dibuang), cut: r.cut === true, report: okReport(r.report) ? r.report : null, q: null };
    out.nCited = Math.min(out.sources.length, angka(r.nCited));
    if (isObj(r.q) && typeof r.q.q === 'string' && typeof r.q.teks === 'string') out.q = { ts: fin(r.q.ts) ? r.q.ts : r.ts, q: str(r.q.q, 500), teks: r.q.teks.slice(0, 8000), sources: sumber(r.q.sources), dibuang: angka(r.q.dibuang), model: str(r.q.model, 60), usd: angka(r.q.usd), cut: r.q.cut === true };
    return out.note || out.report || out.q ? out : null;
}
function bacaItems() {
    const raw = lsGet(LS.klik, null), out = {};
    if (isObj(raw) && isObj(raw.items)) Object.keys(raw.items).forEach((k) => { const r = ID.test(k) ? rapihkan(raw.items[k]) : null; if (r) out[k] = r; });
    return out;
}
const okLog = (e) => isObj(e) && ID.test(klikId(e.market, e.code)) && fin(e.w) && (e.h === 13 || e.h === 52) && fin(e.p) && e.p > 0 && e.p < 1 && (e.y === null || e.y === 0 || e.y === 1);
const bacaLog = () => { const l = lsGet(LS.klog, []); return (Array.isArray(l) ? l : []).filter(okLog).slice(-CFG.KLIK.LOG); };
export function klikLoad() {
    const kerja = S.busy.klik, sedang = kerja ? KL.items[kerja] : null;
    KL.items = bacaItems(); KL.log = bacaLog();
    if (kerja && sedang) KL.items[kerja] = sedang;
}
const bekal = (r) => { const x = { ...r }; delete x.err; delete x.qErr; return x; };                 // galat tidak dibawa ke kunjungan berikutnya
const waktu = (r) => Math.max(r.ts || 0, (r.q && r.q.ts) || 0);
// Menulis satu catatan. Simpanan dibaca ulang dulu, supaya catatan yang baru dibuat di tab lain tidak tertimpa. Lebih dari CFG.KLIK.MAX, atau browser
//  menolak karena penuh: yang paling lama dilepas, dan jumlahnya diberitahukan.
function simpan(id) {
    const semua = { ...bacaItems(), [id]: bekal(KL.items[id]) }, urut = Object.keys(semua).sort((a, b) => (a === id ? -1 : b === id ? 1 : waktu(semua[b]) - waktu(semua[a])));
    let n = Math.min(urut.length, CFG.KLIK.MAX), ok = false;
    while (n > 0 && !(ok = lsSet(LS.klik, { v: 1, items: Object.fromEntries(urut.slice(0, n).map((k) => [k, semua[k]])) }))) n = n > 1 ? Math.floor(n / 2) : 0;
    KL.penuh = !ok;
    if (ok) { KL.buang += urut.length - n; const galat = KL.items[id]; KL.items = Object.fromEntries(urut.slice(0, n).map((k) => [k, k === id ? galat : semua[k]])); }
}
export function klikHapus(id) {
    const semua = bacaItems(); delete semua[id]; delete KL.items[id];
    lsSet(LS.klik, { v: 1, items: semua }); gambar(id);
}
export function klikHapusSemua() { KL.items = {}; KL.log = []; KL.buang = 0; KL.penuh = false; try { localStorage.removeItem(LS.klik); localStorage.removeItem(LS.klog); } catch (e) { /* tidak ada yang dihapus */ } gambar(''); }

// ---------- ramalan: dinilai kode, terpisah dari rekam jejak agen ----------
function catat(ctx, rec) {
    const baru = forecastsOf(ctx.m.market, ctx.st, rec.report).map((e) => ({ ...e, w: fin(rec.w) ? rec.w : e.w }));
    if (!baru.length) return;
    KL.log = addForecasts(bacaLog(), baru).slice(-CFG.KLIK.LOG); lsSet(LS.klog, KL.log);
}
// series(market, code) → { st, bench } untuk pasar yang datanya sedang terbuka; selain itu null dan ramalannya menunggu dibuka.
export function klikNilai(series) { const r = resolveLog(bacaLog(), series); KL.log = r.log; if (r.done) lsSet(LS.klog, r.log); return r.done; }

// ---------- tindakan ----------
//  ctx = { m: data pasar, st: seri, grade: golongan laporan keuangan, extra: baris angka tambahan }
const gambar = (id) => { emit('render:klik', id); emit('render:aichip'); };
const ubah = (id, x) => { KL.items[id] = Object.assign({}, KL.items[id], x); };
async function rapikan(ctx, id) {
    const a = KL.items[id];
    if (!a || !str(a.note, 40)) throw aiFail('empty');
    aiWaitStep('Langkah 2 dari 2: menyalin catatan menjadi isian, lalu diperiksa kode');
    const r2 = await aiFormat(KLIK_FMT, 'CATATAN RISET tentang ' + ctx.st.code + ':\n' + a.note + '\n\nDAFTAR SUMBER:\n' + (srcList(a.sources) || '(tidak ada)'), KLIK_SCHEMA, CFG.AI_TOK.rapiklik);
    ubah(id, { usd: angka(a.usd) + angka(r2.usd) }); simpan(id);
    if (r2.refused) throw aiFail('refused');
    const o = jsonOf(r2.text);
    if (!o || r2.cut) throw aiFail(r2.cut ? 'cut' : 'shape');
    const { report, dropped } = cleanReport(dariNomor(o, a.sources), a.day);
    if (!hasContent(report)) throw aiFail('kosong');
    ubah(id, { report, dibuang: dropped, err: null }); simpan(id);
    catat(ctx, KL.items[id]);
}
async function jalan(ctx, say, field, f) {
    const id = klikId(ctx.m.market, ctx.st.code);
    if (aiBusy()) return;
    S.busy.klik = id; S.busy.klikQ = field === 'qErr'; aiWaitStart(say); ubah(id, { [field]: null }); gambar(id);
    try { await f(id); } catch (e) { ubah(id, { [field]: aiErr(e, S.aiRun.usd) }); }
    S.busy.klik = ''; S.busy.klikQ = false; aiWaitStop(); gambar(id);
    const g = KL.items[id] && KL.items[id][field];
    setText('live', g ? 'AI untuk ' + ctx.st.code + ' gagal. ' + aiErrLine(g) : 'AI untuk ' + ctx.st.code + ' selesai.');
}
export const klikRiset = (ctx) => jalan(ctx, 'Langkah 1 dari 2: AI mencari di web dan menulis catatan', 'err', async (id) => {
    const day = hariIni(), p = buildNotePrompt(ctx.m, ctx.st, day, { fundGrade: ctx.grade, extra: ctx.extra, uses: CFG.KLIK.USES });
    const r1 = await aiCall(p.system, p.user, { search: true, uses: CFG.KLIK.USES, max: CFG.AI_TOK.klik, effort: CFG.AI_EFFORT, kind: 'klik' });
    if (r1.refused) throw aiFail('refused');
    if (!str(r1.text, 60)) throw aiFail(r1.cut ? 'cut' : 'empty');
    // Catatan disaring sebelum disimpan, jadi kalimat yang melanggar tidak tampil dan tidak ikut disalin ke langkah 2.
    const c = saring(r1.noted, r1.sources, bagianCatatan(KLIK_HEADS)), lama = KL.items[id] || {};
    KL.items[id] = { ts: Date.now(), day, w: lastW(ctx.st), model: r1.served || r1.model, searched: r1.searched, usd: angka(r1.usd), note: c.teks.slice(0, 20000), buangCatatan: c.n, sources: r1.sources, nCited: r1.nCited, cut: r1.cut, report: null, dibuang: 0, err: null, q: lama.q || null };
    simpan(id);
    if (r1.cut) throw aiFail('cut1');
    await rapikan(ctx, id);
});
export const klikRapikan = (ctx) => jalan(ctx, 'Menyalin catatan menjadi isian', 'err', (id) => rapikan(ctx, id));
export const klikTanya = (ctx, tanya) => {
    const q = str(tanya, 500); if (!q) return Promise.resolve();
    return jalan(ctx, 'AI mencari jawaban', 'qErr', async (id) => {
        const p = buildAskPrompt(ctx.m, ctx.st, hariIni(), q, { fundGrade: ctx.grade, extra: ctx.extra, uses: CFG.KLIK.ASK });
        const r = await aiCall(p.system, p.user, { search: true, uses: CFG.KLIK.ASK, max: CFG.AI_TOK.tanya, effort: CFG.AI_EFFORT, kind: 'tanya' });
        if (r.refused) throw aiFail('refused');
        if (!str(r.text, 5)) throw aiFail(r.cut ? 'cut' : 'empty');
        const c = saring(r.noted, r.sources);
        ubah(id, { q: { ts: Date.now(), q, teks: c.teks.slice(0, 8000), dibuang: c.n, sources: r.sources.slice(0, 20), model: r.served || r.model, usd: angka(r.usd), cut: r.cut }, qErr: null });
        if (!fin(KL.items[id].ts)) ubah(id, { ts: Date.now(), note: '', sources: [], report: null });
        simpan(id);
    });
};
