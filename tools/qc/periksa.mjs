// ====================================================================
// PEMERIKSAAN MUTU DATA, dijalankan tiap kali data diambil (lihat tools/qc/data.mjs dan .github/workflows/market-data.yml).
//  Tiap fungsi di sini murni: menerima data yang sudah dibaca, mengembalikan { id, judul, tingkat, hasil, daftar }.
//  tingkat:
//   'lulus'   = tidak ada yang ditemukan
//   'catatan' = wajar, tetapi angka seperti ini hanya bisa dipastikan manusia (misalnya dividen yang tahun ini belum tercatat)
//   'awas'    = tidak wajar; halaman tetap terbit
//   'gagal'   = salah; alurnya ditandai gagal supaya pemilik diberi tahu. henti = true: hasilnya tidak boleh disimpan sama sekali.
//  Ambang umur sengaja longgar: libur Lebaran menutup bursa Jakarta delapan hari, dan alarm yang sering palsu akhirnya diabaikan.
// ====================================================================
import { dividends } from '../../src/js/domain/dividend.js';
import { doubtful } from '../../src/js/domain/equity.js';
import { FN } from '../../src/js/domain/fundamental.js';
import { JUMP } from '../market/lib.mjs';
import { RP, daysTxt } from '../market/repair.mjs';

export const QC = {
    UMUR: 5, UMUR_MAKS: 10, UMUR_KRIPTO: 3,   // hari sejak penutupan terakhir
    TERTINGGAL: 5,                            // saham yang penutupannya sekian hari lebih tua daripada indeksnya
    LUBANG: 14,                               // hari kosong dicari dalam sekian hari terakhir
    LENGKAP: 0.8,                             // di bawah ini pasarnya dianggap gagal
    DATAR: RP.FLAT_FLAG, DATAR_KINI: 6,       // minggu dengan harga sama persis: di riwayat (harusnya sudah bertanda), dan yang masih berlangsung sekarang
    GERAK: { saham: 0.35, kripto: 0.5 }, GERAK_HARI: 10,   // gerak sehari yang perlu dilihat, dalam sekian hari bursa terakhir
    KURS: 0.025, KURS_TUA: 7,                 // selisih dari kurs silang, dan umur kurs (hari)
    LAPORAN: 14,                              // umur laporan keuangan; pengambilnya menyegarkan kira-kira tiap 6 hari
    EKUITAS: 0.2,                             // ekuitas tersisa kurang dari seperlima padahal tahunnya untung (yang negatif tidak ikut: itu biasanya pembelian kembali saham)
};
const URUT = ['lulus', 'catatan', 'awas', 'gagal'], yearOf = (day) => new Date(day * 864e5).getUTCFullYear(), pct = (x) => (x > 0 ? '+' : '−') + Math.abs(x * 100).toFixed(0) + '%';
export const terburuk = (a) => a.reduce((m, x) => (URUT.indexOf(x) > URUT.indexOf(m) ? x : m), 'lulus');
const hasil = (id, judul, tingkat, teks, daftar = [], o = {}) => ({ id, judul, tingkat, hasil: teks, daftar, ...o });
const kripto = (d) => d.kind === 'kripto', seri = (d) => [{ ...d.bench, code: d.bench.name, bench: true }, ...d.stocks], hari = (s) => (s.d && Array.isArray(s.d.t) ? s.d.t.map((o) => s.d.t0 + o) : []);

