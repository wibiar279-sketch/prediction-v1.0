// ====================================================================
// TAMPILAN AI KLIK di halaman saham dan riset kripto: tab "AI klik" di rincian, dan bagian "AI klik" di bawah halaman (tempat memasang kunci,
//  bedanya dengan agen, catatan yang tersimpan, dan rapor ramalannya). Yang bekerja ada di ai/klik.js.
//  Teks dari AI selalu lewat esc(); wadahnya data-raw supaya kata "saham" di dalamnya tidak ikut diganti di halaman kripto.
// ====================================================================
import { HABIS, dibuang, errBox, jagaIsian, keyBox, modeName, noteHtml, srcKutip, srcLinks, waitBox } from './aibox.js';
import { keyTxt } from './aiset.js';
import { chip, dayStr, mingguIni, share, tile, wibDay, wibTime } from './eqfmt.js';
import { reportBody } from './research.js';
import { aiBud, aiBudSync, aiEstNote, aiEstShort, aiEstTxt, aiLeft, usdS } from '../ai/budget.js';
import { KL, klikBasi, klikHapus, klikHapusSemua, klikId, klikRapikan, klikRiset, klikTanya } from '../ai/klik.js';
import { aiBusy, ditolakKunci } from '../ai/status.js';
import { APP_VER, CFG } from '../config.js';
import { on } from '../core/bus.js';
import { $, esc, setHtml, setText } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { S } from '../core/state.js';
import { fin, str } from '../core/util.js';
import { AG, nasibRamalan, scoreSummary } from '../domain/agentlog.js';

// H.ctx() → { m, st, grade, extra, K } untuk kode yang sedang dibuka; H.buka(id) membuka tab AI klik sebuah kode (false bila kodenya tidak ada lagi);
//  H.gambar() menggambar bagian bawah; H.pasar() → id pasar yang ada di halaman ini.
let H = { ctx: () => null, buka: () => true, tab: () => {}, gambar: () => {}, pasar: () => [] }, pesan = '';
const draf = {}, jam = (ts) => { if (!fin(ts)) return 'waktu tidak tercatat'; const t = new Date(ts).toISOString(); return dayStr(wibDay(t)) + ', ' + wibTime(t); };
const tombol = (id, txt, kind, off) => `<button type="button" id="${id}" class="btn ai-main"${off ? ' disabled' : ''} title="${esc(aiEstTxt(kind))}">✦ ${txt} <span class="cost">• ${esc(aiEstShort(kind))}</span></button>`;
const ALASAN = 'tanpa sumber, tanpa tanggal, anjuran, target harga, hal pribadi, tuduhan tanpa sumber resmi, atau melebihi jumlah yang ditampilkan';
const biaya = (x) => (fin(x) && x > 0 ? ` • biaya ±${usdS(x)}` : '');
const tercatat = (r) => !r.basi && !r.tak && ['m13', 'm52'].some((k) => fin((r.report.peluang || {})[k]));
const TAK = { penuh: 'Angka ini tidak dicatat dan tidak akan dinilai: penyimpanan browser penuh saat riset ini selesai.', awal: 'Angka ini tidak dicatat: harga titik awalnya tidak tersedia di data.' };
const hapusBtn = (r, mati) => `<div class="row wrapf mt12"><button type="button" id="klik-hapus" class="btn"${mati ? ' disabled' : ''}>${r.report || r.note || r.lama ? (r.q ? 'Hapus catatan dan tanya jawab ini' : 'Hapus catatan ini') : 'Hapus tanya jawab ini'}</button><span class="small mute">Hanya tersimpan di browser ini, tidak terlihat orang lain.${r.report && tercatat(r) ? ' Ramalannya tetap dinilai sesudah catatannya dihapus.' : ''}</span></div>`;

