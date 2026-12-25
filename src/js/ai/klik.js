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
import { addForecasts, awalRamalan, resolveLog, sebabBuntu } from '../domain/agentlog.js';
import { saring } from '../domain/pagar.js';

// items: { 'idx:BBCA': catatan }; log: ramalan; buang: catatan lama yang dilepas; belum: catatan yang ditolak penyimpanan browser (hanya ada di tab ini);
//  lepas: kode catatan lama yang dilepas; kabar: { id, gagal } pekerjaan terakhir, supaya hasilnya terlihat juga dari kode lain.
export const KL = { items: {}, log: [], buang: 0, lepas: [], belum: new Set(), kabar: null };
export const klikId = (market, code) => market + ':' + code;
const hariIni = () => Math.floor((Date.now() + 7 * 36e5) / 864e5);      // tanggal WIB
const ID = /^[a-z]{2,12}:[A-Z0-9.&-]{1,20}$/, pasarOf = (id) => id.split(':')[0];
// Umur data harga kode ini (hari) bila sudah terlalu tua untuk mencatat ramalan; 0 = masih layak. Yang dibaca tanggal seri itu sendiri, bukan tanggal
//  pasarnya: satu saham yang gagal diambil bisa tertinggal jauh di belakang yang lain.
export function klikBasi(ctx, day = hariIni()) { const n = day - (fin(ctx.st.lastDay) ? ctx.st.lastDay : ctx.m.lastDay); return n > (ctx.m.kind === 'kripto' ? CFG.KLIK.BASI_K : CFG.KLIK.BASI) ? n : 0; }

