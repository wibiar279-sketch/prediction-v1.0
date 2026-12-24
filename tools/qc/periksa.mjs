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
import { doubtful, median } from '../../src/js/domain/equity.js';
import { fundamentals, shareLeap } from '../../src/js/domain/fundamental.js';
import { forPage, withFund } from '../../build.mjs';
import { JUMP } from '../market/lib.mjs';
import { RP, daysTxt } from '../market/repair.mjs';

export const QC = {
    UMUR: 5, UMUR_MAKS: 11, UMUR_KRIPTO: 3,   // hari sejak penutupan terakhir (11 = sama dengan batas halaman, FRESH.HOLIDAY)
    TERTINGGAL: 5,                            // saham yang penutupannya sekian hari lebih tua daripada indeksnya
    LUBANG: 14,                               // hari kosong dicari dalam sekian hari terakhir
    LENGKAP: 0.8,                             // di bawah ini pasarnya dianggap gagal
    TETANGGA: 0.6,                            // hari kerja yang kosong di satu pasar padahal ada di sekian bagian pasar lain: libur, atau hilang
    DATAR: RP.FLAT_FLAG, DATAR_KINI: 6,       // minggu dengan harga sama persis: di riwayat (harusnya sudah bertanda), dan yang masih berlangsung sekarang
    GERAK: { saham: 0.35, kripto: 0.5 }, GERAK_HARI: 10,   // gerak sehari yang perlu dilihat, dalam sekian hari bursa terakhir
    KURS: 0.012, KURS_HARI: 0.003, KURS_TUA: 7, // selisih dari kurs silang, tambahannya per hari beda tanggal, dan umur kurs (hari)
    LAPORAN: 14,                              // umur laporan keuangan; pengambilnya menyegarkan kira-kira tiap 6 hari
    PER: [5, 60],                             // nilai tengah PER satu pasar di luar ini = satuan labanya salah, bukan pasarnya murah atau mahal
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
//  bukan ukuran yang aman. Hari yang hilang dari SEMUA seri satu pasar tidak terlihat dari dalam pasarnya sendiri (USA, 22 Des 2026: 0 dari 103):
//  dibandingkan dengan pasar lain, dan ditulis sebagai catatan karena biasanya memang hari libur bursa itu.
export function lubang(list) {
    const out = [], sepi = [], bursa = list.filter((d) => !kripto(d)), punya = new Map(bursa.map((d) => [d, new Set(seri(d).flatMap(hari))]));
    for (const d of list) {
        const all = seri(d).filter((s) => s.d), n = new Map(), miss = new Map(), from = d.lastDay - QC.LUBANG; all.forEach((s) => hari(s).forEach((x) => n.set(x, (n.get(x) || 0) + 1)));
        const cal = [...n.entries()].filter(([x, k]) => x > from && (k >= RP.PEERS || k > all.length / 2)).map(([x]) => x);
        for (const s of all) { const own = new Set(hari(s)), first = s.d.t0; for (const x of new Set([...(s.g || []).filter((x) => x > from), ...cal.filter((x) => x > first && x < s.d.t1 && !own.has(x))])) miss.set(x, (miss.get(x) || 0) + 1); }
        for (const [x, k] of [...miss.entries()].sort((a, b) => a[0] - b[0])) out.push(`${d.short}, ${daysTxt([x])}: kosong di ${k} dari ${all.length} seri`);
        for (let x = from + 1; x < d.lastDay; x++) {
            if ((n.get(x) || 0) || miss.has(x)) continue;
            if (kripto(d)) { out.push(`${d.short}, ${daysTxt([x])}: tidak ada di seri mana pun, padahal kripto tidak pernah libur`); continue; }
            const lain = bursa.filter((q) => q !== d && q.lastDay >= x), ada = lain.filter((q) => punya.get(q).has(x)).length;
            if (lain.length >= 3 && ada >= lain.length * QC.TETANGGA) sepi.push(`${d.short}, ${daysTxt([x])}: tidak ada di seri mana pun, padahal ${ada} dari ${lain.length} pasar lain buka; libur bursa, atau hilang di sumbernya`);
        }
    }
    return hasil('lubang', `Hari bursa kosong, ${QC.LUBANG} hari terakhir`, out.length ? 'awas' : sepi.length ? 'catatan' : 'lulus', out.length ? `${out.length} hari bolong` : sepi.length ? `${sepi.length} hari tanpa penutupan di satu pasar; cocokkan dengan kalender libur bursanya` : 'tidak ada hari yang hilang', [...out, ...sepi]);
}
export function lengkap(list, profil) {
    // Mulai dari daftar pasar yang SEHARUSNYA ada: berkas data yang lenyap tidak akan pernah muncul di `list`.
    const ada = new Set(list.map((d) => d.market)), lenyap = Object.keys(profil).filter((id) => profil[id] && !ada.has(id)).map((id) => profil[id].short || id), kurang = lenyap.map((x) => `${x}: berkas datanya tidak ada`), parah = [...lenyap];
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
        if (s.tk && s.d && t.length === s.d.c.length) {
            // Hasil 1 dan 3 bulan dihitung ulang dari ekor hariannya; RSI dan rata-ratanya cukup masuk akal.
            const h = (n) => { let i = t.length - 1; while (i >= 0 && t[i] > end - n) i--; return i >= 0 && end - n - t[i] <= 14 ? s.last / s.d.c[i] - 1 : null; };
            for (const [k, n] of [['r21', 30], ['r63', 91]]) { const x = h(n); if (x != null && s.tk[k] != null && Math.abs(x - s.tk[k]) > 0.005 * (1 + Math.abs(x))) say(`hasil ${n} harinya tertulis ${pct(s.tk[k])}, dari deret hariannya ${pct(x)}`); }
            if (!(s.tk.rsi >= 0 && s.tk.rsi <= 100) || ['ma20', 'ma50', 'ma200'].some((k) => s.tk[k] != null && !(s.tk[k] > 0))) say('angka teknikalnya di luar yang mungkin');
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
        const k = d.currency === 'GBX' ? 0.01 : 1, x = ref.rate / fx.rate * k, gap = d.idr.rate / x - 1, beda = Math.max(...[d.idr.day, ref.day, fx.day].filter((v) => v > 0)) - Math.min(...[d.idr.day, ref.day, fx.day].filter((v) => v > 0)); n++; if (Math.abs(gap) > QC.KURS + QC.KURS_HARI * beda) out.push(`${d.short}: ${d.idr.rate} rupiah, kurs silangnya ${x.toPrecision(5)} (selisih ${(gap * 100).toFixed(1)}%)`);
    }
    return hasil('kurs', 'Kurs rupiah', out.length ? 'awas' : 'lulus', out.length ? `${out.length} kurs perlu dilihat` : `${n} kurs cocok dengan kurs silangnya`, out);
}
export function dividen(list) {
    const luput = [], lama = [], naik = []; let n = 0, besar = 0;
    for (const d of list) if (!kripto(d)) for (const s of d.stocks) { const q = dividends(s, d.lastDay); if (q.last) n++; besar += q.round.odd.length; if (q.miss) luput.push(`${s.code} (${d.short}): ${daysTxt([q.miss.day])}, ${q.miss.amt}`); if (q.unadj != null) lama.push(`${s.code} (${d.short}): nominal sebelum ${daysTxt([q.unadj])} tampaknya belum disesuaikan`); if (q.jump) naik.push(`${s.code} (${d.short}): jumlah rutin 12 bulan ${q.jump.x.toFixed(1)}× tahun sebelumnya; ada dividen khusus yang tidak bertanda?`); }
    return hasil('dividen', 'Dividen yang belum tercatat atau melompat', luput.length || lama.length || naik.length ? 'catatan' : 'lulus', luput.length || lama.length || naik.length ? `${luput.length} dari ${n} pembagi dividen belum mengulang pembagian tahun lalu, ${naik.length} melompat lebih dari dua kali; pastikan di pengumuman emiten. ${besar} pembagian dalam setahun terakhir bertanda khusus` : 'tidak ada yang perlu dilihat', [...luput, ...naik, ...lama]);
}
export function laporan(list, fund, today) {
    const tua = [], aneh = [], ragu = [], kurang = [];
    for (const d of list) {
        if (kripto(d)) continue; const f = fund[d.market]; if (!f) { tua.push(`${d.short}: tidak ada laporan keuangan`); continue; }
        const n = today - Math.floor(Date.parse(f.fetchedAt) / 864e5); if (!(n <= QC.LAPORAN)) tua.push(`${d.short}: diambil ${String(f.fetchedAt).slice(0, 10)}`);
        const punya = d.stocks.filter((s) => f.stocks[s.code]), per = median(punya.map((s) => fundamentals(f.stocks[s.code], s, { scale: d.currency === 'GBX' ? 100 : 1, base: f.base, fx: f.fx || {}, lastDay: d.lastDay }, null).per).filter((x) => x > 0));
        if (punya.length < d.stocks.length * QC.LENGKAP) kurang.push(`${d.short}: laporan hanya ada untuk ${punya.length} dari ${d.stocks.length} saham`);
        if (per != null && (per < QC.PER[0] || per > QC.PER[1])) kurang.push(`${d.short}: nilai tengah PER ${per.toPrecision(3)}, jadi satuan labanya mungkin salah`);
        for (const s of d.stocks) {
            const r = f.stocks[s.code]; if (!r) continue; const fy = r.fy || [];
            fy.forEach((y, i) => { const p = fy[i - 1]; if (!p) return;
                if (p.eq > 0 && y.eq > 0 && y.eq < p.eq * QC.EKUITAS && y.ni > 0 && !r.eqWhy) aneh.push(`${s.code} (${d.short}): ekuitas ${y.d.slice(0, 4)} tinggal ${(y.eq / p.eq * 100).toFixed(0)}% padahal untung`); });
            const q = shareLeap(r, s.split); if (q) ragu.push(`${s.code} (${d.short}): jumlah saham ${q.x.toFixed(1)}× pada ${q.d.slice(0, 4)} tanpa stock split`);
        }
    }
    const l = [...tua, ...kurang, ...aneh, ...ragu];
    return hasil('laporan', 'Laporan keuangan', tua.length || kurang.length || aneh.length ? 'awas' : ragu.length ? 'catatan' : 'lulus', l.length ? `${tua.length} pasar tua, ${kurang.length} pasar tidak lengkap atau salah satuan, ${aneh.length} ekuitas janggal, ${ragu.length} jumlah saham melompat (PER dan PBV-nya dikosongkan)` : 'segar, tanpa kejanggalan', l);
}
export function agen(notes) {
    const out = []; let n = 0, last = '';
    for (const [m, a] of Object.entries(notes)) for (const [code, e] of Object.entries((a && a.stocks) || {})) { n++; if (a.updatedAt > last) last = a.updatedAt; const r = e.report || {}; for (const k of ['berita', 'orang', 'transaksi', 'rumor']) for (const x of r[k] || []) if (!/^https?:\/\//.test(x.url || '')) out.push(`${code} (${m}): butir ${k} tanpa alamat sumber`); }
    return hasil('agen', 'Catatan agen riset', out.length ? 'gagal' : n ? 'lulus' : 'catatan', n ? `${n} catatan, terakhir ${last.slice(0, 10)}` : 'agen belum menyala (secret ANTHROPIC_API_KEY belum dipasang)', out);
}
// Isi halaman yang akan terbit = isi data. Dibaca balik dari HTML-nya, bukan dipercaya dari proses build.
export function halaman(list, pages, fund = {}) {
    const out = [], isi = new Map();
    for (const html of Object.values(pages)) for (const m of String(html || '').matchAll(/<script type="application\/json" data-market="([^"]+)"[^>]*>([\s\S]*?)<\/script>/g)) { try { isi.set(m[1], JSON.parse(m[2])); } catch { out.push(`${m[1]}: blok datanya tidak bisa diurai`); } }
    for (const d of list) {
        const p = isi.get(d.market); if (!p) { out.push(`${d.short}: tidak ada di halaman mana pun`); continue; }
        if (p.lastDay !== d.lastDay || p.fetchedAt !== d.fetchedAt) out.push(`${d.short}: halamannya memuat data ${daysTxt([p.lastDay])}, berkasnya ${daysTxt([d.lastDay])}`);
        // Seluruh isinya, bukan hanya harga terakhir: riwayat, dividen, teknikal, dan kurs juga dibaca orang.
        const mau = JSON.parse(JSON.stringify(forPage(withFund(d, fund[d.market])))), have = new Map(p.stocks.map((s) => [s.code, JSON.stringify(s)])), beda = mau.stocks.filter((s) => have.get(s.code) !== JSON.stringify(s)); if (beda.length) out.push(`${d.short}: isinya berbeda di ${beda.slice(0, 5).map((s) => s.code).join(', ')}${beda.length > 5 ? ` dan ${beda.length - 5} lagi` : ''}`);
        if (JSON.stringify(p.bench) !== JSON.stringify(mau.bench)) out.push(`${d.short}: indeksnya berbeda`); if (JSON.stringify(p.idr) !== JSON.stringify(mau.idr)) out.push(`${d.short}: kursnya berbeda`);
        if (JSON.stringify(p.fund) !== JSON.stringify(mau.fund)) out.push(`${d.short}: laporan keuangannya berbeda atau tidak ikut`);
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
    return [umur(b.list, today), indeks(b.list), lubang(b.list), lengkap(b.list, b.profil), bentuk(b.list), datar(b.list, b.profil), lompat(b.list, b.profil), gerak(b.list), kurs(b.list, b.fund, today), dividen(b.list), laporan(b.list, b.fund, today), agen(b.notes), halaman(b.list, b.pages, b.fund), rahasia(b.files)];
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
