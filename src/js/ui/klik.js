// ====================================================================
// TAMPILAN AI KLIK di halaman saham dan riset kripto: tab "AI klik" di rincian, dan bagian "AI klik" di bawah halaman (tempat memasang kunci,
//  bedanya dengan agen, catatan yang tersimpan, dan rapor ramalannya). Yang bekerja ada di ai/klik.js.
//  Teks dari AI selalu lewat esc(); wadahnya data-raw supaya kata "saham" di dalamnya tidak ikut diganti di halaman kripto.
// ====================================================================
import { dibuang, errBox, keyBox, modeName, noteHtml, srcLinks, waitBox } from './aibox.js';
import { keyTxt } from './aiset.js';
import { chip, dayStr, share, tile, wibDay, wibTime } from './eqfmt.js';
import { reportBody } from './research.js';
import { aiBud, aiEstNote, aiEstShort, aiEstTxt, aiLeft, usdS } from '../ai/budget.js';
import { KL, klikHapus, klikHapusSemua, klikId, klikRapikan, klikRiset, klikTanya } from '../ai/klik.js';
import { aiBusy } from '../ai/status.js';
import { APP_VER, CFG } from '../config.js';
import { on } from '../core/bus.js';
import { $, esc, setHtml } from '../core/dom.js';
import { nf } from '../core/numfmt.js';
import { S } from '../core/state.js';
import { fin } from '../core/util.js';
import { AG, scoreSummary } from '../domain/agentlog.js';

// H.ctx() → { m, st, grade, extra, K } untuk kode yang sedang dibuka; H.buka(id) membuka tab AI klik sebuah kode; H.gambar() menggambar bagian bawah.
let H = { ctx: () => null, buka: () => {}, tab: () => {}, gambar: () => {} };
const draf = {}, jam = (ts) => { if (!fin(ts)) return 'waktu tidak tercatat'; const t = new Date(ts).toISOString(); return dayStr(wibDay(t)) + ', ' + wibTime(t); };
const tombol = (id, txt, kind, off) => `<button type="button" id="${id}" class="btn ai-main"${off ? ' disabled' : ''} title="${esc(aiEstTxt(kind))}">✦ ${txt} <span class="cost">• ${esc(aiEstShort(kind))}</span></button>`;
const ALASAN = 'tanpa sumber, tanpa tanggal, anjuran, target harga, atau hal pribadi';
const biaya = (x) => (fin(x) && x > 0 ? ` • biaya ±${usdS(x)}` : '');

