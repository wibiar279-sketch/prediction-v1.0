// Jalankan uji mundur dari data di research/cache/ dan tulis hasilnya:
//   research/backtest-result.json   hasil lengkap (per tanggal pembentukan, semua jangka)
//   src/js/content/backtest.js      ringkasan bertanggal yang ditampilkan halaman
// Urutan kerja: node tools/backtest/fetch.mjs → node tools/backtest/run.mjs → npm run build
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CFG } from '../../src/js/config.js';
import { HORIZONS, WEEK, baseRate, bucketsOf, buildPanel, icByCohort, summarize, universeOf, verdictOf } from './lib.mjs';
import { feeTests } from './fees.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), CACHE = path.join(ROOT, 'research/cache');
const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null), iso = (t) => new Date(t).toISOString().slice(0, 10);

// ---------- KLAIM YANG DIUJI (ditulis sebelum hasil dilihat) ----------
// `bagian` dan `poin` hanya keterangan tempat kriteria itu di skor SEKARANG (diperbarui di v2.3); klaim, ciri, arah, dan jangka tidak pernah diubah sesudah hasil dilihat.
// sign = arah yang diklaim halaman: +1 berarti "ciri makin besar, hasil makin besar". target: 'mati' (turun 90%+ dalam dolar) atau 'x' (selisih terhadap Bitcoin).
export const CLAIMS = [
    { k: 'umur', bagian: 'Daya tahan', label: 'Umur dan penurunan yang sudah dilewati', poin: 10, feat: 'umurPts', target: 'mati', sign: -1, h: 156, klaim: 'Koin yang lebih tua dan sudah melewati masa pasar turun lebih jarang mati.' },
    { k: 'muda', bagian: 'Saringan', label: 'Umur di bawah ' + CFG.MIN_AGE_Y + ' tahun menggugurkan', poin: null, feat: 'muda', target: 'mati', sign: 1, h: 156, klaim: 'Koin di bawah ' + CFG.MIN_AGE_Y + ' tahun lebih sering mati.' },
    { k: 'sepi', bagian: 'Daya tahan', label: 'Likuiditas (volume perdagangan)', poin: 10, feat: 'logVol', target: 'mati', sign: -1, h: 156, klaim: 'Koin yang ramai diperdagangkan lebih jarang mati.' },
    { k: 'jatuh', bagian: 'Ruang naik sejak v2.3 (masuk sesudah hasil ini dilihat)', label: 'Jatuh ' + Math.round(-CFG.DEEP_DD * 100) + '% atau lebih dari puncak', poin: 15, feat: 'jatuhDalam', target: 'x', sign: -1, h: 156, klaim: 'Koin yang sudah jatuh sedalam itu jarang kembali.' },
    { k: 'mom', bagian: 'Dulu Ruang naik 5 poin; dicabut di v2.3', label: 'Lebih kuat dari Bitcoin 6 dan 12 bulan terakhir', poin: null, feat: 'momPts', target: 'x', sign: 1, h: 52, klaim: 'Yang baru saja mengungguli Bitcoin akan terus mengunggulinya setahun ke depan.' },
    { k: 'mom3', bagian: 'Dulu Ruang naik 5 poin; dicabut di v2.3', label: 'Lebih kuat dari Bitcoin 6 dan 12 bulan terakhir (jangka 3 tahun)', poin: null, feat: 'momPts', target: 'x', sign: 1, h: 156, klaim: 'Yang baru saja mengungguli Bitcoin akan terus mengunggulinya tiga tahun ke depan.' }
];
const GROUPS = {
    umurPts: [['0–2 poin', (v) => v <= 2], ['3–5 poin', (v) => v >= 3 && v <= 5], ['6–7 poin', (v) => v >= 6 && v <= 7], ['8–10 poin', (v) => v >= 8]],
    age: [['di bawah 2 tahun', (v) => v < 2], ['2–4 tahun', (v) => v >= 2 && v < 4], ['4 tahun atau lebih', (v) => v >= 4]],
    momPts: [['kalah di 6 dan 12 bulan', (v) => v === 1], ['menang di salah satu', (v) => v === 3], ['menang di keduanya', (v) => v === 5]],
    jatuhDalam: [['belum jatuh 90%', (v) => v === 0], ['sudah jatuh 90% atau lebih', (v) => v === 1]],
    logVol: [['di bawah US$1 juta sehari', (v) => v < 6], ['US$1–10 juta', (v) => v >= 6 && v < 7], ['US$10–100 juta', (v) => v >= 7 && v < 8], ['di atas US$100 juta', (v) => v >= 8]]
};