// ---------- simpanan (selalu dibaca dengan hati-hati: isinya bisa rusak atau diubah) ----------
const sumber = (a) => (Array.isArray(a) ? a : []).filter((x) => isObj(x) && safeUrl(x.u)).slice(0, 40).map((x) => ({ u: x.u, t: str(x.t, 120) }));
const angka = (x) => (fin(x) && x >= 0 ? x : 0), okTs = (t) => fin(t) && t >= Date.UTC(2020, 0, 1) && t <= Date.now() + 864e5;
const awalOk = (x) => (isObj(x) && fin(x.w) ? { w: x.w, ...(x.rs > 0 && x.rb > 0 ? { rs: x.rs, rb: x.rb } : {}) } : null);
// Satu riset (catatan langkah 1 dan, bila sudah jadi, laporannya). Dipakai untuk yang sekarang dan untuk `lama` (laporan sebelum "Riset ulang").
function riset(r) {
    const out = { ts: r.ts, day: fin(r.day) ? r.day : Math.floor(r.ts / 864e5), awal: awalOk(r.awal), basi: angka(r.basi), model: str(r.model, 60), searched: angka(r.searched), usd: angka(r.usd), note: typeof r.note === 'string' ? r.note.slice(0, 20000) : '', sources: sumber(r.sources), nCited: 0, buangCatatan: angka(r.buangCatatan), dibuang: angka(r.dibuang), cut: r.cut === true, jeda: r.jeda === true, tak: ['penuh', 'awal'].includes(r.tak) ? r.tak : '', report: okReport(r.report) ? r.report : null };
    out.nCited = Math.min(out.sources.length, angka(r.nCited)); return out;
}
function rapihkan(r) {
    if (!isObj(r) || !okTs(r.ts)) return null;
    const out = { ...riset(r), q: null, lama: null };
    if (isObj(r.lama) && okTs(r.lama.ts) && okReport(r.lama.report)) out.lama = riset(r.lama);
    if (isObj(r.q) && typeof r.q.q === 'string' && typeof r.q.teks === 'string') out.q = { ts: okTs(r.q.ts) ? r.q.ts : r.ts, q: str(r.q.q, 500), teks: r.q.teks.slice(0, 8000), sources: sumber(r.q.sources), dibuang: angka(r.q.dibuang), model: str(r.q.model, 60), usd: angka(r.q.usd), cut: r.q.cut === true, jeda: r.q.jeda === true, gagal: r.q.gagal === true };
    return out.note || out.report || out.lama || out.q ? out : null;
}
function bacaItems() {
    const raw = lsGet(LS.klik, null), out = {};
    if (isObj(raw) && isObj(raw.items)) Object.keys(raw.items).forEach((k) => { const r = ID.test(k) ? rapihkan(raw.items[k]) : null; if (r) out[k] = r; });
    return out;
}
const okLog = (e) => isObj(e) && ID.test(klikId(e.market, e.code)) && Number.isInteger(e.w) && e.w > 0 && e.w < 1e5 && (e.h === 13 || e.h === 52) && fin(e.p) && e.p > 0 && e.p < 1 && (e.y === null || e.y === 0 || e.y === 1);
const bacaLog = () => { const l = lsGet(LS.klog, []); return (Array.isArray(l) ? l : []).filter(okLog).slice(-CFG.KLIK.LOG); };
// Isi penyimpanan → isi halaman. Yang hanya ada di tab ini tidak ikut hilang: pesan galat, catatan yang ditolak penyimpanan, dan yang sedang dikerjakan.
function pasang(tersimpan) {
    const out = { ...tersimpan };
    Object.keys(KL.items).forEach((k) => {
        const x = KL.items[k], galat = { ...(x.err ? { err: x.err } : {}), ...(x.qErr ? { qErr: x.qErr } : {}) };
        if (KL.belum.has(k) || S.busy.klik === k) out[k] = x; else if (out[k]) out[k] = { ...out[k], ...galat }; else if (x.err || x.qErr) out[k] = galat;
    });
    KL.items = out;
}
export function klikLoad() { pasang(bacaItems()); KL.log = bacaLog(); }
const bekal = (r) => { const x = { ...r }; delete x.err; delete x.qErr; return x; };                 // galat tidak dibawa ke kunjungan berikutnya
const waktu = (r) => Math.max(r.ts || 0, (r.q && r.q.ts) || 0);
// Menulis satu catatan. Simpanan dibaca ulang dulu, supaya yang baru dibuat di tab lain tidak tertimpa; untuk kode yang sama, `tanya` hanya mengganti
//  tanya jawabnya dan riset tidak menghapus tanya jawab yang lebih baru. Lebih dari CFG.KLIK.MAX, atau browser menolak karena penuh: yang paling lama
//  dilepas satu per satu, dan jumlahnya diberitahukan.
function simpan(id, tanya = false) {
    const ada = bacaItems(), dulu = ada[id], kini = bekal(KL.items[id]), qBaru = dulu && dulu.q && (!kini.q || dulu.q.ts > kini.q.ts) ? dulu.q : kini.q || null;
    const isi = !dulu ? kini : tanya ? (KL.belum.has(id) ? kini : { ...dulu, q: kini.q }) : { ...kini, q: qBaru };
    const semua = { ...ada, [id]: isi }, urut = Object.keys(semua).sort((a, b) => (a === id ? -1 : b === id ? 1 : waktu(semua[b]) - waktu(semua[a])));
    let n = Math.min(urut.length, CFG.KLIK.MAX);
    const tulis = () => lsSet(LS.klik, { v: 1, items: Object.fromEntries(urut.slice(0, n).map((k) => [k, semua[k]])) });
    while (n > 0 && !tulis()) n--;
    const galat = KL.items[id]; KL.items[id] = { ...isi, ...(galat.err ? { err: galat.err } : {}), ...(galat.qErr ? { qErr: galat.qErr } : {}) };
    if (!n) { KL.belum.add(id); return; }
    KL.belum.delete(id); KL.buang += urut.length - n; KL.lepas.push(...urut.slice(n).map((k) => k.split(':')[1])); pasang(Object.fromEntries(urut.slice(0, n).map((k) => [k, semua[k]])));
}
export function klikHapus(id) {
    const semua = bacaItems(); delete semua[id]; delete KL.items[id]; KL.belum.delete(id);
    lsSet(LS.klik, { v: 1, items: semua }); gambar(id);
}
// Hanya pasar milik halaman yang menekannya: tombol di Riset kripto tidak menghapus catatan saham. Tanpa daftar = semuanya.
export function klikHapusSemua(pasar = null) {
    const kena = (m) => !pasar || pasar.includes(m), sisa = Object.fromEntries(Object.entries(bacaItems()).filter(([k]) => !kena(pasarOf(k)))), log = bacaLog().filter((e) => !kena(e.market));
    try { if (Object.keys(sisa).length) lsSet(LS.klik, { v: 1, items: sisa }); else localStorage.removeItem(LS.klik); if (log.length) lsSet(LS.klog, log); else localStorage.removeItem(LS.klog); } catch (e) { /* tidak ada yang dihapus */ }
    Object.keys(KL.items).forEach((k) => { if (kena(pasarOf(k))) { delete KL.items[k]; KL.belum.delete(k); } });
    KL.log = log; KL.buang = 0; KL.lepas = []; KL.kabar = null; gambar('');
}