// ---------- tab "AI klik" ----------
function isi(c) {
    const id = klikId(c.m.market, c.st.code), r = KL.items[id] || {}, unit = c.K ? 'koin' : 'saham', kerja = S.busy.klik === id, off = aiBusy() || !S.key, code = esc(c.st.code), umur = fin(r.ts) ? Math.floor((Date.now() - r.ts) / 864e5) : 0;
    let h = `<h3 class="mt16"><span class="ai">✦</span> Riset AI untuk ${code} <span class="chip ai" style="vertical-align:middle">hanya saat diklik</span></h3>
        <p class="sub">Cakupannya sama dengan catatan agen: berita, orang, transaksi orang dalam yang sudah dilaporkan, pemilik, arus dana, rumor, skenario, dan peluang. Bedanya, ini Anda sendiri yang memanggil, untuk ${unit} mana pun, dengan kunci Anda.</p>`;
    if (!S.key) h += keyBox('ai-key6');
    else if (kerja && !S.busy.klikQ) h += waitBox();
    else h += `<div class="row wrapf mt12">${tombol('klik-go', r.report || r.note ? 'Riset ulang ' + code : 'Riset ' + code + ' sekarang', 'klik', off)}<span class="small mute">${esc(aiEstNote('klik'))} • mode ${esc(modeName())} • sisa batas bulan ini ${usdS(aiLeft())} • <button type="button" class="taut" data-set-open>atur</button></span></div>
        <details class="mt8 small mute"><summary>Apa yang terjadi saat tombol ini ditekan</summary><p class="mt4">(1) AI mencari di web, paling banyak ${CFG.KLIK.USES} pencarian, lalu menulis catatan; catatannya langsung disimpan. (2) ${S.noFmt ? 'Model yang sama' : 'Model termurah'} menyalinnya menjadi isian. Kode lalu membuang butir tanpa sumber atau tanpa tanggal, anjuran, target harga, dan hal pribadi. Alamat sumber diambil kode dari hasil pencarian, bukan dari tulisan AI. Yang dikirim: angka ${unit} ini dan pertanyaan Anda, tidak ada data tentang Anda. Zona, skor, dan grafik tidak berubah.</p></details>`;
    h += errBox(r.err);
    if (KL.penuh) h += '<div class="flag a">Browser menolak menyimpan catatan (penyimpanannya penuh atau dimatikan). Catatan di bawah hilang saat tab ini ditutup.</div>';
    if (r.note && !r.report && !kerja) h += `<div class="soft mt12"><p class="b">Catatan riset tersimpan, belum dirapikan${r.cut ? ' (terpotong)' : ''}</p><p class="small ink2 mt4">Ini tulisan AI dari langkah 1. Angka kecil berwarna biru = sumber yang dikutipnya. Merapikan tidak mencari ulang di web.${dibuang(r.buangCatatan, ALASAN)}</p><div class="row wrapf mt8">${S.key ? tombol('klik-rapi', 'Rapikan lagi', 'rapi', off) : ''}<button type="button" id="klik-hapus" class="btn">Hapus catatan ini</button></div></div><div class="mt8">${noteHtml(r.note, r.sources)}</div>`;
    if (r.report) {
        h += `${umur > CFG.KLIK.STALE ? `<div class="flag a mt12">Catatan ini sudah ${nf(umur)} hari. Berita dan rumor di bawah mungkin sudah basi.</div>` : ''}
        <p class="small mute mt12">${esc(jam(r.ts))} • ${esc(r.model || 'model tidak tercatat')} • ${nf(r.searched)} pencarian web${biaya(r.usd)}.${dibuang(r.dibuang + r.buangCatatan, ALASAN)} Model bisa salah membaca sumbernya: buka tautannya sebelum percaya.</p>
        ${reportBody(r.report, { siapa: 'AI', self: !!c.st.self, bn: c.m.bench.name, K: c.K, menilai: 'Angka ini dicatat di browser ini dan nanti dinilai kode terhadap harga yang benar-benar terjadi; rapornya ada di <a href="#sec-klik">bagian AI klik</a>.' })}
        ${r.note ? `<details class="mt12"><summary>Catatan asli sebelum disalin ke isian, dan semua sumbernya</summary><div class="mt8">${noteHtml(r.note, r.sources)}</div>${r.sources.length ? `<p class="small mute mt8">Sumber: ${srcLinks(r.sources, 20)}</p>` : ''}</details>` : ''}
        <div class="row wrapf mt12"><button type="button" id="klik-hapus" class="btn"${kerja ? ' disabled' : ''}>Hapus catatan ini</button><span class="small mute">Hanya tersimpan di browser ini, tidak terlihat orang lain.</span></div>`;
    }
    h += `<hr class="hr"><h3>Tanya apa saja tentang ${code}</h3><label class="mt4"><span class="sr">Pertanyaan</span><input id="klik-q" type="text" maxlength="500" placeholder="${c.K ? 'mis. Apa saingan terberatnya dan kenapa?' : 'mis. Kenapa labanya turun tahun lalu?'}" value="${esc(draf[id] || '')}"></label>
        ${kerja && S.busy.klikQ ? waitBox() : `<div class="row wrapf mt8">${tombol('klik-tanya', 'Tanya', 'tanya', off)}<span class="small mute">${S.key ? `paling banyak ${CFG.KLIK.ASK} pencarian web` : 'pasang kunci dulu di kotak di atas'}</span></div>`}${errBox(r.qErr)}`;
    if (r.q) h += `<div class="soft mt12"><p class="small mute">Pertanyaan: ${esc(r.q.q)}</p><div class="mt4">${r.q.teks.trim() ? noteHtml(r.q.teks, r.q.sources) : '<p>Seluruh jawabannya dibuang saringan isi. Pertanyaan tentang harus beli, jual, atau tahan memang tidak dijawab halaman ini.</p>'}</div><p class="small mute mt8">${esc(jam(r.q.ts))} • ${esc(r.q.model)}${biaya(r.q.usd)}${r.q.cut ? ' • jawaban terpotong' : ''}.${dibuang(r.q.dibuang)} Bisa keliru.${r.q.sources.length ? `<br>Sumber: ${srcLinks(r.q.sources, 8)}` : ''}</p></div>`;
    return h;
}
// aria-live="off": rincian di sekelilingnya aria-live, dan hitungan detik di penanda tunggu tidak perlu dibacakan. Awal dan akhirnya diumumkan lewat #live.
export const klikBlock = () => { const c = H.ctx(); return `<div id="klik" data-raw aria-live="off">${c ? isi(c) : ''}</div>`; };
function gambarTab() {
    const c = H.ctx(); if (!c || !$('klik')) return;
    const f = document.activeElement && $('klik').contains(document.activeElement) ? document.activeElement.id : '';
    setHtml('klik', isi(c));
    if (f && $(f) && document.activeElement !== $(f)) $(f).focus({ preventScroll: true });
}

