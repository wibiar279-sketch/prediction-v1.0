import { aiEstNote, aiEstShort, aiEstTxt, aiLeft, usdS } from '../ai/budget.js';
import { snapMoved } from '../ai/research.js';
import { aiBusy } from '../ai/status.js';
import { CFG, DAY } from '../config.js';
import { ACCR_TXT, ETF_ASOF, THESIS0 } from '../content/coins.js';
import { $, esc, setHtml } from '../core/dom.js';
import { blnTh, curIdr, kali, mny, mnyBig, nf, pct, rp, tgl, usd } from '../core/format.js';
import { S, coinOf, dataOf, fxRate } from '../core/state.js';
import { cap1, clamp, fin, str } from '../core/util.js';
import { readCoin } from '../domain/reading.js';
import { relOf, vsBtc } from '../domain/relative.js';
import { assess, ddOf, floatOf, growthMath, histStale } from '../domain/scoring.js';
import { VC_ST, valueCase } from '../domain/valuecase.js';
import { chartGeo, chartHoverReset, chartMove, drawChart } from './chart.js';
import { HABIS, dibuang, errBox, jagaIsian, keyBox, link, meter, modeName, noteHtml, segBtn, srcKutip, srcLinks, waitBox } from './aibox.js';
import { EV, chipOf, ratio } from './components.js';
import { btcBlock, danaBlock } from './correlation.js';
import { vbChip } from './market.js';
import { BACKTEST } from '../content/backtest.js';
// Satu kalimat jujur tentang seberapa jauh rantai nilai sudah diuji mundur.
function vcBtNote() {
    const F = BACKTEST.fee; if (!F) return 'Belum diuji mundur.';
    const n = (p) => F.uji.filter((u) => u.bagian === 'Rantai nilai' && u.putusan === p).length;
    return 'Uji mundur pada ' + F.koin + ' koin ber-fee (jangka 1–2 tahun) belum membuktikannya: dari ' + F.uji.filter((u) => u.bagian === 'Rantai nilai').length + ' klaim rantai nilai, ' + n('didukung') + ' didukung, ' + n('terbantah') + ' terbantah, sisanya belum terbukti (lihat Rapor uji mundur).';
}