// Besar efek menurut |IC|. Label ini ditambahkan SETELAH hasil pertama dilihat, karena aturan putusan di muka hanya menilai arah dan
// kepastian: efek yang arahnya pasti tetapi nyaris nol tetap lolos sebagai "didukung". Ambangnya kebiasaan umum, bukan hasil pencocokan.
const sizeOf = (ic) => { const a = Math.abs(ic); return a < 0.05 ? 'sangat kecil' : a < 0.1 ? 'kecil' : a < 0.2 ? 'sedang' : 'besar'; };
// Uji kepekaan untuk klaim tentang kematian: koin yang hilang dari bursa tanpa runtuh ikut dihitung gagal. Kalau arahnya berbalik, klaimnya rapuh.
const peka = (rows, c) => { const s = summarize(icByCohort(rows, c.feat, 'gagal', c.h)); return s ? { mean: r3(s.mean), lo: r3(s.lo), hi: r3(s.hi), putusan: verdictOf(s, c.sign) } : null; };
export function analyse(rows) {
    const rr = (o) => { const q = {}; Object.keys(o).forEach((k) => { q[k] = typeof o[k] === 'number' && !Number.isInteger(o[k]) ? r3(o[k]) : o[k]; }); return q; };
    const dasar = {}; HORIZONS.forEach((h) => { dasar[h] = rr(baseRate(rows, h)); });
    const uji = CLAIMS.map((c) => { const ics = icByCohort(rows, c.feat, c.target, c.h), s = summarize(ics); return Object.assign({}, c, s ? { mean: r3(s.mean), lo: r3(s.lo), hi: r3(s.hi), tanggal: s.cohorts, tahun: s.years, searah: c.sign > 0 ? s.pos : s.cohorts - s.pos, n: s.n } : {}, { putusan: verdictOf(s, c.sign), kekuatan: s ? sizeOf(s.mean) : null, peka: c.target === 'mati' ? peka(rows, c) : null, perTanggal: ics.map((g) => [g.cohort, g.n, r3(g.ic)]) }); });
    // Semua pasangan ciri × hasil × jangka, supaya terlihat berapa banyak yang dicoba (bukan hanya yang kebetulan bagus).
    const semua = []; ['umurPts', 'age', 'momPts', 'r26x', 'r52x', 'dd', 'logVol'].forEach((f) => ['mati', 'x'].forEach((t) => HORIZONS.forEach((h) => { const s = summarize(icByCohort(rows, f, t, h)); if (s) semua.push([f, t, h, r3(s.mean), r3(s.lo), r3(s.hi), s.cohorts]); })));
    const kelompok = {}; Object.keys(GROUPS).forEach((f) => { kelompok[f] = {}; [52, 156].forEach((h) => { kelompok[f][h] = bucketsOf(rows, f, GROUPS[f], h).map(rr); }); });
    return { dasar, uji, semua, kelompok };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const K = JSON.parse(await readFile(path.join(CACHE, 'klines.json'), 'utf8')), { U, log } = universeOf(K), endT = Math.max(...U.BTC.map((r) => r[0])) + WEEK;
    const rows = buildPanel(U, 'BTC', endT), A = analyse(rows);
    const fee = existsSync(path.join(CACHE, 'llama/fees-overview.json')) ? await feeTests(CACHE, rows, new Set(Object.keys(U))) : null;
    const meta = { dibuat: iso(Date.now()), dataSampai: iso(endT), dataDari: iso(U.BTC[0][0]), sumber: 'Arsip publik Binance (data.binance.vision), candle mingguan semua pasangan USDT yang pernah ada', koin: Object.keys(U).length - 1, berhenti: Object.keys(U).filter((s) => endT - U[s][U[s].length - 1][0] > 8 * WEEK).length, baris: rows.length, tanggal: [...new Set(rows.map((r) => r.cohort))], catatanData: log };
    await writeFile(path.join(ROOT, 'research/backtest-result.json'), JSON.stringify({ meta, harga: A, fee }, null, 1));
    const slim = { meta: { dibuat: meta.dibuat, dataDari: meta.dataDari, dataSampai: meta.dataSampai, koin: meta.koin, berhenti: meta.berhenti, baris: meta.baris }, dasar: A.dasar, uji: A.uji.map((u) => { const o = Object.assign({}, u); delete o.perTanggal; delete o.feat; return o; }), kelompok: { umurPts: A.kelompok.umurPts[156], momPts52: A.kelompok.momPts[52], momPts156: A.kelompok.momPts[156], jatuhDalam: A.kelompok.jatuhDalam[156], logVol: A.kelompok.logVol[156] }, dicoba: A.semua.length, fee: fee ? { koin: fee.koin, koinStab: fee.koinStab, tanggal: fee.cakupan.length, uji: fee.uji.map((u) => { const o = Object.assign({}, u); delete o.feat; delete o.minN; return o; }), banding: fee.banding, kelompok: fee.kelompok, dicoba: fee.semua.length } : null };
    await writeFile(path.join(ROOT, 'src/js/content/backtest.js'), '// DIBUAT OLEH tools/backtest/run.mjs — jangan disunting tangan. Hasil uji mundur skor terhadap sejarah harga; cara dan batasannya di research/README.md.\nexport const BACKTEST = ' + JSON.stringify(slim) + ';\n');
    console.log('koin', meta.koin, '• berhenti', meta.berhenti, '• baris', meta.baris, '• data', meta.dataDari, '→', meta.dataSampai);
    HORIZONS.forEach((h) => { const d = A.dasar[h]; console.log(`dasar ${h} minggu: n=${d.n} hilang=${d.hilang} mati=${d.mati} menang=${d.menang} medianKali=${d.medianKali} (${d.tanggal} tanggal)`); });
    A.uji.forEach((u) => console.log(u.k.padEnd(6), String(u.h).padStart(3), u.target.padEnd(4), 'IC', u.mean, '[' + u.lo + ', ' + u.hi + ']', 'searah', u.searah + '/' + u.tanggal, 'n=' + u.n, '→', u.putusan, '(' + u.kekuatan + ')', u.peka ? '| bila hilang = gagal: ' + u.peka.mean + ' [' + u.peka.lo + ', ' + u.peka.hi + '] ' + u.peka.putusan : ''));
    if (fee) {
        console.log('fee: koin terpetakan', fee.koin, '• stablecoin', fee.koinStab, '• cakupan per tanggal', fee.cakupan.map((c) => c[0] + ':' + c[1]).join(' '));
        fee.uji.forEach((u) => console.log(u.k.padEnd(7), String(u.h).padStart(3), u.target.padEnd(4), 'IC', u.mean, '[' + u.lo + ', ' + u.hi + ']', 'searah', u.searah + '/' + u.tanggal, 'n=' + u.n, '→', u.putusan, u.kekuatan ? '(' + u.kekuatan + ')' : ''));
        console.log('terlemah vs rata-rata:', JSON.stringify(fee.banding));
    }
}