// ---------- tab "AI klik" ----------
// Satu laporan jadi. `r` = catatan sekarang, atau laporan sebelum "Riset ulang" yang gagal.
function laporan(c, r) {
    const umur = Math.floor((Date.now() - r.ts) / 864e5);
    return `${umur > CFG.KLIK.STALE ? `<div class="flag a mt12">Catatan ini sudah ${nf(umur)} hari. Berita dan rumor di bawah mungkin sudah basi.</div>` : ''}
        <p class="small mute mt12">${esc(jam(r.ts))} • ${esc(r.model || 'model tidak tercatat')} • ${nf(r.searched)} pencarian web${biaya(r.usd)}.${r.jeda ? ' Pencariannya belum selesai saat dihentikan: catatannya bisa kurang lengkap.' : ''}${dibuang(r.dibuang + r.buangCatatan, ALASAN)} Model bisa salah membaca sumbernya: buka tautannya sebelum percaya.</p>
        ${reportBody(r.report, { siapa: 'AI', self: !!c.st.self, bn: c.m.bench.name, K: c.K, menilai: r.basi ? `Angka ini tidak dicatat: saat riset ini dibuat, data harganya sudah ${nf(r.basi)} hari.` : r.tak ? TAK[r.tak] : 'Angka ini dicatat di browser ini dan nanti dinilai kode terhadap harga yang benar-benar terjadi; rapornya ada di <a href="#sec-klik">bagian AI klik</a>.' })}
        ${r.note ? `<details class="mt12"><summary>Catatan asli sebelum disalin ke isian, dan semua sumbernya</summary><div class="mt8">${noteHtml(r.note, r.sources)}</div>${r.sources.length ? `<p class="small mute mt8">Sumber (${nf(r.nCited)} pertama dikutip di catatan, sisanya hanya muncul di pencarian): ${srcLinks(r.sources, 40)}</p>` : ''}</details>` : ''}`;
}
function isi(c) {
    const id = klikId(c.m.market, c.st.code), r = KL.items[id] || {}, unit = c.K ? 'koin' : 'saham', kerja = S.busy.klik === id, lain = !!S.busy.klik && !kerja, off = aiBusy() || !S.key, code = esc(c.st.code), basi = klikBasi(c);
    let h = `<h3 class="mt16"><span class="ai">✦</span> Riset AI untuk ${code} <span class="chip ai" style="vertical-align:middle">hanya saat diklik</span></h3>
        <p class="sub">Cakupannya sama dengan catatan agen: berita, orang, transaksi orang dalam yang sudah dilaporkan, pemilik, arus dana, rumor, skenario, dan peluang. Bedanya, ini Anda sendiri yang memanggil, untuk ${unit} mana pun, dengan kunci Anda.</p>`;
    // Penanda tunggu didahulukan dari kotak kunci: kunci yang dihapus di tengah jalan tidak boleh menyembunyikan tombol Hentikan.
    if (kerja && !S.busy.klikQ) h += waitBox();
    else if (lain) h += `<div class="flag k mt12">AI sedang mengerjakan <button type="button" class="symb" data-klik-buka="${esc(S.busy.klik)}">${esc(S.busy.klik.split(':')[1])}</button>. Satu riset pada satu waktu; ${code} bisa dimulai sesudahnya.</div>${waitBox()}`;
    else if (!S.key) h += keyBox('ai-key6');
    else h += `<div class="row wrapf mt12">${tombol('klik-go', r.report || r.note ? 'Riset ulang ' + code : 'Riset ' + code + ' sekarang', 'klik', off)}<span class="small mute">${esc(aiEstNote('klik'))} • mode ${esc(modeName())} • sisa batas bulan ini ${usdS(aiLeft())} • <button type="button" class="taut" data-set-open>atur</button></span></div>
        ${basi ? `<div class="flag a mt8">Data harga ${code} sudah ${nf(basi)} hari. Risetnya tetap bisa, tetapi ramalannya tidak dicatat karena titik awalnya sudah basi.</div>` : ''}
        <details class="mt8 small mute"><summary>Apa yang terjadi saat tombol ini ditekan</summary><p class="mt4">(1) AI mencari di web, paling banyak ${CFG.KLIK.USES} pencarian, lalu menulis catatan; catatannya langsung disimpan. (2) ${S.noFmt ? 'Model yang sama' : 'Model termurah'} menyalinnya menjadi isian. Kode lalu membuang butir tanpa sumber; berita, orang, transaksi, dan rumor tanpa tanggal; serta anjuran, target harga, hal pribadi, dan tuduhan tanpa sumber resmi (saringan pola kalimat, bukan pemahaman: yang disusun halus masih sering lolos, jadi baca dengan kritis). Alamat sumber diambil kode dari hasil pencarian, bukan dari tulisan AI. Yang dikirim: angka ${unit} ini dan pertanyaan Anda, tidak ada data tentang Anda. Zona, skor, dan grafik tidak berubah.</p></details>`;
    const kb = KL.kabar, kr = kb && KL.items[kb.id]; if (kb && kb.id !== id && (!kb.gagal || (kr && (kr.err || kr.qErr)))) h += `<div class="flag ${kb.gagal ? 'a' : 'k'} mt12">AI untuk ${esc(kb.id.split(':')[1])} ${kb.gagal ? 'gagal; sebab dan biayanya ada di sana.' : 'sudah selesai.'} <button type="button" class="btn" data-klik-buka="${esc(kb.id)}">Buka ${esc(kb.id.split(':')[1])}</button></div>`;
    h += errBox(r.err);
    if (KL.belum.has(id)) h += '<div class="flag a">Browser menolak menyimpan catatan ini (penyimpanannya penuh atau dimatikan). Catatan di bawah hilang saat tab ini ditutup.</div>';
    if (r.note && !r.report && !kerja) h += `<div class="soft mt12"><p class="b">Catatan riset tersimpan, belum dirapikan${r.cut ? ' (terpotong)' : ''}</p><p class="small ink2 mt4">Ini tulisan AI dari langkah 1, sesudah disaring. Angka kecil berwarna biru = sumber yang dikutipnya. Merapikan tidak mencari ulang di web.${r.jeda ? ' Pencariannya belum selesai saat dihentikan.' : ''}${dibuang(r.buangCatatan)}</p>${S.key && r.sources.length ? `<div class="row wrapf mt8">${tombol('klik-rapi', 'Rapikan lagi', 'rapi', off)}</div>` : ''}</div><div class="mt8">${noteHtml(r.note, r.sources)}</div>`;
    if (r.report) h += laporan(c, r);
    else if (r.lama && !kerja) h += `<div class="flag k mt12"><b>Laporan sebelumnya, ${esc(jam(r.lama.ts))}.</b> Disimpan sampai laporan yang baru jadi.</div>${laporan(c, r.lama)}`;
    if (r.report || r.note || r.q || r.lama) h += hapusBtn(r, kerja);
    h += `<hr class="hr"><h3>Tanya apa saja tentang ${code}</h3><label class="mt4"><span class="sr">Pertanyaan, paling banyak 500 huruf</span><input id="klik-q" type="text" maxlength="500" placeholder="${c.K ? 'mis. Apa saingan terberatnya dan kenapa?' : 'mis. Kenapa labanya turun tahun lalu?'}" value="${esc(draf[id] || '')}"></label>
        ${kerja && S.busy.klikQ ? waitBox() : `<div class="row wrapf mt8">${tombol('klik-tanya', 'Tanya', 'tanya', off)}<span class="small mute">${S.key ? `paling banyak 500 huruf dan ${CFG.KLIK.ASK} pencarian web${r.q ? '; jawaban di bawah akan diganti' : ''}` : 'pasang kunci dulu di kotak di atas'}</span></div>`}<p class="small warn" id="klik-q-n"></p>${errBox(r.qErr)}`;
    if (r.q) h += `<div class="soft mt12"><p class="small mute">Pertanyaan: ${esc(r.q.q)}</p><div class="mt4">${r.q.teks.trim() ? noteHtml(r.q.teks, r.q.sources) : HABIS}</div><p class="small mute mt8">${esc(jam(r.q.ts))} • ${esc(r.q.model)}${biaya(r.q.usd)}${r.q.cut ? ' • jawaban terpotong' : ''}.${dibuang(r.q.dibuang)} Bisa keliru.${r.q.teks.trim() ? srcKutip(r.q.teks, r.q.sources, r.q) : ''}</p></div>`;
    return h;
}
// Catatan yang isinya rusak tidak boleh mematikan halaman: yang tampil sebabnya dan tombol untuk membuangnya.
const aman = (f, id) => { try { return f(); } catch (e) { return `<div class="flag a mt12">Catatan AI klik yang tersimpan tidak bisa dibaca. <button type="button" class="btn" ${id ? `data-klik-hapus="${esc(id)}"` : 'data-klik-kosong'}>Hapus yang rusak</button></div>`; } };
// Pertanyaan yang sudah dijawab dikosongkan satu kali; yang diketik sesudahnya tidak disentuh.
const dijawab = {};
function terjawab(id, awal = false) {
    const q = (KL.items[id] || {}).q, ts = q ? q.ts : 0, el = $('klik-q');
    if (!(awal && dijawab[id] === undefined) && q && dijawab[id] !== ts && str(draf[id], 500) === q.q) { delete draf[id]; if (el) el.value = ''; }
    dijawab[id] = ts;
}
// aria-live="off": rincian di sekelilingnya aria-live, dan hitungan detik di penanda tunggu tidak perlu dibacakan. Awal dan akhirnya diumumkan lewat #live.
export const klikBlock = () => { const c = H.ctx(), id = c ? klikId(c.m.market, c.st.code) : ''; if (c) terjawab(id, true); if (KL.kabar && KL.kabar.id === id) KL.kabar = null; return `<div id="klik" data-raw aria-live="off">${c ? aman(() => isi(c), klikId(c.m.market, c.st.code)) : ''}</div>`; };
function gambarTab() {
    const c = H.ctx(); if (!c || !$('klik')) return;
    const id = klikId(c.m.market, c.st.code); if (KL.kabar && KL.kabar.id === id) KL.kabar = null; terjawab(id); jagaIsian('klik', id, () => setHtml('klik', aman(() => isi(c), id)));
}