// Umur penutupan terakhir. `today` = hari ini, atau hari pengambilan terbaru bila laporannya harus bisa diulang.
export function umur(list, today) {
    const q = list.map((d) => ({ d, n: today - d.lastDay })), st = q.filter((x) => !kripto(x.d)), tua = st.filter((x) => x.n > QC.UMUR), mati = q.filter((x) => (kripto(x.d) ? x.n > QC.UMUR_KRIPTO : x.n > QC.UMUR_MAKS)), top = q.reduce((a, x) => (x.n > a.n ? x : a), q[0]);
    const bad = mati.length || tua.length > st.length / 2;
    return hasil('umur', 'Umur data', bad ? 'gagal' : tua.length ? 'awas' : 'lulus', bad ? 'ada pasar yang berhenti diperbarui' : `penutupan paling tua ${top.n} hari (${top.d.short})`, [...new Set([...mati, ...tua])].map((x) => `${x.d.short}: penutupan terakhir ${daysTxt([x.d.lastDay])}, ${x.n} hari`));
}
// Indeks yang membeku menyeret seluruh pasarnya: tanggal di halaman ikut indeks, sedangkan sahamnya maju terus.
export function indeks(list) {
    const beku = list.filter((d) => d.stocks.filter((s) => s.lastDay > d.lastDay).length > d.stocks.length / 2), lambat = list.flatMap((d) => d.stocks.filter((s) => d.lastDay - s.lastDay > QC.TERTINGGAL).map((s) => `${s.code} (${d.short}): sampai ${daysTxt([s.lastDay])}, indeksnya ${daysTxt([d.lastDay])}`));
    return hasil('indeks', 'Indeks dan sahamnya sampai hari yang sama', beku.length ? 'gagal' : lambat.length ? 'awas' : 'lulus', beku.length ? 'indeks membeku' : lambat.length ? `${lambat.length} seri tertinggal` : 'semua seri mengikuti indeksnya', [...beku.map((d) => `${d.short}: indeks berhenti di ${daysTxt([d.lastDay])}, kebanyakan sahamnya lebih baru`), ...lambat]);
}
// Hari bursa yang kosong: yang diakui pengambil data sendiri (g), ditambah yang terlihat dari seri lain di pasar yang sama.
// Hari dihitung sebagai hari bursa bila sedikitnya RP.PEERS seri punya penutupannya: 22 Des 2026 kosong di 68 dari 73 seri Kanada, jadi mayoritas
//  bukan ukuran yang aman.
export function lubang(list) {
    const out = [];
    for (const d of list) {
        const all = seri(d).filter((s) => s.d), n = new Map(), miss = new Map(), from = d.lastDay - QC.LUBANG; all.forEach((s) => hari(s).forEach((x) => n.set(x, (n.get(x) || 0) + 1)));
        const cal = [...n.entries()].filter(([x, k]) => x > from && (k >= RP.PEERS || k > all.length / 2)).map(([x]) => x);
        for (const s of all) { const own = new Set(hari(s)), first = s.d.t0; for (const x of new Set([...(s.g || []).filter((x) => x > from), ...cal.filter((x) => x > first && x < s.d.t1 && !own.has(x))])) miss.set(x, (miss.get(x) || 0) + 1); }
        for (const [x, k] of [...miss.entries()].sort((a, b) => a[0] - b[0])) out.push({ k, t: `${d.short}, ${daysTxt([x])}: kosong di ${k} dari ${all.length} seri` });
    }
    return hasil('lubang', `Hari bursa kosong, ${QC.LUBANG} hari terakhir`, out.length ? 'awas' : 'lulus', out.length ? `${out.length} hari bolong` : 'tidak ada hari yang hilang', out.map((x) => x.t));
}
export function lengkap(list, profil) {
    const kurang = [], parah = [];
    for (const d of list) {
        const want = profil[d.market] ? profil[d.market].tickers.map((t) => t.code) : [], have = new Set(d.stocks.map((s) => s.code)), hilang = want.filter((c) => !have.has(c)), lama = (d.failed || []).filter((f) => f.lama).map((f) => f.code);
        if (hilang.length) kurang.push(`${d.short}: tidak ada data ${hilang.join(', ')}`); if (lama.length) kurang.push(`${d.short}: gagal diambil, memakai data sebelumnya: ${lama.join(', ')}`);
        if (want.length && 1 - hilang.length / want.length < QC.LENGKAP) parah.push(d.short);
    }
    const n = list.reduce((a, d) => a + d.stocks.length, 0);
    return hasil('lengkap', 'Kelengkapan daftar', parah.length ? 'gagal' : kurang.length ? 'awas' : 'lulus', parah.length ? `terlalu banyak yang hilang: ${parah.join(', ')}` : `${n} saham dan koin di ${list.length} pasar`, kurang);
}
// Bentuk tiap seri: angka yang masuk akal, dan ringkasan yang cocok dengan deretnya sendiri.
export function bentuk(list) {
    const out = [], near = (a, b) => Math.abs(a / b - 1) < 0.002;
    for (const d of list) for (const s of seri(d)) {
        const say = (t) => out.push(`${s.code} (${d.short}): ${t}`), c = s.c, t = hari(s), end = s.bench ? d.lastDay : s.lastDay;
        if (!Array.isArray(c) || !c.length || c.some((x) => x != null && !(x > 0))) { say('deret mingguannya memuat angka yang bukan harga'); continue; }
        if (!(s.last > 0) || !near(c[c.length - 1], s.last)) say('harga terakhir tidak sama dengan ujung deret mingguan');
        if (s.w0 + c.length - 1 !== Math.floor((end + 3) / 7)) say('deret mingguan tidak berakhir di minggu data terakhir');
        if (s.d) {
            if (s.d.c.some((x) => !(x > 0)) || (t.length && (t.length !== s.d.c.length || t.some((x, i) => i && x <= t[i - 1])))) say('deret harian rusak'); else if (!near(s.d.c[s.d.c.length - 1], s.last) || s.d.t1 !== end) say('deret harian tidak berakhir di harga terakhir');
        }
        if (s.hi52 != null && (s.last > s.hi52 * 1.002 || s.last < s.lo52 * 0.998)) say('harga terakhir di luar rentang 52 minggunya');
        if (s.pk && s.pk[1] < s.last * 0.998) say('puncaknya lebih rendah daripada harga terakhir');
        if (s.ye && (s.ye.y0 + s.ye.c.length - 1 !== yearOf(end) || !near(s.ye.c[s.ye.c.length - 1], s.last))) say('penutupan akhir tahunnya tidak sampai tahun berjalan');
        if ((s.div || []).some(([x, a], i) => !(a > 0) || (i && x <= s.div[i - 1][0]))) say('daftar dividennya memuat nominal nol atau tidak urut');
    }
    return hasil('bentuk', 'Bentuk tiap seri', out.length ? 'gagal' : 'lulus', out.length ? `${out.length} ketidakcocokan` : `${list.reduce((a, d) => a + d.stocks.length + 1, 0)} seri cocok dengan ringkasannya`, out);
}
export function datar(list, profil) {
    const out = [];
    for (const d of list) for (const s of d.stocks) {
        if (s.flags.some((f) => /^datar/.test(f))) continue; const floor = (profil[d.market] || {}).floor; let from = 0;
        for (let i = 1; i <= s.c.length; i++) if (i === s.c.length || s.c[i] !== s.c[from]) { if (i - from >= (i === s.c.length ? QC.DATAR_KINI : QC.DATAR) && !(floor > 0 && s.c[from] <= floor)) out.push(`${s.code} (${d.short}): ${i - from} minggu di ${s.c[from]}, mulai minggu ${daysTxt([(s.w0 + from) * 7 - 3])}`); from = i; }
    }
    return hasil('datar', `Harga yang diam tanpa tanda (${QC.DATAR} minggu di riwayat, ${QC.DATAR_KINI} minggu sekarang)`, out.length ? 'awas' : 'lulus', out.length ? `${out.length} masa diam` : 'tidak ada', out);
}
export function lompat(list, profil) {
    const out = [];
    for (const d of list) { const J = (profil[d.market] || {}).jump || JUMP; for (const s of d.stocks) if (!doubtful(s)) for (let i = 1; i < s.c.length; i++) { const r = s.c[i] / s.c[i - 1]; if (r > J[0] || r < J[1]) { out.push(`${s.code} (${d.short}): ${r.toFixed(2)}× dalam minggu ${daysTxt([(s.w0 + i) * 7 - 3])}`); break; } } }
    return hasil('lompat', 'Lompatan harga yang belum bertanda', out.length ? 'gagal' : 'lulus', out.length ? `${out.length} seri ikut uji mundur padahal datanya melompat` : 'semua lompatan sudah bertanda', out);
}
export function gerak(list) {
    const out = [];
    for (const d of list) { const top = QC.GERAK[kripto(d) ? 'kripto' : 'saham']; for (const s of seri(d)) { const c = s.d ? s.d.c : [], t = hari(s); for (let i = Math.max(1, c.length - QC.GERAK_HARI); i < c.length; i++) { const r = c[i] / c[i - 1] - 1; if (Math.abs(r) > top) out.push(`${s.code} (${d.short}): ${pct(r)} pada ${t.length ? daysTxt([t[i]]) : 'hari yang tidak tercatat'}`); } } }
    return hasil('gerak', `Gerak sehari yang besar, ${QC.GERAK_HARI} hari bursa terakhir`, out.length ? 'catatan' : 'lulus', out.length ? `${out.length} gerak di atas ${QC.GERAK.saham * 100}% (kripto ${QC.GERAK.kripto * 100}%)` : 'tidak ada', out);
}
// Kurs tampilan rupiah diuji terhadap kurs silang dari sumber lain di repo ini: kurs dolar pasar AS dibagi kurs dolar di laporan keuangan pasar itu.
export function kurs(list, fund, today) {
    const out = [], usd = list.filter((d) => d.currency === 'USD' && d.idr).map((d) => d.idr), ref = usd[0]; let n = 0;
    for (const a of usd.slice(1)) if (a.day === ref.day && Math.abs(a.rate / ref.rate - 1) > 0.001) out.push(`dolar AS tertulis ${ref.rate} dan ${a.rate} untuk hari yang sama`);
    for (const d of list) {
        if (d.currency === 'IDR') continue; if (!d.idr || !(d.idr.rate > 0)) { out.push(`${d.short}: tidak punya kurs rupiah`); continue; }
        if (today - d.idr.day > QC.KURS_TUA) out.push(`${d.short}: kursnya dari ${daysTxt([d.idr.day])}`);
        const fx = fund[d.market] && fund[d.market].fx && fund[d.market].fx.USD; if (!ref || !fx || !(fx.rate > 0) || d.currency === 'USD') continue;
        const k = d.currency === 'GBX' ? 0.01 : 1, x = ref.rate / fx.rate * k, gap = d.idr.rate / x - 1; n++; if (Math.abs(gap) > QC.KURS) out.push(`${d.short}: ${d.idr.rate} rupiah, kurs silangnya ${x.toPrecision(5)} (selisih ${(gap * 100).toFixed(1)}%)`);
    }
    return hasil('kurs', 'Kurs rupiah', out.length ? 'awas' : 'lulus', out.length ? `${out.length} kurs perlu dilihat` : `${n} kurs cocok dengan kurs silangnya`, out);
}
export function dividen(list) {
    const luput = [], lama = []; let n = 0, besar = 0;
    for (const d of list) if (!kripto(d)) for (const s of d.stocks) { const q = dividends(s, d.lastDay); if (q.last) n++; besar += q.round.odd.length; if (q.miss) luput.push(`${s.code} (${d.short}): ${daysTxt([q.miss.day])}, ${q.miss.amt}`); if (q.unadj != null) lama.push(`${s.code} (${d.short}): nominal sebelum ${daysTxt([q.unadj])} tampaknya belum disesuaikan`); }
    return hasil('dividen', 'Dividen yang tahun ini belum tercatat', luput.length || lama.length ? 'catatan' : 'lulus', luput.length ? `${luput.length} dari ${n} pembagi dividen; pastikan di pengumuman emiten. ${besar} pembagian dalam setahun terakhir bertanda khusus` : 'tidak ada', [...luput, ...lama]);
}
export function laporan(list, fund, today) {
    const tua = [], aneh = [], ragu = [];
    for (const d of list) {
        if (kripto(d)) continue; const f = fund[d.market]; if (!f) { tua.push(`${d.short}: tidak ada laporan keuangan`); continue; }
        const n = today - Math.floor(Date.parse(f.fetchedAt) / 864e5); if (!(n <= QC.LAPORAN)) tua.push(`${d.short}: diambil ${String(f.fetchedAt).slice(0, 10)}`);
        for (const s of d.stocks) {
            const r = f.stocks[s.code]; if (!r) continue; const fy = r.fy || [];
            fy.forEach((y, i) => { const p = fy[i - 1]; if (!p) return;
                if (p.eq > 0 && y.eq > 0 && y.eq < p.eq * QC.EKUITAS && y.ni > 0 && !r.eqWhy) aneh.push(`${s.code} (${d.short}): ekuitas ${y.d.slice(0, 4)} tinggal ${(y.eq / p.eq * 100).toFixed(0)}% padahal untung`);
                const q = p.sh > 0 && y.sh > 0 ? y.sh / p.sh : 0, lo = Date.parse(p.d) / 864e5, hi = Date.parse(y.d) / 864e5; if (q > FN.SH_JUMP && !r.shOk && !(s.split || []).some((x) => x[0] > lo - 200 && x[0] <= hi + 200)) ragu.push(`${s.code} (${d.short}): jumlah saham ${q.toFixed(1)}× pada ${y.d.slice(0, 4)} tanpa stock split`); });
        }
    }
    const l = [...tua, ...aneh, ...ragu];
    return hasil('laporan', 'Laporan keuangan', tua.length || aneh.length ? 'awas' : ragu.length ? 'catatan' : 'lulus', l.length ? `${tua.length} pasar tua, ${aneh.length} ekuitas janggal, ${ragu.length} jumlah saham melompat (PER dan PBV-nya dikosongkan bila tahun terakhir)` : 'segar, tanpa kejanggalan', l);
}
export function agen(notes) {
    const out = []; let n = 0, last = '';
    for (const [m, a] of Object.entries(notes)) for (const [code, e] of Object.entries((a && a.stocks) || {})) { n++; if (a.updatedAt > last) last = a.updatedAt; const r = e.report || {}; for (const k of ['berita', 'orang', 'transaksi', 'rumor']) for (const x of r[k] || []) if (!/^https?:\/\//.test(x.url || '')) out.push(`${code} (${m}): butir ${k} tanpa alamat sumber`); }
    return hasil('agen', 'Catatan agen riset', out.length ? 'gagal' : n ? 'lulus' : 'catatan', n ? `${n} catatan, terakhir ${last.slice(0, 10)}` : 'agen belum menyala (secret ANTHROPIC_API_KEY belum dipasang)', out);
}
// Isi halaman yang akan terbit = isi data. Dibaca balik dari HTML-nya, bukan dipercaya dari proses build.
export function halaman(list, pages) {
    const out = [], isi = new Map();
    for (const html of Object.values(pages)) for (const m of String(html || '').matchAll(/<script type="application\/json" data-market="([^"]+)"[^>]*>([\s\S]*?)<\/script>/g)) { try { isi.set(m[1], JSON.parse(m[2])); } catch { out.push(`${m[1]}: blok datanya tidak bisa diurai`); } }
    for (const d of list) {
        const p = isi.get(d.market); if (!p) { out.push(`${d.short}: tidak ada di halaman mana pun`); continue; }
        if (p.lastDay !== d.lastDay || p.fetchedAt !== d.fetchedAt) out.push(`${d.short}: halamannya memuat data ${daysTxt([p.lastDay])}, berkasnya ${daysTxt([d.lastDay])}`);
        const have = new Map(p.stocks.map((s) => [s.code, s.last])), beda = d.stocks.filter((s) => have.get(s.code) !== s.last); if (beda.length) out.push(`${d.short}: harga berbeda di ${beda.slice(0, 5).map((s) => s.code).join(', ')}`);
    }
    return hasil('halaman', 'Isi halaman sama dengan datanya', out.length ? 'gagal' : 'lulus', out.length ? 'halaman tidak cocok dengan data' : `${isi.size} pasar terbaca balik dari dist/`, out, out.length ? { henti: true } : {});
}
// Repo dan situsnya publik: kunci yang terselip langsung terbaca siapa pun. Isinya tidak pernah ditulis ke laporan.
const RAHASIA = [['kunci Anthropic', /sk-ant-[A-Za-z0-9_-]{20,}/], ['token GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/], ['kunci AWS', /\bAKIA[0-9A-Z]{16}\b/], ['kunci privat', /-----BEGIN [A-Z ]*PRIVATE KEY-----/]];
export function rahasia(files) {
    const out = files.flatMap(([name, text]) => RAHASIA.filter(([, re]) => re.test(text)).map(([what]) => `${name}: tampaknya memuat ${what}`));
    return hasil('rahasia', 'Kunci atau rahasia yang terselip', out.length ? 'gagal' : 'lulus', out.length ? 'JANGAN diterbitkan' : `${files.length} berkas bersih`, out, out.length ? { henti: true } : {});
}

// Semua pemeriksaan sekaligus. b = { list, fund, notes, profil, pages, files }, today = hari acuan umur.
export function periksa(b, today) {
    return [umur(b.list, today), indeks(b.list), lubang(b.list), lengkap(b.list, b.profil), bentuk(b.list), datar(b.list, b.profil), lompat(b.list, b.profil), gerak(b.list), kurs(b.list, b.fund, today), dividen(b.list), laporan(b.list, b.fund, today), agen(b.notes), halaman(b.list, b.pages), rahasia(b.files)];
}

const TANDA = { lulus: '🟢 lulus', catatan: '🔵 catatan', awas: '🟡 awas', gagal: '🔴 gagal' }, MAKS = 40, sel = (s) => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
// Laporan untuk dibaca manusia. Tanpa jam pemeriksaan: isinya hanya berubah bila datanya berubah, jadi tidak ada commit yang isinya cuma jam.
export function tulis(q, list, stempel) {
    const n = (k) => q.filter((x) => x.tingkat === k).length, baris = (d) => `| ${sel(d.short)} | ${daysTxt([d.lastDay])} | ${d.stocks.length} | ${(d.failed || []).length || '–'} | ${d.stocks.filter((s) => s.flags.length).length || '–'} | ${String(d.fetchedAt).slice(0, 16).replace('T', ' ')} |`;
    return `# Hasil robot QC data

Ditulis otomatis tiap kali data berubah (\`tools/qc/data.mjs\`); jangan disunting. Data terbaru di sini diambil ${stempel} UTC.

**${n('lulus')} lulus, ${n('catatan')} catatan, ${n('awas')} awas, ${n('gagal')} gagal.** “Catatan” = wajar, tetapi hanya manusia yang bisa memastikan. “Awas” = tidak wajar, halaman tetap terbit. “Gagal” = alur ditandai gagal.

| Pemeriksaan | Hasil | Keterangan |
|---|---|---|
${q.map((x) => `| ${sel(x.judul)} | ${TANDA[x.tingkat]} | ${sel(x.hasil)} |`).join('\n')}

## Tiap pasar

| Pasar | Penutupan terakhir | Seri | Gagal diambil | Bertanda mutu | Diambil (UTC) |
|---|---|---|---|---|---|
${list.map(baris).join('\n')}
${q.filter((x) => x.daftar.length).map((x) => `\n## ${x.judul}\n\n${x.daftar.slice(0, MAKS).map((t) => '- ' + sel(t)).join('\n')}${x.daftar.length > MAKS ? `\n- … dan ${x.daftar.length - MAKS} lagi` : ''}\n`).join('')}`;
}
