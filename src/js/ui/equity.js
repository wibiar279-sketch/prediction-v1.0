// ====================================================================
// HALAMAN SAHAM (semua pasar dalam satu berkas, satu pasar tampil pada satu waktu) dan HALAMAN RISET KRIPTO (berkas tersendiri, mesin yang sama).
//  Semua angka dihitung di browser dari data yang tertanam di berkas. Urutan baca: keadaan pasar → daftar (harga vs sejarahnya, rekam jejak vs
//  pembanding, laporan keuangan, tren dan arus) → rincian satu kode (teknikal, jejak arus, ke depan, catatan agen) → uji mundur → agen.
//  Laporan keuangan (D.fund) dan catatan agen (D.agent) boleh tidak ada: halaman mengatakannya dan tetap jalan.
//  Mode kripto (D.kind === 'kripto'): kata "saham", "emiten", "indeks" diganti di teks yang tampil; dividen dan hal khas bursa disembunyikan.
//  Saat dibuka, halaman saham tidak menghubungi siapa pun: yang tampil adalah potret data pada tanggal di kepala halaman. Halaman riset kripto
//  menyuntikkan lapisan harga langsung (LIVE, lihat ui/live.js) yang hanya menimpa angka harga; di halaman saham LIVE selalu kosong.
//  AI klik (ui/klik.js) ada di kedua halaman dan hanya menghubungi API Claude sesudah tombolnya ditekan. Hasilnya tidak mengubah hitungan apa pun.
// ====================================================================
import { klikLoad, klikNilai } from '../ai/klik.js';
import { gradeTxt } from '../ai/laporan.js';
import { aiState } from '../ai/status.js';
import { APP_VER, CFG, SCHED } from '../config.js';
import { on } from '../core/bus.js';
import { $, cssVar, esc, keAtas, setHtml, setText } from '../core/dom.js';
import { BLN, nf } from '../core/numfmt.js';
import { LS, lsGet, lsSet } from '../core/storage.js';
import { fin } from '../core/util.js';
import { EQ, JUMP, analyze, at, backtest, cheapness, doubtful, episodes, labelOf, maSeries, median, outlook, ret, weekMonday, zoneOf } from '../domain/equity.js';
import { dividends, regularYield } from '../domain/dividend.js';
import { FN, SIEVES, fundamentals, isoDay, lookBack, readingOf, sieve, sieveNeedsFund } from '../domain/fundamental.js';
import { flowOf, technicalOf } from '../domain/technical.js';
import { jagaIsian } from './aibox.js';
import { renderAiChip, renderAiSet, wireAiSet } from './aiset.js';
import { bindBars, divCell, dividendBlock } from './dividend.js';
import { FRESH, TONE, VTONE, axisMoney, chip, cls, dayStr, freshness, monStr, p0, setWeek, share, wibDay, wibTime, wkStr } from './eqfmt.js';
import { klikBlock, klikGambar, klikSection, wireKlik } from './klik.js';
import { plotXY } from './plot.js';
import { agentBlock, agentSection, drawDaily, flowBlock, outlookBlock, techBlock, techCell } from './research.js';

const THEMES = ['anggur', 'langit', 'mawar', 'malam'], TABS = ['harga', 'div', 'lap', 'tek', 'depan', 'agen', 'klik'], SORTS = ['harga', 'jejak', 'dividen', 'laporan', 'abjad'], RANGES = [260, 520, 0];
const PRE = { IDR: 'Rp', USD: 'US$', CAD: 'C$', JPY: '¥', HKD: 'HK$', SGD: 'S$', AUD: 'A$', INR: '₹', EUR: '€' };
const WHOLE_FROM = { IDR: 100, JPY: 100, GBX: 100 }; // mulai harga berapa pecahan tidak lagi ditulis; mata uang lain: 1.000
const ZONE = { murah: { t: 'Murah', c: 'acc' }, wajar: { t: 'Wajar', c: 'wait' }, mahal: { t: 'Mahal', c: 'wrn' } };
const GRADE = { lolos: ['ok', 'Lolos semua'], campuran: ['wrn', 'Campuran'], lemah: ['no', 'Lemah'], kurang: ['wait', 'Data kurang'] };
const PER_WHY = { rugi: '12 bulan terakhir rugi', split: `ada stock split dalam ${FN.SPLIT_DAYS} hari terakhir; angka per saham di sumber belum tentu sudah disesuaikan`, ragu: `dua cara hitung berselisih lebih dari ${FN.TOL * 100}% atau hasilnya tidak masuk akal, jadi tidak ditulis`, tipis: `labanya terlalu tipis: PER di atas ${FN.PER_MAX}×`, kurs: 'kurs mata uang laporannya tidak ada', tanpa: 'laba per saham tidak ada di sumber', nihil: 'jumlah saham dan laba per saham tidak ada di sumber', beda: 'jumlah saham di neraca kuartalan dan tahunan berbeda lebih dari 2×, jadi salah satunya keliru', lompat: `jumlah saham di sumber melompat lebih dari ${nf(FN.SH_JUMP, 1)}× dalam setahun tanpa stock split, jadi angka per sahamnya tidak bisa dipercaya` };
const PBV_WHY = { negatif: 'ekuitasnya nol atau negatif', nihil: 'jumlah saham tidak ada di sumber', beda: PER_WHY.beda, lompat: PER_WHY.lompat, split: PER_WHY.split, kurs: PER_WHY.kurs, ragu: 'tidak bisa dihitung dengan yakin' };
const SIEVE = { '': 'Semua saham', murah: 'Murah', 'murah-kuat': 'Murah + rekam jejak kuat', 'murah-lolos': 'Murah + laporan lolos semua', 'murah-lemah': 'Murah + laporan lemah', tiga: 'Murah + lolos semua + rekam jejak kuat' };
const VERDICT = { terdukung: ['ok', 'Didukung data'], terbantah: ['no', 'Terbantah'], 'tidak-jelas': ['wrn', 'Tidak jelas'], 'kurang-data': ['wait', 'Data kurang'] };

let D, A, B, BT, LB, V, KEY, HAS, K, G, LIST, GET, LIVE = null;
const stock = (code) => D.stocks.find((s) => s.code === code), info = (code) => A.find((a) => a.code === code);
// GBX = pence: harga saham London ditulis dalam pence ("1.234p"), nilai transaksi dalam pound.
// Tampilan rupiah (tombol IDR): harga asli × kurs tanggal data. Kurs yang sama dipakai untuk semua tanggal, jadi persen perubahan tetap persen
//  dalam mata uang aslinya. Angka di laporan keuangan tidak ikut diubah.
const inIdr = () => D.currency !== 'IDR' && !!D.idr && D.idr.rate > 0 && (K ? G.curK : G.curS) === 'idr', fxF = () => (inIdr() ? D.idr.rate : 1);
const digits = (m, cur) => (m >= (WHOLE_FROM[cur] || 1000) ? 0 : m >= 1 || m === 0 ? 2 : m >= 0.01 ? 4 : 6);
const money = (v0) => {
    if (!fin(v0)) return '–';
    const cur = inIdr() ? 'IDR' : D.currency, v = v0 * fxF(), m = Math.abs(v);
    if (cur === 'IDR' && m >= 1e9) return 'Rp' + nf(v / 1e9, 2) + ' miliar';
    const t = nf(v, digits(m, cur)); return cur === 'GBX' ? t + 'p' : (PRE[cur] || cur + ' ') + t;
};
// Uang dalam mata uang asli, apa pun tombolnya. px = harga satu kode: ditimpa harga langsung bila lapisannya ada.
const asli = (v) => (D.currency === 'GBX' ? nf(v, 0) + 'p' : (PRE[D.currency] || D.currency + ' ') + nf(v, digits(v, D.currency)));
const px = (code, v) => (LIVE && code ? LIVE.px(code, v) : money(v)), paint = () => { if (LIVE) LIVE.paint(); };
const moneyBig = (x) => { if (!fin(x)) return '–'; const idr = inIdr(), gbx = D.currency === 'GBX' && !idr, p = idr ? 'Rp' : gbx ? '£' : PRE[D.currency] || D.currency + ' ', v = idr ? x * fxF() : gbx ? x / 100 : x; return v >= 1e12 ? p + nf(v / 1e12, 1) + ' triliun' : v >= 1e9 ? p + nf(v / 1e9, v >= 1e11 ? 0 : 1) + ' miliar' : v >= 1e6 ? p + nf(v / 1e6, 0) + ' juta' : p + nf(v, 0); };
// Level pembanding: indeks tidak bermata uang; di halaman kripto pembandingnya Bitcoin, jadi ditulis sebagai harga.
const level = (v) => (K ? money(v) : nf(v, 0));
const yearOfW = (w) => new Date(weekMonday(w) * 864e5).getUTCFullYear();
const zoneChip = (z) => (z ? chip(ZONE[z].c, ZONE[z].t) : chip('wait', 'Belum bisa dinilai'));
// Yang dipakai tab Dividen: uang mengikuti tombol IDR; jumlah untuk banyak lembar di London ditulis dalam pound, bukan pence.
const cash = (v) => (D.currency === 'GBX' && !inIdr() && fin(v) ? '£' + nf(v / 100, Math.abs(v) >= 1e5 ? 0 : 2) : money(v)), trim = (t) => t.replace(/,(\d+)/, (_, d) => { const x = d.replace(/0+$/, ''); return x ? ',' + x.padEnd(2, '0') : ''; });
// Nominal dividen sering kecil dan bulat: ekor nolnya dibuang (Rp35,00 menjadi Rp35; C$0,9600 menjadi C$0,96).
const divKit = () => ({ money: (v) => trim(money(v)), cash: (v) => trim(cash(v)), yieldTxt, axis: (v) => trim(axisMoney(v * fxF())), lot: D.market === 'idx' });
const horizonTxt = (h) => (h === 52 ? '1 tahun' : nf(h / 52, 0) + ' tahun');
// Imbal di atas 15% hampir selalu dividen khusus sekali bayar atau galat data sumber, bukan imbal yang bisa diharapkan berulang.
const DY_ODD = 0.15, yieldTxt = (y, none) => (fin(y) && y > 0 ? nf(y * 100, 1) + '%' + (y > DY_ODD ? ' <span class="chip wrn" title="Imbal setinggi ini biasanya dividen khusus sekali bayar atau galat data">?</span>' : '') : none);
// Angka laporan keuangan ditulis dalam mata uang LAPORAN (bisa berbeda dari mata uang harga), disingkat ke juta, miliar, atau triliun.
const stmt = (v, cur) => { if (!fin(v)) return '–'; const a = Math.abs(v), p = (v < 0 ? '−' : '') + (cur ? PRE[cur] || cur + ' ' : ''), d = (x) => nf(x, x >= 100 ? 0 : 1); return a >= 1e12 ? p + d(a / 1e12) + ' triliun' : a >= 1e9 ? p + d(a / 1e9) + ' miliar' : a >= 1e6 ? p + d(a / 1e6) + ' juta' : p + nf(a, 0); };
const isoStr = (iso) => dayStr(isoDay(iso)), isoMon = (iso) => { const d = new Date(isoDay(iso) * 864e5); return BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }, times = (x, d = 1) => (fin(x) ? nf(x, d) + '×' : '–');
const gradeChip = (f) => (!f ? '<span class="mute">–</span>' : f.grade === 'kurang' ? chip('wait', 'kurang') : `<span class="chip ${GRADE[f.grade][0]}" title="${esc(GRADE[f.grade][1])}: lolos ${f.pass} dari ${f.of} pemeriksaan laporan keuangan">${f.pass}/${f.of}</span>`);
const GKEY = 'i2s_umum_v1', save = () => lsSet(KEY, { sort: V.sort, range: V.range, sel: V.sel, tab: V.tab }), saveG = () => lsSet(GKEY, G);
// Mode kripto: kata khas bursa saham diganti di TEKS yang tampil (bukan di atribut kelas, id, atau data). Wadah ber-data-raw (teks dari agen,
//  yang bisa saja memang membicarakan saham) tidak disentuh.
const KR = [[/\bemiten\b/g, 'proyek'], [/\bEmiten\b/g, 'Proyek'], [/\bsaham\b/g, 'koin'], [/\bSaham\b/g, 'Koin'], [/\bindeksnya\b/g, 'patokannya'], [/\bindeks\b/g, 'patokan'], [/\bIndeks\b/g, 'Patokan'], [/\bsektor\b/g, 'kategori'], [/\bSektor\b/g, 'Kategori'], [/\bkeluar bursa\b/g, 'ditinggalkan pasar'], [/\bbursa\b/g, 'pasar']];
const kr = (t) => KR.reduce((x, [a, b]) => x.replace(a, b), String(t));
function krDom(el) {
    if (!el) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (n.parentElement && n.parentElement.closest('[data-raw],script,style')) continue; const t = kr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
    el.querySelectorAll('[title],[aria-label]').forEach((x) => ['title', 'aria-label'].forEach((k) => { const v = x.getAttribute(k); if (v && !x.closest('[data-raw]')) { const t = kr(v); if (t !== v) x.setAttribute(k, t); } }));
}
function put(id, html) { const el = $(id), same = el && el.__h === html; setHtml(id, html); if (K && el && !same) krDom(el); }
const txt = (id, t) => setText(id, K ? kr(t) : t);
const sieveBtn = (key) => `<div class="mt4"><button type="button" class="btn" data-sieve="${key}">Tampilkan di tabel</button></div>`;

