import { aiCall, aiFormat, jsonOf } from './client.js';
import { AI_RULES } from './prompts.js';
import { FMT_RULES, srcList, srcPick } from './sumber.js';
import { aiBusy, aiErr, aiErrLine, aiFail, aiPaint, aiWaitStart, aiWaitStep, aiWaitStop } from './status.js';
import { CFG, DAY } from '../config.js';
import { emit } from '../core/bus.js';
import { hostOf, setText } from '../core/dom.js';
import { nf, tglUtc, usd } from '../core/format.js';
import { S } from '../core/state.js';
import { LS, lsSet } from '../core/storage.js';
import { fin, isObj, str } from '../core/util.js';
import { saring } from '../domain/pagar.js';

// ====================================================================
// FAKTA MAKRO LEWAT AI (i2) — untuk hal yang TIDAK punya sumber gratis yang bisa dibaca browser: keputusan dan jadwal rapat The Fed,
//  arus ETF bulan berjalan, imbal hasil obligasi, indeks dolar, status peraturan. Hanya jalan saat tombolnya ditekan.
//
//  Penjaga supaya AI tidak mengarang:
//   • Dua langkah seperti riset koin: catatan teks dengan pencarian web, lalu disalin ke isian berskema.
//   • Tiap fakta WAJIB menunjuk nomor sumber dari hasil pencarian (alamatnya diambil kode) dan WAJIB bertanggal.
//   • Angka di luar rentang wajar ditolak; tanggal di masa depan atau lebih tua dari CFG.MAKRO_MAX_DAYS hari ditolak.
//   • Bila ada data otomatis untuk hal yang sama (emas, target The Fed), keduanya dibandingkan dan selisihnya ditampilkan.
//     Hitungan halaman TETAP memakai data otomatis: fakta dari AI hanya ditampilkan, tidak pernah masuk skor atau korelasi.
// ====================================================================
// [kunci, label, satuan ('' = teks), batas bawah, batas atas]
const MAKRO_KEYS = [
    ['fed_batas_bawah', 'Batas bawah target suku bunga The Fed', '%', 0, 12], ['fed_batas_atas', 'Batas atas target suku bunga The Fed', '%', 0, 12],
    ['fed_keputusan_terakhir', 'Keputusan rapat The Fed terakhir', ''], ['fed_rapat_berikutnya', 'Rapat The Fed berikutnya', ''],
    ['imbal_hasil_10_tahun', 'Imbal hasil obligasi AS 10 tahun', '%', 0, 20], ['indeks_dolar_dxy', 'Indeks dolar (DXY)', 'poin', 50, 200],
    ['emas_usd_per_ons', 'Harga emas', 'US$ per ons', 200, 50000], ['perak_usd_per_ons', 'Harga perak', 'US$ per ons', 2, 2000],
    ['etf_btc_arus_bulan_berjalan', 'Arus bersih ETF spot Bitcoin AS, bulan berjalan', 'US$ miliar', -30, 30],
    ['clarity_act', 'Status RUU struktur pasar kripto AS (CLARITY Act)', '']
];
const MAKRO_PRIMER = ['federalreserve.gov', 'newyorkfed.org', 'treasury.gov', 'sec.gov', 'congress.gov', 'senate.gov', 'farside.co.uk', 'sosovalue.com', 'lbma.org.uk', 'cmegroup.com', 'ojk.go.id', 'kemenkeu.go.id'];
const AI_MAKRO_SYSTEM = AI_RULES + '\n' + [
    'TUGAS: cari keadaan TERBARU untuk daftar di bawah memakai alat pencarian web (paling banyak 4 pencarian; utamakan situs resmi seperti federalreserve.gov). Tanggal hari ini ada di pesan pengguna.',
    'Tulis TEKS BIASA, satu baris per butir, dengan bentuk persis: "KUNCI: nilai | per YYYY-MM-DD | keterangan paling banyak 25 kata". Untuk butir yang tidak kamu temukan sumbernya, tulis "KUNCI: tidak ditemukan". Jangan menebak dan jangan memakai ingatan: hanya yang kamu baca di hasil pencarian.',
    'Butir:',
    MAKRO_KEYS.map((k) => '- ' + k[0] + ' = ' + k[1] + (k[2] ? ' (angka, ' + k[2] + ')' : ' (kalimat pendek)')).join('\n'),
    'Catatan: untuk fed_keputusan_terakhir sebut tanggal rapat dan hasilnya (naik/tahan/turun berapa); untuk fed_rapat_berikutnya sebut tanggalnya; arus ETF negatif berarti arus keluar.'
].join('\n');
const MAKRO_SCHEMA = { type: 'object', additionalProperties: false, required: ['butir', 'tidak_ditemukan'], properties: {
    butir: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['kunci', 'angka', 'teks', 'per_tanggal', 'sumber'], properties: { kunci: { type: 'string', enum: MAKRO_KEYS.map((k) => k[0]) }, angka: { type: 'number' }, teks: { type: 'string' }, per_tanggal: { type: 'string' }, sumber: { type: 'array', items: { type: 'integer' } } } } },
    tidak_ditemukan: { type: 'array', items: { type: 'string' } } } };
