// ====================================================================
// MEJA RISIKO — satu pandangan atas seluruh rencana beli (bukan koin satu per satu), meniru cara meja risiko institusi bekerja:
//  eksposur → sumbangan risiko → faktor Bitcoin → rugi wajar → uji tekanan → kipas ke depan. Hitungannya ada di risk/portfolio.js.
//  Bobot diambil dari "Rencana beli" (inti + keranjang). Tidak ada angka di sini yang dikirim ke mana pun.
// ====================================================================
import { $, cssVar, esc, setHtml } from '../core/dom.js';
import { blnTh, kali, nf, nfS, pct } from '../core/format.js';
import { hashStr } from '../core/rng.js';
import { S, coinOf } from '../core/state.js';
import { clamp, fin } from '../core/util.js';
import { histKs, pxWk, retMap } from '../domain/relative.js';
import { planCalc } from '../domain/scoring.js';
import { WEEK, wkOf } from '../domain/stats.js';
import { labEnd } from '../quantum/lab.js';
import { RISK, fanOf, portfolioRisk, shockTest, stressTest } from '../risk/portfolio.js';
import { plotXY } from './plot.js';

const rpS = (v) => (!fin(v) ? '–' : Math.abs(v) >= 1e9 ? 'Rp' + nf(v / 1e9, Math.abs(v) >= 1e10 ? 1 : 2) + ' M' : Math.abs(v) >= 1e6 ? 'Rp' + nf(v / 1e6, Math.abs(v) >= 1e8 ? 0 : 1) + ' jt' : 'Rp' + nf(v / 1e3, 0) + ' rb');
const pc0 = (x, d) => (fin(x) ? nf(x * 100, d || 0) + '%' : '–');
// Posisi dari rencana beli: bobot di dalam porsi kripto (berjumlah 1). Koin tanpa riwayat cukup dikeluarkan dan disebut.
function riskPositions() {
    const p = S.cfg.plan, sat = S.bkt.filter((s) => coinOf(s)), W = planCalc({ dana: 100, kripto: 100, inti: p.inti, bulan: 1 }, sat), M = planCalc(p, sat);
    const rows = W.rows.filter((r) => r.tot > 0), sum = rows.reduce((a, r) => a + r.tot, 0), spent = M.kr - M.unspent;
    return { pos: sum > 0 ? rows.map((r) => ({ sym: r.sym, w: r.tot / sum })) : [], money: M.dana > 0 && spent > 0 ? { spent, dana: M.dana, share: spent / M.dana } : null };
}
// Hitung (atau ambil dari simpanan bila rencana dan data tidak berubah). Hasil disimpan di S.risk supaya lab kuantum bisa memakainya.
export function riskNow(now) {
    const kb = histKs('BTC'), P = riskPositions();
    if (!kb) return { st: 'tunggu' };
    if (!P.pos.length) return { st: 'kosong' };
    const end = labEnd(kb, now), rets = { BTC: retMap(kb) }, short = [];
    let pos = P.pos.filter((x) => { const ks = histKs(x.sym); if (!ks) { short.push({ sym: x.sym, n: 0 }); return false; } rets[x.sym] = rets[x.sym] || retMap(ks); let n = 0; for (let w = end - RISK.LOOK + 1; w <= end; w++) if (fin(rets[x.sym][w])) n++; if (n < RISK.MIN_W) { short.push({ sym: x.sym, n }); return false; } return true; });
    const tot = pos.reduce((a, x) => a + x.w, 0);
    if (!pos.length || !(tot > 0)) return { st: 'pendek', short };
    pos = pos.map((x) => ({ sym: x.sym, w: x.w / tot }));
    const key = pos.map((x) => x.sym + x.w.toFixed(4)).join() + ':' + end + ':' + pos.map((x) => histKs(x.sym).length).join();
    if (S.risk && S.risk.key === key) { S.risk.money = P.money; return S.risk; }
    const PR = portfolioRisk(pos, rets, end);
    if (!PR.ok) return (S.risk = { st: 'pendek', key, short: short.concat(PR.short ? [{ sym: PR.short.s, n: PR.n }] : []) });
    const px = (sym, t) => { const ks = histKs(sym); return ks ? pxWk(ks, wkOf(t) - 1) : null; }, w = pos.map((x) => x.w), seed = hashStr('risk:' + key);
    const young = pos.map((x) => ({ sym: x.sym, n: Object.keys(rets[x.sym]).length })).sort((a, b) => a.n - b.n)[0];
    const fanH = fanOf(PR.R, w, seed, false, RISK.HORIZON, 400);
    return (S.risk = { st: 'ok', key, pos, PR, short, dropped: 1 - tot, young, money: P.money, end, stress: stressTest(pos, px, PR.betas), shocks: shockTest(pos, PR.betas), fan: fanOf(PR.R, w, seed, true), histMed: fanH ? fanH.q[fanH.q.length - 1][2] : null });
}
export function drawRisk() {
    const cv = $('risk-fan'), K = S.risk; if (!cv || !K || K.st !== 'ok' || !K.fan) return;
    const F = K.fan, base = K.money ? K.money.spent : 100, col = cssVar('--s1'), q = (k) => [base].concat(F.q.map((r) => r[k] * base)), xs = [0].concat(F.marks), fmt = K.money ? rpS : (v) => nf(v, 0);
    plotXY(cv, { H: window.innerWidth < 640 ? 240 : 280, xs, padL: K.money ? 74 : 46, padR: 118, ref: base,
        bands: [{ lo: q(0), hi: q(4), color: col, alpha: 0.13 }, { lo: q(1), hi: q(3), color: col, alpha: 0.24 }], series: [{ color: col, ys: q(2), w: 2 }],
        ends: [{ y: q(4)[xs.length - 1], text: '1 dari 20 terbaik' }, { y: q(2)[xs.length - 1], text: 'tengah' }, { y: q(0)[xs.length - 1], text: '1 dari 20 terburuk' }],
        xTicks: [{ x: 0, text: 'hari ini' }, { x: 52, text: '1 tahun' }, { x: 104, text: '2 tahun' }, { x: 156, text: '3 tahun' }].filter((t) => t.x <= F.horizon), yFmt: fmt,
        tip: (i) => '<b>' + (i ? 'Setelah ' + nf(xs[i] / 52 * 12) + ' bulan' : 'Hari ini') + '</b><br>tengah: <span class="num">' + fmt(q(2)[i]) + '</span>' + (i ? '<br>separuh kemungkinan: <span class="num">' + fmt(q(1)[i]) + ' – ' + fmt(q(3)[i]) + '</span><br>9 dari 10 kemungkinan: <span class="num">' + fmt(q(0)[i]) + ' – ' + fmt(q(4)[i]) + '</span>' : '') });
}
export function renderRisk(now) {
    if (!$('risk')) return;
    const K = riskNow(now || Date.now());
    if (K.st === 'tunggu') { setHtml('risk', '<p class="mute">' + (S.busy.load ? 'Menunggu riwayat harga…' : 'Riwayat harga Bitcoin tidak tersedia, jadi risiko rencana belum bisa dihitung.') + '</p>'); return; }
    if (K.st === 'kosong') { setHtml('risk', '<p class="mute">Rencana beli belum punya isi. Atur porsi inti atau isi keranjang di bagian "Rencana beli"; meja ini menghitung risikonya sebagai satu kesatuan.</p>'); return; }
    const shortTxt = K.short && K.short.length ? '<div class="flag a"><b>Tidak ikut dihitung:</b> ' + K.short.map((s) => esc(s.sym) + (s.n ? ' (baru ' + nf(s.n) + ' minggu riwayat)' : ' (tidak ada riwayat harga)')).join(', ') + '. Butuh sedikitnya ' + RISK.MIN_W + ' minggu. Koin tanpa riwayat justru yang paling tidak diketahui risikonya: jangan anggap ketiadaannya di sini sebagai "aman".</div>' : '';
    if (K.st === 'pendek') { setHtml('risk', shortTxt + '<p class="mute mt8">Belum ada cukup riwayat bersama untuk menghitung risiko rencana ini.</p>'); return; }
    const R = K.PR, m = K.money, money = (f) => (m ? rpS(f * m.spent) : ''), tile = (cls, k, v, s) => '<div class="tile' + (cls ? ' ' + cls : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>';
    const top = R.contrib.slice().sort((a, b) => b.rc - a.rc), over = top.filter((c) => c.w > 0 && c.rc / c.w >= 1.4 && c.rc >= 0.05), mx = Math.max(...R.contrib.map((c) => Math.max(c.rc, c.w)), 0.01);
    let h = '<p class="small ink2">Bobot diambil dari <a href="#sec-rencana">Rencana beli</a> Anda (' + K.pos.map((x) => esc(x.sym) + ' ' + pc0(x.w)).join(' • ') + '), dihitung dari ' + nf(R.n) + ' minggu yang semua koinnya punya harga (' + esc(blnTh(R.from * WEEK)) + ' – ' + esc(blnTh(R.to * WEEK)) + ')' + (R.n < RISK.LOOK - 4 && K.young ? '; jendela itu dibatasi ' + esc(K.young.sym) + ', koin termuda' : '') + '. '
        + (m ? 'Rupiah = dari porsi kripto ' + esc(rpS(m.spent)) + ' (' + pc0(m.share, 1) + ' dari seluruh dana).' : 'Isi "dana investasi" di Rencana beli supaya angka persen di sini diterjemahkan ke rupiah.') + '</p>' + shortTxt;
    // 1. angka pokok
    const thick = R.h99 && R.n99 ? R.h99.var / R.n99.var : null;
    h += '<div class="kpis mt12">'
        + tile('', 'Gejolak setahun', '±' + pc0(R.volY), 'Simpangan baku imbal hasil mingguan, disetahunkan. Saham dunia: sekitar ±15%.')
        + tile('c-warn', 'Minggu buruk yang wajar', '−' + pc0(R.h95.var, 1) + (m ? ' <span class="small ink2">' + money(R.h95.var) + '</span>' : ''), 'Rata-rata 1 dari 20 minggu lebih buruk dari ini (VaR 95% dari sejarah).')
        + tile('c-warn', 'Kalau minggu itu datang', '−' + pc0(R.h95.cvar, 1) + (m ? ' <span class="small ink2">' + money(R.h95.cvar) + '</span>' : ''), 'Rata-rata turunnya pada ' + nf(R.h95.nTail) + ' minggu terburuk (CVaR 95%). Minggu terburuk: ' + pct(R.worst, 0) + '.')
        + tile('c-dn', 'Penurunan terdalam', pct(R.mdd, 0) + (m ? ' <span class="small ink2">' + money(-R.mdd) + '</span>' : ''), 'Dari puncak ke dasar, dalam jendela ini. Di luar jendela bisa lebih dalam.')
        + tile('', 'Ikut Bitcoin', R.beta != null ? 'beta ' + nfS(R.beta, 2) : '–', R.sysShare != null ? '<b>' + pc0(R.sysShare) + '</b> gerak rencana ini dijelaskan oleh Bitcoin saja. Bitcoin turun 10% → rencana ini kira-kira ' + pct(-0.1 * R.beta, 0) + '.' : 'Tidak bisa dihitung.')
        + tile(R.divRatio != null && R.divRatio > 0.9 ? 'c-warn' : '', 'Manfaat menyebar', R.divRatio != null ? pc0(1 - R.divRatio) + ' lebih tenang' : '–', 'Dibanding bila semua koin bergerak persis bersama. ' + (R.divRatio != null && R.divRatio > 0.9 ? 'Hampir nol: ' + nf(K.pos.length) + ' koin ini praktis satu taruhan.' : 'Saat krisis, manfaat ini biasanya menyusut.'))
        + '</div>';
    if (thick && thick > 1.15) h += '<p class="small mute mt8">Rumus buku teks (sebaran normal) menaksir minggu terburuk 1-dari-100 hanya −' + pc0(R.n99.var, 1) + '; sejarahnya −' + pc0(R.h99.var, 1) + ' (' + nf(thick, 1) + '× lebih dalam). Ekor kripto lebih tebal dari yang dianggap rumus itu, jadi halaman ini memakai angka sejarah.</p>';
    // 2. sumbangan risiko vs bobot
    h += '<div class="grid2 even mt12"><div class="pn tempel"><p class="b">Siapa yang menyumbang risiko</p><p class="small ink2 mt4">Uang dan risiko jarang terbagi sama. Batang = bagian risiko; bingkai = bagian uang.</p>'
        + '<div class="row wrapf mt8" style="gap:12px"><span class="lg"><i style="background:var(--s1);height:9px"></i>bagian risiko</span><span class="lg"><i style="background:transparent;border:1px solid var(--axis);height:9px"></i>bagian uang (bobot)</span></div><div class="mt8">'
        + top.map((c) => '<div class="hb" title="' + esc(c.sym) + ': bobot ' + pc0(c.w, 1) + ', risiko ' + pc0(c.rc, 1) + ', gejolak setahun ±' + pc0(c.vol) + '"><span class="lbl"><b>' + esc(c.sym) + '</b> <span class="mute">±' + pc0(c.vol) + '</span></span><span class="t"><i style="width:' + (Math.max(0, c.rc) / mx * 100).toFixed(1) + '%;background:var(--s1)"></i><i class="w" style="width:' + (c.w / mx * 100).toFixed(1) + '%"></i></span><span class="val num">' + pc0(c.rc) + '</span></div>').join('')
        + '</div>' + (over.length ? '<div class="flag a">' + over.map((c) => '<b>' + esc(c.sym) + '</b> memegang ' + pc0(c.w) + ' uang tetapi ' + pc0(c.rc) + ' risiko').join('; ') + '. Bila itu tidak disengaja, kecilkan porsinya.</div>' : '<p class="small mute mt8">Tidak ada koin yang bagian risikonya jauh melebihi bagian uangnya.</p>')
        + '<p class="small mute mt8">Angka kecil di samping simbol = gejolak setahun koin itu sendiri. Bagian risiko dihitung dengan cara Euler (bobot × kovarians dengan seluruh rencana) dan berjumlah tepat 100%.</p></div>';
    // 3. uji tekanan
    const bar = (f) => '<div class="meter" style="margin:0;min-width:70px"><i class="bg-dn" style="width:' + Math.round(clamp(-f, 0, 1) * 100) + '%"></i></div>';
    const row = (nm, ket, btc, loss, est) => '<tr><th scope="row" style="white-space:normal;min-width:130px">' + nm + (ket ? '<div class="mute small" style="font-weight:400">' + ket + '</div>' : '') + '</th><td class="r num">' + pct(btc, 0) + '</td><td class="r num b">' + (est ? '≈ ' : '') + pct(loss, 0) + '</td><td class="hm" style="width:22%">' + bar(loss) + '</td>' + (m ? '<td class="r num">' + (loss < 0 ? '−' : '+') + esc(rpS(Math.abs(loss) * m.spent)) + '</td><td class="r num mute">' + pct(loss * m.share, 1) + '</td>' : '') + '</tr>';
    const st = K.stress.filter((s) => s.loss != null), anyEst = st.some((s) => s.est.length);
    h += '<div class="pn"><p class="b">Uji tekanan: rencana hari ini dijalankan melewati krisis lama</p><p class="small ink2 mt4">Bukan ramalan: ini yang <b>sudah pernah terjadi</b> pada koin-koin ini, dengan bobot Anda sekarang.</p>'
        + '<div style="overflow-x:auto"><table class="kor mt8" style="width:100%"><thead><tr><th scope="col">Kejadian</th><th scope="col" class="r">Bitcoin</th><th scope="col" class="r">Rencana Anda</th><th scope="col" class="hm"><span class="sr">Besar penurunan</span></th>' + (m ? '<th scope="col" class="r">Rupiah</th><th scope="col" class="r" title="Terhadap seluruh dana investasi, bukan hanya porsi kripto">Dari seluruh dana</th>' : '') + '</tr></thead><tbody>'
        + (st.length ? st.map((s) => row(esc(s.nama), esc(s.ket), s.btc, s.loss, s.est.length)).join('') : '<tr><td colspan="' + (m ? 6 : 4) + '" class="mute">Riwayat harga yang dimuat belum menjangkau krisis mana pun.</td></tr>')
        + '<tr><th scope="row" colspan="' + (m ? 6 : 4) + '" class="mute small" style="font-weight:600;padding-top:10px;white-space:normal">Andaian: Bitcoin jatuh seketika, tiap koin ikut menurut betanya</th></tr>'
        + K.shocks.map((s) => row('Bitcoin ' + pct(s.btc, 0), '', s.btc, s.loss, true)).join('') + '</tbody></table></div>'
        + (anyEst ? '<p class="small mute mt8">≈ = sebagian koin belum ada saat kejadian itu (' + esc(Array.from(new Set(st.flatMap((s) => s.est))).join(', ')) + '); geraknya ditaksir dari betanya terhadap Bitcoin. Taksiran itu cenderung terlalu ringan: koin kecil biasanya jatuh lebih dalam daripada betanya.</p>' : '')
        + '<p class="small mute mt8">Pertanyaan yang patut dijawab sebelum membeli: bila baris terburuk di atas terjadi tahun depan, apakah Anda masih memegang, atau menjual di dasar?</p></div></div>';
    // 4. kipas ke depan
    const F = K.fan;
    if (F) {
        const e = F.q[F.q.length - 1], yrs = nf(F.horizon / 52), v = (x) => (m ? esc(rpS(x * m.spent)) : nf(x * 100, 0));
        h += '<div class="pn mt12"><p class="b">' + yrs + ' tahun ke depan: seberapa lebar kemungkinannya</p><p class="small ink2 mt4">' + nf(F.paths) + ' jalur dari acak-ulang minggu-minggu nyata (semua koin diambil pada minggu yang sama, jadi kebiasaan jatuh bersama ikut terbawa). <b>Arah sengaja dinolkan</b>: kipas ini menjawab "seberapa liar", bukan "naik atau turun"' + (m ? '. Nilai awal = porsi kripto Anda.' : '. Nilai awal = 100.') + '</p>'
            + '<div class="row wrapf mt8" style="gap:12px"><span class="lg"><i style="background:var(--s1)"></i>nilai tengah</span><span class="lg"><i class="band" style="background:var(--s1);opacity:.5"></i>separuh kemungkinan</span><span class="lg"><i class="band" style="background:var(--s1);opacity:.25"></i>9 dari 10 kemungkinan</span><span class="lg"><i style="background:var(--axis);height:1px"></i>nilai awal</span></div>'
            + '<div class="chart-box mt8"><canvas id="risk-fan" class="chart" role="img" aria-label="Kipas nilai rencana ' + yrs + ' tahun ke depan; angkanya ada di tabel di bawah grafik"></canvas><div class="tip" aria-hidden="true"></div></div>'
            + '<div class="tiles mt8" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">'
            + tile('', 'Nilai tengah setelah ' + yrs + ' tahun', v(e[2]), 'Separuh jalur berakhir di atas ini, separuh di bawah.')
            + tile('c-warn', 'Kasus buruk (1 dari 20)', v(e[0]), pct(e[0] - 1, 0) + ' dari nilai awal.')
            + tile('c-dn', 'Sempat anjlok 50% atau lebih', pc0(F.pHalf), 'Peluang nilainya pernah tinggal separuh di tengah jalan.')
            + tile('', 'Di bawah modal pada akhirnya', pc0(F.pLoss), 'Andai koin-koin ini tidak memberi imbal hasil lebih.') + '</div>'
            + '<details class="mt8"><summary>Angka kipas dalam tabel</summary><div style="overflow-x:auto"><table class="plain-table small mt8"><thead><tr><th scope="col">Setelah</th><th scope="col" class="r">1 dari 20 terburuk</th><th scope="col" class="r">Seperempat bawah</th><th scope="col" class="r">Tengah</th><th scope="col" class="r">Seperempat atas</th><th scope="col" class="r">1 dari 20 terbaik</th></tr></thead><tbody>'
            + F.marks.map((w, i) => (w % 26 ? '' : '<tr><td>' + nf(w / 52 * 12) + ' bulan</td>' + F.q[i].map((x) => '<td class="r num">' + v(x) + '</td>').join('') + '</tr>')).join('') + '</tbody></table></div></details>'
            + (K.histMed != null ? '<p class="small mute mt8">Kalau rata-rata imbal hasil ' + nf(R.n / 52, 1) + ' tahun terakhir terulang persis, nilai tengahnya menjadi ' + kali(K.histMed) + ' nilai awal. Angka itu <b>sengaja tidak digambar</b>: ia hanya memperpanjang masa lalu, dan masa lalu kripto memuat kenaikan yang hampir pasti tidak berulang dengan ukuran yang sama.</p>' : '') + '</div>';
    }
    h += '<details class="mt12"><summary>Cara hitung dan batasannya</summary><ul class="plain small ink2 mt8"><li>Semua dari imbal hasil mingguan (candle mingguan Binance) yang sudah dimuat halaman ini; bobot dianggap dijaga tetap.</li>'
        + '<li><b>Sejarahnya pendek dan hanya berisi koin yang selamat.</b> Koin yang sudah mati tidak ada di daftar, jadi semua angka di sini cenderung terlalu optimistis.</li>'
        + '<li>Hitungan menganggap Anda bisa menjual di harga pasar. Saat krisis, selisih jual-beli melebar dan bursa bisa menghentikan penarikan: rugi nyata bisa lebih besar.</li>'
        + '<li>Kipas menganggap seluruh porsi sudah dibeli hari ini. Membeli mencicil (seperti di Rencana beli) mengurangi risiko salah waktu dan tidak tercermin di sini.</li>'
        + '<li>Risiko yang tidak ada di harga sama sekali tidak terukur: peretasan, pembekuan oleh regulator, kegagalan bursa, salah kirim. Itu ditangani dengan cara menyimpan, bukan dengan hitungan.</li></ul></details>';
    setHtml('risk', h); drawRisk();
}
