import { BACKTEST as B } from '../content/backtest.js';
import { esc, setHtml } from '../core/dom.js';
import { nf, nfS, tgl } from '../core/format.js';
import { clamp } from '../core/util.js';

// ====================================================================
// RAPOR UJI MUNDUR — hasil tools/backtest (dijalankan di luar halaman, disimpan bertanggal di content/backtest.js).
// Halaman tidak menghitung ulang: datanya ±700 koin × 9 tahun, terlalu berat dan tidak perlu diulang tiap dibuka.
// ====================================================================
const CHIP = { 'didukung': 'ok', 'terbantah': 'no', 'belum terbukti': 'wait', 'data kurang': 'wait' }, MARK = { 'didukung': '✓', 'terbantah': '✕', 'belum terbukti': '?', 'data kurang': '?' };
const H_TXT = { 52: '1 tahun', 104: '2 tahun', 156: '3 tahun' }, T_TXT = { mati: 'turun 90% atau lebih', x: 'hasil dibanding Bitcoin' };
const pr = (v, d = 1) => (v == null ? '–' : nf(v * 100, d) + '%'), pp = (v) => (v == null ? '–' : nfS(v * 100, 1) + ' poin'), kali = (v) => (v == null ? '–' : nf(v, 2) + '×');
const pos = (v) => 50 + clamp(v / 0.25, -1, 1) * 50;
// Selang digambar "searah klaim": kanan = mendukung klaim halaman, kiri = berlawanan. Putusannya selalu tertulis di chip, tidak hanya lewat warna.
function ivl(u) {
    if (u.mean == null) return '<span class="mute">–</span>';
    const m = u.mean * u.sign, a = (u.sign > 0 ? u.lo : -u.hi), b = (u.sign > 0 ? u.hi : -u.lo);
    return '<div class="ivl ' + CHIP[u.putusan] + '" role="img" aria-label="rata-rata ' + nfS(m, 3) + ', selang 90% ' + nfS(a, 3) + ' sampai ' + nfS(b, 3) + '"><i style="left:' + nf(pos(a), 1).replace(',', '.') + '%;width:' + nf(pos(b) - pos(a), 1).replace(',', '.') + '%"></i><b style="left:' + nf(pos(m), 1).replace(',', '.') + '%"></b></div>';
}
function groupTable(title, rows, note) {
    if (!rows || !rows.length) return '';
    return '<h4 class="mt12">' + esc(title) + '</h4><div style="overflow-x:auto"><table class="plain-table small mt4"><thead><tr><th scope="col">Kelompok</th><th scope="col" class="r">Koin-tanggal</th><th scope="col" class="r">Turun 90%+</th><th scope="col" class="r">Mengalahkan Bitcoin</th><th scope="col" class="r">Hasil vs sebaya</th><th scope="col" class="r">Lebih baik di</th></tr></thead><tbody>'
        + rows.map((g) => '<tr><th scope="row">' + esc(g.label) + '</th><td class="r num">' + nf(g.n) + '</td><td class="r num">' + pp(g.dMati) + '</td><td class="r num">' + pp(g.dMenang) + '</td><td class="r num">' + kali(g.kali) + '</td><td class="r num">' + nf(g.lebihBaik) + ' dari ' + nf(g.tanggal) + ' tanggal</td></tr>').join('')
        + '</tbody></table></div>' + (note ? '<p class="small mute mt4">' + note + '</p>' : '');
}
export function renderBacktest() {
    const d3 = B.dasar[156], d1 = B.dasar[52], nOk = B.uji.filter((u) => u.putusan === 'didukung').length, bad = B.uji.filter((u) => u.putusan === 'terbantah');
    const claimRow = (u) => '<tr><th scope="row"><span class="b">' + esc(u.label) + '</span><div class="small mute">' + esc(u.bagian) + (u.poin ? ' • ' + nf(u.poin) + ' poin' : '') + '</div></th><td class="small ink2">' + esc(u.klaim) + '<div class="mute">diukur: ' + T_TXT[u.target] + ', ' + H_TXT[u.h] + ' ke depan</div></td><td class="bt-ivl">' + ivl(u) + '<div class="small mute num">' + (u.mean == null ? '' : nfS(u.mean * u.sign, 3) + ' (' + nfS(u.sign > 0 ? u.lo : -u.hi, 3) + ' … ' + nfS(u.sign > 0 ? u.hi : -u.lo, 3) + ')') + '</div></td><td class="r num small" data-th="Arah benar di">' + (u.tanggal ? nf(u.searah) + ' dari ' + nf(u.tanggal) + '<span class="bt-only-m"> tanggal</span>' : '–') + '</td><td class="bt-verdict"><span class="chip ' + CHIP[u.putusan] + '"><span aria-hidden="true">' + MARK[u.putusan] + '</span> ' + esc(u.putusan) + '</span>' + (u.kekuatan ? '<div class="small mute">efek ' + esc(u.kekuatan) + '</div>' : '') + '</td></tr>';
    let h = '<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">'
        + '<div class="tile c-dn"><div class="k">Mengalahkan Bitcoin dalam 3 tahun</div><div class="v num">' + pr(d3.menang) + '</div><div class="s">selang 95% ' + pr(d3.menangLo) + '–' + pr(d3.menangHi) + ' • dalam 1 tahun ' + pr(d1.menang) + '</div></div>'
        + '<div class="tile c-warn"><div class="k">Koin tengah setelah 3 tahun</div><div class="v num">' + kali(d3.medianKali) + '</div><div class="s">hasil Bitcoin. Separuh koin lebih buruk dari ini.</div></div>'
        + '<div class="tile c-dn"><div class="k">Turun 90% atau lebih dalam 3 tahun</div><div class="v num">' + pr(d3.mati) + '</div><div class="s">dalam dolar • selang 95% ' + pr(d3.matiLo) + '–' + pr(d3.matiHi) + '</div></div>'
        + '<div class="tile"><div class="k">Hilang dari bursa dalam 3 tahun</div><div class="v num">' + pr(d3.hilang / (d3.n + d3.hilang)) + '</div><div class="s">' + nf(d3.hilang) + ' dari ' + nf(d3.n + d3.hilang) + ' koin-tanggal; tidak dihitung mati maupun hidup</div></div></div>'
        + '<p class="small ink2 mt8"><b>Ini angka dasarnya</b>, sebelum skor apa pun: dari semua koin yang pernah bisa dibeli di Binance, yang mengalahkan Bitcoin dalam tiga tahun hanya sekitar satu dari ' + nf(Math.round(1 / d3.menang)) + '. Skor yang baik hanya menggeser peluang itu sedikit; ia tidak membaliknya.</p>'
        + '<h3 class="mt16">Klaim halaman ini, diadu dengan sejarah</h3><p class="small mute mt4">' + nf(nOk) + ' dari ' + nf(B.uji.length) + ' klaim didukung' + (bad.length ? '; ' + nf(bad.length) + ' terbantah' : '') + '. Aturan putusannya ditulis sebelum hasilnya dilihat. Garis tengah = tidak ada hubungan; ke kanan = mendukung klaim; ke kiri = berlawanan.</p>'
        + '<div style="overflow-x:auto"><table class="plain-table bt-claims mt8"><thead><tr><th scope="col">Kriteria</th><th scope="col">Klaim yang diuji</th><th scope="col">Hubungan dengan hasil (selang 90%)</th><th scope="col" class="r">Arah benar di</th><th scope="col">Putusan</th></tr></thead><tbody>' + B.uji.map(claimRow).join('') + '</tbody></table></div>';
    if (bad.length) h += '<div class="flag a mt12"><b>Yang terbantah:</b> ' + [...new Set(bad.map((u) => u.label.replace(/ \(.*\)$/, '')))].map(esc).join('; ') + '. Koin yang baru saja mengungguli Bitcoin tidak terus unggul; pada jangka 1–3 tahun arahnya justru cenderung berbalik. Poin kriteria ini sebaiknya tidak dibaca sebagai alasan membeli.</div>';
    const peka = B.uji.filter((u) => u.peka);
    h += '<details class="mt12"><summary>Rincian per kelompok dan uji kepekaan</summary><p class="small mute mt8">Semua angka di bawah adalah <b>selisih terhadap koin lain pada tanggal pembelian yang sama</b>, dirata-rata antar tanggal. Menggabung semua tahun begitu saja menyesatkan: koin muda menumpuk di tahun ketika semua koin sedang naik.</p>'
        + groupTable('Poin umur (3 tahun ke depan)', B.kelompok.umurPts) + groupTable('Kuat atau lemah dibanding Bitcoin (1 tahun ke depan)', B.kelompok.momPts52) + groupTable('Sudah jatuh 90% dari puncak atau belum (3 tahun ke depan)', B.kelompok.jatuhDalam)
        + groupTable('Volume perdagangan harian di Binance (3 tahun ke depan)', B.kelompok.logVol, 'Volume kecil hampir tidak menambah peluang turun 90%, tetapi sangat menambah peluang hilang dari bursa (lihat uji kepekaan).')
        + (peka.length ? '<h4 class="mt12">Uji kepekaan: bila "hilang dari bursa" ikut dihitung gagal</h4><ul class="plain small">' + peka.map((u) => '<li><b>' + esc(u.label) + ':</b> ' + nfS(u.peka.mean * u.sign, 3) + ' (' + nfS(u.sign > 0 ? u.peka.lo : -u.peka.hi, 3) + ' … ' + nfS(u.sign > 0 ? u.peka.hi : -u.peka.lo, 3) + ') → ' + esc(u.peka.putusan) + '</li>').join('') + '</ul>' : '') + '</details>';
    h += '<details class="mt8"><summary>Yang tidak bisa diuji, dan batas uji ini</summary><ul class="plain small ink2 mt8">'
        + '<li><b>Belum diuji:</b> ' + (B.fee ? '' : 'fee dan harga dibanding pendapatan (butuh riwayat DefiLlama), ') + 'pendapatan yang mengalir ke pemegang token, ETF, ketersediaan di pedagang berizin, aktivitas pengembang, porsi suplai beredar, dan unlock. Untuk semua itu tidak ada catatan "keadaannya pada tanggal itu" yang bisa dipakai tanpa mengintip masa depan.</li>'
        + '<li><b>Jangkanya 1–3 tahun</b>, bukan 5–10 tahun. Data tidak cukup panjang untuk menguji jangka yang sebenarnya dituju halaman ini.</li>'
        + '<li><b>Hanya dua sampai tiga putaran pasar</b> (' + esc(B.meta.dataDari.slice(0, 4)) + '–' + esc(B.meta.dataSampai.slice(0, 4)) + '), dan sepanjang masa itu Bitcoin mengungguli hampir semua koin. Hasil bisa lain di masa yang berbeda.</li>'
        + '<li><b>Hanya koin yang pernah ada di Binance.</b> Koin yang mati sebelum sempat terdaftar tidak terlihat, jadi angka kematian di sini masih terlalu rendah.</li>'
        + '<li><b>Umur dihitung sejak terdaftar di Binance</b>, bukan sejak koinnya lahir. Poin umur di uji ini memakai penurunan yang benar-benar sudah dialami; aturan halaman yang memakai tanggal tetap tidak dipakai karena akan mengintip.</li>'
        + '<li><b>Hubungannya kecil.</b> Angka hubungan terbesar di sini sekitar 0,1–0,15: cukup untuk membuang yang buruk, tidak cukup untuk memilih pemenang.</li>'
        + '<li>Selain ' + nf(B.uji.length) + ' klaim yang ditulis di muka, ' + nf(B.dicoba) + ' pasangan ciri × hasil × jangka ikut dihitung dan disimpan di <code>research/backtest-result.json</code>. Makin banyak yang dicoba, makin mudah menemukan pola kebetulan; karena itu hanya klaim yang ditulis di muka yang diberi putusan.</li></ul></details>'
        + '<p class="small mute mt12">Dibuat ' + esc(tgl(Date.parse(B.meta.dibuat))) + ' dari candle mingguan ' + nf(B.meta.koin) + ' koin di arsip publik Binance (' + nf(B.meta.berhenti) + ' di antaranya sudah berhenti diperdagangkan), ' + esc(B.meta.dataDari.slice(0, 4)) + ' sampai ' + esc(tgl(Date.parse(B.meta.dataSampai))) + '. Bisa diulang: <code>node tools/backtest/fetch.mjs</code> lalu <code>node tools/backtest/run.mjs</code>.</p>';
    setHtml('bt', h);
}
