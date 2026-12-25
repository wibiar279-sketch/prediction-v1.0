// ====================================================================
// BLOK RISET di rincian satu saham atau koin: teknikal harian, jejak arus (pengganti kasar bandarmology), sebaran hasil dari sejarahnya sendiri,
//  dan catatan agen riset. Juga bagian "Agen" di bawah halaman.
//  Catatan agen ditulis model bahasa dari pencarian web di GitHub Actions (tools/agent/): halaman ini hanya MENAMPILKAN hasil yang sudah
//  tertanam. Semua teks dari agen dilewatkan esc(); alamat hanya http/https; wadahnya diberi data-raw supaya tidak disunting halaman.
// ====================================================================
import { SCHED } from '../config.js';
import { $, cssVar, esc, hostOf, safeUrl } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { fin } from '../core/util.js';
import { AG, nasibRamalan, scoreSummary, sebabBuntu } from '../domain/agentlog.js';
import { EQ, OUT_MIN, weekMonday } from '../domain/equity.js';
import { TK, cumFlow, flowOf, techReading, technicalOf } from '../domain/technical.js';
import { chip, cls, dayStr, mingguIni, p0, p1, share, tile, verdict, wibDay, wkStr } from './eqfmt.js';
import { plotXY } from './plot.js';

const TREND = { naik: ['ok', 'Naik'], turun: ['no', 'Turun'], campuran: ['wait', 'Campuran'] };
const FLOW = { akumulasi: ['ok', 'Akumulasi'], distribusi: ['no', 'Distribusi'], netral: ['wait', 'Netral'] };
const MACD = { naik: 'di atas garis sinyal dan menguat', 'naik-melemah': 'di atas garis sinyal, tetapi melemah', turun: 'di bawah garis sinyal dan melemah', 'turun-mereda': 'di bawah garis sinyal, tetapi penurunannya mereda' };
const IMPACT = { positif: ['ok', 'positif'], negatif: ['no', 'negatif'], netral: ['wait', 'netral'] };
const RUMOR = { 'belum-terkonfirmasi': ['wrn', 'belum terkonfirmasi'], dibantah: ['wait', 'dibantah'], terkonfirmasi: ['ok', 'terkonfirmasi'] };
const ACT = { beli: ['ok', 'beli'], jual: ['no', 'jual'], lain: ['wait', 'lain'] };
const SCEN = { turun: 'Turun', dasar: 'Dasar', naik: 'Naik' }, CONF = { rendah: 'rendah', sedang: 'sedang', tinggi: 'tinggi' };
const STALE_DAYS = 30;

// ---------- sel tabel: tren dan arus dalam dua chip ----------
export function techCell(st) {
    const t = technicalOf(st.tk, st.last), f = flowOf(st.fl);
    if (!t && !f) return '<span class="mute">–</span>';
    return `<div class="row wrapf" style="gap:4px">${t ? chip(TREND[t.trend.key][0], 'tren ' + TREND[t.trend.key][1].toLowerCase(), t.text) : ''}${f && f.key !== 'netral' ? chip(FLOW[f.key][0], FLOW[f.key][1].toLowerCase(), f.text + ' Dari harga dan volume, bukan data broker.') : ''}</div>`;
}