const AI_MAKRO_FMT = FMT_RULES + '\n' + '4. Butir yang ditulis "tidak ditemukan" masuk ke daftar "tidak_ditemukan" (isi kuncinya), bukan ke "butir". Untuk butir berupa kalimat, isi "teks" dan beri "angka" 0. Untuk butir berupa angka, isi "angka" (tanpa satuan) dan salin keterangannya ke "teks". "per_tanggal" berbentuk YYYY-MM-DD.\nJAWAB HANYA DENGAN JSON INI, tanpa teks lain: {"butir":[{"kunci":"fed_batas_atas","angka":0,"teks":"","per_tanggal":"2026-01-31","sumber":[1]}],"tidak_ditemukan":[""]}';
// Memeriksa isian fakta makro. Mengembalikan { ok: [...], tolak: [{ k, why }], miss: [kunci] } atau null bila bentuknya salah.
export function aiCheckMakro(o, sources, nCited, now) {
    if (!isObj(o) || !Array.isArray(o.butir)) return null;
    const src = Array.isArray(sources) ? sources : [], ok = [], tolak = [], seen = {};
    o.butir.slice(0, 30).forEach((b) => {
        const def = MAKRO_KEYS.filter((k) => k[0] === (b && b.kunci))[0];
        if (!def || seen[def[0]]) return;
        seen[def[0]] = true;
        const ss = srcPick(b.sumber, src), t = Date.parse(String(b.per_tanggal || '') + 'T00:00:00Z'), num = !!def[2], val = Number(b.angka), teks = str(String(b.teks || '').replace(/\s*\[S\d+\]/g, ''), 300);
        const no = (why) => tolak.push({ k: def[0], label: def[1], why });
        if (!ss.length) return no('AI tidak menunjuk sumber');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.per_tanggal || '')) || !fin(t)) return no('tanpa tanggal yang sah');
        if (t > now + 2 * DAY) return no('bertanggal di masa depan (' + b.per_tanggal + ')');
        if (now - t > CFG.MAKRO_MAX_DAYS * DAY) return no('sudah lebih dari ' + CFG.MAKRO_MAX_DAYS + ' hari (' + b.per_tanggal + ')');
        if (num && (!fin(val) || val < def[3] || val > def[4])) return no('angkanya di luar rentang wajar (' + nf(val, 2) + ')');
        if (!num && teks.length < 8) return no('keterangannya kosong');
        if (teks && saring(teks, ss, () => ({ laporan: /^fed_/.test(def[0]) })).n) return no('kalimatnya ditolak saringan isi');
        const it = { k: def[0], label: def[1], unit: def[2], val: num ? val : null, teks, t, src: ss.map((s) => s.u), cek: ss.some((s) => src.indexOf(s) < nCited), prim: ss.some((s) => MAKRO_PRIMER.some((d) => { const h = hostOf(s.u); return h === d || h.endsWith('.' + d); })), beda: '' };
        // dibandingkan dengan data otomatis bila ada
        const sp = S.ref.spot || {}, gold = sp.XAU ? sp.XAU.px : S.ref.gold ? S.ref.gold.px : null, fed = S.ref.fed;
        if (it.k === 'emas_usd_per_ons' && gold && Math.abs(val / gold - 1) > 0.05) it.beda = 'Berbeda ' + nf(Math.abs(val / gold - 1) * 100, 0) + '% dari harga otomatis (' + usd(gold) + '): periksa.';
        if (it.k === 'perak_usd_per_ons' && sp.XAG && Math.abs(val / sp.XAG.px - 1) > 0.05) it.beda = 'Berbeda ' + nf(Math.abs(val / sp.XAG.px - 1) * 100, 0) + '% dari harga otomatis (' + usd(sp.XAG.px) + '): periksa.';
        if (it.k === 'fed_batas_atas' && fed && fin(fed.hi) && Math.abs(val - fed.hi) > 0.001) it.beda = 'Data NY Fed per ' + tglUtc(fed.date) + ' menunjukkan ' + nf(fed.hi, 2) + '%. Bisa karena keputusan baru yang belum berlaku; halaman tetap memakai data NY Fed.';
        if (it.k === 'fed_batas_bawah' && fed && fin(fed.lo) && Math.abs(val - fed.lo) > 0.001) it.beda = 'Data NY Fed per ' + tglUtc(fed.date) + ' menunjukkan ' + nf(fed.lo, 2) + '%.';
        ok.push(it);
    });
    const got = {}; ok.forEach((x) => { got[x.k] = true; }); tolak.forEach((x) => { got[x.k] = true; });
    return { ok, tolak, miss: MAKRO_KEYS.filter((k) => !got[k[0]]).map((k) => k[1]) };
}
// Baris The Fed: "The Fed menahan suku bunga" adalah laporan, bukan anjuran menahan aset. Tanda pembuka seperti - atau ` tidak mengubahnya.
const barisFed = (b) => ({ laporan: /^[\s`"'*•-]*fed_/i.test(b) });
// Simpanan dari versi sebelum saringan isi ada (tanpa hitungan buangannya) disaring saat dibaca.
export function saringMakroLama(m) {
    if (!isObj(m.vInfo)) m.vInfo = null;
    if (fin(m.buang)) return m;
    const c = saring(typeof m.note === 'string' ? m.note : '', m.sources, barisFed); m.note = c.teks; m.buang = c.n;
    if (m.v) m.v.ok = m.v.ok.filter((x) => { const s = x.teks ? saring(String(x.teks), [], () => ({ laporan: /^fed_/.test(x.k) })).n : 0; m.buang += s; return !s; });
    return m;
}
export const okMakro = (m) => isObj(m) && fin(m.ts) && (!m.v || (isObj(m.v) && Array.isArray(m.v.ok) && Array.isArray(m.v.tolak) && m.v.tolak.every(isObj) && Array.isArray(m.v.miss) && m.v.ok.every((x) => isObj(x) && typeof x.label === 'string' && Array.isArray(x.src))));
export async function aiMakro() {
    if (aiBusy()) return;
    const prev = S.makro;
    S.busy.makro = true; aiWaitStart('Langkah 1 dari 2: AI mencari fakta terbaru di web'); S.makro = Object.assign({}, prev, { err: null }); aiPaint(); emit('render:arus');
    try {
        const now = Date.now(), r1 = await aiCall(AI_MAKRO_SYSTEM, 'Tanggal hari ini: ' + new Date(now).toISOString().slice(0, 10) + '. Cari butir-butir itu sekarang.', { search: true, uses: 4, max: CFG.AI_TOK.makro, effort: CFG.AI_EFFORT, kind: 'makro' });
        if (r1.refused) throw aiFail('refused');
        if (!str(r1.text, 20)) throw aiFail(r1.cut ? 'cut' : 'empty');
        const c = saring(r1.noted, r1.sources, barisFed), lama = prev && prev.v ? prev : null;
        S.makro = { ts: now, model: r1.model, searched: r1.searched, jeda: !!r1.jeda, note: c.teks.slice(0, 8000), buang: c.n, sources: r1.sources.slice(0, 30), nCited: Math.min(30, r1.nCited), usd: r1.usd, v: lama ? lama.v : null, vTs: lama ? lama.vTs || lama.ts : null, vInfo: lama ? lama.vInfo || { model: lama.model, searched: lama.searched, usd: lama.usd, buang: lama.buang } : null, err: null };
        lsSet(LS.makro, S.makro);
        if (!r1.searched && r1.gagalCari > 0) throw aiFail('cari');
        aiWaitStep('Langkah 2 dari 2: merapikan dan memeriksa');
        const r2 = await aiFormat(AI_MAKRO_FMT, 'CATATAN fakta makro:\n' + S.makro.note + '\n\nDAFTAR SUMBER:\n' + (srcList(S.makro.sources) || '(tidak ada)'), MAKRO_SCHEMA);
        S.makro.usd += r2.usd;
        const v = aiCheckMakro(jsonOf(r2.text), S.makro.sources, S.makro.nCited, now);
        if (!v) throw aiFail(r2.cut ? 'cut' : 'shape');
        S.makro.v = v; S.makro.vTs = now; S.makro.vInfo = null; lsSet(LS.makro, S.makro);
    } catch (e) { S.makro = Object.assign({}, S.makro, { err: aiErr(e, S.aiRun) }); }
    S.busy.makro = false; aiWaitStop(); emit('render');
    setText('live', S.makro.err ? 'Fakta makro lewat AI gagal. ' + aiErrLine(S.makro.err) : 'Fakta makro lewat AI selesai: ' + S.makro.v.ok.length + ' diterima, ' + S.makro.v.tolak.length + ' ditolak.');
}
