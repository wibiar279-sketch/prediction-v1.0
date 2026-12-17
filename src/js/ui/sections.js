import { aiBud, aiEstNote, aiEstShort, aiEstTxt, usdS } from '../ai/budget.js';
import { aiBusy, aiState } from '../ai/status.js';
import { CFG } from '../config.js';
import { BASE, CFX_ASOF, ETF_ASOF } from '../content/coins.js';
import { GLOS, SOURCES } from '../content/glossary.js';
import { $, esc, setHtml, setText } from '../core/dom.js';
import { big, nf, rp, tgl } from '../core/format.js';
import { S, coinOf, dataOf, fxRate } from '../core/state.js';
import { LS, lsGet } from '../core/storage.js';
import { cap1, fin } from '../core/util.js';
import { fcStats } from '../domain/scorecard.js';
import { assess, planCalc } from '../domain/scoring.js';
import { errBox, keyBox, link, meter, noteHtml, waitBox } from './components.js';
import { renderArus, renderKor } from './correlation.js';
import { modeName, renderDetail, segBtn } from './detail.js';
import { renderLab } from './lab.js';
import { drawMap } from './map.js';
import { renderAiChip, renderMarket, renderPicks, renderStat } from './market.js';
import { pcSync } from './prochart.js';
import { renderRisk } from './risk.js';
import { renderTable } from './table.js';