// ---------- teknikal ----------
// st.g = hari bursa yang penutupannya kosong di sumber dan belum tertambal. Harinya disebut, supaya selisih dengan aplikasi lain bisa dijelaskan.
function gapNote(st) {
    const g = st.g || []; if (!g.length) return '';
    return `<div class="flag a mt8">Penutupan ${g.length > 3 ? nf(g.length) + ' hari bursa, terakhir ' + dayStr(g[g.length - 1]) + ',' : g.map((d) => dayStr(d)).join(' dan ')} kosong di sumbernya. Hitungan harian di tab ini melewatkannya, jadi angkanya bisa sedikit berbeda dari aplikasi lain.</div>`;
}
export function techBlock(a, st, money) {
    const head = '<h3 class="mt16" id="tek">Teknikal harian: beberapa minggu sampai beberapa bulan</h3>', tk = st.tk, t = technicalOf(tk, st.last);
    if (!t) return head + '<p class="ink2 mt4">Riwayat hariannya belum cukup (kurang dari 60 hari) atau data harian belum ada di berkas ini.</p>';
    const rd = techReading(a.zone, t.trend.key), tr = t.trend, m = t.mom, rg = t.range;
    const cross = tr.cross == null ? 'tidak ada perpotongan rata-rata 50 dan 200 hari dalam setahun terakhir' : `rata-rata 50 hari memotong rata-rata 200 hari ke ${tr.cross > 0 ? 'atas' : 'bawah'} ${nf(Math.abs(tr.cross))} hari lalu`;
    return `${head}<p class="sub">Dihitung dari harga harian sampai tanggal data. Ini ukuran jangka pendek: ia bisa berlawanan dengan “murah terhadap sejarahnya” tanpa ada yang salah, dan tidak diuji mundur di halaman ini.</p>${gapNote(st)}
        ${verdict(rd ? rd.tone : t.tone, 'Tren ' + TREND[tr.key][1].toLowerCase(), rd ? rd.text + ' ' + t.text : t.text)}
        <div class="tiles mt12">
            ${tile('Harga terhadap rata-rata 50 hari', `<span class="${cls(tr.d50)}">${p1(tr.d50)}</span>`, `rata-rata 50 hari ${money(tk.ma50)}${fin(tk.ma200) ? ` • terhadap 200 hari <span class="num ${cls(tr.d200)}">${p1(tr.d200)}</span> (${money(tk.ma200)})` : ''}`)}
            ${tile('RSI 14 hari', nf(tk.rsi, 0), m.rsi === 'jenuh-beli' ? `di atas ${TK.RSI_HI}: sudah naik cepat; ini bukan tanda harga akan turun` : m.rsi === 'jenuh-jual' ? `di bawah ${TK.RSI_LO}: sudah turun cepat; ini bukan tanda harga akan naik` : `antara ${TK.RSI_LO} dan ${TK.RSI_HI}: tidak ekstrem`)}
            ${tile('MACD 12-26-9', m.macd ? (m.hist > 0 ? 'Di atas sinyal' : 'Di bawah sinyal') : '–', m.macd ? MACD[m.macd] + '; ' + cross : cross)}
            ${tile('Hasil 1, 3, 6 bulan', `<span class="${cls(tk.r21)}">${p0(tk.r21)}</span> • <span class="${cls(tk.r63)}">${p0(tk.r63)}</span> • <span class="${cls(tk.r126)}">${p0(tk.r126)}</span>`, `gerak harian rata-rata ${fin(tk.atr) ? nf(tk.atr * 100, 1) + '%' : '–'} dari harga (ATR 14 hari)`)}
        </div>
        ${rg ? `<p class="ink2 mt8">Rentang harga harian (tertinggi dan terendah dalam hari), 60 hari terakhir: <span class="num">${money(rg.lo)}</span> sampai <span class="num">${money(rg.hi)}</span>. Harga sekarang <span class="num">${p1(rg.toLo)}</span> di atas terendahnya dan <span class="num">${p1(1 / (1 + rg.toHi) - 1)}</span> dari tertingginya${rg.at === 'dasar' ? ': dekat batas bawah rentang itu' : rg.at === 'puncak' ? ': dekat batas atas rentang itu' : ''}. Batas ini hanya catatan di mana harga pernah berhenti, bukan jaminan.</p>` : ''}
        ${st.d ? `<div class="chart-box mt8"><canvas id="cv-hari" class="chart" role="img" aria-label="Grafik harga harian ${esc(a.code)} ${nf(st.d.c.length)} hari terakhir dengan rata-rata 20 hari; ringkasannya ada di petak di atas"></canvas><div class="tip"></div></div>` : ''}`;
}

