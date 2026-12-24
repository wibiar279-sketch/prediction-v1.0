import { CFG, DAY, YEAR } from '../config.js';
import { ACCR_TXT, CFX_ASOF, ETF_ASOF } from '../content/coins.js';
import { big, nf, pct, tgl } from '../core/format.js';
import { clamp, fin, low, str } from '../core/util.js';
import { BACKTEST } from '../content/backtest.js';

// ====================================================================
// PENILAIAN — semua fungsi di berkas ini murni (tidak membaca keadaan halaman), supaya bisa diuji.
// ====================================================================
// Ringkasan riwayat harga dari candle mingguan: umur data, puncak, penurunan terdalam yang pernah dilewati, hasil 6/12/36 bulan
export function histOf(ks) {
    if (!ks || !ks.length) return { none: true };
    let ath = 0, athT = 0, peak = 0, maxDD = 0;
    ks.forEach((k) => { if (k.h > ath) { ath = k.h; athT = k.t; } if (k.c > peak) peak = k.c; const dd = k.c / peak - 1; if (dd < maxDD) maxDD = dd; });
    const n = ks.length, last = ks[n - 1], ret = (w) => n > w ? last.c / ks[n - 1 - w].c - 1 : null;
    return { first: ks[0].t, last: last.t, px: last.c, ath, athT, dd: last.c / ath - 1, maxDD, r26: ret(26), r52: ret(52), r156: ret(156), n, ks: ks.map((k) => [k.t, k.c]) };
}
// Catatan sejarah: dari penutupan mingguan [[t, penutupan], …], berapa minggu yang sudah lewat berada sedalam `dd` atau lebih dalam, dan kapan yang terdalam.
//  Minggu berjalan tidak dihitung. null bila riwayatnya kurang dari setahun.
export function ddPast(ks, dd) {
    if (!Array.isArray(ks) || ks.length < 53 || !fin(dd)) return null;
    const s = ddSeries(ks.map((k) => k[1])).slice(0, -1), lo = s.reduce((a, v, i) => (v < s[a] ? i : a), 0);
    return { n: s.length, m: s.filter((v) => v <= dd).length, from: ks[0][0], min: s[lo], minT: ks[lo][0] };
}
export function ddSeries(a) { let pk = 0; return a.map((v) => { if (v > pk) pk = v; return pk ? v / pk - 1 : 0; }); }
// Harga penutupan mingguan terdekat sebelum atau pada waktu t (untuk menilai ramalan)
export function pxAt(hist, t) {
    if (!hist || !hist.ks) return null;
    let v = null;
    for (let i = 0; i < hist.ks.length; i++) { if (hist.ks[i][0] <= t) v = hist.ks[i][1]; else break; }
    return v;
}
// Jumlah fee (atau pendapatan) sebuah koin dari daftar DefiLlama. Jaringan dicocokkan ke baris jaringannya; aplikasi ke nama atau induknya.
function llamaHit(list, c) {
    // Nama dibandingkan tanpa spasi dan tanda baca: "Ondo Finance" = "ondo-finance", "OP Mainnet" = "op mainnet".
    const nz = (s) => low(s).replace(/^parent#/, '').replace(/[^a-z0-9]/g, ''), al = (c.ll || []).map(nz).filter(Boolean);
    if (!al.length || !Array.isArray(list) || !list.length) return null;
    const isChain = (p) => low(p.protocolType) === 'chain' || low(p.category) === 'chain';
    const hitName = (p) => al.indexOf(nz(p.name)) >= 0 || al.indexOf(nz(p.displayName)) >= 0 || al.indexOf(nz(p.slug)) >= 0;
    const hitPar = (p) => !!p.parentProtocol && al.indexOf(nz(p.parentProtocol)) >= 0;
    let hit = c.type === 'rantai' ? list.filter((p) => p && isChain(p) && hitName(p)) : [];
    if (!hit.length) hit = list.filter((p) => p && (hitName(p) || hitPar(p)));
    // Bila baris induk (mis. "Hyperliquid") dan anak-anaknya ("Hyperliquid Perps", …) sama-sama ada, pakai anak-anaknya saja: induk = jumlah anak.
    const pars = {}; hit.forEach((p) => { const s = nz(p.parentProtocol); if (s) pars[s] = true; });
    return hit.filter((p) => p.parentProtocol || !(pars[nz(p.slug)] || pars[nz(p.name)]) || isChain(p));
}
export function llamaSum(list, c) {
    const hit = llamaHit(list, c);
    if (!hit || !hit.length) return null;
    let d30 = 0, y1 = 0, has30 = false, has1y = false;
    hit.forEach((p) => { if (fin(p.total30d) && p.total30d >= 0) { d30 += p.total30d; has30 = true; } if (fin(p.total1y) && p.total1y >= 0) { y1 += p.total1y; has1y = true; } });
    if (!has30 && !has1y) return null;
    return { d30: has30 ? d30 : null, y1: has1y ? y1 : d30 * 12, est: !has1y, n: hit.length, names: hit.slice(0, 4).map((p) => str(p.displayName || p.name, 40)) };
}
// Arah suplai stablecoin: sekarang, dibanding 30 hari lalu, dan dibanding setahun lalu
export function stabTrend(s) {
    const last = s[s.length - 1], at = (ms) => { let v = null; for (let i = 0; i < s.length; i++) { if (s[i].t <= last.t - ms) v = s[i].v; else break; } return v; };
    const y = at(365 * DAY), m = at(30 * DAY);
    return { now: last.v, yoy: y ? last.v / y - 1 : null, m30: m ? last.v / m - 1 : null, t: last.t };
}
export const histStale = (h, now) => !!(h && h.last && now - h.last > 16 * DAY);          // candle mingguan terakhir seharusnya paling lama ±1 minggu lalu
export const floatOf = (mk) => { if (!mk || !mk.circ) return null; const d = mk.max || mk.total; return d ? clamp(mk.circ / d, 0, 1) : null; };
export const ddOf = (d) => d.mk && d.mk.price && d.mk.ath ? Math.min(0, d.mk.price / d.mk.ath - 1) : d.hist && fin(d.hist.dd) ? d.hist.dd : null;
// Umur koin: awal riwayat harga di Binance, atau tahun mulai diperdagangkan (catatan penyusun) bila itu lebih awal
function ageOf(c, hist, now) {
    const a = hist && hist.first ? hist.first : null, b = c.since ? Date.UTC(Math.floor(c.since), Math.round((c.since % 1) * 12), 1) : null;      // since boleh berpecahan: 2024.9 = sekitar November 2024
    const start = a && b ? Math.min(a, b) : a || b;
    if (!start) return { y: null, bear: false, note: '' };
    const bear = start < CFG.BEAR_BEFORE || !!(hist && fin(hist.maxDD) && hist.maxDD <= CFG.BEAR_DD);
    return { y: (now - start) / YEAR, start, bear, curated: !a || (b && b < a - 200 * DAY), maxDD: hist && fin(hist.maxDD) ? hist.maxDD : null };
}
const effEtf = (c, m) => (m && typeof m.etf === 'boolean' ? m.etf : typeof c.etf === 'boolean' ? c.etf : null);
const effAccr = (c, m) => (m && fin(m.accr) ? clamp(Math.round(m.accr), 0, 3) : fin(c.accr) ? c.accr : null);
// Kriteria "belum jatuh 90%" hanya punya dua tingkat (seperti yang diuji). Di dekat batasnya, gerak harga sehari bisa membalik 15 poin: itu ditulis, bukan disembunyikan.
const nearDD = (dd) => { const g = Math.abs(dd - CFG.DEEP_DD); return g <= CFG.DD_NEAR ? '; hanya ' + nf(g * 100, g < 0.001 ? 2 : 1) + ' poin persen dari batas ' + Math.round(-CFG.DEEP_DD * 100) + '%, jadi ' + (dd <= CFG.DEEP_DD ? '0' : '15') + ' poin ini bisa berbalik dalam sehari' : ''; };
const step = (v, table, fb) => { for (let i = 0; i < table.length; i++) { if (v >= table[i][0]) return table[i][1]; } return fb; };

// Hasil 6 dan 12 bulan dibanding Bitcoin: w = berapa dari dua jangka itu koin ini unggul. Sejak v2.3 ini keterangan, bukan poin
// (uji mundur membantah bahwa yang baru unggul akan terus unggul); rantai nilai koin jenis uang masih memakainya sebagai keadaan sekarang.
export function momOf(c, d) {
    const h = d.hist && !d.hist.none && !d.hist.err ? d.hist : null, b = d.btc && !d.btc.none && !d.btc.err ? d.btc : null;
    if (c.sym === 'BTC' || !h || !b || histStale(h, d.now) || histStale(b, d.now) || !fin(h.r26) || !fin(h.r52) || !fin(b.r26) || !fin(b.r52)) return null;
    return { w: (h.r26 > b.r26 ? 1 : 0) + (h.r52 > b.r52 ? 1 : 0), val: '6 bulan ' + pct(h.r26, 0) + ' (BTC ' + pct(b.r26, 0) + '); 12 bulan ' + pct(h.r52, 0) + ' (BTC ' + pct(b.r52, 0) + ')' };
}
// SARINGAN. lv 'g' = menggugurkan; 'a' = peringatan (tidak menggugurkan, tetapi harus dibaca).
function flagsOf(c, d) {
    const F = [], g = (t) => F.push({ lv: 'g', t }), a = (t) => F.push({ lv: 'a', t }), m = d.man || {};
    const age = ageOf(c, d.hist, d.now), fl = floatOf(d.mk), dd = ddOf(d);
    if (age.y == null) a('Umur koin tidak diketahui (riwayat harga tidak tersedia).');
    else if (age.y < CFG.MIN_AGE_Y) g('Umurnya baru ' + nf(age.y, 1) + ' tahun. Koin di bawah ' + CFG.MIN_AGE_Y + ' tahun belum pernah diuji satu masa pasar turun penuh.');
    else if (age.y < CFG.YOUNG_Y && !age.bear) a('Masih muda (' + nf(age.y, 1) + ' tahun) dan belum pernah melewati penurunan 70% atau lebih lalu bertahan.');
    if (fl != null && fl < CFG.MIN_FLOAT) g('Baru ' + nf(fl * 100, 0) + '% koin yang beredar. Sisanya masih akan dilepas ke pasar dan menekan harga.');
    if (d.mk && d.mk.vol != null && d.mk.vol < CFG.MIN_VOL) g('Volume perdagangan sehari hanya ' + big(d.mk.vol) + ': terlalu sepi, sulit dijual saat perlu.');
    if (fin(m.unlock) && m.unlock > CFG.MAX_UNLOCK) g('Dalam 12 bulan ke depan ' + nf(m.unlock, 0) + '% dari suplai beredar akan dilepas (di atas batas ' + CFG.MAX_UNLOCK + '%).');
    else if (!fin(m.unlock) && !(fl != null && fl >= CFG.FULL_FLOAT)) a('Jadwal pelepasan token terkunci (unlock) belum diperiksa. Tidak ada sumber gratisnya: minta AI mencarinya, lalu isi angkanya di bawah.');
    if (m.pakd === 'tidak') g('Tidak tersedia di pedagang berizin OJK (menurut isian Anda).');
    else if (m.pakd !== 'ada') a('Belum dicek apakah tersedia di pedagang berizin OJK (Indodax, Tokocrypto, Pintu, Reku, dan lainnya).' + (c.cfx ? ' Koin ini masuk indeks CFX10 per ' + CFX_ASOF + ', jadi kemungkinan besar tersedia.' : ''));
    if (c.type !== 'uang' && d.fees && d.fees.none) a('Data fee tidak ditemukan di DefiLlama. Bisa karena belum ada pemakaian berbayar, bisa karena namanya tidak cocok.');
    else if (c.type !== 'uang' && d.fees && fin(d.fees.f1y) && d.fees.f1y <= 0) a('Fee 12 bulan terakhir nol: belum ada yang membayar untuk memakainya.');
    if (dd != null && dd <= CFG.DEEP_DD) a('Harga ' + pct(dd, 0) + ' dari puncaknya. Koin yang jatuh sedalam ini jarang kembali: 83% koin yang memuncak Januari 2018 masih turun lebih dari 90% tiga tahun kemudian (Messari).');
    if (d.hist && d.hist.none) a('Tidak diperdagangkan di Binance, jadi riwayat harga panjangnya tidak tersedia di halaman ini.');
    if (histStale(d.hist, d.now)) a('Riwayat harga dari Binance berhenti di ' + tgl(d.hist.last) + '. Hitungan yang memakai riwayat harga (hasil 6 dan 12 bulan) sudah basi.');
    if (!d.mk) a('Data pasar (harga, nilai pasar, suplai) tidak tersedia saat ini.');
    return F;
}
// DAYA TAHAN (maks 50) dan RUANG NAIK (maks 50). pts null = datanya tidak tersedia → tidak dihitung, bukan dianggap nol.
function scoreOf(c, d) {
    const m = d.man || {}, mk = d.mk, fe = d.fees && !d.fees.none ? d.fees : null, age = ageOf(c, d.hist, d.now), fl = floatOf(mk);
    const it = (k, label, max, pts, val, ev, why) => ({ k, label, max, pts: pts == null ? null : clamp(pts, 0, max), val, ev, why: ((why || '') + btNote(k)).trim() });
    // Kriteria yang terbantah uji mundur: datanya tetap ditampilkan (supaya terlihat), tetapi tidak diberi poin (max 0, tidak masuk pembagi).
    const info = (k, label, val) => Object.assign(it(k, label, 0, null, val, 'lemah', 'Dicabut dari skor di v2.3; ditampilkan sebagai keterangan saja.'), { info: true });
    const surv = [], up = [];
    // 1. umur dan penurunan yang sudah dilewati
    surv.push(age.y == null ? it('umur', 'Umur dan penurunan yang sudah dilewati', 10, null, 'tidak tersedia', 'sedang', '')
        : it('umur', 'Umur dan penurunan yang sudah dilewati', 10, step(age.y, [[8, 6], [5, 5], [3, 3], [2, 2]], 0) + (age.bear ? 4 : 0),
            '±' + nf(age.y, 1) + ' tahun' + (age.curated ? ' (tahun mulai dari catatan penyusun)' : '') + '; ' + (age.bear ? 'sudah melewati masa pasar turun' + (age.maxDD != null && age.maxDD <= CFG.BEAR_DD ? ' (pernah ' + pct(age.maxDD, 0) + ' lalu bertahan)' : '') : 'belum melewati masa pasar turun penuh'), 'sedang',
            'Separuh koin 100 besar yang mati, mati dalam ±2 tahun 4 bulan. Yang sudah bertahan lama lebih mungkin tetap ada.'));
    // 2. likuiditas dan peringkat
    surv.push(!mk || !mk.rank || !mk.vol ? it('likuid', 'Likuiditas dan peringkat', 10, null, 'tidak tersedia', 'sedang', '')
        : it('likuid', 'Likuiditas dan peringkat', 10, step(-mk.rank, [[-10, 5], [-30, 4], [-60, 3], [-100, 2]], 1) + step(mk.vol, [[5e8, 5], [1e8, 4], [2e7, 3], [5e6, 2], [1e6, 1]], 0),
            'peringkat ' + nf(mk.rank) + '; volume sehari ' + big(mk.vol), 'sedang', 'Koin yang sepi mudah dihapus bursa. Ambang "mati" di riset CryptoRank: volume di bawah US$10 ribu sehari.'));
    // 3. pemakaian berbayar
    if (!fe || !fin(fe.f1y)) surv.push(it('fee', 'Ada yang membayar untuk memakainya (fee)', 15, null, c.type === 'uang' && !fe ? 'tidak dinilai untuk alat bayar tanpa data fee' : 'tidak tersedia', 'sedang', ''));
    else {
        const ratio = !fe.fEst && fe.f1y > 0 && fin(fe.f30) ? fe.f30 * 12 / fe.f1y : null;
        // Besaran (0–8) dan arah (0–7). Sejak v2.3.2 poin arah paling banyak sebesar poin besaran: fee yang naik dari hampir nol
        // belum berarti ada yang membayar. Sebelumnya fee US$6 ribu setahun yang sedang naik mendapat 8 dari 15.
        const lv = step(fe.f1y, [[3e8, 8], [1e8, 6], [3e7, 4], [5e6, 2], [1, 1]], 0), trRaw = ratio == null ? 0 : step(ratio, [[1, 7], [0.7, 5], [0.4, 3]], 1), tr = Math.min(trRaw, lv);
        surv.push(it('fee', 'Ada yang membayar untuk memakainya (fee)', fe.fEst ? 8 : 15, lv + tr,
            'fee 12 bulan ' + big(fe.f1y) + (fe.fEst ? ' (taksiran dari 30 hari terakhir)' : '') + (ratio == null ? '' : '; laju 30 hari terakhir ' + (ratio >= 1 ? 'di atas' : 'di bawah') + ' rata-rata setahun (' + nf(ratio * 100, 0) + '%)')
            + (tr < trRaw ? '; arah hanya dihitung ' + tr + ' dari ' + trRaw + ' poin karena feenya masih kecil' : ''), 'sedang',
            'Pemakaian berbayar yang bertahan adalah ciri yang paling membedakan pemenang dari yang mati (analisis riset). Poin = besaran fee (sampai 8) + arahnya (sampai 7, tidak boleh melebihi poin besaran).'));
    }
    // 4. pengembang (atas klik)
    const gh = d.gh;
    surv.push(!gh || gh.err || !fin(gh.n) ? it('dev', 'Pengembang masih aktif', 5, null, !c.gh ? 'tidak ada repositori utama yang dicatat' : gh && gh.err ? 'gagal dicek: ' + gh.err : 'belum dicek (tombol di bawah)', 'lemah', '')
        : it('dev', 'Pengembang masih aktif', 5, step(gh.n, [[100, 5], [30, 4], [10, 2], [1, 1]], 0), (gh.n >= 100 ? '100 atau lebih' : nf(gh.n)) + ' perubahan kode dalam 90 hari di ' + c.gh, 'lemah', 'Bukti lemah: satu repositori tidak mewakili seluruh proyek.'));
    // 5. akses resmi
    const etf = effEtf(c, m);
    surv.push(it('etf', 'Punya ETF spot di AS', 5, etf == null ? null : etf ? 5 : 0, etf == null ? 'belum diketahui' : (etf ? 'ya' : 'tidak') + (typeof m.etf === 'boolean' ? ' (isian Anda)' : ' (riset, per ' + ETF_ASOF + ')'), 'sedang', 'ETF memudahkan lembaga membeli dan membuat koin lebih sulit dihapus. Tidak menjamin harga naik.'));
    surv.push(it('pakd', 'Tersedia di pedagang berizin OJK', 5, m.pakd === 'ada' ? 5 : m.pakd === 'tidak' ? 0 : null, m.pakd === 'ada' ? 'ya (isian Anda)' : m.pakd === 'tidak' ? 'tidak (isian Anda)' : 'belum dicek', 'sedang', 'Yang tidak bisa dibeli secara resmi di Indonesia tidak layak jadi pegangan 10 tahun.'));
    // --- ruang naik ---
    const ac = effAccr(c, m);
    up.push(c.type === 'uang' ? it('accr', 'Pendapatan mengalir ke pemegang token', 15, null, 'tidak berlaku untuk alat bayar (nilainya dari kelangkaan dan pemakaian)', 'sedang', '')
        : it('accr', 'Pendapatan mengalir ke pemegang token', 15, ac == null ? null : ac * 5, ac == null ? 'belum diisi' : ACCR_TXT[ac] + (fin(m.accr) ? ' (isian Anda)' : ' (catatan awal penyusun, belum diverifikasi)'), 'sedang', 'Jaringan bisa ramai tetapi tokennya tidak ikut naik bila pendapatannya tidak sampai ke pemegang.'));
    const revZero = !!(fe && fin(fe.r1y) && fe.r1y <= 0 && !fe.rEst), rev = fe && fin(fe.r1y) && fe.r1y > 0 ? fe.r1y : null, base = rev || (!revZero && fe && fin(fe.f1y) && fe.f1y > 0 ? fe.f1y : null), ps = mk && mk.cap && base ? mk.cap / base : null;
    if (c.type !== 'uang' && revZero) up.push(it('val', 'Harga dibanding pendapatan', 10, 0, 'pendapatan protokol setahun nol' + (fin(fe.f1y) && fe.f1y > 0 ? ' (fee ' + big(fe.f1y) + ' seluruhnya jatuh ke pihak lain)' : ''), 'lemah', 'Fee yang tidak sampai ke protokol atau pemegang token tidak memberi nilai ke tokennya.'));
    else up.push(c.type === 'uang' || ps == null ? it('val', 'Harga dibanding pendapatan', 10, null, c.type === 'uang' ? 'tidak berlaku untuk alat bayar' : 'tidak tersedia', 'lemah', '')
        : it('val', 'Harga dibanding pendapatan', 10, step(-ps, [[-20, 10], [-50, 8], [-100, 6], [-300, 4], [-1000, 2]], 1), 'nilai pasar = ' + nf(ps, ps >= 100 ? 0 : 1) + ' kali ' + (rev ? 'pendapatan' : 'fee (pendapatan tidak tersedia)') + ' setahun', 'lemah', 'Makin kecil kelipatannya, makin murah. Bukti bahwa ukuran ini meramal hasil jangka panjang masih lemah.'));
    const st = d.stab && !d.stab.none ? d.stab : null;
    // "Belum jatuh 90% dari puncak": satu-satunya ciri Ruang naik yang didukung uji mundur (benar di 9 dari 9 tanggal). Dua tingkat saja,
    // persis seperti yang diuji; menambah tingkat berarti menyetel sesuatu yang tidak pernah diuji.
    const ddv = d.mk && d.mk.price && d.mk.ath ? ddOf(d) : histStale(d.hist, d.now) ? null : ddOf(d);
    up.push(ddv == null ? it('utuh', 'Belum jatuh 90% dari puncak', 15, null, 'tidak tersedia', 'sedang', '')
        : it('utuh', 'Belum jatuh 90% dari puncak', 15, ddv <= CFG.DEEP_DD ? 0 : 15, (ddv > -0.005 ? 'harga di puncaknya' : 'harga ' + pct(ddv, 0) + ' dari puncaknya') + nearDD(ddv), 'sedang',
            'Koin yang sudah jatuh ' + Math.round(-CFG.DEEP_DD * 100) + '% atau lebih jarang mengejar Bitcoin lagi. Masuk skor di v2.3, sesudah hasil uji mundur dilihat: uji itu bukan lagi bukti bebas untuk kriteria ini.'));
    up.push(info('tumbuh', 'Uang yang dipakai di jaringannya bertambah', !st || !fin(st.yoy) ? (c.chain ? (st ? 'stablecoin ' + big(st.now) + '; perubahan setahun tidak tersedia' : 'tidak tersedia') : 'tidak berlaku (bukan jaringan)') : 'stablecoin di ' + c.chain + ' ' + big(st.now) + ', ' + pct(st.yoy, 0) + ' setahun'));
    const mo = momOf(c, d);
    up.push(info('mom', 'Lebih kuat dari Bitcoin 6 dan 12 bulan terakhir', c.sym === 'BTC' ? 'tidak berlaku (pembandingnya Bitcoin sendiri)' : mo ? mo.val : 'tidak tersedia'));
    up.push(!mk || !mk.cap ? it('ruang', 'Masih kecil, ruang tumbuhnya lebar', 5, null, 'tidak tersedia', 'lemah', '')
        : it('ruang', 'Masih kecil, ruang tumbuhnya lebar', 5, step(-mk.cap, [[-1e9, 5], [-5e9, 4], [-2e10, 3], [-1e11, 2]], 1), 'nilai pasar ' + big(mk.cap), 'lemah', 'Kecil saja tidak cukup: koin yang mati juga kecil. Dinilai rendah dengan sengaja.'));
    up.push(fl == null ? it('suplai', 'Sebagian besar koin sudah beredar', 5, null, 'tidak tersedia', 'sedang', '')
        : it('suplai', 'Sebagian besar koin sudah beredar', 5, step(fl, [[0.95, 5], [0.8, 4], [0.6, 3], [0.4, 2]], 1), nf(fl * 100, 0) + '% sudah beredar' + (mk && !mk.max ? ' (tidak punya batas suplai: penambahan lewat imbalan staking tidak terlihat di angka ini)' : ''), 'sedang', 'Koin yang masih banyak terkunci akan menambah penjual saat dilepas.'));
    const tot = (a) => { let got = 0, max = 0, full = 0; a.forEach((x) => { full += x.max; if (x.pts != null) { got += x.pts; max += x.max; } }); return { items: a, got, max, full, cover: full ? max / full : 0 }; };
    return { surv: tot(surv), up: tot(up) };
}
// Kalimat tambahan dari Rapor uji mundur (content/backtest.js), supaya keterangan kriteria tidak mengklaim lebih dari yang didukung sejarah.
const BT_OF = { umur: ['umur'], likuid: ['sepi'], fee: ['fee'], utuh: ['jatuh'], tumbuh: ['stab'], mom: ['mom', 'mom3'] };       // kriteria skor → klaim yang mengujinya
export function btNote(k) {
    const ks = BT_OF[k]; if (!ks) return '';
    const u = BACKTEST.uji.concat(BACKTEST.fee ? BACKTEST.fee.uji : []).filter((x) => ks.includes(x.k)); if (!u.length) return '';
    if (u.every((x) => x.putusan === 'terbantah')) return ' Uji mundur halaman ini membantahnya untuk jangka ' + [...new Set(u.map((x) => Math.round(x.h / 52)))].sort().join(' dan ') + ' tahun: arahnya justru berlawanan. Lihat Rapor uji mundur.';
    if (u.every((x) => x.putusan === 'didukung')) return ' Didukung uji mundur halaman ini, efeknya ' + u[0].kekuatan + ' (lihat Rapor uji mundur).';
    if (u.every((x) => x.putusan === 'data kurang')) return ' Uji mundur halaman ini belum punya cukup data untuk memutuskannya.';
    return ' Uji mundur halaman ini belum bisa memastikannya: selang hasilnya masih memuat nol.';
}
export function assess(c, d) {
    const flags = flagsOf(c, d), sc = scoreOf(c, d);
    const status = flags.some((f) => f.lv === 'g') ? 'gugur' : !d.mk && (!d.hist || d.hist.none || d.hist.err) ? 'data' : 'lolos';
    // Urutan daftar memakai JUMLAH poin, bukan perbandingannya: kriteria yang datanya tidak ada tidak menambah poin, jadi koin dengan sedikit data tidak naik ke atas.
    const ord = (status === 'lolos' ? 2 : status === 'data' ? 1 : 0) * 1000 + sc.surv.got * 1.2 + sc.up.got;
    return { flags, surv: sc.surv, up: sc.up, status, ord, nWarn: flags.filter((f) => f.lv === 'a').length };
}
// "Kalau naik 10×, nilainya jadi berapa?" — pembanding supaya angan-angan diuji dengan ukuran pasar yang ada
export function growthMath(cap, ethCap, btcCap) {
    if (!cap) return [];
    return [5, 10, 50].map((k) => ({ k, cap: cap * k, eth: ethCap ? cap * k / ethCap : null, btc: btcCap ? cap * k / btcCap : null }));
}
// Rencana beli bertahap. sat = simbol satelit (BTC dan ETH selalu inti, tidak dihitung satelit).
export function planCalc(p, sat) {
    const dana = Math.max(0, Number(p.dana) || 0), kr = dana * clamp(Number(p.kripto) || 0, 0, 100) / 100, inti = kr * clamp(Number(p.inti) || 0, 0, 100) / 100;
    const bl = clamp(Math.round(Number(p.bulan) || 1), 1, 60), s = sat.filter((x) => x !== 'BTC' && x !== 'ETH'), satTot = kr - inti, per = s.length ? satTot / s.length : 0;
    const rows = [{ sym: 'BTC', tot: inti * CFG.PLAN.btc / 100, inti: true }, { sym: 'ETH', tot: inti * (100 - CFG.PLAN.btc) / 100, inti: true }].concat(s.map((x) => ({ sym: x, tot: per, inti: false })));
    rows.forEach((r) => { r.bulan = r.tot / bl; });
    const warn = [];
    if ((Number(p.kripto) || 0) > 10) warn.push('Porsi kripto di atas 10% dari seluruh dana. Lembaga besar menganjurkan 1–4%; dana ini bisa turun 75% atau lebih.');
    if (satTot > 0 && !s.length) warn.push('Porsi satelit belum punya koin. Bagian itu tidak dibelanjakan sampai keranjang diisi.');
    if (s.length && s.length < 5) warn.push('Keranjang berisi kurang dari 5 koin. Karena sebagian besar koin mati, terlalu sedikit koin berarti bergantung pada keberuntungan.');
    if (dana > 0 && per / dana * 100 > CFG.PLAN.satMaks) warn.push('Tiap koin satelit mendapat ' + nf(per / dana * 100, 1) + '% dari seluruh dana, di atas batas ' + CFG.PLAN.satMaks + '% per koin.');
    return { dana, kr, inti, satTot, rows, bulan: bl, unspent: s.length ? 0 : satTot, warn };
}