const sel = (id, opts, cur) => '<select id="' + id + '">' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
function scoreBlock(title, sub, t, colorVar, cls) {
    return '<div class="mt16"><div class="row" style="gap:12px"><div class="scorebig ' + colorVar + '">' + (t.max ? nf(t.got) : '–') + '<small>dari ' + nf(t.max) + '</small></div><div class="grow"><h3>' + title + '</h3>' + meter(ratio(t), cls) + '<p class="small mute mt4">' + sub + (t.max < t.full ? ' Dinilai dari ' + nf(t.max) + ' poin yang datanya tersedia (penuh: ' + nf(t.full) + ').' : '') + '</p></div></div>'
        + '<div class="mt4">' + t.items.map((x) => '<div class="crit"><div><span class="b">' + esc(x.label) + '</span> ' + (x.info ? '<span class="chip no"><span aria-hidden="true">✕</span> terbantah uji mundur</span>' : '<span class="chip wait" title="Seberapa kuat bukti bahwa ukuran ini berguna">' + EV[x.ev] + '</span>') + '<div class="small ink2">' + esc(x.val) + '</div>' + (x.why ? '<div class="small mute">' + esc(x.why) + '</div>' : '') + '</div>'
            + '<div style="text-align:right;min-width:86px"><span class="num ' + (x.pts == null ? 'mute' : 'b') + '" style="white-space:nowrap">' + (x.info ? 'keterangan' : x.pts == null ? 'tidak dinilai' : nf(x.pts) + ' dari ' + nf(x.max)) + '</span>' + (x.pts == null ? '' : '<div class="bar" aria-hidden="true"><span class="' + cls + '" style="width:' + Math.round(x.pts / x.max * 100) + '%"></span></div>') + '</div></div>').join('') + '</div></div>';
}
// Isi riset yang sudah dirapikan. lama = hasil sebelumnya yang masih ditampilkan karena riset ulangnya belum jadi: hanya dibaca, tanpa tombol.
function hasilRiset(sym, a, lama = false) {
    const v = a.v;
    const li = (arr, f) => arr.length ? '<ul class="plain">' + arr.map((x) => '<li>' + f(x) + '</li>').join('') + '</ul>' : '<p class="small mute mt4">Tidak ada.</p>';
    const fq = ['Harga dolar 12 bulan lagi lebih tinggi dari sekarang', 'Hasil 12 bulan lagi lebih baik dari Bitcoin', 'Tiga tahun lagi masih di 100 besar'], skC = { buruk: 'bg-dn', dasar: 'bg-warn', baik: 'bg-up' }, skT = { buruk: 'c-dn', dasar: 'c-warn', baik: 'c-up' };
    const fsrc = (x) => (x.us || [x.u]).map((u) => link(u)).join(', ');
    let h = moved(a, assess(coinOf(sym), dataOf(sym, Date.now())), 'riset') + '<div class="ai-box mt12"><p class="b ai">✦ Ringkasan AI</p><p class="mt4">' + esc(v.ring) + '</p></div>'
        + (v.cek.length ? v.cek.map((x) => '<div class="flag a">Periksa: ' + esc(x) + '</div>').join('') : '')
        + (v.sk ? '<p class="b mt12">Tiga kemungkinan (menurut AI, bukan janji)</p><div class="stack mt8" role="img" aria-label="Peluang buruk, dasar, baik">' + v.sk.map((x) => '<i class="' + skC[x.k] + '" style="width:' + x.p + '%"></i>').join('') + '</div>'
            + '<div class="tiles mt8" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + v.sk.map((x) => '<div class="tile ' + skT[x.k] + '"><div class="k">' + cap1(x.k) + '</div><div class="v num">' + nf(x.p) + '%</div><div class="s">' + esc(x.t) + '</div></div>').join('') + '</div>'
            : '<p class="small warn mt12">AI tidak memberi tiga peluang yang berjumlah 100, jadi bagian "tiga kemungkinan" tidak ditampilkan.</p>')
        + (v.fc ? '<p class="b mt12">Peluang yang akan dinilai nanti</p>' + fq.map((q, i) => '<div class="mt8"><div class="row between small"><span>' + q + '</span><span class="num b">' + nf(v.fc[i]) + '%</span></div>' + meter(v.fc[i] / 100, 'bg-ai') + '</div>').join('') : '')
        + '<p class="b mt16">Fakta <span class="chip ok">sumber dari hasil pencarian AI</span></p>' + li(v.fakta, (x) => esc(x.isi) + ' <span class="small">(' + fsrc(x) + (x.tgl ? ', ' + esc(x.tgl) : '') + (x.cek ? '' : '; sumber ini muncul di pencarian tetapi tidak dikutip langsung: periksa') + ')</span>')
        + '<p class="b mt12">Analisis <span class="chip wait">tafsiran AI</span></p>' + li(v.analisis, esc)
        + '<p class="b mt12">Rumor <span class="chip wrn">belum dikonfirmasi</span></p>' + li(v.rumor, (x) => esc(x.isi) + (x.asal ? ' <span class="small mute">(asal: ' + esc(x.asal) + ')</span>' : ''))
        + '<p class="b mt12">Tidak terverifikasi</p>' + li(v.tak, esc)
        + '<p class="b mt12">Syarat gugur usulan AI</p>' + li(v.kill, esc) + (v.kill.length && !lama ? '<button type="button" id="ai-kill" class="btn mt8">Salin ke catatan syarat gugur saya</button>' : '')
        + (v.gagal ? '<p class="b mt12">Andai lima tahun lagi gagal, penyebabnya kemungkinan</p><p class="mt4">' + esc(v.gagal) + '</p>' : '');
    const u = v.usul, parts = [];
    if (u.etf != null) parts.push('ETF spot di AS: ' + (u.etf ? 'ya' : 'tidak'));
    if (u.unlock != null) parts.push('unlock 12 bulan: ' + nf(u.unlock, 1) + '% dari suplai beredar');
    if (u.accr != null) parts.push('pendapatan ke pemegang token: ' + ACCR_TXT[u.accr].split(':')[0]);
    if (parts.length) h += '<div class="soft mt12"><p class="b">Usulan isian dari AI</p><p class="mt4">' + esc(parts.join('; ')) + '.</p>' + (u.src.length ? '<p class="small mt4">Sumber: ' + u.src.map((x) => link(x)).join(', ') + '</p>' : '<p class="small warn mt4">AI tidak menunjuk sumber untuk usulan ini.</p>') + (lama ? '' : '<button type="button" id="ai-apply" class="btn mt8">Pakai usulan ini</button> <span class="small mute">Skor baru berubah setelah tombol ini ditekan.</span>') + '</div>';
    return h;
}
function aiBlock(sym) {
    const a = S.ai[sym] || {}, busy = S.busy.ai === sym || S.busy.tidy === sym, any = aiBusy(), v = a.v, dis = any || !S.key ? ' disabled' : '', fmtName = S.noFmt ? 'model yang sama' : 'model termurah';
    let h = '<h3 class="mt12"><span class="ai">✦</span> Riset AI untuk ' + esc(sym) + ' <span class="chip ai" style="vertical-align:middle">hanya saat diklik</span></h3>'
        + '<p class="small mute mt4">Dua langkah: (1) AI mencari di web, paling banyak ' + CFG.AI_SEARCH_USES + ' pencarian, lalu menulis catatan; (2) ' + fmtName + ' merapikannya menjadi fakta, analisis, rumor, dan peluang. Catatan langkah 1 langsung disimpan, jadi tidak hilang bila langkah 2 gagal.</p>';
    if (busy && !S.busy.q) h += waitBox();
    else if (!S.key) h += keyBox('ai-key2');
    else h += '<div class="row wrapf mt8"><button type="button" id="ai-go" class="btn ai-main"' + dis + ' title="' + esc(aiEstTxt('riset')) + '">✦ ' + (a.note ? 'Riset ulang' : 'Riset koin ini') + ' <span class="cost">• ' + esc(aiEstShort('riset')) + '</span></button><span class="small mute">' + esc(aiEstNote('riset')) + ' • mode ' + esc(modeName()) + ' • sisa batas bulan ini ' + usdS(aiLeft()) + '</span></div>';
    h += errBox(a.err);
    if (a.note && !v) {
        h += '<div class="soft mt12"><p class="b">Catatan riset tersimpan, belum dirapikan' + (a.cut ? ' (terpotong)' : '') + '</p><p class="small ink2 mt4">Ini tulisan AI dari langkah 1, sesudah disaring. Angka kecil berwarna biru = sumber yang dikutipnya. Merapikan berarti menyalinnya ke isian fakta, analisis, rumor, dan peluang; tidak ada pencarian baru.</p>'
            + (!(a.sources || []).length ? '<p class="small warn mt8">Catatan ini tidak punya satu sumber pun, jadi tidak bisa dirapikan menjadi fakta. Jalankan riset ulang.</p>' : S.key && !busy ? '<button type="button" id="ai-tidy" class="btn ai-main mt8"' + dis + ' title="' + esc(aiEstTxt('rapi')) + '">✦ Rapikan lagi <span class="cost">• ' + esc(aiEstShort('rapi')) + '</span></button>' : '') + '</div>'
            + '<div class="mt8">' + noteHtml(a.note, a.sources) + '</div>';
    }
    if (v) {
        h += hasilRiset(sym, a);
        if (a.note) h += '<details class="mt12"><summary>Catatan riset AI sebelum dirapikan</summary><div class="mt8">' + noteHtml(a.note, a.sources) + '</div></details>';
    }
    if (a.ts && (v || a.note)) h += '<p class="small mute mt8">' + esc(a.model || '') + ' • ' + tgl(a.ts) + ' • ' + nf(a.searched || 0) + ' pencarian web' + (fin(a.usd) && a.usd > 0 ? ' • biaya riset ini ±' + usdS(a.usd) + ' (dihitung dari pemakaian yang dilaporkan API)' : '') + '. Jawaban AI bisa keliru; buka sumbernya sebelum percaya.' + dibuang((a.buangCatatan || 0) + ((v && v.buang) || 0)) + (a.jeda ? ' Pencariannya belum selesai saat dihentikan: catatannya bisa kurang lengkap.' : '') + (a.sources && a.sources.length ? '<br>Sumber: ' + srcLinks(a.sources, a.nCited > 0 ? Math.min(a.nCited, 10) : 8) : '') + '</p>';
    if (!v && a.lama && a.lama.v) h += '<details class="mt12" open><summary>Hasil riset sebelumnya (' + tgl(a.lama.ts) + ')</summary><p class="small mute mt8">Tetap ditampilkan sampai riset yang baru selesai dirapikan. Dari ' + esc(a.lama.model || '') + '.' + dibuang((a.lama.buangCatatan || 0) + (a.lama.v.buang || 0)) + '</p>' + hasilRiset(sym, a.lama, true) + '</details>';
    h += '<hr class="hr"><label>Tanya bebas tentang ' + esc(sym) + ' <span class="chip ai">✦ AI + web</span><input id="ai-q" type="text" maxlength="500" placeholder="mis. Apa saingan terberatnya dan kenapa?"></label><p class="small warn" id="ai-q-n"></p>'
        + (S.busy.q && S.busy.ai === sym ? waitBox() : '<button type="button" id="ai-ask" class="btn ai-main mt8"' + dis + ' title="' + esc(aiEstTxt('tanya')) + '">✦ Tanya <span class="cost">• ' + esc(aiEstShort('tanya')) + '</span></button>') + errBox(a.qErr);
    if (a.free) h += '<div class="soft mt12"><p class="small mute">Pertanyaan: ' + esc(a.free.q) + '</p><div class="mt4">' + (a.free.dibuang && !str(a.free.raw, 5) ? HABIS : noteHtml(a.free.raw || a.free.a || '', a.free.sources)) + '</div><p class="small mute mt8">' + esc(a.free.model || '') + ' • ' + tgl(a.free.ts) + (fin(a.free.usd) && a.free.usd > 0 ? ' • ±' + usdS(a.free.usd) : '') + (a.free.cut ? ' • jawaban terpotong' : '') + '. Bisa keliru.' + dibuang(a.free.dibuang) + (str(a.free.raw || a.free.a, 5) ? srcKutip(a.free.raw || a.free.a, a.free.sources, a.free) : '') + '</p></div>';
    return h;
}
// ---------- tab Analisa: putusan dan komentar dari aturan tetap, lalu (bila diminta) komentar AI atas data yang sama ----------
const V_ICON = { cari: '✓', tahan: '◆', spek: '!', lemah: '–', gugur: '✕', data: '?' };
const moved = (a, A, apa) => (snapMoved(a && a.at, A) ? '<div class="flag a">Skor atau hasil saringan sudah berubah sejak ' + apa + ' ini dibuat (waktu itu daya tahan ' + nf(a.at.s) + ', ruang naik ' + nf(a.at.u) + '). Ulangi bila perlu.</div>' : '');
function komBlock(sym, A) {
    const a = S.ai[sym] || {}, k = a.kom, busy = S.busy.kom === sym, dis = aiBusy() || !S.key ? ' disabled' : '';
    let h = '<hr class="hr"><h3><span class="ai">✦</span> Komentar AI <span class="chip ai" style="vertical-align:middle">hanya saat diklik</span> <span class="chip wait" style="vertical-align:middle">tanpa pencarian web</span></h3>'
        + '<p class="small mute mt4">AI membaca angka dan putusan di atas, lalu menjelaskan artinya. Ia hanya boleh setuju atau lebih hati-hati, dan tiap poinnya harus merujuk data yang dikirim; yang tidak, dibuang. Untuk berita dan sumber, pakai tab Riset AI.</p>'
        + (busy ? waitBox() : !S.key ? keyBox('ai-key3') : '<div class="row wrapf mt8"><button type="button" id="kom-go" class="btn ai-main"' + dis + ' title="' + esc(aiEstTxt('komentar')) + '">✦ ' + (k ? 'Minta komentar ulang' : 'Minta komentar AI') + ' <span class="cost">• ' + esc(aiEstShort('komentar')) + '</span></button><span class="small mute">' + esc(aiEstNote('komentar')) + '</span></div>')
        + errBox(a.komErr);
    if (k && k.v) {
        const v = k.v, hati = v.sikap === 'LEBIH_HATI_HATI';
        h += moved(k, A, 'komentar')
            + '<div class="verdict ' + (hati ? 'v-warn' : 'v-acc') + ' mt8"><span class="vi">' + (hati ? '!' : '✓') + '</span><div class="grow"><div class="vt">' + (hati ? 'AI lebih hati-hati daripada putusan aturan' : 'AI setuju dengan putusan aturan') + '</div>' + (v.why ? '<div class="small ink2 mt4">' + esc(v.why) + '</div>' : '') + '</div></div>'
            + v.poin.map((p) => '<div class="pn p-acc mt8"><div class="row between wrapf"><span class="b">' + esc(p.judul) + '</span><span class="chip wait" title="' + esc(p.ref.join(', ')) + '">merujuk ' + p.ref.length + ' data</span></div><p class="mt4">' + esc(p.isi) + '</p>' + ((p.asing || []).length ? '<p class="small warn mt4">Angka yang tidak ditemukan di data yang dikirim: ' + esc(p.asing.join('; ')) + '. Bisa hasil hitungan AI sendiri, bisa keliru: periksa.</p>' : '') + '</div>').join('')
            + (v.buang.length ? '<div class="flag a">' + v.buang.length + ' poin dibuang penjaga karena tidak merujuk data yang dikirim: ' + esc(v.buang.join(', ')) + '.</div>' : '')
            + (v.lawan.length ? '<p class="b mt12">Data yang saling bertentangan</p><ul class="plain">' + v.lawan.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '')
            + (v.cek.length ? '<p class="b mt12">Periksa sendiri sebelum membeli</p><ul class="plain">' + v.cek.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '')
            + '<p class="small mute mt8">' + esc(k.model || '') + ' • ' + tgl(k.ts) + (fin(k.usd) && k.usd > 0 ? ' • ±' + usdS(k.usd) : '') + '. Komentar AI bisa keliru dan terdengar lebih yakin daripada buktinya. Angka di kalimatnya dicocokkan secara kasar dengan data yang dikirim; yang tidak cocok ditandai. Putusan tetap di aturan.' + dibuang(v.saring) + '</p>';
    }
    return h;
}
function readBlock(c, A, R) {
    const item = (i, cls) => '<div class="it"><div><span class="b">' + esc(i.label) + '</span><div class="small ink2">' + esc(i.val) + '</div></div><span class="num ' + cls + '">' + nf(i.pts) + '/' + nf(i.max) + '</span></div>';
    const none = (t) => '<p class="small mute mt8">' + t + '</p>', g = R.grafik;
    return '<div class="mt12"><div class="row between small"><span class="b">Kelengkapan data</span><span class="num">' + nf(R.lengkap.got) + ' dari 100 poin bisa dinilai</span></div>' + meter(R.lengkap.got / 100, R.lengkap.got >= 70 ? 'bg-up' : 'bg-warn') + '</div>'
        + '<div class="grid2 even mt12" style="gap:10px"><div class="pn p-up"><h3 class="up">Yang menguatkan</h3>' + (R.kuat.length ? R.kuat.map((i) => item(i, 'up')).join('') : none('Tidak ada kriteria yang nilainya di atas 60%.')) + '</div>'
        + '<div class="pn p-dn"><h3 class="dn">Yang melemahkan</h3>' + (R.lemah.length ? R.lemah.map((i) => item(i, 'dn')).join('') : none('Tidak ada kriteria yang nilainya di bawah 40%.')) + '</div></div>'
        + (R.kosong.length ? '<div class="pn mt8" style="border-left:4px solid var(--info)"><h3 class="info">Yang belum diketahui <span class="mute" style="font-weight:500">(' + nf(R.kosong.reduce((a, i) => a + i.max, 0)) + ' poin)</span></h3><ul class="plain">' + R.kosong.map((i) => '<li><b>' + esc(i.label) + '</b> <span class="ink2">(' + nf(i.max) + ' poin): ' + esc(i.how) + '</span></li>').join('') + '</ul></div>' : '')
        + '<h3 class="mt16">Kaitan dengan Bitcoin dan emas</h3>' + (g ? g.lines.map((l) => '<div class="ln l-' + l.tone + '"><i></i><span>' + esc(l.t) + '</span></div>').join('') : none('Riwayat harga tidak tersedia, jadi kaitannya tidak bisa dihitung.'))
        + '<h3 class="mt16">Yang mengubah putusan</h3><div class="grid2 even mt4" style="gap:10px"><div><p class="small b dn">Menjadi lebih buruk</p><ul class="plain">' + R.turun.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>'
        + '<div><p class="small b up">Menjadi lebih baik</p>' + (R.naik.length ? '<ul class="plain">' + R.naik.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : none('Semua kriteria yang datanya ada sudah dinilai di atas 40%.')) + '</div></div>'
        + '<h3 class="mt16">Langkah berikut</h3>' + (R.langkah.length ? '<ol class="steps">' + R.langkah.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>' : none('Tidak ada yang tertunda: isian lengkap, tesis sudah ditinjau, riset AI sudah ada.'))
        + '<p class="small mute mt12">Semua kalimat di bagian ini disusun dari aturan tetap, tanpa AI. Garis batas 25 poin sama dengan garis tengah Peta koin: pilihan rancangan, belum diuji balik.</p>'
        + komBlock(c.sym, A);
}
// ---------- tab "Kenapa naik?": rantai nilai (domain/valuecase.js) ----------
const VC_CHIP = { kuat: 'ok', sedang: 'acc', lemah: 'wrn', putus: 'no', kosong: 'wait' }, VC_MARK = { kuat: '✓', sedang: '◐', lemah: '!', putus: '✕', kosong: '?' }, VC_ICON = { utuh: '✓', setengah: '◐', lemah: '!', putus: '✕', buta: '?' };
function nilaiBlock(c, VC, th) {
    const ul = (a, none) => (a.length ? '<ul class="plain">' + a.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '<p class="small mute mt8">' + none + '</p>');
    const canFill = !th.bull || !th.bear || !th.kill;
    return '<p class="small ink2 mt12">' + esc(VC.mesin) + '</p>'
        + '<div class="verdict v-' + VC.v.tone + ' mt12"><span class="vi" aria-hidden="true">' + VC_ICON[VC.v.k] + '</span><span class="grow"><span class="vt" style="display:block">' + esc(VC.v.title) + '</span><span class="small ink2" style="display:block;margin-top:3px">' + esc(VC.v.text) + '</span></span></div>'
        + '<h3 class="mt16">Mata rantainya, satu per satu</h3><ol class="chain">' + VC.links.map((l) => '<li class="c-' + l.st + '"><div class="row between wrapf" style="gap:6px"><span class="b">' + esc(l.q) + '</span><span class="chip ' + VC_CHIP[l.st] + '"><span aria-hidden="true">' + VC_MARK[l.st] + '</span> ' + VC_ST[l.st] + '</span></div><div class="small ink2 mt4">' + esc(l.bukti) + '</div><div class="small mute">bukti ' + (l.ev === 'lemah' ? 'lemah' : 'sedang') + '</div></li>').join('') + '</ol>'
        + '<div class="grid2 even mt12" style="gap:10px"><div class="pn p-up"><h3 class="up">Alasan nilainya bisa naik</h3>' + ul(VC.alasan, 'Belum ada mata rantai yang tersambung menurut data hari ini.') + '</div>'
        + '<div class="pn p-dn"><h3 class="dn">Yang menahannya</h3>' + ul(VC.lawan, 'Tidak ada mata rantai yang lemah atau putus' + (VC.nKosong ? ', tetapi ' + nf(VC.nKosong) + ' belum diketahui.' : '.')) + '</div></div>'
        + '<div class="grid2 even mt12" style="gap:10px"><div><p class="small b up">Yang harus terjadi supaya naik</p>' + ul(VC.syarat, 'Tidak ada yang tertunda: jaga supaya mata rantai yang ada tidak patah.') + '</div>'
        + '<div><p class="small b dn">Tanda alasannya patah</p>' + ul(VC.patah, 'Belum ada mata rantai tersambung yang bisa patah.') + '</div></div>'
        + (th.bull ? '<div class="pn mt12"><p class="small b">' + (S.th[c.sym] ? 'Alasan menurut catatan Anda' : 'Alasan menurut riset awal (3 Des 2026), belum Anda tinjau') + '</p><p class="small ink2 mt4">' + esc(th.bull) + '</p></div>' : '')
        + '<div class="row wrapf mt12" style="gap:8px"><button type="button" id="vc-copy" class="btn"' + (canFill ? '' : ' disabled') + '>Salin ke catatan tesis</button><span class="small mute">' + (canFill ? 'Hanya mengisi kolom yang masih kosong; tulisan Anda tidak ditimpa.' : 'Ketiga kolom catatan tesis sudah terisi.') + '</span></div>'
        + '<p class="small mute mt12">Disusun dari data yang sama dengan Skor, dengan aturan tetap, tanpa AI. Menjawab <b>lewat jalan apa</b> nilainya bisa naik dan apakah jalan itu tersambung; <b>bukan</b> ramalan bahwa harganya akan naik. Berita, pesaing, dan peraturan tidak terlihat di sini: itu tugas Riset AI. Ambang tiap mata rantai adalah pilihan rancangan. ' + vcBtNote() + '</p>';
}
// ---------- kas perusahaan (dipakai bagian Makro dan tab Dukungan dana) ----------
export function treLine(sym) {
    const x = S.tre[sym];
    if (!x) return { v: '–', s: 'Belum dimuat.' };
    if (x.err) return { v: '–', s: 'Tidak tersedia: CoinGecko ' + esc(x.err) + '.' + (S.cgKey ? '' : ' Alamat ini mungkin butuh kunci demo CoinGecko (gratis; pasang lewat tombol roda gigi).') };
    return { v: '<span class="num">' + nf(x.n, 0) + '</span> ' + sym, s: 'di kas ' + nf(x.cos) + ' perusahaan terbuka' + (x.usd ? ' • ' + esc(mnyBig(x.usd)) : '') + (x.dom ? ' • ±' + nf(x.dom, 2) + '% dari nilai pasar ' + sym : '') + '.'
        + (x.top && x.top.length ? '<br>Terbesar: ' + x.top.map((t) => esc(t.name) + ' (' + nf(t.n, 0) + ')').join(', ') + '.' : '')
        + '<br>' + (x.trend ? '<b class="' + (x.trend.ch >= 0 ? 'up' : 'dn') + '">' + pct(x.trend.ch, 1) + '</b> dalam ' + x.trend.days + ' hari, menurut catatan halaman ini sejak ' + tgl(x.trend.from) + '.' : '<span class="mute">Arah belum bisa dibaca: sumber gratisnya tidak punya riwayat. Halaman ini mulai mencatat ' + tgl(x.first || x.ts) + '; arahnya terlihat setelah ±1 bulan dibuka lagi.</span>') };
}
export function renderDetail(force) {
    const box = $('det'), c = coinOf(S.sel);
    if (!box || !c) return;
    const ae = document.activeElement;
    if (!force && ae && box.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;      // jangan menimpa yang sedang diketik
    const now = Date.now(), d = dataOf(c.sym, now), A = assess(c, d), mk = d.mk, h = d.hist && d.hist.ks ? d.hist : null, m = S.man[c.sym] || {}, th = S.th[c.sym] || THESIS0[c.sym] || {}, fx = fxRate(), inB = S.bkt.indexOf(c.sym) >= 0;
    const btcCap = S.mk.BTC && S.mk.BTC.cap, ethCap = S.mk.ETH && S.mk.ETH.cap, gm = growthMath(mk && mk.cap, ethCap, btcCap), px = mk ? mk.price : h && !histStale(h, now) ? h.px : null;
    let html = '<div class="row between wrapf"><div class="grow"><h2 style="font-size:22px">' + esc(c.name) + ' <span class="mute" style="font-size:15px;font-weight:500">' + esc(c.sym) + '</span> ' + chipOf(A) + '</h2><p class="sub">' + esc(cap1(c.sek || '')) + (c.custom ? ' • koin tambahan Anda' : '') + '</p></div>'
        + (c.sym === 'BTC' || c.sym === 'ETH' ? '<span class="chip acc">selalu inti rencana beli</span>' : '<button type="button" id="bkt-tog" class="btn' + (inB ? ' on' : '') + '">' + (inB ? '✓ Di keranjang' : 'Masukkan ke keranjang') + '</button>') + '</div>';
    html += '<div class="tiles mt12"><div class="tile c-acc"><div class="k">Harga</div><div class="v num">' + (px != null ? mny(px) : '–') + '</div><div class="s num">' + (px == null ? '' : curIdr() ? usd(px) : fx ? rp(px * fx) : 'kurs rupiah tidak tersedia') + '</div></div>'
        + '<div class="tile c-info"><div class="k">Nilai pasar</div><div class="v num">' + (mk && mk.cap ? mnyBig(mk.cap) : '–') + '</div><div class="s">' + (mk && mk.rank ? 'peringkat ' + nf(mk.rank) : '') + '</div></div>'
        + '<div class="tile ' + (ddOf(d) != null && ddOf(d) <= -0.5 ? 'c-dn' : 'c-warn') + '"><div class="k">Dari puncak</div><div class="v num ' + (ddOf(d) != null && ddOf(d) <= -0.5 ? 'dn' : '') + '">' + (ddOf(d) != null ? pct(ddOf(d), 0) : '–') + '</div><div class="s">' + (mk && mk.ath ? 'puncak ' + mny(mk.ath) + (mk.athT ? ' (' + blnTh(mk.athT) + ')' : '') : '') + '</div></div>'
        + '<div class="tile c-up"><div class="k">Sudah beredar</div><div class="v num">' + (floatOf(mk) != null ? nf(floatOf(mk) * 100, 0) + '%' : '–') + '</div><div class="s">' + (mk && mk.fdv && mk.cap ? 'bila semua beredar: ' + mnyBig(mk.fdv) : '') + '</div></div></div>';
    const nG = A.flags.filter((f) => f.lv === 'g').length, nA = A.flags.length - nG, hasAi = !!(S.ai[c.sym] && S.ai[c.sym].v), hasKom = !!(S.ai[c.sym] && S.ai[c.sym].kom), pane = (k) => '<div id="pane-' + k + '" role="tabpanel" aria-labelledby="tab-' + k + '" tabindex="0" data-pane="' + k + '"' + (S.tab === k ? '' : ' hidden') + '>';
    const R = readCoin(c, d, A, { th, hasAi, inBkt: inB, now, feeSt: S.src.fee && S.src.fee.st }), VC = valueCase(c, d, A);
    html += '<button type="button" id="vd-open" class="verdict v-' + R.v.tone + ' mt12" title="Buka analisa lengkap"><span class="vi" aria-hidden="true">' + V_ICON[R.v.k] + '</span><span class="grow"><span class="small mute b" style="display:block">Putusan aturan ' + vbChip(vsBtc(relOf(c.sym))) + '</span><span class="vt" style="display:block">' + esc(R.v.title) + '</span><span class="small ink2" style="display:block;margin-top:3px">' + esc(R.v.text) + '</span></span></button>';
    html += '<div class="seg mt12" id="det-tabs" role="tablist" aria-label="Bagian rincian" style="display:flex">' + [['nilai', 'Kenapa naik? <span class="' + ({ utuh: 'up', setengah: 'accent', lemah: 'warn', putus: 'dn', buta: 'mute' })[VC.v.k] + '" aria-hidden="true">' + VC_ICON[VC.v.k] + '</span>'], ['btc', 'Kaitan BTC'], ['analisa', 'Analisa' + (hasKom ? ' <span class="up">✓</span>' : '')], ['skor', 'Skor' + (nG ? ' <span class="dn">✕' + nG + '</span>' : nA ? ' <span class="warn">' + nA + '</span>' : '')], ['dana', 'Dukungan dana'], ['catatan', 'Catatan'], ['ai', '<span class="ai">✦</span> Riset AI' + (hasAi ? ' <span class="up">✓</span>' : '')]]
        .map((t) => '<button type="button" role="tab" id="tab-' + t[0] + '" aria-controls="pane-' + t[0] + '" data-t="' + t[0] + '"' + (S.tab === t[0] ? ' class="on" aria-selected="true" tabindex="0"' : ' aria-selected="false" tabindex="-1"') + ' style="flex:1 1 auto">' + t[1] + '</button>').join('') + '</div>' + pane('nilai') + nilaiBlock(c, VC, th) + '</div>' + pane('btc');
    if (h) {
        html += '<div class="row between wrapf mt12" style="gap:8px"><div class="seg" id="ch-range" role="group" aria-label="Rentang grafik">' + segBtn('data-r', '1y', '1 tahun', S.cfg.range === '1y') + segBtn('data-r', '3y', '3 tahun', S.cfg.range === '3y') + segBtn('data-r', 'all', 'Semua', S.cfg.range === 'all') + '</div>'
            + '<div class="row wrapf" style="gap:10px"><span class="lg"><i style="background:var(--accent)"></i> harga mingguan</span><button type="button" id="ch-log" class="btn' + (S.cfg.log ? ' on' : '') + '" aria-pressed="' + (S.cfg.log ? 'true' : 'false') + '" title="Skala logaritma: kenaikan 2× selalu sama tingginya, di harga berapa pun">Skala log</button></div></div>'
            + '<div class="chart-box mt8"><canvas id="chart" class="chart" role="img" aria-label="Grafik harga mingguan ' + esc(c.name) + '" aria-describedby="chart-range"></canvas><div id="chart-tip" class="tip"></div></div><p id="chart-range" class="small mute mt4"></p>'
            + '<div class="row between wrapf mt12" style="gap:8px"><div class="seg" id="ch-sub" role="group" aria-label="Panel bawah grafik">' + segBtn('data-s', 'btc', c.sym === 'BTC' ? 'Dibanding emas' : 'Dibanding Bitcoin', S.cfg.sub === 'btc') + segBtn('data-s', 'kor', c.sym === 'BTC' ? 'Korelasi dengan emas' : 'Korelasi dengan Bitcoin', S.cfg.sub === 'kor') + segBtn('data-s', 'dd', 'Jarak dari puncak', S.cfg.sub === 'dd') + '</div><span id="sub-val" class="num b accent" style="font-size:15px"></span></div>'
            + '<div class="chart-box mt8"><canvas id="sub" class="chart" role="img" aria-label="Panel bawah grafik" aria-describedby="sub-val sub-note"></canvas></div><p id="sub-note" class="small mute mt4"></p>';
    } else html += '<p class="small mute mt12">' + (d.hist && d.hist.none ? 'Koin ini tidak diperdagangkan di Binance, jadi grafik panjangnya tidak tersedia.' : d.hist && d.hist.err ? 'Riwayat harga gagal diambil: ' + esc(d.hist.err) + '.' : 'Riwayat harga sedang dimuat…') + '</p>';
    html += btcBlock(c, relOf(c.sym));
    if (gm.length) {
        const ref = btcCap || gm[2].cap, bar = (lab, cap, cls) => '<div class="mt8"><div class="row between small"><span>' + lab + '</span><span class="num b">' + mnyBig(cap) + '</span></div><div class="meter" style="height:9px">' + (ethCap && btcCap ? '<b style="left:' + clamp(ethCap / ref * 100, 0, 100) + '%" title="Nilai pasar Ethereum hari ini"></b>' : '') + '<i class="' + cls + '" style="width:' + clamp(cap / ref * 100, 0.6, 100) + '%"></i></div></div>';
        html += '<div class="soft mt16"><p class="b">Kalau naik berkali-kali lipat, jadinya sebesar apa?</p><p class="small mute">Panjang penuh = nilai pasar Bitcoin hari ini' + (ethCap && btcCap ? '; garis tegak = Ethereum' : '') + '.</p>' + bar('Sekarang', mk.cap, 'bg-accent')
            + gm.map((g) => bar('Naik ' + g.k + '×' + (g.eth ? ' = ' + kali(g.eth) + ' Ethereum' : '') + (g.btc ? ', ' + kali(g.btc) + ' Bitcoin' : ''), g.cap, g.btc && g.btc > 1 ? 'bg-dn' : g.eth && g.eth > 1 ? 'bg-warn' : 'bg-up')).join('')
            + '<p class="small mute mt8">Pembanding ini untuk menguji angan-angan: kenaikan puluhan kali hanya masuk akal dari nilai pasar yang masih kecil. Batang merah = harus melampaui Bitcoin.</p></div>';
    }
    const fg = A.flags.filter((f) => f.lv === 'g'), fa = A.flags.filter((f) => f.lv === 'a');
    html += '</div>' + pane('analisa') + readBlock(c, A, R) + '</div>' + pane('skor') + '<div class="mt12"><h3>Saringan tanda bahaya</h3>' + (fg.length ? fg.map((f) => '<div class="flag g"><b>Menggugurkan:</b> ' + esc(f.t) + '</div>').join('') : '<p class="small up mt4">✓ Tidak ada tanda bahaya yang menggugurkan.</p>') + fa.map((f) => '<div class="flag a"><b>Peringatan:</b> ' + esc(f.t) + '</div>').join('') + '</div>';
    html += scoreBlock('Daya tahan', 'Seberapa kuat bukti bahwa koin ini masih akan ada 5–10 tahun lagi.', A.surv, 's-up', 'bg-up') + scoreBlock('Ruang naik', 'Bila bertahan, seberapa besar ruang naiknya.', A.up, 's-info', 'bg-info');
    html += '<hr class="hr"><h3>Isian Anda (data yang tidak bisa diambil otomatis)</h3><div class="tiles mt8" style="grid-template-columns:repeat(2,minmax(0,1fr))">'
        + '<label>Tersedia di pedagang berizin OJK?' + sel('m-pakd', [['', 'belum saya cek'], ['ada', 'ada'], ['tidak', 'tidak ada']], m.pakd || '') + '</label>'
        + '<label>ETF spot di AS' + sel('m-etf', [['', typeof c.etf === 'boolean' ? 'ikut riset (' + (c.etf ? 'ya' : 'tidak') + ', per ' + ETF_ASOF + ')' : 'belum diketahui'], ['ya', 'ya'], ['tidak', 'tidak']], typeof m.etf === 'boolean' ? (m.etf ? 'ya' : 'tidak') : '') + '</label>'
        + '<label>Unlock 12 bulan ke depan (% dari suplai beredar)<input id="m-unlock" type="number" min="0" max="100" step="0.5" value="' + (fin(m.unlock) ? m.unlock : '') + '" placeholder="kosong = belum dicek"></label>'
        + (c.type === 'uang' ? '<div></div>' : '<label>Pendapatan mengalir ke pemegang token' + sel('m-accr', [['', fin(c.accr) ? 'ikut catatan awal (' + ACCR_TXT[c.accr].split(':')[0] + ')' : 'belum diisi'], ['0', 'tidak ada'], ['1', 'lemah'], ['2', 'sedang'], ['3', 'kuat']], fin(m.accr) ? String(m.accr) : '') + '</label>')
        + '</div>' + (c.gh ? '<div class="row wrapf mt8"><button type="button" id="gh-go" class="btn"' + (S.busy['gh' + c.sym] ? ' disabled' : '') + '>' + (S.busy['gh' + c.sym] ? 'Memeriksa…' : 'Cek aktivitas pengembang di GitHub') + '</button><span class="small mute">' + esc(c.gh) + '</span></div>' : '');
    html += '</div>' + pane('dana') + danaBlock(c, d);
    html += '</div>' + pane('catatan') + '<h3 class="mt12">Catatan tesis saya</h3><p class="small mute mt4">Tulisan Anda sendiri, untuk dibaca lagi saat harga bergejolak. Tersimpan di browser ini.</p>'
        + '<label class="mt8">Kenapa bisa naik<textarea id="t-bull" maxlength="600">' + esc(th.bull || '') + '</textarea></label><label class="mt8">Kenapa bisa gagal<textarea id="t-bear" maxlength="600">' + esc(th.bear || '') + '</textarea></label><label class="mt8">Syarat gugur: saya jual bila…<textarea id="t-kill" maxlength="600">' + esc(th.kill || '') + '</textarea></label>'
        + '<div class="row wrapf mt8"><button type="button" id="t-rev" class="btn">Tandai sudah ditinjau hari ini</button><span class="small mute">' + (th.rev ? 'Terakhir ditinjau ' + tgl(th.rev) + '; tinjau lagi sekitar ' + tgl(th.rev + 91 * DAY) + '.' : (S.th[c.sym] ? 'Belum pernah ditandai ditinjau.' : THESIS0[c.sym] ? 'Isi awal dari riset 3 Des 2026; ubah sesuai pendapat Anda.' : 'Belum ada catatan.')) + '</span></div>';
    html += '</div>' + pane('ai') + aiBlock(c.sym) + '</div>';
    // Pertanyaan yang sudah dijawab dikosongkan sekali; yang belum dikirim, dan isian kunci yang belum dipasang, tidak ikut hilang saat digambar ulang.
    const fr = (S.ai[c.sym] || {}).free, qi = $('ai-q'); if (fr && qi && box.__k === c.sym && box.__q !== fr.ts && str(qi.value, 500) === fr.q) qi.value = '';
    jagaIsian('det', c.sym, () => setHtml('det', html)); box.__q = fr ? fr.ts : 0;
    const cv = $('chart');
    if (cv && !cv.__ev) { cv.__ev = true; cv.addEventListener('pointermove', chartMove); cv.addEventListener('pointerdown', chartMove); cv.addEventListener('pointerleave', () => chartMove(null)); }
    if (chartGeo && chartGeo.sym !== c.sym) chartHoverReset();
    if (S.tab === 'btc') drawChart(c.sym);
}