// ---------- jejak arus ----------
export function flowBlock(a, st) {
    const head = '<h3 class="mt16" id="arus">Jejak arus dari harga dan volume</h3>', fl = st.fl, f = flowOf(fl);
    const warn = '<p class="sub">Ini pengganti kasar untuk “bandarmology”. <b>Bukan data broker</b>: siapa yang membeli dan menjual tidak terlihat dari sini, dan sumber data ini tidak memuatnya. Volume besar saat harga naik bisa satu pembeli besar, bisa juga ribuan orang yang membaca berita yang sama.</p>';
    if (!f) return head + warn + '<p class="ink2 mt4">Sumbernya tidak memuat volume yang cukup untuk seri ini (kurang dari 65 hari, atau volumenya kosong).</p>';
    const sgn = (x) => (fin(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + nf(Math.abs(x), 2) : '–');
    return `${head}${warn}
        ${verdict(f.diverge ? 'warn' : f.tone, FLOW[f.key][1] + (f.strong ? ', searah di dua jendela' : ''), f.text + (f.busy ? ` Volume lima hari terakhir ${nf(fl.vr, 1)}× rata-rata 60 hari.` : ''))}
        <div class="tiles mt12">
            ${tile('Letak penutupan berbobot volume (CMF)', `<span class="${cls(fl.cmf20)}">${sgn(fl.cmf20)}</span>`, `20 hari; 60 hari <span class="num ${cls(fl.cmf60)}">${sgn(fl.cmf60)}</span>. +1 = selalu tutup di puncak hariannya, −1 = selalu di dasar; di luar ±${nf(TK.CMF, 2)} dianggap berarah`)}
            ${tile('Volume hari naik lawan hari turun', `<span class="${cls(fl.net20)}">${p0(fl.net20)}</span>`, `20 hari; 60 hari <span class="num ${cls(fl.net60)}">${p0(fl.net60)}</span>. +100% = semua volume terjadi di hari naik`)}
            ${tile('Lonjakan volume, 20 hari', `${nf(fl.spU)} naik • ${nf(fl.spD)} turun`, 'hari yang volumenya lebih dari 2,5× nilai tengah 60 hari, dipisah menurut arah harga hari itu')}
            ${tile('Harga 20 dan 60 hari', `<span class="${cls(fl.p20)}">${p0(fl.p20)}</span> • <span class="${cls(fl.p60)}">${p0(fl.p60)}</span>`, f.diverge ? 'arah volume berlawanan dengan arah harga: tanda yang paling dicari, dan paling sering menipu' : 'arah volume dibaca bersama arah harga')}
        </div>
        ${cumFlow(st.d) ? `<h3 class="mt16">Volume bersih kumulatif, ${nf(st.d.c.length)} hari</h3><p class="sub">Volume hari naik dikurangi volume hari turun, dijumlah berjalan, sebagai bagian dari seluruh volume jendela ini. Garis naik selagi harga datar atau turun berarti volume lebih banyak terjadi di hari naik.</p>
        <div class="chart-box mt8"><canvas id="cv-arus" class="chart" role="img" aria-label="Grafik volume bersih kumulatif ${esc(a.code)}; ringkasannya ada di petak di atas"></canvas><div class="tip"></div></div>` : ''}`;
}

// Dua grafik harian: harga dengan rata-rata 20 hari, dan volume bersih kumulatif. `t` (selisih hari dari t0) bisa tidak ada di data lama.
export function drawDaily(st, money, f = 1, axis = (v) => nf(v, 0)) {
    const d = st.d; if (!d) return;
    const n = d.c.length, xs = d.c.map((_, i) => i), days = Array.isArray(d.t) && d.t.length === n ? d.t.map((o) => d.t0 + o) : null, narrow = window.innerWidth < 640;
    const label = (i) => (days ? dayStr(days[i]) : i === n - 1 ? dayStr(d.t1) : `${nf(n - 1 - i)} hari bursa sebelum ${dayStr(d.t1)}`);
    const xTicks = days ? (() => { const out = []; days.forEach((day, i) => { const m = new Date(day * 864e5).getUTCMonth(); if (i && m !== new Date(days[i - 1] * 864e5).getUTCMonth()) out.push({ x: i, text: dayStr(day).replace(/^\d+ /, '') }); }); return out; })() : [{ x: 0, text: dayStr(d.t0) }, { x: n - 1, text: dayStr(d.t1) }];
    const ma = d.c.map((_, i) => (i < 19 ? null : d.c.slice(i - 19, i + 1).reduce((a, x) => a + x, 0) / 20)), s1 = cssVar('--s1'), s2 = cssVar('--s2');
    const seen = (id) => { const c = $(id); return c && c.clientWidth ? c : null; }, cvH = seen('cv-hari'), cvA = seen('cv-arus'), cf = cumFlow(d);
    if (cvH) plotXY(cvH, { H: narrow ? 210 : 240, xs, padL: 62, padR: 150, series: [{ name: 'Harga harian', color: s1, ys: d.c.map((x) => x * f) }, { name: narrow ? 'Rata² 20 hr' : 'Rata-rata 20 hari', color: s2, ys: ma.map((x) => (x == null ? null : x * f)), dash: [6, 4] }], xTicks, yFmt: axis, tip: (i) => `<b>${esc(label(i))}</b><br>Harga ${money(d.c[i])}${fin(ma[i]) ? `<br>Rata-rata 20 hari ${money(ma[i])}` : ''}` });
    if (cvA && cf) plotXY(cvA, { H: narrow ? 180 : 200, xs, ref: 0, padL: 62, padR: 150, series: [{ name: 'Volume bersih', color: s1, ys: cf }], xTicks, yFmt: (v) => nf(v * 100, 0) + '%', tip: (i) => `<b>${esc(label(i))}</b><br>Volume bersih kumulatif ${p1(cf[i])} dari seluruh volume jendela ini<br>Harga ${money(d.c[i])}` });
}

// ---------- ke depan: sebaran hasil dari sejarah seri itu sendiri ----------
export function outlookBlock(a, outs, zoneName, K = false) {
    const head = '<h3 class="mt16" id="depan">Ke depan: apa yang terjadi sesudah keadaan seperti sekarang</h3>';
    if (!outs || !outs.length || !outs[0]) return head + '<p class="ink2 mt4">Riwayatnya terlalu pendek untuk melihat apa yang terjadi sesudah keadaan seperti sekarang.</p>';
    const row = (o) => (o.n < OUT_MIN ? `<tr><th scope="row">${o.horizon === 52 ? '1 tahun' : nf(o.horizon / 52, 0) + ' tahun'} kemudian</th><td class="num r">${nf(o.n)}</td><td colspan="5" class="ink2">terlalu sedikit pengamatan (kurang dari ${OUT_MIN})</td></tr>`
        : `<tr><th scope="row">${o.horizon === 52 ? '1 tahun' : nf(o.horizon / 52, 0) + ' tahun'} kemudian</th><td class="num r">${nf(o.n)}</td><td class="num r hm ${cls(o.q25)}">${p0(o.q25)}</td><td class="num r ${cls(o.median)}">${p0(o.median)}${o.n >= OUT_MIN ? `<div class="small mute lapq">${p0(o.q25)} s.d. ${p0(o.q75)}</div>` : ''}</td><td class="num r hm ${cls(o.q75)}">${p0(o.q75)}</td><td class="num r">${share(o.hit)}</td><td class="num r hm ${cls(o.worst)}">${p0(o.worst)}</td></tr>`);
    return `${head}<p class="sub">Tiap ${EQ.STEP} minggu ketika ${esc(a.code)} berada di zona ${esc(zoneName)} seperti sekarang (dinilai hanya dari data sampai minggu itu), dicatat hasil harganya sesudahnya. Ini sebaran masa lalu satu seri, bukan ramalan.</p>
        <div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Sesudah zona ${esc(zoneName)}</th><th class="r">Pengamatan</th><th class="r hm">Kuartil bawah</th><th class="r">Hasil tengah</th><th class="r hm">Kuartil atas</th><th class="r">Berakhir naik</th><th class="r hm">Terburuk</th></tr></thead><tbody>${outs.map(row).join('')}</tbody></table></div>
        <p class="small mute mt8">Separuh hasil masa lalu jatuh di antara kuartil bawah dan kuartil atas<span class="lapq"> (dua angka kecil di bawah hasil tengah)</span>. Pengamatannya saling tumpang tindih, jadi buktinya jauh lebih sedikit daripada jumlahnya;${K ? '' : ' dividen tidak dihitung;'} dan seri ini selamat sampai hari ini, sedangkan yang tidak selamat tidak punya baris di sini.</p>`;
}

// ---------- catatan agen untuk satu kode ----------
const link = (u) => { const s = safeUrl(u); return s ? ` <a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(hostOf(s) || 'sumber')}</a>` : ''; };
const when = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? dayStr(Math.floor(Date.parse(iso + 'T00:00:00Z') / 864e5)) : '');
const li = (items, f) => (items && items.length ? '<ul class="plain ink2">' + items.map((x) => '<li>' + f(x) + '</li>').join('') + '</ul>' : '');
const why = (x) => esc(x.isi) + link(x.url);
const REPORTED = { 'dilaporkan-resmi': ['ok', 'dilaporkan resmi'], 'menurut-media': ['wrn', 'menurut media'] };
const kapital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Isi laporan, dipakai catatan agen dan AI klik. o: { siapa: 'agen' atau 'AI', self, bn, K, menilai: kalimat tentang penilaian ramalannya }.
export function reportBody(r, o) {
    const { siapa, self, bn, K } = o, sc = r.skenario || [], pl = r.peluang || {}, kosong = `<p class="ink2">${siapa === 'AI' ? 'AI' : 'Agen'} tidak menemukan alasan yang bersumber.</p>`;
    return `<div data-raw>
        ${verdict('mute', 'Ringkasan ' + siapa, r.ringkas || '')}
        <div class="grid2 even mt8">
            <div><h4>Alasan harga bisa naik</h4>${li(r.alasan_naik, why) || kosong}</div>
            <div><h4>Alasan harga bisa turun</h4>${li(r.alasan_turun, why) || kosong}</div>
        </div>
        ${sc.length ? `<h4 class="mt12">Skenario 12 bulan menurut ${siapa}</h4><div class="tiles t3 mt4">${sc.map((s) => tile('Skenario ' + (SCEN[s.nama] || esc(s.nama)).toLowerCase(), share(s.peluang), s.isi ? esc(s.isi) : s.dibuang ? 'uraiannya dibuang saringan isi (anjuran, target harga, hal pribadi, atau tuduhan tanpa sumber resmi)' : 'tanpa uraian')).join('')}</div>` : ''}
        ${(r.ditolak || []).length ? `<p class="small mute mt8">${kapital([['skenario', 'skenario 12 bulan'], ['m13', 'peluang 13 minggu'], ['m52', 'peluang 52 minggu']].filter(([k]) => r.ditolak.includes(k)).map(([, x]) => x).join(' dan '))} yang ditulis ${siapa} tidak ditampilkan karena angkanya tidak masuk akal (bukan persen, atau jumlahnya bukan 100%).</p>` : ''}
        ${fin(pl.m13) || fin(pl.m52) ? `<p class="ink2 mt8">Peluang ${self ? 'harganya lebih tinggi daripada sekarang' : 'mengalahkan ' + esc(bn)} menurut ${siapa}: ${[[pl.m13, 13], [pl.m52, 52]].filter(([p]) => fin(p)).map(([p, h]) => `<span class="num">${share(p)}</span> dalam ${h} minggu`).join(', ')}; keyakinan ${esc(CONF[r.keyakinan] || 'tidak ditulis')}. ${o.menilai}</p>` : ''}
        ${r.berita && r.berita.length ? `<h4 class="mt12">Berita</h4>${li(r.berita, (b) => `<b>${esc(b.judul)}</b> ${chip(...(IMPACT[b.dampak] || IMPACT.netral))} <span class="mute">${esc(when(b.tanggal))}</span>${link(b.url)}<div>${esc(b.isi)}</div>`)}` : ''}
        ${r.orang && r.orang.length ? `<h4 class="mt12">${K ? 'Pendiri, pengembang inti, yayasan, dan pemegang besar' : 'Direksi, komisaris, pemilik, dan tokoh penting'}</h4>${li(r.orang, (o) => `<b>${esc(o.nama)}</b>, ${esc(o.peran)} ${o.jenis === 'rumor' ? chip('wrn', 'rumor') : chip('wait', 'fakta bersumber')} <span class="mute">${esc(when(o.tanggal))}</span>${link(o.url)}<div>${esc(o.isi)}</div>`)}` : ''}
        ${r.transaksi && r.transaksi.length ? `<h4 class="mt12">Transaksi orang dalam</h4><p class="small mute">“Dilaporkan resmi” berarti tautannya ke bursa atau regulator. “Menurut media” berarti laporan aslinya belum dilihat; periksa di sana. Orang dalam menjual karena banyak alasan; membeli biasanya hanya karena satu.</p>${li(r.transaksi, (t) => `<b>${esc(t.siapa)}</b>, ${esc(t.jabatan)} ${chip(...(ACT[t.aksi] || ACT.lain))} ${chip(...(REPORTED[t.status] || REPORTED['menurut-media']))} <span class="mute">${esc(when(t.tanggal))}</span>${link(t.url)}<div>${esc(t.isi)}</div>`)}` : ''}
        ${r.pemilik && r.pemilik.isi ? `<h4 class="mt12">Pemilik dan pengendali</h4><p class="ink2">${esc(r.pemilik.isi)}${link(r.pemilik.url)}</p>` : ''}
        ${r.arus && r.arus.isi ? `<h4 class="mt12">Arus dana yang diberitakan</h4><p class="ink2">${esc(r.arus.isi)}${link(r.arus.url)}</p>` : ''}
        ${r.rumor && r.rumor.length ? `<h4 class="mt12">Rumor</h4><p class="small mute">Rumor ditulis sebagai rumor. “Belum terkonfirmasi” berarti tautannya bukan ke bursa atau regulator; perusahaan atau proyeknya bisa saja sudah membenarkannya di tempat lain.</p>${li(r.rumor, (x) => `${chip(...(RUMOR[x.status] || RUMOR['belum-terkonfirmasi']))} <span class="mute">${esc(when(x.tanggal))}</span>${link(x.url)}<div>${esc(x.isi)}</div>`)}` : ''}
        ${r.tidak_ditemukan ? `<p class="small mute mt8"><b>Yang tidak ditemukan ${siapa}:</b> ${esc(r.tidak_ditemukan)}</p>` : ''}
        </div>`;
}
export function agentBlock(code, e, fc, bn, lastDay, self, K = false) {
    const head = '<h3 class="mt16" id="agen-saham">Catatan agen riset: berita, orang, transaksi orang dalam, rumor, dan skenario</h3>';
    if (!e || !e.report) return head + `<p class="ink2 mt4">Belum ada catatan agen untuk ${esc(code)}. Agen bekerja di GitHub Actions, beberapa kode sekali jalan: yang ada di daftar pantau dulu, lalu yang sedang murah terhadap sejarahnya. Cara menyalakannya ada di <a href="#sec-agen">bagian Agen</a>.</p>
        <p class="ink2 mt8">Tidak mau menunggu jadwalnya? <button type="button" class="btn" data-go-klik>✦ Riset sendiri dengan AI klik</button></p>`;
    const age = fin(e.day) ? lastDay - e.day : null, catat = fc || [], open = catat.filter((x) => x.y == null).length;
    return `${head}<p class="sub">Ditulis ${fin(e.day) ? dayStr(e.day) : 'pada tanggal yang tidak tercatat'} oleh model bahasa (${esc(e.model || 'tidak tercatat')}) dari pencarian web. Butir tanpa alamat sumber atau tanpa tanggal dibuang oleh kode sebelum sampai ke sini${e.dibuang ? `; dari catatan ini ${nf(e.dibuang)} butir atau kalimat dibuang` : ''}. Model bisa salah membaca atau salah merangkum sumbernya: buka tautannya sebelum percaya.</p>
        ${age != null && age > STALE_DAYS ? `<div class="flag a">Catatan ini sudah ${nf(age)} hari. Berita dan rumor di bawah mungkin sudah basi. <button type="button" class="btn" data-go-klik>✦ Perbarui sendiri dengan AI klik</button></div>` : ''}
        ${reportBody(e.report, { siapa: 'agen', self, bn, K, menilai: e.tak ? 'Angka ini tidak dicatat dan tidak akan dinilai: harga titik awalnya tidak tersedia di data.' : !catat.length ? 'Angka ini tidak ada di catatan ramalan, jadi tidak akan dinilai.' : `Angka ini dicatat dan nanti dinilai oleh kode terhadap harga yang benar-benar terjadi${open ? ` (${nf(open)} ramalan untuk kode ini belum jatuh tempo)` : ''}; rekam jejaknya ada di <a href="#sec-agen">bagian Agen</a>.` })}`;
}