// ---------- kepala halaman ----------
const sched = () => (K ? SCHED.kripto : SCHED.data);
const hariIni = () => Math.floor(Date.now() / 864e5), DIBUKA = hariIni();
const fresh = () => freshness({ today: hariIni(), lastDay: D.lastDay, fetched: LIST.map((m) => m.fetched).filter(Boolean).sort().pop() || D.fetchedAt, kripto: K, newest: Math.max(D.lastDay, ...LIST.map((m) => m.last || 0)), opened: location.protocol === 'file:' ? null : DIBUKA });
// Tanggal penutupan, umur datanya, dan status pembaruan. Dipanggil juga tanpa menggambar ulang halaman (lihat init): tab yang dibiarkan terbuka
//  berhari-hari tidak boleh tetap hijau.
function renderFresh() {
    const F = fresh(), st = $('stat'), local = location.protocol === 'file:';
    st.className = 'chip ' + (F.key === 'segar' ? 'ok' : F.key === 'basi' ? 'wrn' : 'wait');
    st.textContent = `Penutupan ${dayStr(D.lastDay)}` + (F.key === 'basi' ? ` • sudah ${F.age} hari` : F.key === 'libur' ? ` • ${F.age} hari lalu` : F.key === 'tab' ? ' • muat ulang halaman' : K ? ` (${dayStr(D.lastDay + 1).replace(/ \d{4}$/, '')} 07.00 WIB)` : '');
    st.title = F.key === 'basi' ? 'Data di berkas ini sudah lama.' + (local ? ' Buka versi web atau unduh ulang untuk data terbaru.' : '') : 'Hari penutupan harga terakhir di halaman ini, bukan tanggal pengambilannya.';
    put('auto', autoLine());
}
// Tiga pertanyaan yang selalu muncul: ini harga tanggal berapa, datanya baru sendiri atau tidak, dan AI-nya sudah bekerja atau belum.
function autoLine() {
    const at = fin(wibDay(D.fetchedAt)) ? `${dayStr(wibDay(D.fetchedAt))}, ${wibTime(D.fetchedAt)}` : 'pada waktu yang tidak tercatat', local = location.protocol === 'file:', F = fresh();
    const n = D.agent ? Object.keys(D.agent.stocks || {}).length : 0, ta = D.agent && D.agent.updatedAt ? wibDay(D.agent.updatedAt) : null, unit = K ? 'koin' : 'saham', ai = aiState();
    const data = local ? `<b>Berkas ini potret</b>: ${LIVE ? 'data hariannya' : 'isinya'} tidak berubah sendiri. Terakhir diperbarui ${at}` : `<b>Data otomatis</b>, jadwalnya ${sched()} (${SCHED.late}) • terakhir diperbarui ${at} • muat ulang halaman untuk melihat yang baru`;
    // Pertanyaan yang paling sering: "kenapa tanggalnya bukan hari ini?". Dijawab di tempat, sebelum ditanyakan.
    const why = F.key === 'basi' ? `Penutupan terakhir ${dayStr(D.lastDay)}, sudah ${nf(F.age)} hari: pembaruannya mungkin berhenti. ${local ? 'Unduh ulang berkasnya atau buka versi web.' : K ? 'Zona dan hitungan lain di bawah bisa sudah berubah; harga langsungnya tidak ikut berhenti.' : 'Harga di bawah bisa sudah jauh berubah.'}`
        : F.key === 'tab' ? `Halaman ini dibuka ${dayStr(DIBUKA)} dan masih memuat penutupan ${dayStr(D.lastDay)}. Muat ulang untuk melihat data yang lebih baru.`
            : F.key === 'libur' ? `Belum ada penutupan baru sejak ${dayStr(D.lastDay)}, ${nf(F.age)} hari lalu: bursanya libur, atau pengambilan pasar ini saja yang gagal.${local ? ' Berkas ini tidak berubah sendiri: unduh ulang atau buka versi web untuk memastikannya.' : ''}`
            : K ? `Harga harian memakai penutupan ${dayStr(D.lastDay)}. Kripto tidak pernah tutup: satu “hari” selesai pukul 07.00 WIB besoknya, dan sumbernya baru mengisi angkanya siang hari.`
                : `Harga penutupan ${dayStr(D.lastDay)}, hari bursa terakhir yang datanya sudah lengkap. Akhir pekan, hari libur bursa, dan sesi yang belum selesai tidak punya penutupan.`;
    return `${LIVE ? LIVE.status : ''}<span id="auto-tgl"><i class="${F.key === 'segar' ? 'on' : F.key === 'basi' ? '' : 'off'}" aria-hidden="true"></i><span>${why}</span></span><span><i class="${!local && F.key !== 'basi' && hariIni() - Math.floor(Date.parse(D.fetchedAt) / 864e5) <= FRESH.AGE ? 'on' : ''}" aria-hidden="true"></i><span>${data}</span></span><span><i class="${n ? 'on' : ''}" aria-hidden="true"></i><span><b>Agen AI</b> ${n ? `sudah menulis ${nf(n)} ${unit}${fin(ta) ? ', terakhir ' + dayStr(ta) : ''}` : `belum menyala untuk ${esc(D.short)}`} • <a href="#sec-agen">${n ? 'rekam jejaknya' : 'cara menyalakan'}</a></span></span><span class="auto-ai"><i class="${ai === 'siap' || ai === 'ada' ? 'on' : ''}" aria-hidden="true"></i><span><b>AI klik</b> ${ai === 'tolak' ? 'kuncinya ditolak Anthropic pada percobaan terakhir' : ai === 'belum' ? `untuk ${unit} mana pun, kapan saja` : `${ai === 'siap' ? 'siap' : 'kunci terpasang'}: buka satu ${unit}, tekan ✦`} • <button type="button" class="taut" data-set-open>${ai === 'belum' ? 'pasang kunci' : 'atur kunci'}</button></span></span>`;
}
function renderHead() {
    txt('hd-sub', `${K ? `Riset dari data harian${LIVE ? ' + harga langsung' : ''} • ` : D.name + ' • '}patokannya ${D.bench.name}`);
    const idr = inIdr(), foreign = D.currency !== 'IDR', ccy = D.currency === 'GBX' ? 'GBP' : D.currency, fxT = D.idr ? `1 ${ccy} = Rp${nf(D.idr.rate * (D.currency === 'GBX' ? 100 : 1), 0)} (${dayStr(D.idr.day)})` : '';
    $('cur').hidden = !foreign; $('cur-asli').textContent = ccy; $('cur-idr').disabled = !D.idr;
    $('cur-idr').title = D.idr ? 'Tampilkan harga dalam rupiah: ' + fxT : 'Kurs rupiah belum ada di berkas ini'; $('cur-asli').title = 'Tampilkan harga dalam mata uang aslinya';
    [['cur-idr', idr], ['cur-asli', !idr]].forEach(([id, on]) => { $(id).classList.toggle('on', on); $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); });
    renderFresh();
    document.body.setAttribute('data-theme', G.theme);
    document.querySelectorAll('[data-theme-btn]').forEach((b) => { const on = b.getAttribute('data-theme-btn') === G.theme; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    txt('base-sum', 'Baca ini dulu: “murah terhadap sejarahnya sendiri” bukan berarti akan naik. ' + (HAS ? 'Laporan keuangan di halaman ini pemeriksaan kasar atas beberapa tahun terakhir, belum diuji mundur.' : K ? 'Halaman ini hanya melihat harga dan volume; koin tidak punya laporan keuangan.' : 'Halaman ini hanya melihat harga; ia tidak membaca laporan keuangan.'));
    $('sort-lap').hidden = !HAS; $('sort-div').hidden = K;
    put('base', [
        `<b>Apa yang diukur.</b> Harga tiap saham dibagi rata-rata ${EQ.MA} minggu terakhirnya, lalu dibandingkan dengan seluruh sejarah nisbah itu. “Murah” berarti nisbahnya termasuk ${nf(EQ.CHEAP * 100)}% terendah dalam sejarah saham itu sendiri.`,
        HAS ? '<b>Laporan keuangan</b> dipakai untuk satu hal: membedakan “murah” dari “bermasalah”. Enam pemeriksaan (laba, daya tahan laba, pendapatan, arus kas, utang, ROE) dibaca dari beberapa tahun buku terakhir. Ambangnya dipilih sebelum melihat hasil dan <b>tidak diuji mundur</b>, karena sumbernya tidak menyimpan sejarah yang cukup panjang; satu kali tengok ke belakang ada di bagian Uji mundur, dan hasilnya perlu dibaca sebelum memakai golongan ini. Tata kelola, mutu aset, dan prospek usaha tetap tidak terbaca dari sini.'
            : K ? '<b>Apa yang tidak diukur.</b> Koin tidak punya laporan keuangan. Pemakaian jaringan, pendapatan biaya, jadwal pembukaan kunci token, dan risiko aturan tidak ada di halaman ini (sebagian ada di meja kripto langsung). Koin yang ditinggalkan pemakainya akan terus tampak “murah” sampai habis, dan kebanyakan koin dalam sejarah berakhir begitu.'
                : '<b>Apa yang tidak diukur.</b> Laba, utang, arus kas, tata kelola, dan valuasi (PER, PBV) tidak ada di sini. Saham yang bisnisnya memburuk akan terus tampak “murah” sampai habis.',
        `<b>Rekam jejak</b> membandingkan hasil harga saham dengan ${esc(D.bench.name)} selama 3, 5, dan 10 tahun.${K ? '' : ' Dividen tidak dihitung di kedua sisi.'}`,
        ...(K ? [] : ['<b>Dividen</b> dibaca dari ex-date dan nominal per saham. Nominal yang jauh di atas biasanya ditandai dan tidak dihitung dalam urutan, karena dividen khusus tidak berulang. “Berikutnya” adalah perkiraan dari pola, bukan jadwal.']),
        '<b>Uji mundur di bawah</b> memeriksa apakah “murah” menurut ukuran ini pernah berarti sesuatu di pasar ini. Baca hasilnya sebelum memakai tabel.',
        '<b>Teknikal dan jejak arus</b> dihitung dari harga dan volume harian dan bicara tentang beberapa minggu sampai bulan. Jejak arus bukan data broker: siapa yang membeli tidak terlihat. Keduanya tidak diuji mundur di halaman ini.',
        '<b>Catatan agen</b> (berita, orang, transaksi orang dalam yang dilaporkan resmi atau diberitakan media, rumor, skenario) ditulis model bahasa dari pencarian web. Ia bisa salah; tiap butir punya tautan sumber, dan peluang yang ditulisnya dinilai kemudian oleh kode.',
        ...(D.bench.note ? ['<b>Tentang indeks pembanding.</b> ' + esc(D.bench.note)] : []),
    ].map((t) => '<li>' + t + '</li>').join(''));
}

// ---------- ringkasan pasar ----------
const inZone = (e) => (e.inZone < e.weeks ? `${nf(e.inZone)} dari ${nf(e.weeks)} minggu` : `${nf(e.weeks)} minggu`);
const EPNOTE = `Masa yang terputus paling lama ${EQ.GAP} minggu digabung menjadi satu; “masih turun sampai” dicari sampai setahun sesudah masuk, atau sampai masanya selesai bila lebih lama.`;
const ZCOL = { murah: 'var(--accent)', wajar: 'var(--calm)', mahal: 'var(--warn)' }, ZCARD = { murah: 'p-acc', wajar: '', mahal: 'p-warn' };
// Busur ukur: kiri = belum pernah semurah ini, kanan = belum pernah semahal ini.
function dial(p, col, label) {
    const d = 'M11 60 A47 47 0 0 1 105 60', x = Math.max(0.012, Math.min(1, p)), a = Math.PI * (1 - x), cx = 58 + 47 * Math.cos(a), cy = 60 - 47 * Math.sin(a);
    return `<svg class="dial" width="116" height="72" viewBox="0 0 116 72" role="img" aria-label="${esc(label)}"><path class="trk" d="${d}" fill="none" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="${(x * 100).toFixed(1)} 200" style="stroke:${col}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7.5" stroke-width="4" style="fill:var(--card);stroke:${col}"/><text x="58" y="58" text-anchor="middle" font-size="19">${share(p)}</text></svg>`;
}
const ring = (p, col) => `<svg class="dial" width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><circle class="trk" cx="26" cy="26" r="21" fill="none" stroke-width="6"/><circle cx="26" cy="26" r="21" fill="none" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(1.5, p * 100).toFixed(1)} 200" transform="rotate(-90 26 26)" style="stroke:${col}"/><text x="26" y="30.5" text-anchor="middle" font-size="13">${share(p)}</text></svg>`;
function sparkSvg(st) {
    const c = st.c.slice(-104); if (c.length < 8) return '';
    const lo = Math.min(...c), hi = Math.max(...c), y = (v) => (hi > lo ? 35 - (v - lo) / (hi - lo) * 32 : 19), pts = c.map((v, i) => `${(i / (c.length - 1) * 200).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    return `<svg class="spark mt8" viewBox="0 0 200 38" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,38 ${pts} 200,38" style="fill:var(--accent);opacity:.09"/><polyline points="${pts}" fill="none" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke:var(--accent)"/></svg>`;
}
function renderSummary() {
    const b = D.bench, ch = B.ch, z = ch ? zoneOf(ch.pctl) : null, rated = A.filter((a) => a.ch), cnt = (k) => rated.filter((a) => a.zone === k).length;
    const strongCheap = rated.filter((a) => a.zone === 'murah' && a.rec === 'kuat'), nM = cnt('murah'), nW = cnt('wajar'), nD = cnt('mahal');
    const stat = (k, v, s, c = '') => `<div class="stat ${c}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
    const bt = technicalOf(b.tk, b.last), unit = K ? 'koin' : 'saham', few = (l, none, key) => (l.length ? esc(l.slice(0, 4).map((a) => a.code).join(', ')) + (l.length > 4 ? ` +${l.length - 4}` : '') + sieveBtn(key) : none);
    const parts = [[nM, 'var(--accent)', 'murah'], [nW, 'var(--calm)', 'wajar'], [nD, 'var(--warn)', 'mahal']];
    const lead = `<div class="lead">${ch ? dial(ch.pctl, ZCOL[z], `${b.name} lebih murah daripada sekarang pada ${share(ch.pctl)} minggu dalam sejarahnya`) : ''}<div class="grow"><div class="small mute b">Harga ${esc(b.name)} terhadap sejarahnya</div>
        <div class="big">${ch ? 'Zona ' + z : 'Belum bisa dinilai'} • <span class="num" style="font-family:inherit">${K ? px((D.stocks.find((s) => s.self) || {}).code, b.last) : level(b.last)}</span></div>
        <div class="small ink2 mt4">1 tahun <span class="num ${cls(B.r1)}">${p0(B.r1)}</span> • 5 tahun <span class="num ${cls(B.r5)}">${p0(B.r5)}</span>${bt ? ` • tren harian ${bt.trend.key}` : ''}</div>
        <div class="small mute mt4">${ch ? `Lebih murah daripada sekarang pada ${share(ch.pctl)} minggu sejak ${wkStr(b.w0 + EQ.MA - 1)}; zona murah di bawah ${level(ch.cheapBelow)}` : 'Riwayat belum cukup.'}</div></div></div>`;
    const spread = `<div class="stat"><div class="k">Sebaran saham</div><div class="v">${nM} murah</div><div class="split" role="img" aria-label="${nM} murah, ${nW} wajar, ${nD} mahal">${parts.filter((q) => q[0]).map((q) => `<i style="flex:${q[0]};background:${q[1]}"></i>`).join('')}</div><div class="keys">${parts.map((q) => `<span><i style="background:${q[1]}"></i>${q[0]} ${q[2]}</span>`).join('')}</div>${A.length > rated.length ? `<div class="s">${A.length - rated.length} lainnya terlalu baru</div>` : ''}</div>`;
    const strong = stat('Murah + rekam jejak kuat', `${strongCheap.length} ${unit}`, few(strongCheap, `Tidak ada ${unit} murah yang mengalahkan ${esc(b.name)} di ketiga rentang`, 'murah-kuat'), strongCheap.length ? 'c-acc' : '');
    let rest;
    if (HAS) {
        const cheap = rated.filter((a) => a.zone === 'murah'), by = (g) => cheap.filter((a) => a.fn && a.fn.grade === g), ok = by('lolos'), bad = by('lemah');
        rest = stat('Murah + laporan lolos semua', `${ok.length} saham`, few(ok, 'Tidak ada saham murah yang lolos semua pemeriksaan', 'murah-lolos'), ok.length ? 'c-up' : '') + stat('Murah + laporan lemah', `${bad.length} saham`, few(bad, 'Tidak ada saham murah yang laporannya lemah', 'murah-lemah'), bad.length ? 'c-dn' : '');
    } else {
        const tr = D.stocks.map((s) => technicalOf(s.tk, s.last)).filter(Boolean), up = tr.filter((t) => t.trend.key === 'naik').length, dn = tr.filter((t) => t.trend.key === 'turun').length;
        const fl = D.stocks.map((s) => flowOf(s.fl)).filter(Boolean), ac = fl.filter((f) => f.key === 'akumulasi').length, di = fl.filter((f) => f.key === 'distribusi').length;
        rest = stat('Tren harian', tr.length ? `${up} naik` : '–', tr.length ? `${dn} turun, ${tr.length - up - dn} campuran` : 'data harian belum ada', !tr.length ? '' : up > dn ? 'c-up' : dn > up ? 'c-dn' : '')
            + stat('Jejak arus', fl.length ? `${ac} akumulasi` : '–', fl.length ? `${di} distribusi, ${fl.length - ac - di} netral; dari harga dan volume` : 'data volume belum ada', !fl.length ? '' : ac > di ? 'c-up' : di > ac ? 'c-dn' : '');
    }
    put('ring', lead + spread + strong + rest);
    const crowded = z === 'murah' && rated.length && nM / rated.length >= 0.5;
    txt('ring-read', crowded
        ? `Seluruh pasar sedang jatuh: ${b.name} berubah ${p0(B.r1)} dalam setahun, dan ${nM} dari ${rated.length} saham berada di zona murah. Dalam keadaan seperti ini ukuran “murah” hampir tidak membedakan saham satu dari yang lain. Yang membedakan adalah rekam jejak terhadap ${b.name} dan ${K ? 'mutu proyeknya' : 'laporan keuangan'}${HAS ? '' : ', dan yang terakhir tidak ada di halaman ini'}.`
        : `${nM} dari ${rated.length} saham berada di zona murah terhadap sejarahnya sendiri dan ${nD} di zona mahal. ${b.name} sendiri ${z ? 'berada di zona ' + z : 'belum bisa dinilai'}.`);
    if (HAS && nM) {
        const cheap = rated.filter((a) => a.zone === 'murah'), n = (g) => cheap.filter((a) => (a.fn ? a.fn.grade : 'kurang') === g).length;
        $('ring-read').textContent += ` Dari ${nM} saham murah itu, laporan keuangan ${n('lolos')} lolos semua pemeriksaan, ${n('campuran')} campuran, ${n('lemah')} lemah, dan ${n('kurang')} tidak bisa dinilai. Pemeriksaan ini belum diuji mundur.`;
    }
    const eps = B.eps, done = eps.filter((e) => fin(e.f1)), up = done.filter((e) => e.f1 > 0).length, further = eps.map((e) => e.further), worst = further.length ? Math.min(...further) : null;
    const row = (e) => `<tr><td>${wkStr(e.w)}${e.open ? ' ' + chip('acc', 'masih berjalan') : ''}</td><td class="num r">${level(e.price)}</td><td class="num r hm">${inZone(e)}</td><td class="num r ${cls(e.further)}">${p0(e.further)}</td><td class="num r ${cls(e.f1)}">${fin(e.f1) ? p0(e.f1) : 'belum setahun'}</td><td class="num r hm ${cls(e.f3)}">${fin(e.f3) ? p0(e.f3) : '–'}</td></tr>`;
    put('eps', `<h2>Kapan ${esc(b.name)} pernah masuk zona murah, dan apa yang terjadi sesudahnya</h2>
        <p class="sub">Dihitung dari minggu indeks pertama kali masuk zona murah, bukan dari titik terendahnya (yang baru ketahuan belakangan). Zona ditentukan hanya dari data sampai minggu itu. ${EPNOTE}</p>
        ${eps.length ? `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Masuk zona murah</th><th class="r">Level saat masuk</th><th class="r hm">Lama di zona</th><th class="r">Masih turun sampai</th><th class="r">1 tahun kemudian</th><th class="r hm">3 tahun kemudian</th></tr></thead><tbody>${eps.map(row).join('')}</tbody></table></div>
        <p class="ink2 mt8">${done.length ? `Dari ${done.length} kali masuk zona murah yang sudah lewat setahun, ${up} kali ${esc(b.name)} lebih tinggi setahun kemudian. ` : ''}Sesudah masuk zona murah, indeks masih turun lagi paling dalam <span class="num">${p0(worst)}</span> (nilai tengah <span class="num">${p0(median(further))}</span>). ${nf(eps.length)} kejadian terlalu sedikit untuk disebut bukti; ini catatan sejarah, bukan ramalan.</p>` : '<p class="ink2 mt8">Belum pernah masuk zona murah sejak sejarahnya cukup untuk dinilai.</p>'}`);
}

// ---------- sorotan: beberapa kartu teratas dari saringan yang paling ketat yang masih punya isi ----------
function renderPicks() {
    const by = (key) => A.filter((a) => a.ch && sieve(a, key)).sort((p, q) => p.ch.pctl - q.ch.pctl || p.code.localeCompare(q.code));
    let list = HAS ? by('murah-lolos') : [], head = 'Murah menurut sejarahnya, laporan lolos semua';
    if (!list.length) { list = by('murah'); head = 'Paling murah menurut sejarahnya sendiri'; }
    if (!list.length) { list = A.filter((a) => a.ch).sort((p, q) => p.ch.pctl - q.ch.pctl); head = 'Tidak ada yang di zona murah; ini yang paling dekat'; }
    const c = HAS && list[0] && list[0].fn && list[0].fn.grade === 'lolos' && LB && LB.cheap && LB.cheap.edge != null ? LB.cheap : null, r = (key) => c.rows.find((x) => x.key === key);
    txt('pick-h', head);
    put('pick-sub', `Angka di cincin: berapa persen minggu dalam sejarahnya yang lebih murah daripada sekarang. Daftar untuk diperiksa, bukan anjuran beli.${c ? ` <b>Saringan ini belum terbukti:</b> pada satu kali tengok ke belakang, saham murah yang lolos semua hasil tengahnya ${p0(r('lolos').median)} terhadap ${esc(D.bench.name)}, yang lemah ${p0(r('lemah').median)} (<a href="#lap-uji">rinciannya</a>).` : ''}`);
    put('picks', list.slice(0, 8).map((a) => { const st = stock(a.code), r = ret(st, 52); return `<button type="button" class="pick ${ZCARD[a.zone] || ''}${a.code === V.sel ? ' sel' : ''}" data-code="${esc(a.code)}"><span class="row between" style="align-items:flex-start"><span class="grow"><span class="name">${esc(a.code)}</span><span class="small mute dua" title="${esc(a.name)}">${esc(a.name)}</span></span>${ring(a.ch.pctl, ZCOL[a.zone])}</span>${sparkSvg(st)}<span class="row between mt4"><b class="num">${px(a.code, a.last)}</b><span class="small mute">1 th <span class="num ${cls(r)}">${p0(r)}</span></span></span></button>`; }).join(''));
}

// ---------- daftar saham ----------
function sorted() {
    const list = A.filter((a) => (!V.sector || a.sector === V.sector) && sieve(a, V.sieve)), last = (v, sign) => (fin(v) ? v * sign : Infinity);
    const key = { harga: (a) => last(a.ch && a.ch.pctl, 1), jejak: (a) => last(a.tr.x5, -1), dividen: (a) => last(a.dv && a.dv.round.yReg, -1), laporan: (a) => (a.fn && a.fn.grade !== 'kurang' ? -a.fn.pass / a.fn.of : Infinity), abjad: () => 0 }[V.sort];
    // Urutan "laporan": yang lolos paling banyak di atas; di antara yang sama, yang paling murah terhadap sejarahnya dulu.
    return list.sort((p, q) => key(p) - key(q) || (V.sort === 'laporan' ? last(p.ch && p.ch.pctl, 1) - last(q.ch && q.ch.pctl, 1) : 0) || p.code.localeCompare(q.code));
}
function renderTable() {
    const bn = esc(D.bench.name), rows = sorted(), kit = divKit(); $('kerja').setAttribute('data-sort', V.sort);
    const head = `<thead><tr><th>Saham</th><th class="r">Harga</th><th class="posc">Harga terhadap sejarahnya</th><th class="r hm x">Zona murah di bawah</th><th class="r x">vs ${bn} 5 th</th><th class="hm x">Menang vs ${bn}</th><th class="r hm x">Dari puncak</th>${K ? '' : '<th class="r hm x dvc" title="Persen dari harga, lalu nominal per saham dan jumlah pembagiannya dalam 12 bulan terakhir, atau satu putaran terakhir bila ex-date-nya bergeser">Dividen setahun</th>'}${HAS ? '<th class="r hm x" title="Harga dibagi laba per saham 12 bulan terakhir">PER</th><th class="lapc" title="Berapa dari pemeriksaan laporan keuangan yang lolos">Laporan</th>' : ''}<th class="hm x" title="Tren dari harga harian; arus dari harga dan volume harian, bukan data broker">Tren dan arus</th><th class="hm x">Keadaan</th></tr></thead>`;
    const body = rows.map((a) => {
        const lb = labelOf(a, D.bench.name), sus = a.suspect ? ' <span class="chip wrn" title="Data saham ini punya tanda mutu; lihat rincian">data ?</span>' : '';
        const pos = a.ch ? `<div class="row" style="gap:6px"><span class="num" style="min-width:36px">${share(a.ch.pctl)}</span>${zoneChip(a.zone)}</div><div class="meter" title="0% = belum pernah semurah ini; 100% = belum pernah semahal ini"><i style="width:${Math.max(2, a.ch.pctl * 100).toFixed(1)}%;background:${ZCOL[a.zone]}"></i></div>${HAS ? `<div class="lapm small mute">laporan ${gradeChip(a.fn)}</div>` : ''}` : `<span class="mute small">riwayat terlalu pendek</span>${HAS ? `<div class="lapm small mute">laporan ${gradeChip(a.fn)}</div>` : ''}`;
        return `<tr class="coin${a.code === V.sel ? ' sel' : ''}" data-code="${esc(a.code)}"><td><button type="button" class="symb" data-code="${esc(a.code)}" aria-label="Buka rincian ${esc(a.code)}">${esc(a.code)}</button>${sus}<div class="small mute">${esc(a.name)}</div><div class="bt-only-m small ink2 x">${esc(lb.text)}</div></td>
            <td class="num r">${px(a.code, a.last)}${LIVE ? LIVE.ch(a.code) : ''}</td><td class="posc">${pos}</td><td class="num r hm x">${a.ch ? money(a.ch.cheapBelow) : '–'}</td>
            <td class="num r x ${cls(a.tr.x5)}">${p0(a.tr.x5)}</td><td class="hm x" style="white-space:nowrap">${a.tr.of ? `<span class="num">${a.tr.wins} dari ${a.tr.of}</span> rentang` : '<span class="mute">–</span>'}</td>
            <td class="num r hm x">${p0(a.dd)}</td>${K ? '' : `<td class="num r hm x dvc">${divCell(a.dv, kit)}</td>`}${HAS ? `<td class="num r hm x">${a.fn && a.fn.per != null ? times(a.fn.per) : a.fn && a.fn.perWhy === 'rugi' ? '<span class="mute">rugi</span>' : '–'}</td><td class="lapc">${gradeChip(a.fn)}</td>` : ''}<td class="hm x">${techCell(stock(a.code))}</td><td class="hm x">${chip(TONE[lb.tone], lb.text)}</td></tr>`;
    }).join('');
    put('tbl', head + '<tbody>' + (body || `<tr><td colspan="${10 + (HAS ? 2 : 0) - (K ? 1 : 0)}" class="ink2" style="padding:14px 8px">Tidak ada saham yang cocok dengan saringan “${esc(SIEVE[V.sieve])}”${V.sector ? ' di sektor ' + esc(V.sector) : ''} saat ini. Itu keadaan yang wajar, bukan galat.</td></tr>`) + '</tbody>');
    renderSieveNote();
    const full = G.mode === 'lengkap', mb = $('mode'); $('kerja').setAttribute('data-mode', full ? 'lengkap' : 'ringkas'); mb.textContent = full ? 'Tampilan ringkas' : 'Tabel lengkap'; mb.setAttribute('aria-pressed', full ? 'true' : 'false');
    document.querySelectorAll('#picks [data-code]').forEach((x) => x.classList.toggle('sel', x.getAttribute('data-code') === V.sel));
    txt('tbl-sub', `${V.sieve || V.sector ? `${rows.length} dari ${A.length} saham cocok dengan saringan` : `${rows.length} saham`}. Klik satu baris untuk rinciannya.`);
    txt('tbl-note', `Daftar saham: ${D.universe} Kolom “Keadaan” (di tabel lengkap) menggabungkan harga dan rekam jejak; itu keterangan, bukan anjuran.${HAS ? ' Kolom “Laporan” = berapa pemeriksaan laporan keuangan yang lolos.' : ''} “vs ${D.bench.name} 5 th” = hasil harga saham dibagi hasil ${D.bench.name} pada rentang yang sama; +10% berarti uang di saham ini menjadi 1,10× uang di indeks. ${K ? '' : '“Dividen setahun” = persen dari harga, nominal per saham, dan jumlah pembagiannya dalam 12 bulan terakhir, atau dalam satu putaran terakhir bila ex-date-nya bergeser; rinciannya menyebut yang mana. '}“Dari puncak” = jarak dari penutupan ${A.some((a) => a.peakDay != null) ? 'harian' : 'mingguan'} tertinggi dalam data. “Tren dan arus” dihitung dari harga dan volume harian; arus bukan data broker.`);
    document.querySelectorAll('#sort [data-sort]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-sort') === V.sort));
}