// ---------- bagian "AI klik" di bawah halaman ----------
export const klikSection = (...x) => aman(() => bagianKlik(...x), '');
// list = [{ market, short }] pasar di berkas ini
function bagianKlik(D, K, list) {
    aiBudSync();
    const pasar = list.map((m) => m.market), pendek = (m) => (list.find((x) => x.market === m) || {}).short || m, ada = (k) => { const [m, c] = k.split(':'); return m !== D.market || D.stocks.some((s) => s.code === c); };
    const unit = K ? 'koin' : 'saham', punya = Object.keys(KL.items).filter((k) => pasar.includes(k.split(':')[0]) && ['report', 'note', 'q', 'lama'].some((f) => KL.items[k][f])).sort((a, b) => KL.items[b].ts - KL.items[a].ts);
    const log = KL.log.filter((e) => pasar.includes(e.market)), sum = scoreSummary(log), cap = S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD, ns = nasibRamalan(log, D, mingguIni());
    const tunggu = [ns.buntu ? `${nf(ns.buntu)} tidak bisa dinilai (${ns.sebab})` : '', ...Object.entries(ns.pasar).map(([m, n]) => `${nf(n)} sudah jatuh tempo: buka pasar ${pendek(m)}`)].filter(Boolean);
    const baris = [['Yang memanggil', 'Anda, dengan menekan tombol ✦', 'jadwal di GitHub Actions'], ['Kunci API', '<b>dipasang di halaman ini</b>, tinggal di browser Anda', 'secret di GitHub, tidak pernah ada di halaman'], [`Untuk ${unit} mana`, 'semua di halaman ini, satu per klik', 'beberapa sekali jalan, dipilih kode'], ['Saat halaman ditutup', 'berhenti; panggilan yang sedang berjalan bisa tetap ditagih dan tidak tercatat di sini', 'tetap jalan'], ['Hasilnya terlihat oleh', 'Anda saja, di browser ini', 'semua pembuka halaman'], ['Yang membayar', `akun Anthropic Anda; halaman tidak memulai riset atau pertanyaan baru sesudah hitungannya US$${nf(cap, 2)} sebulan, dan yang terakhir bisa melewatinya`, 'akun pemilik repositori']];
    const brier = !sum.n ? 'belum ada' : `patokan: 0,25 = selalu menjawab 50%; ${nf(sum.naif, 3)} = selalu menjawab angka dasarnya (${share(sum.rate)} terjadi)${sum.n < AG.MIN_N ? '' : sum.verdict === 'lebih-baik' ? ' • lebih baik daripada keduanya' : ' • belum lebih baik daripada keduanya'} • arah benar ${sum.hit == null ? '–' : share(sum.hit)}`;
    return `<h2><span class="hico bg-ai" aria-hidden="true">✦</span> AI klik: riset yang Anda panggil sendiri</h2>
        <p class="sub">Halaman ini punya dua AI yang isinya setara tetapi jalurnya terpisah, termasuk kuncinya.</p>
        <div class="grid2 even mt12">
            <div>${S.key ? `<div class="ai-box"><p class="b ai">Kunci AI klik</p><p class="mt4">${esc(keyTxt())}</p><p class="small mute mt4">Terpakai bulan ini ±${usdS(aiBud.usd)} dari US$${nf(cap, 2)} • mode ${esc(modeName())}</p><div class="row wrapf mt8"><button type="button" class="btn ai-main" data-go-klik>✦ Buka AI klik</button><button type="button" class="btn" data-set-open>Atur kunci, mode, dan batas</button></div></div>` : keyBox('ai-key7')}</div>
            <div style="overflow-x:auto"><table class="plain-table small"><thead><tr><th></th><th>✦ AI klik</th><th>Agen terjadwal</th></tr></thead><tbody>${baris.map((b) => `<tr><th scope="row">${b[0]}</th><td>${b[1]}</td><td>${b[2]}</td></tr>`).join('')}</tbody></table></div>
        </div>
        ${pesan ? `<div class="flag a mt12">${esc(pesan)}</div>` : ''}
        ${punya.length ? `<h3 class="mt16">Catatan AI klik untuk halaman ini (${nf(punya.length)})</h3><p class="sub">Tersimpan di browser ini saja. Paling banyak ${CFG.KLIK.MAX} catatan untuk semua halaman i2; yang paling lama dilepas lebih dulu.${KL.buang ? ` Sejak halaman ini dibuka ${nf(KL.buang)} catatan lama dilepas (${esc([...new Set(KL.lepas)].slice(-8).join(', '))}).` : ''} Menghapus data browser menghapus semuanya, jadi unduh yang penting.</p>
        <ul class="plain ink2">${punya.map((k) => { const r = KL.items[k], [m, c] = k.split(':'), a = ada(k); return `<li>${a ? `<button type="button" class="symb" data-klik-buka="${esc(k)}">${esc(c)}</button>` : `<b>${esc(c)}</b>`} ${list.length > 1 ? `<span class="chip wait">${esc(pendek(m))}</span> ` : ''}<span class="mute">${esc(jam(r.ts))}</span> ${r.report ? '' : r.note || r.lama ? chip('wrn', 'belum dirapikan') : chip('wait', 'tanya jawab')} <span data-raw>${esc(str((r.report && r.report.ringkas) || (r.q && r.q.q) || '', 180))}</span>${a ? '' : ` <span class="warn">sudah tidak ada di daftar.</span> <button type="button" class="btn" data-klik-hapus="${esc(k)}">Hapus</button>`}</li>`; }).join('')}</ul>` : ''}
        ${log.length ? `<h3 class="mt16">Rapor ramalan AI klik Anda</h3><p class="sub">Dinilai kode dari penutupan akhir minggu ke-13 dan ke-52, saat halaman pasarnya dibuka sesudah minggu itu lewat. Titik awalnya harga penutupan yang dibaca saat tombol ditekan. Terpisah dari rapor agen.</p>
        <div class="tiles t3 mt8">${tile('Menunggu', nf(sum.open - ns.buntu), tunggu.length ? esc(tunggu.join(' • ')) : 'belum jatuh tempo')}${tile('Sudah dinilai', nf(sum.n), sum.n < AG.MIN_N ? `butuh ${AG.MIN_N} sebelum berarti` : `dari ${nf(sum.codes)} kode; yang berdekatan saling terkait, jadi buktinya lebih sedikit daripada jumlahnya`)}${tile('Skor Brier', sum.n ? nf(sum.brier, 3) : '–', brier)}</div>` : ''}
        ${punya.length || log.length ? `<div class="row wrapf mt12"><button type="button" class="btn" id="klik-unduh">Unduh catatan halaman ini (JSON)</button><button type="button" class="btn" data-klik-kosong${S.busy.klik ? ' disabled' : ''}>Hapus semua catatan dan ramalan ${K ? 'kripto' : 'saham'}</button></div>` : ''}`;
}