// ---------- bagian Agen (bawah halaman) ----------
export function agentSection(D, K, live = false) {
    const ag = D.agent, stocks = ag ? ag.stocks || {} : {}, codes = Object.keys(stocks), log = (ag ? ag.log || [] : []).map((e) => ({ ...e, market: D.market })), sum = scoreSummary(log), ns = nasibRamalan(log, D, mingguIni()), unit = K ? 'koin' : 'saham';
    const d = ag ? wibDay(ag.updatedAt) : null, last = fin(d) ? dayStr(d) : null;
    const how = `<h2>Agen riset: bekerja di GitHub Actions, bukan di halaman ini</h2>
        <p class="sub">Halaman yang ditutup tidak bisa menjalankan apa pun, dan halaman ini tidak pernah memanggil agen${live ? '; yang diambilnya sendiri hanya harga langsung' : ''}. Untuk riset yang Anda panggil sendiri, lihat <a href="#sec-klik">AI klik</a> di atas. Agen berjalan terjadwal di GitHub Actions: kode memilih beberapa ${unit}, model bahasa mencari berita dan dokumen resminya di web, kode membuang butir tanpa sumber dan menyaring anjuran, target harga, hal pribadi, dan tuduhan tanpa sumber resmi (saringan pola, jadi bisa meleset), lalu hasilnya ditanam ke berkas ini. Jadwalnya ${SCHED.agent} (${SCHED.late}), paling banyak beberapa ${unit} sekali jalan.</p>`;
    if (!codes.length && !log.length) return how + `<div class="flag a mt8"><b>Agen belum menyala untuk ${esc(D.short)}.</b> Yang diperlukan: (1) kunci API Anthropic disimpan sebagai secret <span class="num">ANTHROPIC_API_KEY</span> di pengaturan repositori (jangan pernah ditulis di berkas mana pun); (2) pasar ini ada di <span class="num">agent/config.json</span>. Tanpa keduanya alur agen berhenti dengan sendirinya dan tidak memakai biaya.</div>
        <ul class="plain ink2 mt8"><li><b>Yang dicari:</b> ${K ? 'berita koin dan jaringannya, pendiri dan pengembang intinya, yayasan dan pemegang besar yang sudah diberitakan, jadwal pembukaan token,' : 'berita perusahaan, direksi, komisaris, pemilik dan tokoh pentingnya, transaksi orang dalam yang sudah dilaporkan resmi,'} dan rumor yang beredar (ditulis sebagai rumor).</li><li><b>Yang tidak dicari:</b> kehidupan pribadi siapa pun, dan informasi orang dalam yang belum diumumkan. Memakai informasi seperti itu untuk berdagang melanggar hukum di hampir semua pasar.</li><li><b>Ramalan dinilai:</b> tiap peluang yang ditulis agen dicatat, lalu dinilai oleh kode terhadap harga 13 dan 52 minggu kemudian.</li></ul>`;
    const vd = sum.verdict === 'kurang' ? ['mute', 'Belum bisa dinilai', `Baru ${nf(sum.n)} ramalan yang sudah jatuh tempo; butuh paling sedikit ${AG.MIN_N} sebelum angka di bawah berarti apa-apa. ${nf(sum.open - ns.buntu)} ramalan masih menunggu.`]
        : sum.verdict === 'lebih-baik' ? ['up', 'Sejauh ini lebih baik daripada dua patokan', `Skor Brier ${nf(sum.brier, 3)} dari ${nf(sum.n)} ramalan atas ${nf(sum.codes)} kode. Patokannya 0,25 (selalu menjawab 50%) dan ${nf(sum.naif, 3)} (selalu menjawab angka dasarnya, ${share(sum.rate)} terjadi); makin kecil makin baik. Ramalan yang berdekatan saling terkait, jadi buktinya lebih sedikit daripada jumlahnya.`]
            : ['dn', 'Sejauh ini tidak lebih baik daripada patokan', `Skor Brier ${nf(sum.brier, 3)} dari ${nf(sum.n)} ramalan atas ${nf(sum.codes)} kode. Patokannya 0,25 (selalu menjawab 50%) dan ${nf(sum.naif, 3)} (selalu menjawab angka dasarnya, ${share(sum.rate)} terjadi); yang disebut lebih baik hanya bila mengalahkan keduanya. Perlakukan peluang dari agen sebagai cerita, bukan angka.`];
    const hRow = (q) => `<tr><th scope="row">${nf(q.h)} minggu</th><td class="num r">${nf(q.n)}</td><td class="num r">${nf(q.open)}</td><td class="num r">${q.n ? nf(q.brier, 3) : '–'}</td><td class="num r">${q.n ? share(q.hit) : '–'}</td><td class="num r hm">${q.n ? share(q.rate) : '–'}</td></tr>`;
    const cRow = (q) => `<tr><th scope="row">Agen berkata ${q.name}</th><td class="num r">${nf(q.n)}</td><td class="num r">${q.n ? share(q.meanP) : '–'}</td><td class="num r">${q.n ? share(q.rate) : '–'}</td></tr>`;
    const kini = mingguIni(), tunggu = (e) => (sebabBuntu(e, D) ? chip('wrn', 'tidak bisa dinilai') : e.w + e.h < kini ? chip('wait', 'jatuh tempo, menunggu alur agen') : chip('wait', 'menunggu sampai ' + dayStr(weekMonday(e.w + e.h + 1))));
    const recent = [...log].sort((a, b) => b.w - a.w || a.code.localeCompare(b.code)).slice(0, 14);
    const fRow = (e) => `<tr><td><button type="button" class="symb" data-code="${esc(e.code)}">${esc(e.code)}</button></td><td>${wkStr(e.w)}</td><td class="num r">${nf(e.h)} mgg</td><td class="num r">${share(e.p)}</td><td>${e.y == null ? tunggu(e) : e.y === 1 ? chip('ok', 'terjadi') : chip('no', 'tidak terjadi')}</td><td class="num r hm ${cls(e.x)}">${e.y == null ? '–' : p0(e.x)}</td></tr>`;
    const notes = codes.map((c) => ({ c, e: stocks[c] })).sort((a, b) => (b.e.day || 0) - (a.e.day || 0)).slice(0, 12);
    return `${how}
        <div class="tiles mt12">
            ${tile('Catatan terakhir', last || '–', `model ${esc((ag && ag.model) || 'tidak tercatat')}`)}
            ${tile(`${K ? 'Koin' : 'Saham'} dengan catatan`, nf(codes.length), `dari ${nf(D.stocks.length)} di daftar ${esc(D.short)}`)}
            ${tile('Ramalan menunggu', nf(sum.open - ns.buntu), 'belum jatuh tempo, belum bisa dinilai' + (ns.buntu ? ` • ${nf(ns.buntu)} lagi tidak bisa dinilai (${ns.sebab})` : ''))}
            ${tile('Ramalan sudah dinilai', nf(sum.n), sum.n ? `skor Brier ${nf(sum.brier, 3)} • patokan 0,25 dan ${nf(sum.naif, 3)}` : 'belum ada')}
        </div>
        <h3 class="mt16">Rekam jejak ramalan agen</h3>
        <p class="sub">Yang diramal: peluang ${unit} mengalahkan ${esc(D.bench.name)} dalam 13 dan 52 minggu. Yang menilai: kode, dari harga yang benar-benar terjadi, bukan model yang meramal.</p>
        ${verdict(...vd)}
        ${log.length ? `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Rentang</th><th class="r">Dinilai</th><th class="r">Menunggu</th><th class="r">Skor Brier</th><th class="r">Arah benar</th><th class="r hm">Yang benar-benar mengalahkan</th></tr></thead><tbody>${sum.byH.map(hRow).join('')}</tbody></table></div>` : ''}
        ${sum.n ? `<h3 class="mt16">Kalibrasi: ketika agen berkata peluangnya tinggi, seberapa sering itu terjadi</h3><div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Kelompok</th><th class="r">Ramalan</th><th class="r">Rata-rata peluang yang ditulis</th><th class="r">Yang terjadi</th></tr></thead><tbody>${sum.cal.map(cRow).join('')}</tbody></table></div>` : ''}
        ${recent.length ? `<h3 class="mt16">Ramalan terbaru</h3><div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Kode</th><th>Dibuat</th><th class="r">Rentang</th><th class="r">Peluang</th><th>Hasil</th><th class="r hm">Selisih terhadap ${esc(D.bench.name)}</th></tr></thead><tbody>${recent.map(fRow).join('')}</tbody></table></div>` : ''}
        ${notes.length ? `<h3 class="mt16">Catatan terbaru</h3><ul class="plain ink2">${notes.map((q) => `<li><button type="button" class="symb" data-code="${esc(q.c)}">${esc(q.c)}</button> <span class="mute">${fin(q.e.day) ? dayStr(q.e.day) : ''}</span> <span data-raw>${esc(String((q.e.report && q.e.report.ringkas) || '').slice(0, 220))}</span></li>`).join('')}</ul>` : ''}
        <p class="small mute mt8">Agen tidak mencari kehidupan pribadi siapa pun dan tidak mencari informasi orang dalam yang belum diumumkan. “Transaksi orang dalam” di halaman ini selalu berarti transaksi yang sudah dilaporkan ke bursa atau regulator, atau yang diberitakan media dan ditandai begitu.</p>`;
}