// Keterangan di atas tabel selama saringan gabungan aktif: apa arti saringan itu, dan apa kata tengok ke belakang tentang gabungan yang sama.
function renderSieveNote() {
    const el = $('saring-note'), k = V.sieve, bn = esc(D.bench.name);
    $('f-saring').value = k; $('f-sektor').value = V.sector;
    el.hidden = !k; if (!k) { put('saring-note', ''); return; }
    let more;
    if (sieveNeedsFund(k)) {
        const c = LB && LB.cheap, r = (key) => (c ? c.rows.find((x) => x.key === key) : null), ok = r('lolos'), bad = r('lemah');
        more = !c || !c.n ? 'Gabungan ini belum bisa ditengok ke belakang di pasar ini.'
            : c.edge == null ? `Satu kali tengok ke belakang di pasar ini hanya menemukan ${nf(ok.n)} saham yang saat itu murah dan lolos semua, dan ${nf(bad.n)} yang murah dan lemah: terlalu sedikit untuk dibandingkan.`
                : `Satu kali tengok ke belakang di pasar ini: dari saham yang saat itu murah, yang laporannya lolos semua (${nf(ok.n)} saham) hasil tengahnya <span class="num">${p0(ok.median)}</span> terhadap ${bn}, yang lemah (${nf(bad.n)} saham) <span class="num">${p0(bad.median)}</span>.`;
        more += ' Gabungan dua ukuran tidak menjadi lebih terbukti karena digabung; rinciannya ada di <a href="#lap-uji">bagian Uji mundur</a>.' + (k === 'tiga' ? ' Tiga syarat sekaligus hampir selalu menyisakan sedikit saham: sedikit bukan berarti terpilih dengan baik.' : '');
    } else more = k === 'murah' ? 'Apakah “murah terhadap sejarahnya sendiri” pernah berarti sesuatu di pasar ini ada di Klaim 1 dan Klaim 2 pada <a href="#sec-uji">bagian Uji mundur</a>.'
        : `Rekam jejak kuat = mengalahkan ${bn} pada rentang 3, 5, dan 10 tahun yang datanya ada. Itu catatan masa lalu; lihat Klaim 2 pada <a href="#sec-uji">bagian Uji mundur</a>.`;
    put('saring-note', `<div class="row between wrapf" style="gap:8px"><p style="flex:1 1 280px;margin:0"><b>Saringan: ${esc(SIEVE[k])}.</b> Saringan hanya memilih baris yang tampil; ini bukan daftar beli. ${more}</p><button type="button" class="btn" data-sieve="">Tampilkan semua</button></div>`);
}