// ---------- bagian "AI klik" di bawah halaman ----------
export function klikSection(D, K, jumlah, pasar) {
    const unit = K ? 'koin' : 'saham', punya = Object.keys(KL.items).filter((k) => pasar.includes(k.split(':')[0]) && (KL.items[k].report || KL.items[k].note || KL.items[k].q)).sort((a, b) => KL.items[b].ts - KL.items[a].ts);
    const log = KL.log.filter((e) => pasar.includes(e.market)), sum = scoreSummary(log), cap = S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD;
    const baris = [['Yang memanggil', 'Anda, dengan menekan tombol ✦', 'jadwal di GitHub Actions'], ['Kunci API', '<b>dipasang di halaman ini</b>, tinggal di browser Anda', 'secret di GitHub, tidak pernah ada di halaman'], [`Untuk ${unit} mana`, `semua (${nf(jumlah)} di berkas ini), satu per klik`, 'beberapa sekali jalan, dipilih kode'], ['Saat halaman ditutup', 'berhenti', 'tetap jalan'], ['Hasilnya terlihat oleh', 'Anda saja, di browser ini', 'semua pembuka halaman'], ['Yang membayar', `akun Anthropic Anda; halaman berhenti di US$${nf(cap, 2)} sebulan`, 'akun pemilik repositori']];
    return `<h2><span class="hico bg-ai" aria-hidden="true">✦</span> AI klik: riset yang Anda panggil sendiri</h2>
        <p class="sub">Halaman ini punya dua AI yang isinya setara tetapi jalurnya terpisah, termasuk kuncinya.</p>
        <div class="grid2 even mt12">
            <div>${S.key ? `<div class="ai-box"><p class="b ai">Kunci AI klik</p><p class="mt4">${esc(keyTxt())}</p><p class="small mute mt4">Terpakai bulan ini ±${usdS(aiBud.usd)} dari US$${nf(cap, 2)} • mode ${esc(modeName())}</p><div class="row wrapf mt8"><button type="button" class="btn ai-main" data-go-klik>✦ Buka AI klik</button><button type="button" class="btn" data-set-open>Atur kunci, mode, dan batas</button></div></div>` : keyBox('ai-key7')}</div>
            <div style="overflow-x:auto"><table class="plain-table small"><thead><tr><th></th><th>✦ AI klik</th><th>Agen terjadwal</th></tr></thead><tbody>${baris.map((b) => `<tr><th scope="row">${b[0]}</th><td>${b[1]}</td><td>${b[2]}</td></tr>`).join('')}</tbody></table></div>
        </div>
        ${punya.length ? `<h3 class="mt16">Catatan AI klik di browser ini (${nf(punya.length)})</h3><p class="sub">Paling banyak ${CFG.KLIK.MAX} catatan disimpan untuk semua halaman; yang paling lama dilepas lebih dulu.${KL.buang ? ` Sejak halaman ini dibuka ${nf(KL.buang)} catatan lama dilepas.` : ''} Menghapus data browser menghapus semuanya, jadi unduh yang penting.</p>
        <ul class="plain ink2">${punya.map((k) => { const r = KL.items[k]; return `<li><button type="button" class="symb" data-klik-buka="${esc(k)}">${esc(k.split(':')[1])}</button> <span class="mute">${esc(jam(r.ts))}</span> ${r.report ? '' : r.note ? chip('wrn', 'belum dirapikan') : chip('wait', 'tanya jawab')} <span data-raw>${esc(String((r.report && r.report.ringkas) || (r.q && r.q.q) || '').slice(0, 180))}</span></li>`; }).join('')}</ul>
        <div class="row wrapf mt8"><button type="button" class="btn" id="klik-unduh">Unduh semua (JSON)</button><button type="button" class="btn" id="klik-kosong"${S.busy.klik ? ' disabled' : ''}>Hapus semua catatan dan ramalan</button></div>` : ''}
        ${log.length ? `<h3 class="mt16">Rapor ramalan AI klik Anda</h3><p class="sub">Dinilai kode dari harga 13 dan 52 minggu kemudian, saat halaman pasarnya dibuka. Terpisah dari rapor agen.</p>
        <div class="tiles t3 mt8">${tile('Menunggu', nf(sum.open), 'belum jatuh tempo')}${tile('Sudah dinilai', nf(sum.n), sum.n < AG.MIN_N ? `butuh ${AG.MIN_N} sebelum berarti` : 'cukup untuk dibaca')}${tile('Skor Brier', sum.n ? nf(sum.brier, 3) : '–', sum.n ? `patokan 0,25 = selalu menjawab 50% • arah benar ${sum.hit == null ? '–' : share(sum.hit)}` : 'belum ada')}</div>` : ''}`;
}