// ---------- sambungan ----------
const punyaIni = (m) => H.pasar().includes(m);
function unduh() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ aplikasi: APP_VER, dibuat: new Date().toISOString(), catatan: Object.fromEntries(Object.entries(KL.items).filter(([k]) => punyaIni(k.split(':')[0]))), ramalan: KL.log.filter((e) => punyaIni(e.market)) }, null, 1)], { type: 'application/json' }));
    a.download = 'i2-ai-klik-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Dua tahap untuk yang tidak bisa dikembalikan: tekan sekali untuk meminta kepastian, sekali lagi untuk menghapus. Tekanan kedua dalam 0,7 detik
//  dianggap klik ganda, bukan kepastian.
const yakin = (b, f) => { if (b.dataset.yakin) { if (Date.now() - Number(b.dataset.yakin) > 700) f(); return; } b.dataset.yakin = String(Date.now()); const t = b.textContent; b.textContent = 'Tekan lagi untuk menghapus'; setTimeout(() => { if (b.isConnected) { delete b.dataset.yakin; b.textContent = t; } }, 4000); };
export function wireKlik(h) {
    H = Object.assign(H, h);
    on('kunci:baru', () => { Object.values(KL.items).forEach((r) => { r.err = null; r.qErr = null; }); });
    on('kunci:sah', () => { Object.values(KL.items).forEach((r) => { if (ditolakKunci(r.err)) r.err = null; if (ditolakKunci(r.qErr)) r.qErr = null; }); });
    on('render:klik', () => { gambarTab(); H.gambar(); });
    document.addEventListener('input', (e) => { if (e.target && e.target.id === 'klik-q') { const c = H.ctx(); if (c) draf[klikId(c.m.market, c.st.code)] = e.target.value.slice(0, 500); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'klik-q') { e.preventDefault(); const b = $('klik-tanya'); if (b && !b.disabled) b.click(); } });
    document.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b) return;
        const c = H.ctx(), id = c ? klikId(c.m.market, c.st.code) : '';
        if (b.hasAttribute('data-go-klik')) H.tab();
        else if (b.hasAttribute('data-klik-buka')) { const k = b.getAttribute('data-klik-buka'); pesan = H.buka(k) === false ? k.split(':')[1] + ' sudah tidak ada di daftar pasar itu, jadi rinciannya tidak bisa dibuka. Catatannya masih ada di unduhan.' : ''; H.gambar(); if (pesan) setText('live', pesan); }
        else if (b.hasAttribute('data-klik-hapus')) yakin(b, () => klikHapus(b.getAttribute('data-klik-hapus')));
        else if (b.hasAttribute('data-klik-kosong')) yakin(b, () => klikHapusSemua(H.pasar()));
        else if (b.id === 'klik-go' && c) klikRiset(c);
        else if (b.id === 'klik-rapi' && c) klikRapikan(c);
        else if (b.id === 'klik-tanya' && c) { const q = $('klik-q'); if (q && q.value.trim()) klikTanya(c, q.value); else if (q) q.focus(); }
        else if (b.id === 'klik-hapus' && c) yakin(b, () => klikHapus(id));
        else if (b.id === 'klik-unduh') unduh();
    });
}
export const klikGambar = () => { gambarTab(); H.gambar(); };
