import { $, cssVar, esc, setHtml, setText } from '../core/dom.js';
import { blnTh, nf, nfS, tgl } from '../core/format.js';
import { hashStr } from '../core/rng.js';
import { S } from '../core/state.js';
import { cap1, fin, str } from '../core/util.js';
import { histKs, retMap } from '../domain/relative.js';
import { WEEK } from '../domain/stats.js';
import { labEnd, labForecast, labRho, labScore, labWalk } from '../quantum/lab.js';
import { LAB, QVAR } from '../quantum/params.js';
import { qaoaRun } from '../quantum/qaoa.js';
import { lossBins, mcVar, qaeScaling, qaeVar, varExactBin } from '../quantum/qvar.js';
import { horizonSamples } from '../risk/portfolio.js';
import { plotXY } from './plot.js';
import { riskNow } from './risk.js';
import { rowsNow } from './sections.js';

const pr = (x, d) => (fin(x) ? nf(x * 100, d || 0) + '%' : '–');
const bs = (x) => (fin(x) ? nf(x, 4) : '–');
const msTxt = (x) => (!fin(x) ? '–' : x < 1 ? 'kurang dari 1 milidetik' : x < 1000 ? nf(x, 0) + ' milidetik' : nf(x / 1000, 1) + ' detik');
export function renderLab() {
    if (!$('lab')) return;
    const L = S.lab, kb = histKs('BTC');
    let h = '<div class="flag a" role="note"><b>Baca ini dulu.</b> Ini <b>simulasi</b> algoritma kuantum yang dijalankan prosesor perangkat Anda; bukan komputer kuantum, dan tidak lebih cepat atau lebih akurat daripada hitungan biasa. '
        + 'Tujuannya satu: menguji dengan jujur apakah logika ramalan ini mengalahkan tebakan paling sederhana. Aturan menang-kalahnya ditulis sebelum hasil dilihat. Tidak ada angka di bagian ini yang masuk ke saringan, dua skor, putusan aturan, atau AI.</div>';
    if (L.st === 'run') { setHtml('lab', h + '<div class="waitbox mt12"><span class="dot spin" aria-hidden="true"></span><span class="grow">Lab berjalan: ' + esc(L.prog || '') + '…</span></div>'); return; }
    const stale = L.st === 'done' && L.key !== labKey();
    h += '<div class="row wrapf mt12" style="gap:10px"><button type="button" id="lab-go" class="btn main"' + (kb ? '' : ' disabled') + '>' + (L.st === 'done' ? 'Jalankan ulang lab' : 'Jalankan lab') + '</button><span class="small ink2">'
        + (kb ? (L.st === 'done' ? 'Selesai dalam ' + msTxt(L.ms) + ' di perangkat ini' + (stale ? '. <b>Data harga sudah berubah sejak lab dijalankan</b>; jalankan ulang supaya angkanya cocok.' : '.') : 'Beberapa detik. Semua dihitung di perangkat ini dari riwayat harga yang sudah dimuat; tidak ada data yang dikirim ke mana pun.') : (S.busy.load ? 'Menunggu riwayat harga Bitcoin…' : 'Riwayat harga Bitcoin tidak tersedia.')) + '</span></div>';
    if (L.st === 'err') h += '<div class="err" role="alert">' + esc(L.msg) + '</div>';
    if (L.st !== 'done') {
        h += '<details class="mt12"><summary>Apa yang akan dihitung</summary><ol class="small ink2 mt8" style="padding-left:20px">'
            + '<li><b>Model.</b> Untuk tiap koin: peluang mengalahkan Bitcoin dalam ' + LAB.H + ' minggu, dari selisih imbal hasil mingguan koin dan Bitcoin selama ' + LAB.LOOK + ' minggu terakhir (minimal ' + LAB.MIN + '), diacak ulang per blok ' + LAB.BLOCK + ' minggu sebanyak ' + nf(LAB.NS) + ' kali.</li>'
            + '<li><b>Tiruan kuantum.</b> Sebaran itu dimuat ke ' + LAB.QB + ' qubit ditambah 1 qubit penanda, lalu peluangnya ditaksir dengan estimasi amplitudo (sampai ' + LAB.MS[LAB.MS.length - 1] + ' putaran Grover).</li>'
            + '<li><b>Pembanding.</b> Angka dasar: seberapa sering koin mana pun mengalahkan Bitcoin pada ramalan yang sudah jatuh tempo.</li>'
            + '<li><b>Uji maju.</b> Tiap ' + LAB.STEP + ' minggu sepanjang riwayat, ramalan dibuat hanya dari data sebelum tanggal itu, lalu dinilai ' + LAB.H + ' minggu kemudian dengan skor Brier.</li>'
            + '<li><b>Putusan.</b> Lab menang hanya bila skor Brier-nya lebih baik sedikitnya ' + nf(LAB.MARGIN, 2) + ' dari angka dasar dan lebih baik di kedua paruh masa uji. Selain itu: seri atau kalah.</li>'
            + '<li><b>VaR rencana.</b> Rugi sebulan terburuk 1-dari-20 atas seluruh rencana beli dicari dengan estimasi amplitudo, lalu skala galatnya diadu dengan undian biasa.</li>'
            + '<li><b>Keranjang.</b> QAOA (tiruan) memilih ' + LAB.K + ' dari paling banyak ' + LAB.NQ + ' koin yang lolos saringan, lalu jawabannya dibandingkan dengan hitung-semua.</li></ol></details>';
        setHtml('lab', h); return;
    }
    const sc = L.score, V = { menang: ['k', 'Lab MENANG dari angka dasar pada uji maju.', 'Itu belum berarti bisa diandalkan: jumlah ramalannya sedikit dan saling tumpang-tindih. Perlakukan sebagai satu bahan pertimbangan, bukan penentu.'],
        seri: ['a', 'SERI: lab tidak terbukti lebih baik dari angka dasar.', 'Selisihnya di bawah batas yang ditetapkan di muka, atau tidak bertahan di kedua paruh masa uji. Jangan pakai angka lab untuk memutuskan.'],
        kalah: ['g', 'Lab KALAH dari angka dasar pada uji maju.', 'Menebak dengan angka dasar yang sama untuk semua koin lebih tepat daripada logika ramalan ini. Jangan pakai angka lab untuk memutuskan apa pun.'],
        kurang: ['a', 'Data belum cukup untuk memutuskan.', 'Ramalan yang sudah jatuh tempo kurang dari ' + LAB.MIN_FC + '. Jangan pakai angka lab untuk memutuskan.'] }[sc.k];
    h += '<div class="flag ' + V[0] + ' mt12" role="status"><p class="b" style="font-size:15px">Putusan: ' + V[1] + '</p><p class="mt4">' + V[2] + '</p></div>';
    // 1. uji maju
    const tr = (lbl, p) => '<tr><th scope="row">' + lbl + '</th><td class="r num">' + nf(p.n) + '</td><td class="r num">' + bs(p.b0) + '</td><td class="r num' + (fin(p.b1) && fin(p.b0) ? (p.b1 < p.b0 ? ' up b' : ' dn') : '') + '">' + bs(p.b1) + '</td><td class="r num' + (fin(p.b2) && fin(p.b0) ? (p.b2 < p.b0 ? ' up b' : ' dn') : '') + '">' + bs(p.b2) + '</td></tr>';
    h += '<div class="q4 mt12"><div class="pn"><p class="k">Uji maju: skor Brier (makin kecil makin tepat; menebak 50% untuk semua = 0,2500)</p><div style="overflow-x:auto"><table class="kor mt8"><thead><tr><th scope="col">Masa</th><th scope="col" class="r">Ramalan</th><th scope="col" class="r" title="Tebakan yang sama untuk semua koin: seberapa sering koin mana pun mengalahkan Bitcoin pada ramalan yang sudah jatuh tempo">Angka dasar</th><th scope="col" class="r" title="Peluang dari model, dihitung dengan hitungan biasa (pasti)">Model</th><th scope="col" class="r" title="Peluang yang sama, ditaksir dengan estimasi amplitudo (tiruan kuantum)">Kuantum</th></tr></thead><tbody>'
        + tr('Seluruh masa', sc.all) + tr('Paruh pertama', sc.h1) + tr('Paruh kedua', sc.h2) + '</tbody></table></div>'
        + '<p class="s">Angka dasar = tebakan yang sama untuk semua koin. Model = logika ramalan, dihitung biasa. Kuantum = ramalan yang sama, ditaksir dengan estimasi amplitudo (tiruan). Hijau = lebih tepat dari angka dasar; merah = kalah.</p>'
        + (sc.all.n ? '<p class="s">' + nf(sc.all.n) + ' ramalan pada ' + nf(sc.dates) + ' tanggal' + (sc.from ? ', ' + esc(blnTh(sc.from)) + ' sampai ' + esc(blnTh(sc.to)) : '') + '. Dalam masa itu sebuah koin mengalahkan Bitcoin selama ' + LAB.H + ' minggu pada <b>' + pr(sc.all.win) + '</b> kejadian.</p>'
            + '<p class="s">Kalibrasi model: ' + sc.cal.filter((c) => c.n).map((c) => 'saat berkata rata-rata ' + pr(c.said) + ', yang terjadi ' + pr(c.got) + ' (' + nf(c.n) + ' ramalan)').join('; ') + '.</p>'
            : '<p class="s"><b>Belum ada ramalan yang sudah jatuh tempo.</b> Uji maju butuh koin yang riwayatnya bersama Bitcoin sedikitnya ' + (LAB.MIN + LAB.H) + ' minggu.</p>')
        + '<p class="s mute">Batasan: ramalan dibuat tiap ' + LAB.STEP + ' minggu tetapi dinilai ' + LAB.H + ' minggu kemudian, jadi saling tumpang-tindih dan buktinya lebih tipis daripada jumlahnya. Daftar ini hanya berisi koin yang selamat sampai hari ini, sehingga semua kolom tampak lebih baik daripada kenyataan. Yang diuji ' + LAB.H + ' minggu; untuk 5–10 tahun datanya tidak cukup untuk uji apa pun.</p></div>';
    // 2. apa yang ditambah bagian kuantum
    const f0 = L.today[0] && L.today[0].f;
    h += '<div class="pn"><p class="k">Apa yang ditambah bagian kuantum</p><p class="v">Tidak menambah ketepatan ramalan</p>'
        + '<p class="s">Estimasi amplitudo menaksir angka yang sudah diketahui pasti oleh hitungan biasa. ' + (fin(sc.qd) && fin(sc.md) ? 'Selisih rata-ratanya dari angka pasti itu: <b>' + nf(sc.qd * 100, 2) + ' poin persen</b>; undian biasa dengan jumlah panggilan yang sama (' + (f0 ? nf(f0.queries) : nf(LAB.SHOTS * LAB.MS.reduce((a, m) => a + 2 * m + 1, 0))) + ' per ramalan): ' + nf(sc.md * 100, 2) + ' poin persen.' : 'Selisihnya belum bisa diukur di sini karena belum ada ramalan yang jatuh tempo.') + '</p>'
        + '<p class="s">Itulah keunggulan teorinya: galat lebih kecil untuk jumlah panggilan yang sama. Di sini keunggulan itu tidak berguna, karena menjumlah ' + (1 << LAB.QB) + ' kotak secara langsung selesai seketika dan tanpa galat.</p>'
        + '<p class="s mute">Sirkuitnya ' + (LAB.QB + 1) + ' qubit dengan sampai ' + LAB.MS[LAB.MS.length - 1] + ' putaran Grover. Di perangkat kuantum sungguhan, derau pada sirkuit sedalam itu bisa menghapus keunggulan tadi; angka di sini adalah tiruan tanpa derau.</p></div></div>';
    // 3. angka per koin (dilipat bila lab tidak menang, supaya tidak dijadikan pegangan)
    h += '<details class="mt12"' + (sc.k === 'menang' ? ' open' : '') + '><summary>Angka per koin: peluang model bahwa koin mengalahkan Bitcoin dalam ' + LAB.H + ' minggu' + (sc.k === 'menang' ? '' : ' (hanya untuk belajar)') + '</summary>'
        + '<p class="small ink2 mt8">Dihitung sampai minggu yang sudah tutup, ' + esc(tgl(L.end * WEEK)) + '. Angka dasar dari uji maju: <b>' + pr(L.base) + '</b> untuk koin mana pun.' + (sc.k === 'menang' ? '' : ' Pada uji maju, angka dasar itu lebih tepat daripada kolom-kolom di bawah.') + '</p>'
        + '<div style="overflow-x:auto"><table class="kor mt8"><thead><tr><th scope="col">Koin</th><th scope="col" class="r">Model (hitungan biasa)</th><th scope="col" class="r">Estimasi amplitudo</th><th scope="col" class="r">± galat baku</th><th scope="col" class="r">Undian biasa</th><th scope="col" class="r">Minggu data</th></tr></thead><tbody>'
        + L.today.map((x) => '<tr><th scope="row">' + esc(x.sym) + ' <span class="mute small">' + esc(x.name) + '</span></th><td class="r num b">' + pr(x.f.exact, 1) + '</td><td class="r num">' + pr(x.f.qae, 1) + '</td><td class="r num mute">' + nf(x.f.se * 100, 1) + '</td><td class="r num mute">' + pr(x.f.mc, 1) + '</td><td class="r num mute">' + nf(x.f.n) + '</td></tr>').join('')
        + '</tbody></table></div>' + (L.today.length ? '' : '<p class="small mute mt8">Belum ada koin dengan riwayat bersama Bitcoin sedikitnya ' + LAB.MIN + ' minggu.</p>') + '</details>';
    // 4. keranjang
    const b = L.bk;
    h += '<div class="pn mt12"><p class="b">Keranjang: memilih ' + LAB.K + ' koin dengan QAOA (tiruan) <span class="chip wait" style="vertical-align:middle">soal memilih, bukan meramal</span></p>';
    if (b.none) h += '<p class="small ink2 mt8">Butuh sedikitnya ' + (LAB.K + 2) + ' koin yang lolos saringan dengan riwayat ' + LAB.MIN + ' minggu; sekarang ada ' + nf(b.n) + '.</p>';
    else h += '<p class="small ink2 mt8">Soalnya: dari ' + b.cand.length + ' koin teratas yang lolos saringan (' + esc(b.cand.join(', ')) + '), pilih ' + LAB.K + ' yang skor i2-nya tinggi tetapi paling tidak saling mengikuti (korelasi imbal hasil mingguan, ' + LAB.CW + ' minggu). Ada ' + nf(b.q.nFeas) + ' susunan.</p>'
        + '<div class="q4 mt8"><div class="tile"><div class="k">Hitung-semua (jawaban pasti)</div><div class="v num">' + esc(b.exact.join(' • ')) + '</div><div class="s">' + esc(cap1(msTxt(b.q.msExact))) + '. Korelasi rata-rata antar keempatnya ' + nfS(b.rhoExact, 2) + ' (seluruh kandidat: ' + nfS(b.rhoAll, 2) + ').</div></div>'
        + '<div class="tile"><div class="k">QAOA tiruan: ' + b.q.n + ' qubit, ' + b.q.p + ' lapis, ' + nf(b.q.shots) + ' pengukuran</div><div class="v num">' + esc(b.got.join(' • ')) + '</div><div class="s">' + (b.q.same ? '<b class="up">Sama dengan jawaban pasti.</b>' : '<b class="dn">Berbeda:</b> peringkat ke-' + nf(b.q.rank) + ' dari ' + nf(b.q.nFeas) + ' susunan.') + ' ' + esc(cap1(msTxt(b.q.msQ))) + ' untuk ' + nf(b.q.evals) + ' kali menjalankan sirkuit. Peluang satu pengukuran jatuh di sepersepuluh susunan terbaik: ' + pr(b.q.pTop) + ' (memilih acak: ' + pr(b.q.uTop) + '); tepat di jawaban terbaik: ' + pr(b.q.pOpt, 1) + ' (acak: ' + pr(b.q.pUniform, 1) + ').</div></div></div>'
        + '<p class="small mute mt8">QAOA adalah pencari hampiran: ia menggeser peluang ke susunan yang bagus, tidak menjamin yang terbaik. Hitungan biasa menemukan jawaban pasti lebih cepat. QAOA baru menarik bila pilihannya ratusan koin, dan untuk ukuran itu belum ada bukti perangkat kuantum mengalahkan hitungan biasa. Keranjang ini tidak mengubah "Rencana beli"; skor i2 yang dipakai tetap pilihan rancangan yang belum diuji balik.</p>';
    h += '</div>';
    // 5. VaR portofolio
    const Q = L.qv;
    h += '<div class="pn mt12"><p class="b">Rugi sebulan terburuk 1-dari-20 atas seluruh rencana, dicari dengan estimasi amplitudo (tiruan) <span class="chip wait" style="vertical-align:middle">soal mengukur ekor, bukan meramal arah</span></p>';
    if (!Q) h += '<p class="small ink2 mt8">Butuh rencana beli yang riwayat bersamanya cukup (lihat Meja risiko). Isi keranjang atau porsi inti dulu, lalu jalankan ulang lab.</p>';
    else {
        const steeper = fin(Q.sc.slopeQ) && fin(Q.sc.slopeM) && Q.sc.slopeQ < Q.sc.slopeM - 0.15, same = Q.q.k === Q.kx, off = Math.abs(Q.q.k - Q.kx), mOff = Math.abs(Q.mc.k - Q.kx), rp_ = (x) => (Q.money ? ' <span class="small ink2">Rp' + nf(x * Q.money.spent / 1e6, 1) + ' jt</span>' : '');
        h += '<p class="small ink2 mt8">Soalnya: sebaran imbal hasil ' + QVAR.H + ' minggu rencana Anda (' + esc(Q.pos.map((x) => x.sym).join(', ')) + '; ' + nf(QVAR.NS) + ' jalur acak-ulang tanpa arah) dimuat ke ' + (1 << LAB.QB) + ' kotak. Dicari batas rugi yang hanya dilampaui ' + pr(QVAR.ALPHA) + ' kejadian (VaR ' + pr(1 - QVAR.ALPHA) + '). Estimasi amplitudo menaksir "peluang rugi melebihi x"; batasnya dicari dengan membagi dua.</p>'
            + '<div class="tiles mt8" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">'
            + '<div class="tile"><div class="k">Hitungan biasa (jawaban pasti)</div><div class="v num">−' + pr(Q.exact, 1) + rp_(Q.exact) + '</div><div class="s">Menjumlah ' + (1 << LAB.QB) + ' kotak: seketika, tanpa galat. Lebar satu kotak ' + nf(Q.w * 100, 1) + ' poin persen.</div></div>'
            + '<div class="tile"><div class="k">Estimasi amplitudo: ' + (LAB.QB + 1) + ' qubit, ' + nf(Q.q.steps) + ' langkah bagi dua</div><div class="v num">−' + pr(Q.q.var, 1) + rp_(Q.q.var) + '</div><div class="s">' + (same ? '<b class="up">Sama dengan jawaban pasti.</b>' : '<b class="dn">Meleset ' + nf(off) + ' kotak.</b>') + ' ' + nf(Q.q.queries) + ' panggilan, ' + esc(msTxt(Q.msQ)) + '.</div></div>'
            + '<div class="tile"><div class="k">Undian biasa, jumlah panggilan sama</div><div class="v num">−' + pr(Q.mc.var, 1) + rp_(Q.mc.var) + '</div><div class="s">' + (mOff ? 'Meleset ' + nf(mOff) + ' kotak.' : 'Juga sama dengan jawaban pasti.') + ' Satu kali undi; hasilnya berubah-ubah tiap benih.</div></div></div>'
            + '<p class="b small mt12">Yang sebenarnya dijanjikan teori: galat turun lebih cepat</p><p class="small ink2 mt4">Galat taksiran "peluang rugi melebihi batas" (akar rata-rata kuadrat dari ' + QVAR.REPS + ' ulangan, ' + QVAR.SC_SHOTS + ' tembakan per putaran) terhadap jumlah panggilan. Kedua sumbu logaritmik: garis yang lebih curam = galat turun lebih cepat.</p>'
            + '<div class="row wrapf mt8" style="gap:12px"><span class="lg"><i class="dot" style="background:var(--s1)"></i>estimasi amplitudo (kemiringan ' + nfS(Q.sc.slopeQ, 2) + '; teori −1)</span><span class="lg"><i class="dot" style="background:var(--s2)"></i>undian biasa (kemiringan ' + nfS(Q.sc.slopeM, 2) + '; teori −0,5)</span></div>'
            + '<div class="chart-box mt8"><canvas id="qv-chart" class="chart" role="img" aria-label="Galat taksiran terhadap jumlah panggilan untuk estimasi amplitudo dan undian biasa; angkanya ada di tabel di bawah"></canvas><div class="tip" aria-hidden="true"></div></div>'
            + '<p class="small mute mt4">Sumbu mendatar: jumlah panggilan. Sumbu tegak: galat dalam poin persen.</p>'
            + '<details class="mt8"><summary>Angka grafik dalam tabel</summary><div style="overflow-x:auto"><table class="plain-table small mt8"><thead><tr><th scope="col" class="r">Panggilan</th><th scope="col" class="r">Putaran Grover terdalam</th><th scope="col" class="r">Galat estimasi amplitudo</th><th scope="col" class="r">Galat undian biasa</th><th scope="col" class="r">Undian biasa menurut rumus</th></tr></thead><tbody>'
            + Q.sc.rows.map((r) => '<tr><td class="r num">' + nf(r.queries) + '</td><td class="r num">' + nf(r.depth) + '</td><td class="r num">' + nf(r.qae * 100, 3) + '</td><td class="r num">' + nf(r.mc * 100, 3) + '</td><td class="r num mute">' + nf(r.mcTheory * 100, 3) + '</td></tr>').join('') + '</tbody></table></div></details>'
            + '<p class="small mute mt8"><b>Bacaan jujurnya:</b> ' + (steeper ? 'pada tiruan tanpa derau ini, galat estimasi amplitudo memang turun lebih curam (' + nfS(Q.sc.slopeQ, 2) + ' lawan ' + nfS(Q.sc.slopeM, 2) + '), walau belum securam teorinya karena tembakan per putaran terbatas.' : 'pada percobaan ini galat estimasi amplitudo <b>tidak</b> terlihat turun lebih curam (' + nfS(Q.sc.slopeQ, 2) + ' lawan ' + nfS(Q.sc.slopeM, 2) + '); janji teorinya tidak muncul pada ukuran sekecil ini.') + ' Apa pun hasilnya, itu belum keunggulan nyata: (1) jawaban pastinya di sini gratis; (2) memuat sebaran ke qubit sungguhan butuh sirkuit yang mahal; (3) perangkat hari ini terlalu berderau untuk ' + nf(LAB.MS[LAB.MS.length - 1]) + ' putaran Grover berturut-turut. Bagian ini mengajarkan cara kerjanya dan <b>tidak mengubah</b> angka di Meja risiko.</p>';
    }
    h += '</div>';
    setHtml('lab', h); drawLab();
}
// ====================================================================
// LAB KUANTUM — pengendali dan tampilan. Jalan hanya saat tombolnya ditekan; hasilnya tidak disimpan dan tidak masuk skor.
// ====================================================================
const labKey = () => { const kb = histKs('BTC'); return kb ? S.coins.map((c) => { const ks = histKs(c.sym); return ks ? c.sym + ks.length : ''; }).join('') + ':' + labEnd(kb, Date.now()) : ''; };
// Kandidat keranjang: koin yang lolos saringan (tanpa Bitcoin, karena Bitcoin patokannya), riwayat ≥ 104 minggu, urut menurut skor i2
function labBasket(now, end) {
    const cands = rowsNow(now).filter((x) => x.A.status === 'lolos' && x.c.sym !== 'BTC' && histKs(x.c.sym) && histKs(x.c.sym).length >= LAB.MIN), keep = [], rho = [];
    for (let i = 0; i < cands.length && keep.length < LAB.NQ; i++) {
        const ks = histKs(cands[i].c.sym), row = keep.map((k) => labRho(histKs(k.c.sym), ks, end));
        if (row.some((v) => v == null)) continue;                         // korelasi yang tidak bisa dihitung tidak ditebak: koinnya dilewati
        rho.forEach((r, j) => r.push(row[j])); rho.push(row.concat([0])); keep.push(cands[i]);
    }
    if (keep.length < LAB.K + 2) return { none: true, n: keep.length };
    const q = qaoaRun(keep.map((x) => (x.A.surv.got + x.A.up.got) / 100), rho, LAB.K), nm = (a) => a.map((i) => keep[i].c.sym);
    const avg = (a) => { let s = 0, n = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { s += rho[a[i]][a[j]]; n++; } return n ? s / n : null; };
    return { q, cand: keep.map((x) => x.c.sym), exact: nm(q.exact), got: nm(q.got), rhoExact: avg(q.exact), rhoAll: avg(keep.map((_, i) => i)) };
}
// VaR sebulan atas rencana beli: sebaran rugi → 64 kotak → estimasi amplitudo + bagi dua; diadu dengan hitungan pasti dan undian biasa
function labQvar(now) {
    const K = riskNow(now); if (!K || K.st !== 'ok') return null;
    const w = K.pos.map((x) => x.w), seed = hashStr('qvar:' + K.key), smp = horizonSamples(K.PR.R, w, QVAR.H, QVAR.NS, seed), bins = lossBins(smp, LAB.QB), kx = varExactBin(bins, QVAR.ALPHA);
    const t0 = performance.now(), q = qaeVar(bins, QVAR.ALPHA, seed, QVAR.SHOTS, LAB.MS), msQ = performance.now() - t0, mc = mcVar(bins, QVAR.ALPHA, q.queries, (seed ^ 0x9E3779B9) >>> 0);
    return { exact: bins.edge(kx), kx, w: bins.w, q, mc, sc: qaeScaling(bins, kx, seed, QVAR.SC_SHOTS, QVAR.REPS), msQ, pos: K.pos, n: K.PR.n, money: K.money };
}
export function drawLab() {
    const cv = $('qv-chart'), V = S.lab && S.lab.qv; if (!cv || !V) return;
    const rows = V.sc.rows, pp = (v) => nf(v * 100, v < 0.001 ? 3 : v < 0.01 ? 2 : 1);
    plotXY(cv, { H: 250, xs: rows.map((r) => r.queries), logX: true, logY: true, padL: 52, padR: 134, yFmt: pp,
        series: [{ name: 'Undian biasa', color: cssVar('--s2'), ys: rows.map((r) => r.mc), points: true }, { name: 'Estimasi amplitudo', color: cssVar('--s1'), ys: rows.map((r) => r.qae), points: true }],
        xTicks: rows.filter((_, i) => i % 2 === 0).map((r) => ({ x: r.queries, text: nf(r.queries) })),
        tip: (i) => '<b>' + nf(rows[i].queries) + ' panggilan</b> (sampai ' + nf(rows[i].depth) + ' putaran Grover)<br>estimasi amplitudo: galat <span class="num">' + pp(rows[i].qae) + '</span> poin persen<br>undian biasa: galat <span class="num">' + pp(rows[i].mc) + '</span> poin persen' });
}
export async function labRun() {
    if (S.lab.st === 'run') return;
    const kb = histKs('BTC');
    if (!kb) { S.lab = { st: 'err', msg: 'Riwayat harga Bitcoin belum tersedia, jadi lab belum bisa dijalankan.' }; renderLab(); return; }
    const now = Date.now(), t0 = performance.now(), end = labEnd(kb, now), hist = {}, pause = () => new Promise((r) => setTimeout(r, 0));
    S.coins.forEach((c) => { const ks = histKs(c.sym); if (ks) hist[c.sym] = ks; });
    S.lab = { st: 'run', prog: 'menyiapkan data' }; renderLab(); setText('live', 'Lab kuantum sedang berjalan.');
    try {
        await new Promise((r) => setTimeout(r, 40));                       // beri waktu layar menggambar tanda "sedang berjalan"
        const rows = await labWalk(hist, kb, end, (i, n) => { S.lab.prog = 'uji maju: tanggal ' + i + ' dari ' + n; renderLab(); return pause(); });
        const tWalk = performance.now() - t0, rb = retMap(kb);
        S.lab.prog = 'ramalan hari ini dan keranjang'; renderLab(); await pause();
        const today = S.coins.filter((c) => c.sym !== 'BTC' && hist[c.sym]).map((c) => ({ sym: c.sym, name: c.name, f: labForecast(c.sym, retMap(hist[c.sym]), rb, end) })).filter((x) => x.f).sort((a, b) => b.f.exact - a.f.exact);
        const bk = labBasket(now, end);
        S.lab.prog = 'VaR portofolio'; renderLab(); await pause();
        const qv = labQvar(now);
        S.lab = { st: 'done', key: labKey(), end, qv, n: Object.keys(hist).length, score: labScore(rows), base: rows.length >= LAB.BASE_MIN ? rows.reduce((s, r) => s + r.y, 0) / rows.length : null, today, bk, ms: performance.now() - t0, msWalk: tWalk };
        setText('live', 'Lab kuantum selesai.');
    } catch (e) { S.lab = { st: 'err', msg: 'Lab berhenti karena galat hitung: ' + str(e && e.message, 120) }; }
    renderLab();
}