export function renderCand() {
    const x = S.cand, btn = $('cand-go'), lbl = S.busy.cand ? 'AI sedang mencari…' : '✦ Cari kandidat <span class="cost">• ' + esc(aiEstShort('kandidat')) + '</span>';
    btn.disabled = aiBusy() || !S.key; if (btn.__h !== lbl) { btn.innerHTML = lbl; btn.__h = lbl; }
    if (S.busy.cand) { setHtml('cand', waitBox()); return; }
    if (!x) { setHtml('cand', S.key ? '' : keyBox('ai-key4')); return; }
    if (x.err && !x.list) { setHtml('cand', errBox(x.err) + (x.note1 ? '<details class="mt8"><summary>Catatan AI yang sempat ditulis (belum dirapikan)</summary><div class="mt8">' + noteHtml(x.note1, x.sources) + '</div></details>' : '')); return; }
    if (!x.list) { setHtml('cand', ''); return; }
    setHtml('cand', (x.list.length ? x.list.map((k, i) => '<div class="soft mt8"><div class="row between wrapf"><div style="font-size:17px;font-weight:700">' + esc(k.sym) + ' <span class="mute" style="font-size:13px;font-weight:500">' + esc(k.name) + '</span></div><button type="button" class="btn" data-cand="' + i + '">Tambahkan ke daftar untuk disaring</button></div><p class="mt4"><b>Alasan:</b> ' + esc(k.why) + '</p><p class="mt4"><b>Risiko:</b> ' + esc(k.risk) + '</p><p class="small mt4">' + (k.src.length ? 'Sumber: ' + k.src.map((u) => link(u)).join(', ') + (k.cek ? '' : ' <span class="warn">(muncul di pencarian AI tetapi tidak dikutip langsung: periksa sendiri)</span>') : '<span class="warn">AI tidak menunjuk sumber: anggap ini rumor.</span>') + '</p></div>').join('') : '<p class="mute">AI tidak menemukan kandidat yang memenuhi syarat. Itu jawaban yang sah.</p>')
        + (x.note ? '<p class="small ink2 mt8">Catatan AI: ' + esc(x.note) + '</p>' : '') + '<p class="small mute mt8">' + esc(x.model || '') + ' • ' + tgl(x.ts) + ' • ' + nf(x.searched || 0) + ' pencarian web' + (fin(x.usd) && x.usd > 0 ? ' • ±' + usdS(x.usd) : '') + '. Usulan AI bisa keliru dan bukan anjuran beli.</p>');
}
// Warna ruas mengikuti PERAN, bukan urutan: Bitcoin, Ethereum, lalu satelit (satu warna; namanya ada di tabel). Ruas dipisah celah 2px.
const planCol = (r) => (r.sym === 'BTC' ? 'var(--s1)' : r.sym === 'ETH' ? 'var(--s2)' : 'var(--s3)');
// Pembagian porsi kripto sebagai satu batang bersusun: panjang ruas = porsi tiap koin
function allocBar(rows, total) {
    return '<div class="alloc" role="img" aria-label="Pembagian porsi kripto per koin; rinciannya di tabel di bawah">' + rows.map((x) => { const f = total ? x.tot / total : 0; return f > 0 ? '<i style="width:' + (f * 100).toFixed(2) + '%;background:' + planCol(x) + '" title="' + esc(x.sym) + ' ' + nf(f * 100, 0) + '%"></i>' : ''; }).join('') + '</div>'
        + '<div class="row between small mute mt4"><span>Porsi kripto: <b class="t-ink">' + esc(big(total, 'Rp')) + '</b></span><span class="row wrapf" style="gap:10px"><span class="lg"><i style="background:var(--s1);height:9px"></i>Bitcoin</span><span class="lg"><i style="background:var(--s2);height:9px"></i>Ethereum</span><span class="lg"><i style="background:var(--s3);height:9px"></i>satelit</span></span></div>';
}
export function renderPlan(now) {
    renderRisk(now);                                                   // meja risiko membaca rencana yang sama, jadi selalu ikut digambar ulang
    const p = S.cfg.plan, ids = [['pl-dana', 'dana'], ['pl-kripto', 'kripto'], ['pl-inti', 'inti'], ['pl-bulan', 'bulan']];
    ids.forEach((x) => { const el = $(x[0]); if (el && document.activeElement !== el) el.value = p[x[1]] ? String(p[x[1]]) : ''; });
    const sat = S.bkt.filter((s) => coinOf(s)), R = planCalc(p, sat);
    setText('pl-bkt', sat.length ? 'Keranjang: ' + sat.join(', ') : 'Keranjang masih kosong. Buka sebuah koin lalu tekan "Masukkan ke keranjang".');
    if (!(R.dana > 0)) { setHtml('plan', '<p class="mute">Isi dana investasi untuk melihat hitungannya. Angka ini hanya dipakai di browser Anda dan tidak dikirim ke mana pun, termasuk ke AI.</p>'); return; }
    const bad = sat.filter((s) => assess(coinOf(s), dataOf(s, now)).status === 'gugur'), spent = R.kr - R.unspent;
    setHtml('plan', allocBar(R.rows, spent) + '<div><div class="mt8" style="overflow-x:auto"><table class="plain-table"><thead><tr><th scope="col">Koin</th><th scope="col">Peran</th><th scope="col" class="r">Porsi</th><th scope="col" class="r">Jumlah seluruhnya</th><th scope="col" class="r">Per bulan selama ' + R.bulan + ' bulan</th></tr></thead><tbody>'
        + R.rows.map((r) => '<tr><td class="b"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + planCol(r) + ';margin-right:7px"></span>' + esc(r.sym) + '</td><td>' + (r.inti ? 'inti' : 'satelit') + '</td><td class="r num">' + nf(spent ? r.tot / spent * 100 : 0, 0) + '%</td><td class="r num">' + rp(r.tot) + '</td><td class="r num">' + rp(r.bulan) + '</td></tr>').join('')
        + '<tr><td class="b" colspan="2">Seluruh porsi kripto</td><td class="r num b">100%</td><td class="r num b">' + rp(spent) + '</td><td class="r num b">' + rp(spent / R.bulan) + '</td></tr></tbody></table></div></div>'
        + R.warn.map((w) => '<div class="flag a">' + esc(w) + '</div>').join('') + (bad.length ? '<div class="flag g">Di keranjang ada koin yang gugur saringan: ' + esc(bad.join(', ')) + '.</div>' : '')
        + '<ul class="plain small ink2 mt12"><li>Bawaan porsi kripto 3%: BlackRock menganjurkan 1–2%, Morgan Stanley sampai 4% untuk yang agresif. Patokan kasar regulator Inggris (FCA) untuk semua investasi berisiko tinggi: paling banyak 10% dari uang Anda.</li><li>Inti dibagi ' + CFG.PLAN.btc + '% Bitcoin dan ' + (100 - CFG.PLAN.btc) + '% Ethereum; sisanya dibagi rata ke koin di keranjang, paling banyak ' + CFG.PLAN.satMaks + '% dari seluruh dana per koin.</li><li>Beli hanya lewat pedagang berizin OJK. Pajak penghasilan final saat menjual 0,21% di dalam negeri, 1% di platform luar negeri (PMK 50/2025).</li><li>Aturan jual yang disarankan (pendapat, bukan hasil uji): jual 20–25% tiap kali harga naik 3×, 5×, dan 10× dari harga beli rata-rata; jual semua bila syarat gugur terpenuhi; tata ulang porsi setahun sekali.</li></ul>');
}
function renderFc() {
    const st = fcStats(), qs = ['Naik dalam 12 bulan', 'Mengalahkan Bitcoin dalam 12 bulan', 'Masih di 100 besar setelah 3 tahun'];
    if (!S.fc.length) { setHtml('fc', '<p class="mute">Belum ada ramalan. Ramalan pertama tersimpan saat Anda menjalankan riset AI pada sebuah koin, dan dinilai 12 bulan kemudian.</p>'); return; }
    const res = (r) => r == null ? '<span class="mute">menunggu</span>' : r ? 'ya' : 'tidak';
    setHtml('fc', '<div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + st.map((s, i) => '<div class="tile"><div class="k">' + qs[i] + '</div><div class="v num">' + (s.n ? nf(s.brier, 3) : '–') + '</div><div class="s">' + s.n + ' dinilai' + (s.n ? ' • ' + (s.brier < 0.25 ? 'lebih baik dari menebak' : 'tidak lebih baik dari menebak') : '') + '</div></div>').join('') + '</div>'
        + '<p class="small mute mt4">Angka = skor Brier (0 sempurna; 0,25 setara menebak 50%). Baru berarti setelah ±25 ramalan dinilai.</p>'
        + '<div style="overflow-x:auto" class="mt8"><table class="plain-table"><thead><tr><th scope="col">Tanggal</th><th scope="col">Koin</th><th scope="col" class="r">Naik</th><th scope="col" class="r">Kalahkan BTC</th><th scope="col" class="r">100 besar</th><th scope="col">Dinilai</th><th scope="col">Hasil</th></tr></thead><tbody>'
        + S.fc.slice(-12).reverse().map((f) => '<tr><td>' + tgl(f.ts) + '</td><td class="b">' + esc(f.sym) + '</td><td class="r num">' + nf(f.p[0]) + '%</td><td class="r num">' + nf(f.p[1]) + '%</td><td class="r num">' + nf(f.p[2]) + '%</td><td>' + tgl(f.ts + CFG.FC_DUE) + '</td><td>' + res(f.res[0]) + ' / ' + res(f.res[1]) + ' / ' + res(f.res[2]) + '</td></tr>').join('') + '</tbody></table></div>');
}
export function renderSettings() {
    const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    const cur = S.cfg.model || CFG.AI_MODEL, md = CFG.AI_MODES.filter((m) => m[0] === cur)[0], st = aiState(), cap = S.cfg.cap >= 0 ? S.cfg.cap : CFG.BUDGET_USD, tr = S.aiTestRes;
    set('ai-model', cur); set('ai-cap', String(S.cfg.cap)); set('fx-man', S.cfg.fx > 0 ? String(S.cfg.fx) : '');
    setText('ai-note', (st === 'belum' ? 'Kunci belum dipasang.' : 'Kunci terpasang' + (lsGet(LS.key, '') ? ' dan tersimpan di browser ini' : ' untuk tab ini saja') + (st === 'siap' ? '; sudah pernah berhasil dipakai.' : st === 'tolak' ? '; DITOLAK Anthropic pada percobaan terakhir.' : '; belum pernah dicoba. Tekan "Tes sambungan".')));
    setHtml('ai-bud', '<div class="row between small"><span class="b">Terpakai bulan ini</span><span class="num">±' + usdS(aiBud.usd) + ' dari US$' + nf(cap, 2) + ' • ' + nf(aiBud.calls) + ' panggilan</span></div>' + meter(cap > 0 ? aiBud.usd / cap : 1, aiBud.usd >= cap ? 'bg-dn' : aiBud.usd >= cap * 0.8 ? 'bg-warn' : 'bg-ai'));
    setHtml('ai-mode', CFG.AI_MODES.map((m) => segBtn('data-m', m[0], m[1], cur === m[0])).join(''));
    setText('ai-mode-note', md ? md[2] + '.' : 'Model lain: ' + cur + '. Taksiran biaya hanya tersedia untuk keluarga model yang tarifnya dikenal halaman ini.');
    if ($('ai-test')) { $('ai-test').disabled = !!S.busy.test; $('ai-test').textContent = S.busy.test ? 'Menghubungi Anthropic…' : 'Tes sambungan (gratis)'; }
    setHtml('ai-test-res', !tr ? '' : tr.ok ? '<div class="flag k">✓ ' + esc(tr.t) + '</div>' : errBox(tr.x));
    const est = [['Riset satu koin (2 langkah, ' + CFG.AI_SEARCH_USES + ' pencarian web)', 'riset'], ['Komentar AI (tanpa web)', 'komentar'], ['Tanya bebas (2 pencarian web)', 'tanya'], ['Cari kandidat (2 langkah)', 'kandidat'], ['Rapikan lagi (langkah 2 saja)', 'rapi']];
    setHtml('ai-costs', '<p class="small b ink2">Taksiran biaya per tombol dengan mode ' + esc(md ? md[1] : cur) + '</p><table class="plain-table small"><tbody>' + est.map((e) => '<tr><td>' + e[0] + '<div class="mute">' + esc(aiEstNote(e[1])) + '</div></td><td class="r num b">' + esc(aiEstShort(e[1])) + '</td></tr>').join('') + '</tbody></table>'
        + '<p class="small mute mt8">"Taksiran" = hitungan dari tarif resmi dan satu pengalaman nyata (riset v2.3 ±US$0,25). Begitu Anda memanggil AI, angkanya diganti rata-rata panggilan Anda sendiri. Angka pasti selalu di Claude Console. Yang dikirim ke AI: angka pasar koin dan catatan tesisnya; jumlah dana Anda tidak dikirim. Tidak ada pengulangan berbayar otomatis.</p>');
    const nm = { pasar: 'Data pasar', riwayat: 'Riwayat harga', emas: 'Emas (PAXG)', spot: 'Emas dan perak sekarang', fed: 'Suku bunga The Fed', fee: 'Fee dan pendapatan', stablecoin: 'Stablecoin', tvl: 'Nilai terkunci (TVL)', kas: 'Kas perusahaan', kurs: 'Kurs rupiah' };
    setHtml('src-stat', Object.keys(nm).map((k) => { const q = S.src[k]; return '<span class="' + (!q ? 'mute' : q.st === 'ok' ? 'up' : q.st === 'gagal' ? 'dn' : 'mute') + '">' + (!q ? '○' : q.st === 'ok' ? '✓' : q.st === 'gagal' ? '✕' : '…') + '</span> ' + nm[k] + ': ' + esc(!q ? 'belum dimuat' : q.st === 'muat' ? 'sedang dimuat' : (q.st === 'gagal' ? 'gagal, ' : '') + q.note); }).join('<br>') + '<br><span class="mute">○ Antrean beli–jual (Binance): dimuat per koin saat tab "Dukungan dana" dibuka.</span>' + (fxRate() ? '<br><span class="mute">Kurs yang dipakai: ' + rp(fxRate()) + ' per US$' + (S.cfg.fx > 0 ? ' (isian Anda)' : '') + '.</span>' : ''));
    renderAiChip();
}
// Kartu "Mulai dari sini": tampil sampai pengguna menutupnya
export function renderStart() {
    const el = $('mulai'); if (!el) return;
    el.hidden = !!S.cfg.seen; if (S.cfg.seen) return;
    setHtml('mulai', '<div class="row between wrapf"><div><h2>Mulai dari sini</h2><p class="sub">Tiga langkah. Dua yang pertama gratis dan tidak butuh AI.</p></div><button type="button" id="mulai-tutup" class="btn">Mengerti, sembunyikan</button></div><div class="steps3">'
        + '<div><p class="b"><span class="n bg-up">1</span>Lihat yang lolos saringan</p><p class="small ink2 mt4">"Kandidat teratas" dan "Daftar pantau" sudah membuang koin bertanda bahaya dan memberi dua skor: <b class="up">hijau = daya tahan</b>, <b class="info">biru = ruang naik</b>, plus hasilnya dibanding Bitcoin. Skor tinggi bukan anjuran beli.</p></div>'
        + '<div><p class="b"><span class="n bg-info">2</span>Buka satu koin</p><p class="small ink2 mt4">Baca "Putusan aturan" dan jawab pertanyaan utamanya: <b>ada alasan memegang koin ini lebih dari Bitcoin?</b> Lalu tab Analisa, Skor, dan Dukungan dana. Semuanya dari data publik dan aturan tetap; tidak ada AI di sini.</p></div>'
        + '<div><p class="b"><span class="n bg-ai">3</span>Opsional: riset dengan AI</p><p class="small ink2 mt4">Butuh kunci Claude API milik Anda. ' + esc(cap1(aiEstTxt('riset'))) + ' per riset dengan mode ' + esc(modeName()) + '. AI tidak pernah jalan tanpa Anda menekan tombol ungu bertanda ✦.</p><button type="button" data-set-open class="btn mt8">Atur AI</button></div></div>');
}
export function renderStatic() {
    setHtml('base', BASE.map((x) => '<li>' + esc(x) + '</li>').join(''));
    setHtml('glos', GLOS.map((g) => '<p class="mt4"><b>' + esc(g[0]) + '.</b> ' + esc(g[1]) + '</p>').join(''));
    setHtml('how', '<p><b>1. Saringan.</b> Sebuah koin gugur bila: umurnya di bawah ' + CFG.MIN_AGE_Y + ' tahun; koin yang beredar di bawah ' + (CFG.MIN_FLOAT * 100) + '%; volume sehari di bawah US$1 juta; unlock 12 bulan di atas ' + CFG.MAX_UNLOCK + '% dari suplai beredar; atau tidak tersedia di pedagang berizin OJK. Yang lain berupa peringatan.</p>'
        + '<p class="mt8"><b>2. Daya tahan (maksimum 50).</b> Umur dan penurunan yang sudah dilewati (10), likuiditas dan peringkat (10), fee yang dibayar pengguna dan arahnya (15), aktivitas pengembang (5), ETF spot di AS (5), tersedia di pedagang berizin OJK (5).</p>'
        + '<p class="mt8"><b>3. Ruang naik (maksimum 50).</b> Pendapatan mengalir ke pemegang token (15), harga dibanding pendapatan (10), stablecoin di jaringannya bertambah (10), lebih kuat dari Bitcoin 6 dan 12 bulan (5), nilai pasar masih kecil (5), sebagian besar koin sudah beredar (5).</p>'
        + '<p class="mt8"><b>Yang perlu diingat.</b> Kriteria yang datanya tidak tersedia tidak dinilai, bukan dianggap nol; karena itu angka pembaginya bisa berbeda antarkoin. Semua bobot dan ambang adalah pilihan rancangan dari riset, belum diuji balik. "Bukti kuat/sedang/lemah" menyatakan seberapa kuat bukti ilmiah bahwa ukuran itu berguna, bukan seberapa bagus koinnya. Skor tinggi bukan anjuran beli.</p>'
        + '<p class="mt8"><b>Putusan dan tab Analisa.</b> Putusan memakai garis 25 poin yang sama dengan Peta koin: di atas 25 untuk keduanya = "bertahan dan masih punya ruang"; hanya daya tahan = "tahan banting, ruang sempit"; hanya ruang naik = "ruang lebar, rawan mati"; di bawah keduanya = "lemah". Yang menguatkan = kriteria bernilai 60% ke atas; yang melemahkan = 40% ke bawah. Semuanya disusun dari aturan tetap. Komentar AI di tab itu tidak memakai pencarian web, hanya boleh setuju atau lebih hati-hati, poin yang tidak merujuk data yang dikirim dibuang, dan angka di kalimatnya yang tidak ada di data ditandai.</p>'
        + '<p class="mt8"><b>Riset AI.</b> Dua langkah: AI mencari di web dan menulis catatan teks biasa, lalu model termurah menyalinnya menjadi isian. Alamat sumber tiap fakta diambil kode dari daftar hasil pencarian menurut nomor yang ditunjuk AI, jadi AI tidak bisa mengarang alamat; fakta tanpa nomor sumber dipindah ke "tidak terverifikasi". Isi halaman yang dikutip tetap bisa salah dibaca AI: buka sumbernya.</p>'
        + '<p class="mt8"><b>Kaitan dengan Bitcoin (i2).</b> Tiap koin diukur terhadap Bitcoin: beta dan korelasi dari imbal hasil mingguan, hasil memegangnya dibanding memegang Bitcoin 1, 3, dan 5 tahun, dan geraknya saat Bitcoin jatuh. Ini ditampilkan sebagai putusan tersendiri ("unggul / campur / kalah dari BTC") dan TIDAK mengubah dua skor di atas.</p>'
        + '<p class="mt8"><b>Korelasi.</b> Dihitung dari imbal hasil log mingguan, bukan tingkat harga; jendela 52 dan 156 minggu; selang 95% dengan transformasi Fisher z; koreksi uji-banyak Benjamini–Hochberg. Di bawah 52 pasang tidak ada angka. Korelasi bukan sebab-akibat.</p>'
        + '<p class="mt8"><b>Makro, emas, dan dana besar.</b> Suku bunga The Fed (NY Fed), emas (PAXG di Binance dan gold-api.com), stablecoin dan TVL (DefiLlama), kas perusahaan (CoinGecko), dan catatan bertanggal arus ETF adalah alat baca; tidak ada yang masuk skor. Fakta makro dari AI hanya ditampilkan, tidak pernah dipakai menghitung.</p>'
        + '<p class="mt8"><b>Yang sengaja tidak dipakai untuk menilai.</b> Indeks takut–serakah, bulan sejak halving, RSI, tekanan beli–jual bulanan, berita harian, dan uji balik satu tahun: semuanya alat jangka pendek atau buktinya terlalu tipis untuk pegangan 5–10 tahun. Rata-rata bergerak di grafik multi-rentang hanya alat baca; tidak masuk skor.</p>'
        + '<p class="mt8"><b>Grafik mingguan (tab Kaitan BTC).</b> Garis harga memakai penutupan mingguan Binance. Panel bawah: dibanding Bitcoin, korelasi bergulir 52 minggu, atau jarak dari puncak. Tombol USD/IDR hanya mengubah tampilan harga; ambang saringan dan keterangan di tiap kriteria tetap dalam dolar AS karena sumber datanya dolar.</p>'
        + '<p class="mt8"><b>Grafik multi-rentang dan kerucut ramalan.</b> Candle 1 detik sampai 1 minggu dari Binance, diperbarui lewat WebSocket (atau ditanya ulang berkala bila WebSocket diblokir). Kerucut = simulasi historis tersaring: imbal hasil masa lalu dibakukan dengan gejolak EWMA (λ 0,94), diacak ulang, lalu diskalakan ke gejolak hari ini; arahnya dinolkan. Tiap kali dimuat, kerucut diuji maju pada masa lalu rentang itu: berapa persen hasil nyata jatuh di dalam pita 90% dan 50%, dibanding pita "gejolak tetap". Bila uji itu gagal, halaman menulisnya. Kerucut tidak masuk skor.</p>'
        + '<p class="mt8"><b>Rantai nilai (tab "Kenapa naik?").</b> Dua skor menjumlah kriteria; nilai token bekerja seperti perkalian. Karena itu tiap koin juga dibaca sebagai rantai sebab-akibat: ada yang membayar → pemakaian bertambah → bayaran sampai ke pemegang token → tidak habis oleh koin baru → harga belum membayar semuanya. Untuk koin jenis uang: dipegang luas dan teruji waktu → ada jalur pembeli resmi → jumlahnya terbatas → tidak kalah dari Bitcoin. Putusan mengikuti mata rantai terlemah, dan data yang kosong tidak dianggap tersambung. Ini menjawab lewat jalan apa nilainya bisa naik, bukan ramalan harga; ambangnya pilihan rancangan dan belum diuji balik.</p>'
        + '<p class="mt8"><b>Meja risiko.</b> Rencana beli dihitung sebagai satu portofolio dari imbal hasil mingguan: sumbangan risiko tiap koin (Euler), beta dan porsi gerak yang dijelaskan Bitcoin, VaR dan CVaR dari sejarah, penurunan terdalam, uji tekanan pada enam krisis nyata dan tiga guncangan Bitcoin andaian, serta kipas tiga tahun dari acak-ulang blok empat minggu dengan arah dinolkan. Sejarah kripto pendek dan hanya berisi koin yang selamat, jadi angkanya cenderung terlalu optimistis.</p>'
        + '<p class="mt8"><b>Lab kuantum.</b> Simulasi algoritma kuantum di prosesor biasa: estimasi amplitudo untuk peluang sebuah koin mengalahkan Bitcoin dalam 52 minggu dan untuk VaR sebulan seluruh rencana (dicari dengan membagi dua, lalu skala galatnya diadu dengan undian biasa), serta QAOA untuk memilih keranjang. Logika ramalannya diadu dengan tebakan angka dasar lewat uji maju, dengan aturan menang-kalah yang ditulis sebelum hasil dilihat. Simulasi ini tidak lebih cepat dan tidak lebih akurat daripada hitungan biasa, dan tidak ada angkanya yang masuk saringan, skor, putusan, atau AI.</p>'
        + '<p class="mt8"><b>Kecepatan dan simpanan.</b> Riwayat harga dan data pasar disimpan di browser ini. Dibuka lagi dalam 30 menit: tampil tanpa menghubungi jaringan. Sampai 7 hari: tampil dulu dari simpanan dengan keterangan umurnya, lalu diperbarui. Riwayat harga diperbarui dengan 12 candle mingguan terakhir per koin dan disambung hanya bila candle yang sudah tutup sama persis dengan simpanan; bila tidak, riwayat penuh diambil ulang. Tombol muat ulang selalu mengambil semuanya dari awal.</p>');
    setHtml('src', '<ul class="plain">' + SOURCES.map((s) => '<li>' + link(s[1], s[0]) + '</li>').join('') + '</ul>'
        + '<p class="mt8"><b>Batasan yang harus Anda tahu:</b></p><ul class="plain"><li>Halaman ini tidak memuat skrip, gaya, atau huruf dari luar. Ia hanya menghubungi sumber data yang tercantum di Pengaturan (tombol roda gigi di kanan atas) dan, saat Anda menekan tombolnya, API Claude; alamat lain diblokir oleh aturan keamanan halaman.</li><li>Tidak ada metode yang terbukti menemukan pemenang besar sebelum naik. Bukti ilmiah yang ada berlaku untuk hitungan minggu sampai bulan, bukan 5–10 tahun.</li><li>Jadwal unlock, ketersediaan di pedagang Indonesia, dan pembagian pendapatan ke pemegang token tidak punya sumber gratis yang bisa dibaca browser: itu isian Anda atau usulan AI yang harus diperiksa.</li><li>Isian awal "pendapatan mengalir ke pemegang token" dan tahun mulai tiap koin berasal dari pengetahuan umum penyusun, belum diverifikasi ulang.</li><li>Status ETF per ' + ETF_ASOF + ' dan indeks CFX10 per ' + CFX_ASOF + ' dari riset 3 Des 2026; bisa sudah berubah.</li><li>Pencocokan nama ke DefiLlama bisa meleset; bila fee sebuah koin terlihat janggal, anggap tidak tersedia.</li><li>Riwayat harga hanya dari Binance. Koin yang baru masuk Binance terlihat lebih muda dari umur sebenarnya, kecuali tahun mulainya dicatat.</li><li>Ancaman komputer kuantum terhadap tanda tangan digital relevan untuk rentang 5–10 tahun (IOSCO menilai masuk akal muncul 2030–2035) dan belum masuk skor.</li></ul>');
}
export const rowsNow = (now) => S.coins.map((c) => ({ c, A: assess(c, dataOf(c.sym, now)) })).sort((a, b) => b.A.ord - a.A.ord);
export let lastRows = [];
// daftar-daftar yang bergantung pada skor: ringkasan pasar, kandidat teratas, peta, tabel
export function renderLists() {
    const now = Date.now(); lastRows = rowsNow(now);
    renderMarket(now, lastRows); renderPicks(now, lastRows); drawMap(lastRows); renderTable(now, lastRows); renderArus(); renderKor();
}
export function renderAll(force) {
    document.body.setAttribute('data-theme', S.cfg.theme);
    renderStat(); renderStart(); renderLists(); renderDetail(force); renderPlan(Date.now()); renderFc(); renderSettings(); renderCand(); renderLab(); pcSync();
}