// ---------- ramalan: dinilai kode, terpisah dari rekam jejak agen ----------
//  Mengembalikan sebabnya bila tidak tercatat ('awal' = titik awal harganya tidak ada, 'penuh' = ditolak penyimpanan browser); '' bila tercatat.
function catat(ctx, rec) {
    if (rec.basi || !['m13', 'm52'].some((k) => fin(rec.report.peluang[k]))) return '';
    const baru = forecastsOf(ctx.m.market, ctx.st, rec.report, rec.awal);
    if (!baru.length) return 'awal';
    KL.log = addForecasts(bacaLog(), baru).slice(-CFG.KLIK.LOG); return lsSet(LS.klog, KL.log) ? '' : 'penuh';
}
// series(market, code) → { st, bench } untuk pasar yang datanya sedang terbuka; selain itu null dan ramalannya menunggu dibuka.
//  D = data pasar yang terbuka: ramalannya yang tidak akan bisa dinilai ditandai (tb), supaya pasar lain tidak terus mengajak membukanya.
export function klikNilai(series, D = null) {
    const r = resolveLog(bacaLog(), series); let ubah = r.done;
    KL.log = !D ? r.log : r.log.map((e) => { if (e.market !== D.market || e.y != null) return e; const tb = !!sebabBuntu(e, D); if (tb === !!e.tb) return e; ubah++; const x = { ...e }; if (tb) x.tb = 1; else delete x.tb; return x; });
    if (ubah) lsSet(LS.klog, KL.log); return r.done;
}