// ---------- rincian satu saham ----------
const FLAG = {
    lompat: (n) => { const [up, dn] = JUMP[K ? 'kripto' : 'saham']; return `Ada ${n} lompatan harga mingguan lebih dari ${nf(up, up % 1 ? 1 : 0)}× (atau jatuh lebih dari ${nf((1 - dn) * 100)}%) yang tidak bisa dipastikan asli atau galat data. Angka sejarah saham ini perlu dibaca hati-hati, dan saham ini tidak ikut uji mundur.`; },
    potong: (n, w) => `Harga sebelum ${monStr(weekMonday(Number(w)))} dibuang: sumbernya menulis angka yang sama persis selama ${n} minggu berturut-turut, lalu melompat. Besar kemungkinan itu bukan harga perdagangan, dan harga sebelumnya bisa memakai skala yang berbeda, jadi keduanya tidak dipakai. Riwayat saham ini dihitung sejak sesudahnya.`,
    datar: (n) => `Harganya tertulis sama persis selama ${n} minggu berturut-turut: mungkin perdagangannya dihentikan, mungkin galat sumber. Angka sejarahnya perlu dibaca hati-hati, dan saham ini tidak ikut uji mundur.`,
    tambal: (n) => `${n} titik harga harian yang jelas salah skala (melompat lalu langsung kembali) sudah diganti dengan penutupan sebelumnya.`,
    basi: (n) => `Harga terakhirnya ${n} hari lebih tua daripada indeks: mungkin perdagangannya sedang dihentikan.`,
    pendek: (n) => `Riwayatnya baru ${n} minggu.`,
    bolong: (n) => `${n} minggu tanpa perdagangan diisi dengan penutupan sebelumnya.`,
};
// Menggambar ulang rincian tidak menghapus ketikan, isian kunci, dan rincian yang sedang dibuka.
function renderDetail() { jagaIsian('det', D.market + ':' + V.sel, gambarDetail); }
function gambarDetail() {
    const a = info(V.sel), st = stock(V.sel), bn = D.bench.name;
    if (!a || !st) { put('det', '<p class="mute">Pilih satu saham dari daftar.</p>'); return; }
    const lb = labelOf(a, bn), ch = a.ch, vt = VTONE[lb.tone], ag = D.agent || null;
    const why = !ch ? `Butuh sekitar ${nf((EQ.MA + EQ.MIN_HIST) / 52, 0)} tahun riwayat supaya “murah terhadap sejarahnya” punya arti; saham ini baru punya ${nf(a.weeks / 52, 1)} tahun.`
        : `${LIVE ? 'Penutupan terakhir' : 'Harga sekarang'} ${p0(ch.ratio - 1)} dari rata-rata ${EQ.MA} minggunya. Dalam ${nf(ch.weeks / 52, 0)} tahun yang bisa dinilai, ${ch.pctl === 0 ? 'saham ini belum pernah semurah sekarang menurut ukuran itu' : 'saham ini lebih murah daripada sekarang pada ' + share(ch.pctl) + ' minggu'}. ${a.tr.of ? `Terhadap ${bn}, ia menang di ${a.tr.wins} dari ${a.tr.of} rentang.` : ''}`;
    const tile = (k, v, s) => `<div class="tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="s">${s}</div></div>`;
    const tr = a.tr, eps = ch ? episodes(st) : [];
    const epRow = (e) => `<tr><td>${wkStr(e.w)}${e.open ? ' ' + chip('acc', 'masih berjalan') : ''}</td><td class="num r">${money(e.price)}</td><td class="num r hm">${inZone(e)}</td><td class="num r ${cls(e.further)}">${p0(e.further)}</td><td class="num r ${cls(e.f1)}">${fin(e.f1) ? p0(e.f1) : 'belum setahun'}</td><td class="num r hm ${cls(e.f3)}">${fin(e.f3) ? p0(e.f3) : '–'}</td></tr>`;
    const flags = a.flags.map((f) => { const [k, ...n] = f.split(':'); return FLAG[k] ? `<div class="flag a">${esc(FLAG[k](...n))}</div>` : ''; }).join('');
    const r1 = ret(st, 52), tabs = TABS.filter((k) => (k !== 'lap' || HAS) && (k !== 'div' || !K)), NAME = { harga: 'Harga', div: 'Dividen', lap: 'Laporan keuangan', tek: 'Teknikal dan arus', depan: 'Ke depan', agen: 'Catatan agen', klik: '✦ AI klik' };
    if (!tabs.includes(V.tab)) V.tab = 'harga';
    const panel = (k, html) => (tabs.includes(k) ? `<div class="tabp" role="tabpanel" id="tab-${k}" aria-label="${NAME[k]}"${V.tab === k ? '' : ' hidden'}>${html}</div>` : '');
    const fxLine = inIdr() ? `<p class="small mute mt4">Rupiah dihitung dengan satu kurs (${dayStr(D.idr.day)}) untuk semua tanggal; persen perubahan tetap menurut ${esc(D.currency === 'GBX' ? 'GBP' : D.currency)}.</p>` : '';
    put('det', `<div class="row between wrapf" style="align-items:flex-start"><div class="grow"><h2>${esc(a.code)} <span class="mute" style="font-weight:500">${esc(a.name)}</span></h2><p class="sub">${esc(a.sector)} • ${LIVE ? 'penutupan' : 'harga'} per ${dayStr(st.lastDay)}</p></div><div class="kanan">${zoneChip(a.zone)}<button type="button" class="btn ai-main" data-go-klik title="Buka AI klik: berita, orang, rumor, dan skenario ${esc(a.code)}, dicari saat Anda menekan tombolnya">✦ Riset AI</button></div></div>
        <div class="harga mt8">${px(a.code, a.last)}</div><div class="harga-sub"><span>1 tahun <b class="num ${cls(r1)}">${p0(r1)}</b></span><span>dari puncak <b class="num">${p0(a.dd)}</b></span>${!K && a.dv.round.list.length ? `<span>dividen ${a.dv.round.plain ? '12 bln' : 'putaran terakhir'} <b class="num">${divKit().money(a.dv.round.sum)}</b> (${nf(a.dv.round.list.length)}×)</span>` : ''}${inIdr() ? `<span class="num">${LIVE ? LIVE.px(a.code, a.last, true) : asli(a.last)}</span>` : ''}</div>${LIVE ? LIVE.line : ''}
        <div class="verdict ${vt} mt12"><div class="vi" aria-hidden="true">${lb.tone === 'up' ? '✓' : lb.tone === 'dn' || lb.tone === 'warn' ? '!' : 'i'}</div><div><div class="vt">${esc(lb.text)}</div><div class="ink2 mt4">${esc(why)}</div></div></div>
        ${flags}
        <div class="tabs" role="tablist" aria-label="Bagian rincian">${tabs.map((k) => `<button type="button" role="tab" data-tab="${k}" aria-controls="tab-${k}" aria-selected="${V.tab === k}"${V.tab === k ? '' : ' tabindex="-1"'}>${NAME[k]}</button>`).join('')}</div>
        ${panel('harga', `
        <div class="tiles mt12">
            ${tile(LIVE ? 'Penutupan ' + dayStr(st.lastDay) : 'Harga', money(a.last), `52 minggu (penutupan): ${money(a.lo52)} – ${money(a.hi52)}`)}
            ${tile('Zona murah menurut sejarahnya', ch ? 'di bawah ' + money(ch.cheapBelow) : '–', ch ? `zona mahal di atas ${money(ch.dearAbove)} • rata-rata ${EQ.MA} minggu ${money(ch.ma)}` : 'riwayat belum cukup')}
            ${tile('Dari puncak', p0(a.dd), `puncak ${money(a.peak)} pada ${a.peakDay != null ? dayStr(a.peakDay) : wkStr(a.peakW)} • jatuh terdalam ${a.weeks > 520 ? '10 tahun' : 'sejak ' + wkStr(st.w0)} ${p0(a.mdd)}`)}
            ${K ? tile('Nilai transaksi harian', moneyBig(a.mdv), 'nilai tengah 60 hari menurut sumber; bursa kripto bisa melaporkan volume yang digelembungkan')
        : tile(a.dv.round.plain ? 'Dividen 12 bulan' : 'Dividen, satu putaran terakhir', yieldTxt(a.dy, 'tidak ada'), (a.dv.round.list.length ? `${divKit().money(a.dv.round.sum)} per saham dari ${nf(a.dv.round.list.length)} pembagian; rinciannya di tab Dividen • ` : a.dv.last ? `terakhir ${dayStr(a.dv.last.day)} • ` : '') + `nilai transaksi harian ${moneyBig(a.mdv)}`)}
        </div>
        <div class="row between wrapf mt16"><h3>Harga dan rata-rata ${EQ.MA} minggu</h3><div class="seg" id="range" role="group" aria-label="Rentang grafik">${RANGES.map((r) => `<button type="button" data-range="${r}" class="${V.range === r ? 'on' : ''}">${r ? nf(r / 52, 0) + ' tahun' : 'Semua'}</button>`).join('')}</div></div>
        ${fxLine}
        <p class="sub">Skala logaritma: jarak tegak yang sama berarti persen perubahan yang sama.</p>
        <div class="chart-box mt8"><canvas id="cv-harga" class="chart" role="img" aria-label="Grafik harga mingguan ${esc(a.code)} dengan rata-rata ${EQ.MA} minggu; angkanya ada di tabel di bawah"></canvas><div class="tip"></div></div>
        ${a.self ? `<p class="ink2 mt12">${esc(a.code)} adalah patokan halaman ini, jadi ia tidak dibandingkan dengan dirinya sendiri.</p>
        <div class="tiles mt12">
            ${[['1 tahun', 52], ['3 tahun', 156], ['5 tahun', 260]].map(([k, w]) => { const x = ret(st, w); return tile(`Hasil ${k}`, `<span class="${cls(x)}">${p0(x)}</span>`, fin(x) ? 'perubahan harga, bukan terhadap pembanding' : 'riwayat belum sepanjang itu'); }).join('')}
            ${tile('Gejolak setahun', fin(a.vol) ? nf(a.vol * 100, 0) + '%' : '–', 'simpangan baku hasil mingguan 2 tahun terakhir, disetahunkan')}
        </div>` : `<h3 class="mt16">${esc(a.code)} dibagi ${esc(bn)}</h3>
        <p class="sub">Awal rentang = 100. Garis naik berarti saham mengalahkan indeks; garis turun berarti kalah, walaupun harganya sendiri naik.</p>
        <div class="chart-box mt8"><canvas id="cv-rel" class="chart" role="img" aria-label="Grafik harga ${esc(a.code)} dibagi ${esc(bn)}; angkanya ada di tabel di bawah"></canvas><div class="tip"></div></div>
        <div class="tiles mt12">
            ${[['3 tahun', tr.x3], ['5 tahun', tr.x5], ['10 tahun', tr.x10]].map(([k, x]) => tile(`vs ${esc(bn)} ${k}`, `<span class="${cls(x)}">${p0(x)}</span>`, !fin(x) ? 'riwayat belum sepanjang itu' : x > 0 ? 'mengalahkan indeks' : 'kalah dari indeks')).join('')}
            ${tile('Gejolak setahun', fin(a.vol) ? nf(a.vol * 100, 0) + '%' : '–', 'simpangan baku hasil mingguan 2 tahun terakhir, disetahunkan')}
        </div>`}
        <details class="mt12"><summary class="small">Angka di balik grafik (${st.ye && st.ye.c ? 'penutupan terakhir tiap tahun' : 'penutupan minggu pergantian tahun; bisa memuat awal Januari'})</summary><div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Tahun</th><th class="r">${esc(a.code)}</th><th class="r">Perubahan</th><th class="r thb">${esc(bn)}</th><th class="r">Perubahan ${esc(bn)}</th></tr></thead><tbody>${yearRows(st)}</tbody></table></div></details>`)}
        ${panel('div', K ? '' : dividendBlock(a, st, divKit()))}
        ${panel('lap', HAS ? fundBlock(a) : '')}
        ${panel('tek', techBlock(a, st, money) + flowBlock(a, st))}
        ${panel('depan', outlookBlock(a, ch ? [outlook(st, 52), outlook(st, 156)] : null, a.zone ? ZONE[a.zone].t.toLowerCase() : '', K) + `${eps.length ? `<h3 class="mt16">Kapan ${esc(a.code)} pernah masuk zona murah</h3><p class="sub">Dihitung dari minggu pertama masuk zona, bukan dari titik terendahnya. ${EPNOTE}</p>
            <div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Masuk zona murah</th><th class="r">Harga saat masuk</th><th class="r hm">Lama di zona</th><th class="r">Masih turun sampai</th><th class="r">1 tahun kemudian</th><th class="r hm">3 tahun kemudian</th></tr></thead><tbody>${eps.map(epRow).join('')}</tbody></table></div>` : ''}`)}
        ${panel('agen', agentBlock(a.code, ag && ag.stocks ? ag.stocks[a.code] : null, ag ? (ag.log || []).filter((e) => e.code === a.code) : [], bn, D.lastDay, a.self, K))}
        ${panel('klik', klikBlock())}`);
    tabTampak(); drawCharts();
}
// Di layar sempit deret tab bisa digeser: tab yang aktif dibawa ke dalam pandangan tanpa menggeser halamannya.
function tabTampak() { const bar = $('det').querySelector('.tabs'), x = bar && bar.querySelector('[aria-selected="true"]'); if (x && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = x.offsetLeft - (bar.clientWidth - x.offsetWidth) / 2; }
// Laporan keuangan satu emiten: bacaan gabungan dengan harga, valuasi, enam pemeriksaan, lalu angka per tahun buku.
function fundBlock(a) {
    const f = a.fn, head = '<h3 class="mt16" id="lap">Laporan keuangan</h3>';
    if (!f) return head + '<p class="ink2 mt4">Sumber data tidak punya laporan keuangan untuk saham ini, jadi “murah” di atas hanya bicara tentang harga.</p>';
    const L = f.fy[f.fy.length - 1], cur = f.cur, g = GRADE[f.grade], rd = readingOf(a.zone, f.grade), sm = (v) => stmt(v, cur), tb = (v) => stmt(v, ''), pcs = (x) => (fin(x) ? nf(x * 100, 0) + '%' : '–');
    const peers = A.filter((q) => q.sector === a.sector && q.fn && q.fn.per != null).map((q) => q.fn.per), pm = peers.length >= 5 ? median(peers) : null;
    const tile = (k, v, s) => `<div class="tile"><div class="k">${k}</div><div class="v num">${v}</div><div class="s">${s}</div></div>`;
    const basis = f.flow.kind === 'ttm' ? '12 bulan sampai ' + isoStr(f.flow.d) : 'tahun buku ' + isoStr(f.flow.d);
    const detail = {
        laba: (q) => `Laba di ${q.years} dari ${q.of} tahun buku; ${basis}: ${sm(f.flow.ni)}.`,
        tahan: (q) => (fin(q.ratio) ? `Laba ${basis} = ${pcs(q.ratio)} dari rata-rata tahun-tahun buku sebelumnya.` : 'Rata-rata tahun-tahun sebelumnya rugi; yang dilihat hanya apakah sekarang lebih baik.'),
        rev: (q) => (fin(q.change) ? `Pendapatan ${p0(q.change)} dari tahun buku ${isoStr(q.from).slice(-4)} ke ${isoStr(q.to).slice(-4)}, tanpa penyesuaian inflasi.` : 'Angka pendapatan tidak cukup.'),
        kas: (q) => (f.bank ? 'Tidak dipakai untuk bank dan lembaga keuangan.' : q.of ? `Positif di ${q.years} dari ${q.of} tahun buku.` : 'Angka arus kas bebas tidak ada di sumber.'),
        utang: (q) => (f.bank ? 'Tidak dipakai untuk bank dan lembaga keuangan: utang adalah bahan baku usahanya.' : fin(q.ratio) ? (q.netDebt <= 0 ? 'Kas lebih besar daripada utang' : `Utang bersih ${sm(q.netDebt)} = ${times(q.ratio, 2)} ekuitas`) + (q.at ? ` menurut neraca tahunan ${isoStr(q.at)}; neraca terakhirnya di sumber tidak memuat utang.` : '.') : f.eqWhy ? `Ekuitasnya tidak dipakai: ${f.eqWhy}.` : fin(f.bal.eq) && f.bal.eq <= 0 ? 'Ekuitasnya nol atau negatif: kewajibannya melebihi asetnya (bisa karena rugi menumpuk, bisa karena pembelian kembali saham yang besar).' : 'Angka utang tidak ada di sumber.'),
        roe: (q) => (fin(q.ratio) ? `ROE ${pcs(q.ratio)} (laba ${basis} dibagi ekuitas ${isoStr(f.bal.d)}).` : fin(f.bal.eq) && f.bal.eq <= 0 ? 'Ekuitasnya negatif, jadi ROE tidak bisa dihitung; itu sudah dihitung di pemeriksaan utang.' : f.eqWhy ? `Ekuitasnya tidak dipakai: ${f.eqWhy}.` : 'Angkanya tidak ada.'),
    };
    const crit = f.checks.map((q) => `<div class="crit"><div><b>${esc(q.name)}</b><div class="small ink2">${esc(detail[q.key](q))}</div></div><div>${q.ok === null ? chip('wait', 'Tidak dihitung') : q.ok ? chip('ok', 'Lolos') : chip('no', 'Gagal')}</div></div>`).join('');
    // Untuk kebanyakan emiten Indonesia dan Australia sumbernya tidak memuat arus kas operasi: kolomnya disembunyikan bila kosong seluruhnya.
    const ocf = f.fy.some((y) => fin(y.ocf)) || fin(f.flow.ocf);
    const yr = (y) => { const nd = fin(y.debt) ? y.debt - (fin(y.cash) ? y.cash : 0) : null; return `<tr><td style="white-space:nowrap">${isoMon(y.d)}</td><td class="num r">${tb(y.rev)}</td><td class="num r ${cls(y.ni)}">${tb(y.ni)}</td>${ocf ? `<td class="num r hm">${tb(y.ocf)}</td>` : ''}<td class="num r ${cls(y.fcf)}">${tb(y.fcf)}</td><td class="num r hm">${f.bank ? '–' : tb(nd)}</td><td class="num r hm">${tb(y.eq)}</td></tr>`; };
    const ttm = f.flow.kind === 'ttm' ? `<tr><td>12 bln s.d. ${isoMon(f.flow.d)}</td><td class="num r">${tb(f.flow.rev)}</td><td class="num r ${cls(f.flow.ni)}">${tb(f.flow.ni)}</td>${ocf ? `<td class="num r hm">${tb(f.flow.ocf)}</td>` : ''}<td class="num r ${cls(f.flow.fcf)}">${tb(f.flow.fcf)}</td><td class="num r hm">${f.bal !== L && !f.bank ? tb(f.netDebt) : '–'}</td><td class="num r hm">${f.bal !== L ? tb(f.bal.eq) : '–'}</td></tr>` : '';
    const fxNote = f.converted ? ` Laporannya dalam ${esc(cur)}, harganya dalam ${esc(D.fund.base)}: PER dan PBV dihitung dengan kurs 1 ${esc(cur)} = ${nf(f.rate, f.rate >= 100 ? 0 : 4)} ${esc(D.fund.base)}.` : '';
    const unitNote = f.units !== 1 ? ` Di bursa ini ${nf(f.units)} unit yang diperdagangkan setara 1 saham di laporan; itu sudah diperhitungkan.` : '';
    const vt = rd ? VTONE[rd.tone] : '';
    return `${head}<p class="sub">Tahun buku terakhir tutup ${isoStr(L.d)}${f.flow.kind === 'ttm' ? '; angka 12 bulan terakhir sampai ' + isoStr(f.flow.d) : ''}.${fxNote}${unitNote}</p>
        ${f.stale ? '<div class="flag a">Laporan terakhir di sumber sudah lebih dari satu setengah tahun: angka di bawah mungkin tidak lagi menggambarkan keadaan sekarang, jadi tidak digolongkan.</div>' : ''}
        <div class="verdict ${vt} mt8"><div class="vi" aria-hidden="true">${f.grade === 'lolos' ? '✓' : f.grade === 'lemah' ? '!' : 'i'}</div><div><div class="vt">${esc(g[1])}${f.grade === 'kurang' ? '' : `: lolos ${f.pass} dari ${f.of} pemeriksaan`}</div><div class="ink2 mt4">${esc(rd ? rd.text : 'Terlalu sedikit angka yang bisa dihitung untuk menggolongkan laporan keuangannya.')}</div></div></div>
        <div class="tiles mt12">
            ${tile('PER', f.per != null ? times(f.per) : '–', f.per != null ? `harga ÷ laba per saham ${basis}${pm != null ? ` • nilai tengah ${nf(peers.length)} saham ${esc(a.sector)} di daftar ini ${times(pm)}` : ''}` : PER_WHY[f.perWhy] || 'tidak bisa dihitung')}
            ${tile('PBV', f.pbv != null ? times(f.pbv) : '–', f.pbv != null ? `nilai pasar ÷ ekuitas ${isoStr(f.bal.d)}` : f.pbvWhy === 'ekuitas' ? esc(f.eqWhy) : PBV_WHY[f.pbvWhy] || PBV_WHY.ragu)}
            ${tile('ROE', pcs(f.roe), `laba ÷ ekuitas; patokan pemeriksaan ${FN.ROE * 100}%`)}
            ${tile('Dividen ÷ laba', fin(f.payout) ? pcs(f.payout) : '–', fin(f.payout) ? (f.payout > FN.PAYOUT ? 'dividennya lebih besar daripada labanya; wajar untuk dana properti (REIT), tidak bisa berlangsung terus untuk usaha lain' : 'bagian laba yang dibagikan dalam 12 bulan terakhir') : 'tanpa dividen, tanpa PER, atau imbalnya janggal')}
        </div>
        <div class="mt8">${crit}</div>
        <div style="overflow-x:auto"><table class="plain-table lapkeu mt8"><thead><tr><th>Tahun buku s.d.<div style="font-weight:500">dalam ${esc((PRE[cur] || cur).trim())}</div></th><th class="r">Pendapatan</th><th class="r">Laba bersih</th>${ocf ? '<th class="r hm">Arus kas operasi</th>' : ''}<th class="r">Arus kas bebas</th><th class="r hm">Utang bersih</th><th class="r hm">Ekuitas</th></tr></thead><tbody>${ttm}${[...f.fy].reverse().map(yr).join('')}</tbody></table></div>
        <p class="small mute mt8">Angka dalam ${esc(cur)} seperti dilaporkan. Enam pemeriksaan di atas memakai ambang yang dipilih sebelum melihat hasil dan belum diuji mundur: sumbernya hanya memuat ${nf(f.fy.length)} tahun buku untuk saham ini. Lolos semua tidak berarti sahamnya akan naik; gagal berarti ada hal yang perlu dibaca sendiri di laporan aslinya.</p>`;
}
// Penutupan akhir tahun: dari data harian (st.ye = { y0, c }) bila ada; berkas data yang lebih lama hanya punya penutupan mingguan.
function yearEnd(s) {
    if (s.ye && Array.isArray(s.ye.c)) return new Map(s.ye.c.map((c, i) => [s.ye.y0 + i, c]));
    const m = new Map(); s.c.forEach((x, i) => m.set(yearOfW(s.w0 + i), x)); return m;
}
function yearRows(st) {
    const own = yearEnd(st), bench = yearEnd(D.bench), now = new Date(D.lastDay * 864e5).getUTCFullYear(), out = [], chg = (m, y) => (fin(m.get(y)) && m.get(y - 1) > 0 ? m.get(y) / m.get(y - 1) - 1 : null);
    for (const y of own.keys()) {
        const c = own.get(y), b = bench.get(y), d = chg(own, y), db = chg(bench, y);
        out.push(`<tr><td>${y}${y === now ? ' <span class="small mute brj">berjalan</span>' : ''}</td><td class="num r">${fin(c) ? money(c) : '–'}</td><td class="num r ${cls(d)}">${p0(d)}</td><td class="num r thb">${fin(b) ? level(b) : '–'}</td><td class="num r ${cls(db)}">${p0(db)}</td></tr>`);
    }
    return out.reverse().join('');
}
function drawCharts() {
    const st = stock(V.sel), a = info(V.sel), seen = (id) => { const c = $(id); return c && c.clientWidth ? c : null; }, cvP = seen('cv-harga'), cvR = seen('cv-rel'), f = fxF();
    if (!st || !a) return;
    const n = V.range ? Math.min(V.range, st.c.length) : st.c.length, i0 = st.c.length - n, c = st.c.slice(i0), ma = maSeries(st.c).slice(i0), xs = c.map((_, i) => st.w0 + i0 + i);
    const years = []; xs.forEach((w, i) => { if (i && yearOfW(w) !== yearOfW(xs[i - 1])) years.push({ x: w, text: String(yearOfW(w)) }); });
    const every = Math.ceil(years.length / (window.innerWidth < 640 ? 5 : 10)), xTicks = years.filter((_, k) => k % every === 0);
    const s1 = cssVar('--s1'), s2 = cssVar('--s2'), s3 = cssVar('--s3'), narrow = window.innerWidth < 640, wk = (i) => 'Minggu ' + dayStr(weekMonday(xs[i]));
    const series = [{ name: 'Harga', color: s1, ys: c.map((x) => x * f) }, { name: narrow ? `Rata² ${EQ.MA} mgg` : `Rata-rata ${EQ.MA} minggu`, color: s2, ys: ma.map((x) => (fin(x) ? x * f : null)), dash: [6, 4] }];
    if (a.ch) series.push({ name: narrow ? 'Batas murah' : 'Batas zona murah', color: s3, ys: c.map(() => a.ch.cheapBelow * f), dash: [2, 4], w: 1.5 });
    if (cvP) plotXY(cvP, { H: narrow ? 250 : 320, xs, logY: true, padL: 62, padR: 150, series, xTicks, yFmt: axisMoney, tip: (i) => `<b>${wk(i)}</b><br>Harga ${money(c[i])}${fin(ma[i]) ? `<br>Rata-rata ${EQ.MA} minggu ${money(ma[i])}<br>Jarak ${p0(c[i] / ma[i] - 1)}` : ''}` });
    const raw = xs.map((w, i) => { const b = at(D.bench, w); return b > 0 ? c[i] / b : null; }), base = raw.find((v) => v != null), rel = raw.map((v) => (v == null ? null : v / base * 100));
    if (cvR) plotXY(cvR, { H: narrow ? 200 : 220, xs, ref: 100, padL: 62, padR: 150, series: [{ name: `${a.code} ÷ ${D.bench.name}`, color: s1, ys: rel }], xTicks, yFmt: (v) => nf(v, 0), tip: (i) => `<b>${wk(i)}</b><br>${esc(a.code)} ÷ ${esc(D.bench.name)}: ${fin(rel[i]) ? nf(rel[i], 0) : '–'}<br>${fin(rel[i]) ? (rel[i] >= 100 ? 'mengalahkan' : 'kalah dari') + (K ? ' patokan' : ' indeks') + ' sejak awal rentang' : ''}` });
    drawDaily(st, money, f, axisMoney);
}

// ---------- uji mundur ----------
function renderBacktest() {
    const bn = esc(D.bench.name), skipped = D.stocks.filter(doubtful).map((s) => s.code), obs = Math.max(...BT.map((b) => b.n)), used = Math.max(...BT.map((b) => b.stocks || 0));
    const deep = A.filter((a) => a.dd < -0.9).length;
    const block = (b) => {
        const h = horizonTxt(b.horizon), m = b.rows[0], vW = VERDICT[b.waktu.verdict], vS = VERDICT[b.silang.verdict];
        if (!b.n) return `<h3 class="mt16">Hasil ${h} kemudian</h3><p class="ink2 mt4">Belum ada pengamatan yang cukup tua untuk rentang ini.</p>`;
        const row = (z, q) => `<tr><th scope="row">${z}</th><td class="num r">${nf(q.a.n)}</td><td class="num r ${cls(q.a.median)}">${p0(q.a.median)}</td><td class="num r">${share(q.a.hit)}</td><td class="num r ${cls(q.x.median)}">${p0(q.x.median)}</td><td class="num r hm">${share(q.x.hit)}</td></tr>`;
        const flat = b.waktu.verdict === 'terdukung' && m.a.median < 0.05, lag = b.waktu.verdict === 'terdukung' && m.x.median < 0 && m.x.hit < 0.5;
        return `<h3 class="mt16">Hasil ${h} kemudian</h3>
            <p class="sub">${nf(b.n)} pengamatan dari ${nf(b.stocks)} saham, ${wkStr(b.from)} sampai ${wkStr(b.to)}; satu pengamatan tiap ${EQ.STEP} minggu per saham.</p>
            <div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Saat dibeli, harganya</th><th class="r">Pengamatan</th><th class="r">Hasil tengah</th><th class="r">Berakhir naik</th><th class="r">Hasil tengah vs ${bn}</th><th class="r hm">Mengalahkan ${bn}</th></tr></thead>
            <tbody>${b.rows.map((q) => row(ZONE[q.zone].t, q)).join('')}${row('Tidak murah (wajar + mahal)', b.lain)}</tbody></table></div>
            <div class="crit mt8"><div><b>Klaim 1.</b> Untuk saham yang sama, membeli saat murah memberi hasil ${h} yang lebih baik daripada membeli di waktu lain.<div class="small ink2">Hasil tengah sesudah murah ${p0(m.a.median)}, sesudah tidak murah ${p0(b.lain.a.median)}. Lebih baik pada ${nf(b.waktu.won)} dari ${nf(b.waktu.per.length)} saham yang punya cukup pengamatan di kedua keadaan.</div></div><div>${chip(vW[0], vW[1])}</div></div>
            <div class="crit"><div><b>Klaim 2.</b> Pada tahun yang sama, saham yang murah mengalahkan saham yang tidak murah.<div class="small ink2">Selisih hasil tengah terhadap ${bn}: ${p0(b.silang.edge)}. Menang pada ${nf(b.silang.won)} dari ${nf(b.silang.years.length)} tahun${b.silang.years.length ? ' (' + b.silang.years.map((q) => `${q.y}: ${p0(q.diff)}`).join(', ') + ')' : ''}.</div></div><div>${chip(vS[0], vS[1])}</div></div>
            ${flat ? `<p class="flag a">Klaim 1 didukung, tetapi lihat besarnya: hasil tengah sesudah membeli saat murah hanya ${p0(m.a.median)} dalam ${h}, dan ${share(1 - m.a.hit)} pembelian berakhir lebih rendah${K ? '' : ' (sebelum dividen)'}. “Lebih baik daripada waktu lain” tidak sama dengan “menguntungkan”.</p>` : ''}
            ${lag ? `<p class="flag a">Bandingkan juga dengan indeksnya: saham yang dibeli saat murah hasil tengahnya ${p0(m.x.median)} terhadap ${bn} dalam ${h}, dan hanya ${share(m.x.hit)} yang mengalahkannya. Dalam uji ini, memegang indeksnya saja memberi hasil yang lebih baik daripada kebanyakan pembelian saham “murah”.</p>` : ''}`;
    };
    put('uji', `<h2>Uji mundur: apakah “murah terhadap sejarahnya” pernah berarti sesuatu di ${esc(D.short)}?</h2>
        <p class="sub">Tiap ${EQ.STEP} minggu, tiap saham digolongkan murah, wajar, atau mahal hanya dari data sampai minggu itu. Lalu dicatat hasilnya 1 dan 3 tahun kemudian. Putusan “didukung” atau “terbantah” butuh arah angka gabungan dan konsistensi di paling sedikit ${nf(EQ.AGREE * 100)}% tahun atau saham; di antaranya ditulis “tidak jelas”.</p>
        ${BT.map(block).join('')}
        ${LB ? lookBackBlock(bn) : ''}
        <h3 class="mt16">Kenapa hasil ini lebih bagus daripada kenyataan</h3>
        <ul class="plain ink2">
            ${K ? '<li><b>Hasil di atas hampir tidak berisi apa-apa:</b> hanya ' + nf(used) + ' koin yang sejarahnya cukup panjang, dengan paling banyak ' + nf(obs) + ' pengamatan. Itu catatan tentang koin itu, bukan tentang kripto.</li><li><b>Daftar koinnya daftar hari ini, dan di kripto itu cacat yang jauh lebih besar daripada di <span data-raw>saham</span>.</b> Yang tampil adalah para penyintas: koin yang mati atau ditinggalkan tidak ikut. Dari yang ikut pun, ' + nf(deep) + ' dari ' + nf(A.length) + ' sekarang lebih dari 90% di bawah puncaknya.</li><li><b>Sejarahnya pendek.</b> Kebanyakan koin baru melewati dua atau tiga siklus pasar; “murah terhadap sejarahnya” berdiri di atas sangat sedikit kejadian yang benar-benar terpisah.</li>'
        : '<li><b>Daftar sahamnya daftar hari ini.</b> Saham yang dulu besar lalu bangkrut atau keluar bursa tidak ikut. Justru saham seperti itulah yang paling lama tampak “murah”.</li><li><b>Dividen tidak dihitung.</b> Hasil sebenarnya untuk pemegang saham lebih tinggi beberapa persen per tahun, di semua golongan.</li>'}
            <li><b>Pengamatan saling tumpang tindih</b> dan saham-saham bergerak bersama, jadi ${nf(obs)} pengamatan di atas setara dengan jauh lebih sedikit bukti yang benar-benar bebas.</li>
            <li><b>Ambang tidak disetel.</b> Angka ${EQ.MA} minggu dan batas ${nf(EQ.CHEAP * 100)}% dipilih sebelum melihat hasil; tidak ada yang diubah supaya hasilnya tampak bagus.</li>
            ${skipped.length ? `<li><b>${nf(skipped.length)} saham tidak ikut</b> karena datanya punya lompatan yang tidak bisa dipastikan atau harga yang diam berbulan-bulan: ${esc(skipped.join(', '))}.</li>` : ''}
        </ul>`);
}

// Laporan keuangan: satu kali tengok ke belakang. Ditulis apa adanya, termasuk bila golongan "lolos semua" tidak lebih baik.
function lookBackBlock(bn) {
    const row = (r) => `<tr><th scope="row">${esc(GRADE[r.key][1])}</th><td class="num r">${nf(r.n)}</td><td class="num r ${cls(r.median)}">${p0(r.median)}</td><td class="num r">${share(r.hit)}</td></tr>`;
    const read = LB.edge == null ? `Kurang dari ${nf(FN.MIN_GROUP)} saham di golongan “lolos semua” atau “lemah”, jadi keduanya tidak dibandingkan.`
        : LB.edge > 0.005 ? `Pada periode ini saham yang lolos semua hasil tengahnya ${p0(LB.edge)} di atas yang lemah. Satu periode tidak membuktikan apa-apa: jangan dibaca sebagai “laporan bagus = saham naik”.`
            : `Pada periode ini saham yang lolos semua pemeriksaan tidak lebih baik daripada yang lemah (selisih hasil tengah ${p0(LB.edge)}). Pemeriksaan laporan keuangan menggambarkan apa yang dibeli dan seberapa rapuh, bukan meramal hasil harganya.`;
    return `<h3 class="mt16" id="lap-uji">Laporan keuangan: satu kali tengok ke belakang, bukan uji mundur</h3>
        <p class="sub">Tiap emiten digolongkan hanya dari tahun-tahun buku sebelum yang terakhir, lalu dicatat hasil harganya terhadap ${bn} sejak ${nf(FN.LAG)} minggu sesudah tutup buku itu sampai data terakhir (nilai tengah ${nf(LB.weeks)} minggu). ${nf(LB.n)} saham, satu periode.</p>
        ${LB.n ? `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Golongan laporan saat itu</th><th class="r">Saham</th><th class="r">Hasil tengah vs ${bn}</th><th class="r">Mengalahkan ${bn}</th></tr></thead><tbody>${LB.rows.map(row).join('')}</tbody></table></div>
        <p class="flag a">${esc(read)}</p>
        ${cheapBlock(bn, row)}
        <p class="small mute mt8">Kenapa angka ini pun terlalu bagus untuk golongan “lemah”: emiten lemah yang sudah bangkrut atau keluar bursa tidak ada di daftar, dan angka laporannya adalah angka yang diketahui hari ini, termasuk penyajian kembali.</p>` : '<p class="ink2 mt4">Belum ada emiten dengan cukup tahun buku untuk ditengok ke belakang.</p>'}`;
}

// Saringan gabungan (murah + golongan laporan) pada tengok ke belakang yang sama. Jumlah sahamnya kecil, dan itu ditulis.
function cheapBlock(bn, row) {
    const c = LB.cheap; if (!c) return '';
    const read = !c.n ? 'Pada minggu-minggu itu tidak ada saham di daftar ini yang berada di zona murah.'
        : c.edge == null ? `Kurang dari ${nf(FN.MIN_GROUP)} saham di golongan “lolos semua” atau “lemah”, jadi gabungan ini tidak bisa dibandingkan di pasar ini.`
            : c.edge > 0.005 ? `Di antara saham yang saat itu murah, yang lolos semua hasil tengahnya ${p0(c.edge)} di atas yang lemah. Jumlah sahamnya kecil dan periodenya satu: ini catatan, bukan bukti.`
                : `Di antara saham yang saat itu murah, yang lolos semua tidak lebih baik daripada yang lemah (selisih hasil tengah ${p0(c.edge)}). Saringan “murah + lolos semua” memilih usaha yang tidak rapuh, bukan saham yang akan naik lebih tinggi.`;
    return `<h3 class="mt16" id="lap-gab">Digabung dengan harga: hanya saham yang saat itu berada di zona murah</h3>
        <p class="sub">Ini saringan gabungan di daftar saham, ditengok ke belakang pada periode yang sama. “Murah” dinilai hanya dari data sampai minggu awal periode itu. ${nf(c.n)} saham.</p>
        ${c.n ? `<div style="overflow-x:auto"><table class="plain-table mt8"><thead><tr><th>Murah, dan golongan laporan saat itu</th><th class="r">Saham</th><th class="r">Hasil tengah vs ${bn}</th><th class="r">Mengalahkan ${bn}</th></tr></thead><tbody>${c.rows.map(row).join('')}</tbody></table></div>` : ''}
        <p class="flag a">${esc(read)}</p>`;
}

// ---------- tentang ----------
function renderAbout() {
    const when = fin(wibDay(D.fetchedAt)) ? `${dayStr(wibDay(D.fetchedAt))}, ${wibTime(D.fetchedAt)},` : '–', failed = (D.failed || []).filter((f) => !f.lama).map((f) => f.code), lama = (D.failed || []).filter((f) => f.lama).map((f) => `${f.code} (${dayStr(f.lama)})`);
    put('tentang', `<h2>Tentang halaman ini</h2>
        <div class="grid2 even mt8">
            <div><h3>Dari mana datanya</h3><ul class="plain ink2">
                <li>Sumber: ${esc(D.source)}. Ini bukan data resmi bursa: bisa salah, terlambat, atau berhenti tersedia kapan saja.</li>
                <li>Diambil ${when} oleh GitHub Actions, lalu ditanam ke berkas ini. ${LIVE ? 'Semua hitungan halaman dibuat dari data tertanam itu.</li><li><b>Harga langsung</b> diminta browser Anda sendiri saat halaman terbuka: dari Binance (pasangan USDT, pembaruan tiap detik), dan tiap menit dari CoinGecko untuk koin yang tidak ada di sana. Yang terkirim hanya daftar koin. Harga langsung tidak mengubah zona, skor, atau grafik; tanpa internet, halaman menampilkan penutupan harian.</li><li>Harga dari Binance adalah harga dalam USDT, dan 1 USDT dianggap 1 dolar. Bila USDT dan USDC berpisah lebih dari 1%, halaman memperingatkan tanpa mengoreksi harganya. Harga Binance yang berbeda lebih dari 3× dari penutupan terakhir tidak dipakai; koin itu ditanyakan ke CoinGecko.</li><li>“Harga lama” berarti Binance belum mengirim harga koin itu di sambungan ini, atau jawaban terakhir CoinGecko lebih dari 3 menit lalu.' : 'Halaman tidak mengambil apa pun saat dibuka.'} Satu-satunya hal lain yang bisa menghubungi internet adalah AI klik, ke api.anthropic.com, dan hanya saat Anda menekan tombolnya.</li>
                ${D.idr ? `<li>Tombol IDR memakai satu kurs untuk semua tanggal (kurs ${dayStr(D.idr.day)}, sumber yang sama${D.idr.silang ? '; dihitung lewat dolar AS, karena kurs langsungnya di sumber ' + ({ kosong: 'tidak terbaca', tertinggal: 'lebih tua', beda: 'tidak cocok dengan kurs dolarnya' }[D.idr.silang] || 'tidak bisa dipakai') : ''}).${K ? '' : ' Laporan keuangan tetap dalam mata uang aslinya.'}</li>` : ''}
                ${K ? '<li>Harga dalam dolar AS menurut sumbernya, gabungan beberapa bursa kripto. Kripto diperdagangkan tanpa henti: “penutupan harian” adalah harga pada tengah malam UTC, dan hari yang belum penuh tidak dipakai. Sumbernya baru mengisi penutupan itu sekitar siang hari WIB, jadi sampai pengambilan berikutnya hitungan halaman ini tertinggal satu hari.</li><li>Titik harga yang jelas salah ditambal dan sisanya ditandai “data ?”. Volume yang dilaporkan bursa kripto bisa digelembungkan.</li>'
        : '<li>Harga sudah disesuaikan untuk stock split oleh sumbernya, belum untuk dividen. Penyesuaian itu kadang keliru; titik yang jelas salah ditambal dan sisanya ditandai “data ?”.</li><li>Hanya penutupan sesi yang sudah selesai yang dipakai. Pengambilan sore memuat penutupan Asia hari itu; pengambilan dini hari memuat penutupan Eropa dan Amerika.</li>'}
                ${failed.length ? `<li>Gagal diambil kali ini: ${esc(failed.join(', '))}.</li>` : ''}
                ${lama.length ? `<li>Gagal diambil kali ini, jadi memakai data pengambilan sebelumnya: ${esc(lama.join(', '))}.</li>` : ''}
                ${HAS ? `<li>Laporan keuangan: sumber yang sama, diambil ${fundWhen()} dan disegarkan kira-kira seminggu sekali; ada untuk ${nf(Object.keys(D.fund.stocks).length)} dari ${nf(D.stocks.length)} saham. Angkanya ringkasan pihak ketiga, bukan laporan asli emiten, dan bisa berbeda dari laporan aslinya.</li>` : ''}
            </ul></div>
            <div><h3>Yang belum ada</h3><ul class="plain ink2">
                ${HAS ? '<li>Uji mundur untuk pemeriksaan laporan keuangan: sumbernya hanya memuat beberapa tahun buku terakhir dan tidak mencatat kapan tiap angka terbit. Yang ada hanya satu kali tengok ke belakang di bagian Uji mundur.</li><li>Sejarah PER dan PBV tiap saham, tata kelola, mutu aset, dan apa pun yang tidak tertulis di angka ringkasan.</li>' : K ? '<li>Data jaringan (pemakai, biaya, nilai terkunci), jadwal pembukaan kunci token, dan konsentrasi pemegang. Tanpa itu, “harga bagus” di sini hanya berarti “rendah dibanding masa lalunya sendiri”.</li>' : '<li>Laporan keuangan dan valuasi (laba, utang, PER, PBV). Tanpa itu, “harga bagus” di sini hanya berarti “rendah dibanding masa lalunya sendiri”.</li>'}
                ${K ? '' : '<li>Tanggal pembayaran dividen, jenisnya (interim, final, khusus), dan dividen yang sudah diumumkan tetapi belum ex-date: sumbernya hanya memuat ex-date dan nominal.</li>'}
                <li>Data broker (siapa membeli dan menjual): sumbernya tidak memuatnya, jadi “jejak arus” hanya dibaca dari harga dan volume.</li>
                <li>Uji mundur untuk teknikal dan jejak arus: ambangnya dipilih sebelum melihat hasil dan belum diperiksa terhadap masa lalu.</li>
                <li>Saham di luar daftar ${nf(D.stocks.length)} ini, dan saham yang sudah keluar bursa.</li>
                <li>${K ? 'Pajak, biaya transaksi, dan risiko tempat menyimpan koin.' : 'Pajak, biaya transaksi, dan satuan lot.'}</li>
            </ul></div>
        </div>`);
    txt('app-ver', APP_VER);
    txt('app-ver-note', location.protocol === 'file:' ? 'Berkas ini potret data pada tanggal di kepala halaman dan tidak memperbarui dirinya sendiri: untuk data baru, unduh ulang atau buka versi web.' : `Dibuka dari web: datanya diperbarui sendiri, jadwalnya ${sched()} (${SCHED.late}).`);
    renderKlik(); put('agen', agentSection(D, K, !!LIVE));
}

// AI klik: angka yang dikirim sama dengan yang dibaca agen, ditambah valuasi dan dividen yang sudah dihitung halaman ini.
const renderKlik = () => jagaIsian('aiklik', D.market, () => put('aiklik', klikSection(D, K, LIST)));
function klikCtx() {
    const st = stock(V.sel), a = info(V.sel); if (!st || !a) return null;
    const f = a.fn, x = (v, d = 1) => (fin(v) ? v.toFixed(d) : null), val = f ? [['PER', x(f.per)], ['PBV', x(f.pbv)], ['ROE', fin(f.roe) ? x(f.roe * 100, 0) + '%' : null], ['dividen dibagi laba', fin(f.payout) ? x(f.payout * 100, 0) + '%' : null]].filter(([, v]) => v).map(([k, v]) => k + ' ' + v) : [];
    return { m: D, st, K, grade: gradeTxt(f), extra: [val.length ? 'Valuasi hitungan halaman: ' + val.join(', ') + '.' : '', !K && a.dv.round.list.length ? `Dividen ${a.dv.round.plain ? '12 bulan terakhir' : 'putaran terakhir'}: ${a.dv.round.list.length} pembagian${fin(a.dy) ? ', imbal ' + x(a.dy * 100) + '%' + (a.dy > DY_ODD ? ' (sangat tinggi: biasanya dividen khusus sekali bayar atau galat data)' : '') : ''}.` : ''].filter(Boolean) };
}

function fundWhen() { const d = D.fund ? wibDay(D.fund.fetchedAt) : null; return fin(d) ? dayStr(d) : 'pada tanggal yang tidak tercatat'; }

function renderAll() { renderHead(); renderSummary(); renderPicks(); renderTable(); renderDetail(); renderBacktest(); renderAbout(); paint(); }

// Memuat satu pasar: data diurai (sekali, lalu disimpan di ingatan oleh GET), semua angka dihitung, lalu seluruh halaman digambar ulang.
function load(id) {
    let data;
    try { data = GET(id); } catch (e) { put('saring-note', ''); $('stat').className = 'chip no'; $('stat').textContent = 'Data ' + id + ' tidak terbaca'; return false; }
    D = data; K = D.kind === 'kripto'; KEY = 'i2s_' + D.market + '_v1'; setWeek(K, D.lastDay);
    const st = lsGet(KEY, {}) || {};
    V = { sort: SORTS.includes(st.sort) ? st.sort : 'harga', range: RANGES.includes(st.range) ? st.range : 520, sector: '', sieve: '', tab: TABS.includes(st.tab) ? st.tab : 'harga', sel: typeof st.sel === 'string' ? st.sel : '' };
    A = D.stocks.map((s) => { const a = analyze(s, D.bench, D.lastDay); a.dv = K ? null : dividends(s, D.lastDay); a.dy = K ? null : a.dv.round.y; return a; });
    HAS = !!(D.fund && D.fund.stocks && Object.keys(D.fund.stocks).length);
    if (HAS) {
        const env = { scale: D.currency === 'GBX' ? 100 : 1, base: D.fund.base, fx: D.fund.fx || {}, lastDay: D.lastDay };
        // Bagian laba yang dibagikan dihitung tanpa pembagian yang janggal, dan tidak dihitung bila imbalnya sendiri janggal (di atas 15%).
        A.forEach((a) => { a.fn = fundamentals(D.fund.stocks[a.code], stock(a.code), env, K ? null : regularYield(stock(a.code), D.lastDay)); });
    }
    if ((V.sort === 'laporan' && !HAS) || (V.sort === 'dividen' && K)) V.sort = 'harga';
    // Uji mundur dan tengok ke belakang: tanpa seri yang datanya melompat atau diam berbulan-bulan, dan tanpa seri yang menjadi pembandingnya sendiri.
    const usable = D.stocks.filter((s) => !s.self && !doubtful(s));
    LB = HAS ? lookBack(usable, D.bench, D.fund.stocks) : null;
    B = { ch: cheapness(D.bench), eps: episodes(D.bench), r1: ret(D.bench, 52), r5: ret(D.bench, 260) };
    BT = [52, 156].map((h) => backtest(usable, D.bench, h));
    if (!info(V.sel)) V.sel = (sorted()[0] || {}).code || '';
    const sectors = [...new Set(A.map((a) => a.sector))].sort();
    put('f-sektor', '<option value="">Semua sektor</option>' + sectors.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join(''));
    put('f-saring', SIEVES.filter((k) => HAS || !sieveNeedsFund(k)).map((k) => `<option value="${k}">${esc(SIEVE[k])}${k ? ' (' + A.filter((a) => sieve(a, k)).length + ')' : ''}</option>`).join(''));
    txt('hd-kind', K ? 'Kripto' : 'Saham');
    txt('foot-note', K ? 'i2 Kripto adalah alat bantu berpikir, bukan nasihat keuangan dan bukan anjuran membeli atau menjual. Koin bisa turun lebih dari 90% dan tidak pernah kembali.' : 'i2 Saham adalah alat bantu berpikir, bukan nasihat keuangan dan bukan anjuran membeli atau menjual. Saham bisa turun lebih dari separuh dan bertahun-tahun tidak kembali.');
    document.querySelectorAll('#pasar [data-market]').forEach((b) => { const on = b.getAttribute('data-market') === D.market; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    renderAll();
    if (K) ['nav', 'isi'].forEach((x) => krDom($(x)));
    if (klikNilai((m, c) => { const s = m === D.market ? stock(c) : null; return s ? { st: s, bench: D.bench } : null; }, D)) renderKlik();
    if (LIVE) LIVE.start(Object.fromEntries(D.stocks.map((s) => [s.code, s.last])));
    return true;
}

// list = [{ market, short, name }] dari blok data yang tertanam; get(id) mengurai satu pasar. Pasar awal: ?pasar=… di alamat, lalu pilihan terakhir.
//  makeLive (hanya halaman riset kripto) membuat lapisan harga langsung.
export function init(list, get, makeLive = null) {
    LIST = list; GET = get;
    if (makeLive) LIVE = makeLive({ money: (v) => money(v), asli, info: (c) => info(c), day: (c) => stock(c).lastDay, sel: () => V.sel });
    const g = lsGet(GKEY, {}) || {}, has = (id) => LIST.some((m) => m.market === id);
    let want = null; try { want = new URLSearchParams(location.search).get('pasar'); } catch (e) { want = null; }
    G = { theme: THEMES.includes(g.theme) ? g.theme : 'anggur', mode: g.mode === 'lengkap' ? 'lengkap' : 'ringkas', curK: g.curK === 'asli' ? 'asli' : 'idr', curS: g.curS === 'idr' ? 'idr' : 'asli', market: has(want) ? want : has(g.market) ? g.market : LIST[0].market };
    const nav = $('pasar');
    if (LIST.length > 1) { nav.hidden = false; nav.innerHTML = LIST.map((m) => `<button type="button" data-market="${esc(m.market)}" title="${esc(m.name)}">${esc(m.short)}</button>`).join(''); }
    const go = (id, remember) => {
        if (!load(id)) return;
        G.market = id; if (remember) saveG();
        try { const u = new URL(location.href); if (LIST.length > 1) u.searchParams.set('pasar', id); history.replaceState(null, '', u); } catch (e) { /* alamat berkas lokal di beberapa browser tidak bisa diubah: tidak apa-apa */ }
    };
    klikLoad();
    const pilih = (code) => { V.sel = code; V.tab = 'klik'; save(); renderTable(); renderDetail(); paint(); keTab(); };
    const keTab = () => keAtas(document.querySelector('#det .tabs') || $('det'));       // kepala rinciannya panjang di ponsel: yang dituju deret tabnya
    wireAiSet({
        after: () => { klikGambar(); renderHead(); renderAiChip(); paint(); },
        biaya: [[`Riset satu kode (2 langkah, ${CFG.KLIK.USES} pencarian web)`, 'klik'], [`Tanya (${CFG.KLIK.ASK} pencarian web)`, 'tanya'], ['Rapikan lagi (langkah 2 saja)', 'rapi']],
        kirim: 'Yang dikirim ke AI: angka saham atau koin yang sedang dibuka dan pertanyaan Anda.',
    });
    on('render:settings', renderAiSet); on('render', () => { renderAiSet(); klikGambar(); renderHead(); renderAiChip(); paint(); });
    wireKlik({ ctx: klikCtx, gambar: () => { renderKlik(); put('auto', autoLine()); }, tab: () => { openTab('klik'); keTab(); }, pasar: () => LIST.map((m) => m.market), buka: (id) => { const [m, c] = id.split(':'); if (m !== D.market) { if (!has(m)) return false; go(m, true); } if (!info(c)) return false; pilih(c); return true; } });
    window.addEventListener('storage', (e) => { if (e.key === LS.klik || e.key === LS.klog) { klikLoad(); klikGambar(); } });
    window.addEventListener('pageshow', (e) => { if (e.persisted) { klikLoad(); klikGambar(); } });           // tombol Kembali: catatannya bisa sudah berubah di halaman lain
    go(G.market, false); renderAiChip();
    // Tombol Kembali sesudah tautan bagian (#…) bisa mengembalikan alamat pasar sebelumnya: isinya ikut.
    window.addEventListener('popstate', () => { let id = null; try { id = new URLSearchParams(location.search).get('pasar'); } catch (e) { id = null; } if (has(id) && id !== D.market) go(id, true); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderFresh(); paint(); } }); setInterval(() => { if (!document.hidden) { renderFresh(); paint(); } }, 6e5);

    const pickRow = (e) => { const el = e.target.closest('[data-code]'); if (!el || !info(el.getAttribute('data-code'))) return; V.sel = el.getAttribute('data-code'); save(); renderTable(); renderDetail(); paint(); const side = window.innerWidth >= 1100 && G.mode === 'ringkas', top = $('det').getBoundingClientRect().top; if (!side || top < 0 || top > window.innerHeight * 0.6) keAtas($('det')); };
    $('tbl').addEventListener('click', pickRow);
    bindBars($('det'));
    $('agen').addEventListener('click', pickRow);
    $('picks').addEventListener('click', pickRow);
    $('mode').addEventListener('click', () => { G.mode = G.mode === 'lengkap' ? 'ringkas' : 'lengkap'; saveG(); renderTable(); drawCharts(); paint(); });
    $('cur').addEventListener('click', (e) => { const b = e.target.closest('[data-cur]'); if (!b || b.disabled) return; G[K ? 'curK' : 'curS'] = b.getAttribute('data-cur') === 'idr' ? 'idr' : 'asli'; saveG(); renderAll(); });
    nav.addEventListener('click', (e) => { const b = e.target.closest('[data-market]'); if (!b || !has(b.getAttribute('data-market')) || b.getAttribute('data-market') === D.market) return; go(b.getAttribute('data-market'), true); window.scrollTo({ top: 0 }); });
    $('sort').addEventListener('click', (e) => { const b = e.target.closest('[data-sort]'); if (!b || !SORTS.includes(b.getAttribute('data-sort'))) return; V.sort = b.getAttribute('data-sort'); save(); renderTable(); paint(); });
    $('f-sektor').addEventListener('change', (e) => { V.sector = e.target.value; renderTable(); paint(); });
    $('f-saring').addEventListener('change', (e) => { V.sieve = SIEVES.includes(e.target.value) ? e.target.value : ''; renderTable(); paint(); });
    // Tombol saringan di petak ringkasan dan di keterangan saringan. Dari petak: sektor dikosongkan supaya jumlah baris sama dengan angka di petak.
    document.addEventListener('click', (e) => { const b = e.target.closest('button[data-sieve]'); if (!b) return; const k = b.getAttribute('data-sieve'); if (!SIEVES.includes(k) || (sieveNeedsFund(k) && !HAS)) return; V.sieve = k; if (k) V.sector = ''; renderTable(); paint(); if (k) keAtas($('sec-saham')); });
    function openTab(k, focus) { if (!TABS.includes(k) || !$('tab-' + k)) return; V.tab = k; save(); document.querySelectorAll('#det [data-tab]').forEach((x) => { const on = x.getAttribute('data-tab') === k; x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1; if (on && focus) x.focus(); }); document.querySelectorAll('#det .tabp').forEach((x) => { x.hidden = x.id !== 'tab-' + k; }); $('det').__h = null; tabTampak(); drawCharts(); }
    $('det').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.getAttribute('data-tab')); });
    $('det').addEventListener('keydown', (e) => { const b = e.target.closest('[data-tab]'); if (!b || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); const all = [...document.querySelectorAll('#det [data-tab]')], i = all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1); openTab(all[(i + all.length) % all.length].getAttribute('data-tab'), true); });
    $('det').addEventListener('click', (e) => { const b = e.target.closest('[data-range]'); if (!b) return; const r = Number(b.getAttribute('data-range')); if (!RANGES.includes(r)) return; V.range = r; save(); renderDetail(); paint(); });
    $('themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme-btn]'); if (!b || !THEMES.includes(b.getAttribute('data-theme-btn'))) return; G.theme = b.getAttribute('data-theme-btn'); saveG(); renderHead(); drawCharts(); });
    let timer = 0; window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(drawCharts, 120); });
}