// ---------- sambungan ----------
function unduh() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ aplikasi: APP_VER, dibuat: new Date().toISOString(), catatan: KL.items, ramalan: KL.log }, null, 1)], { type: 'application/json' }));
    a.download = 'i2-ai-klik-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Dua tahap untuk yang tidak bisa dikembalikan: tekan sekali untuk meminta kepastian, sekali lagi untuk menghapus.
const yakin = (b, f) => { if (b.dataset.yakin) { f(); return; } b.dataset.yakin = '1'; const t = b.textContent; b.textContent = 'Tekan lagi untuk menghapus'; setTimeout(() => { if (b.isConnected) { delete b.dataset.yakin; b.textContent = t; } }, 4000); };
export function wireKlik(h) {
    H = Object.assign(H, h);
    on('render:klik', () => { gambarTab(); H.gambar(); });
    document.addEventListener('input', (e) => { if (e.target && e.target.id === 'klik-q') { const c = H.ctx(); if (c) draf[klikId(c.m.market, c.st.code)] = e.target.value.slice(0, 500); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'klik-q') { e.preventDefault(); const b = $('klik-tanya'); if (b && !b.disabled) b.click(); } });
    document.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b) return;
        const c = H.ctx(), id = c ? klikId(c.m.market, c.st.code) : '';
        if (b.hasAttribute('data-go-klik')) H.tab();
        else if (b.hasAttribute('data-klik-buka')) H.buka(b.getAttribute('data-klik-buka'));
        else if (b.id === 'klik-go' && c) klikRiset(c);
        else if (b.id === 'klik-rapi' && c) klikRapikan(c);
        else if (b.id === 'klik-tanya' && c) { const q = $('klik-q'); if (q && q.value.trim()) klikTanya(c, q.value); else if (q) q.focus(); }
        else if (b.id === 'klik-hapus' && c) yakin(b, () => klikHapus(id));
        else if (b.id === 'klik-kosong') yakin(b, klikHapusSemua);
        else if (b.id === 'klik-unduh') unduh();
    });
}
export const klikGambar = () => { gambarTab(); H.gambar(); };