// ---------- tindakan ----------
//  ctx = { m: data pasar, st: seri, grade: golongan laporan keuangan, extra: baris angka tambahan }
const gambar = (id) => { emit('render:klik', id); emit('render:aichip'); };
const ubah = (id, x) => { KL.items[id] = Object.assign({}, KL.items[id], x); };
async function rapikan(ctx, id) {
    const a = KL.items[id];
    if (!a || !str(a.note, 40)) throw aiFail('empty');
    aiWaitStep('Langkah 2 dari 2: menyalin catatan menjadi isian, lalu diperiksa kode');
    ubah(id, { err: null });
    const r2 = await aiFormat(KLIK_FMT, 'CATATAN RISET tentang ' + ctx.st.code + ':\n' + a.note + '\n\nDAFTAR SUMBER:\n' + (srcList(a.sources) || '(tidak ada)'), KLIK_SCHEMA, CFG.AI_TOK.rapiklik);
    ubah(id, { usd: angka(a.usd) + angka(r2.usd) }); simpan(id);
    if (r2.refused) throw aiFail('refused');
    const o = jsonOf(r2.text);
    if (!o || r2.cut) throw aiFail(r2.cut ? 'cut2' : 'shape');
    const { report, dropped } = cleanReport(dariNomor(o, a.sources, a.note), a.day);
    // Butirnya ada tetapi ringkasannya habis disaring: laporan yang sudah dibayar tetap dipakai, dan sebabnya ditulis.
    //  Bisa habis di langkah 1 (catatannya sudah tanpa ringkasan saat disalin) atau di sini.
    if (!report.ringkas) report.ringkas = str(o.ringkas, 5) || a.buangCatatan > 0 ? 'Ringkasannya kosong atau dibuang saringan isi. Butir di bawah lolos pemeriksaan.' : 'AI tidak menulis ringkasan.';
    if (!hasContent(report)) throw aiFail('kosong');
    const jadi = { report, dibuang: dropped, err: null, lama: null };
    ubah(id, { ...jadi, tak: catat(ctx, { ...KL.items[id], ...jadi }) }); simpan(id);
}
async function jalan(ctx, say, field, f) {
    const id = klikId(ctx.m.market, ctx.st.code);
    if (aiBusy()) return;
    S.busy.klik = id; S.busy.klikQ = field === 'qErr'; aiWaitStart(say); KL.kabar = null; const lepas = KL.lepas.length; ubah(id, { [field]: null }); gambar(id); setText('live', 'AI untuk ' + ctx.st.code + ' mulai bekerja.');
    try { await f(id); } catch (e) { ubah(id, { [field]: aiErr(e, S.aiRun.usd) }); }
    const g = KL.items[id] && KL.items[id][field], hilang = KL.lepas.slice(lepas);
    KL.kabar = { id, gagal: !!g }; S.busy.klik = ''; S.busy.klikQ = false; aiWaitStop(); gambar(id);
    setText('live', (g ? 'AI untuk ' + ctx.st.code + ' gagal. ' + aiErrLine(g) : 'AI untuk ' + ctx.st.code + ' selesai.') + (hilang.length ? ' Catatan lama ' + hilang.join(', ') + ' dilepas karena tempatnya penuh.' : ''));
}
export const klikRiset = (ctx) => jalan(ctx, 'Langkah 1 dari 2: AI mencari di web dan menulis catatan', 'err', async (id) => {
    const day = hariIni(), p = buildNotePrompt(ctx.m, ctx.st, day, { fundGrade: ctx.grade, extra: ctx.extra, uses: CFG.KLIK.USES });
    const r1 = await aiCall(p.system, p.user, { search: true, uses: CFG.KLIK.USES, max: CFG.AI_TOK.klik, effort: CFG.AI_EFFORT, kind: 'klik' });
    if (r1.refused) throw aiFail('refused');
    if (!str(r1.text, 60)) throw aiFail(r1.cut ? 'cut' : 'empty');
    // Catatan disaring sebelum disimpan, jadi kalimat yang melanggar tidak tampil dan tidak ikut disalin ke langkah 2.
    const c = saring(r1.noted, r1.sources, bagianCatatan(KLIK_HEADS)), dulu = KL.items[id] || {};
    if (!str(c.teks, 40)) throw aiFail('empty');
    // "Riset ulang" tidak membuang laporan yang ada: ia disimpan sebagai `lama` sampai laporan barunya jadi.
    const lama = okReport(dulu.report) ? riset(dulu) : dulu.lama || null;
    KL.items[id] = { ts: Date.now(), day, awal: awalRamalan(ctx.st, ctx.m.bench, day), basi: klikBasi(ctx, day), model: r1.served || r1.model, searched: r1.searched, usd: angka(r1.usd), note: c.teks.slice(0, 20000), buangCatatan: c.n, sources: r1.sources, nCited: r1.nCited, cut: r1.cut, jeda: !!r1.jeda, tak: '', report: null, dibuang: 0, err: null, q: dulu.q || null, lama };
    simpan(id);
    if (!r1.searched && r1.gagalCari > 0) throw aiFail('cari');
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
        ubah(id, { q: { ts: Date.now(), q, teks: c.teks.slice(0, 8000), dibuang: c.n, sources: r.sources.slice(0, 20), model: r.served || r.model, usd: angka(r.usd), cut: r.cut, jeda: !!r.jeda, gagal: !r.searched && r.gagalCari > 0 }, qErr: null });
        if (!fin(KL.items[id].ts)) ubah(id, { ts: Date.now(), note: '', sources: [], report: null });
        simpan(id, true);
    });
};
